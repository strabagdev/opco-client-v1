import { stateUpdateReadFence, type StateUpdateReadFence } from "./state-update-read-fence";
import {operationalCalendarKey,resolveOperationalDay,type OperationalCalendar} from "./operational-calendar";
import { validCaptureInstant } from "./capture-time";
import {attendanceHistoryMode} from "./attendance-repetition";
import {completeAttendanceDay,assertVerifiedAttendanceDayScope} from "./attendance-day-pages";
import { attendanceStateFields } from "./attendance-offline";
import { attendanceResponseToStateUpdateItems, isAttendanceRemoteSnapshotComplete } from "../renderers/workflows/attendance/attendance-workflow-logic";
import { AttendanceResponse, AttendanceWorkflowConfig, OpcoApi } from "./opco-api";
import { AttendanceDaySnapshotHydration, AttendanceDaySnapshotScope, StateUpdateOfflineStore } from "./state-update-offline";

export type AttendanceMonthStatus = "complete" | "partial" | "none";

export type CacheAttendanceRemoteSnapshotInput = {
  appViewId: string;
  config: Pick<AttendanceWorkflowConfig, "operationalCalendar" | "captureTime" | "repetitionPolicy" | "contextFieldIds" | "observationFieldId" | "statusFieldId"> & Partial<Pick<AttendanceWorkflowConfig, "personFieldId" | "dateFieldId">>;
  contractId: string;
  ownerKey: string;
  response: AttendanceResponse;
  snapshotComplete?: boolean;
  readFence?: StateUpdateReadFence;
  store: Pick<StateUpdateOfflineStore, "markAttendanceDaySnapshotHydrated" | "upsertStateUpdateSnapshot">;
};

// After an ACK only the day's attendance changed. Its complete DTO can be persisted
// independently of an unrelated refresh of the already prepared people list.
export async function refreshAttendanceDaySnapshot(input: Omit<CacheAttendanceRemoteSnapshotInput, "response" | "snapshotComplete"> & {
  api: Pick<OpcoApi, "getAttendanceWorkflow"> & Partial<Pick<OpcoApi,"getRevisionRead">>;
  date: string;
  token: string;
  isCurrent(): boolean;
}) {
  const seed = await input.api.getAttendanceWorkflow(input.token, input.contractId, input.appViewId, { date: input.date });
  if (!input.isCurrent()) return null;
  const {response} = await completeAttendanceDay({seed,ownerKey:input.ownerKey,contractId:input.contractId,appViewId:input.appViewId,isCurrent:input.isCurrent,
    ...(input.api.getRevisionRead ? {readPage:(resource,expected)=>input.api.getRevisionRead!(input.token,input.contractId,resource,expected,{diagnosticOperation:"DAY_LOAD"})} : {})});
  if (!input.isCurrent()) return null;
  if (response.date !== input.date) throw new Error("Opco devolvio asistencia para una fecha diferente.");
  const readFence=stateUpdateReadFence(seed);
  let hydration = await cacheAttendanceRemoteSnapshot({ ...input, response, ...(readFence?{readFence}:{}) });
  if (readFence && !readFence.isCurrent()) return {response:seed,hydration};
  const completeDay = isAttendanceRemoteSnapshotComplete(response);
  if (completeDay && !hydration.complete && input.config.observationFieldId) {
    // Older Core latest omits bound Observation. Fetch current via the existing person endpoint, not
    // from an ACK or an old version. Serial reads are bounded by the day limit (10).
    const items = [...response.items];
    for (const personId of new Set(response.latest.map(event => event.person.id))) {
      if (!input.isCurrent()) return null;
      const current = await input.api.getAttendanceWorkflow(input.token, input.contractId, input.appViewId, {
        date: input.date, personRecordId: personId,
      });
      if (!input.isCurrent()) return null;
      if (current.date !== input.date) throw new Error("Opco devolvio asistencia para una fecha diferente.");
      items.push(...current.items.filter(item => item.person.id === personId));
    }
    hydration = await cacheAttendanceRemoteSnapshot({ ...input, response: { ...response, items }, ...(readFence?{readFence}:{}) });
  }
  if (completeDay && !hydration.complete) {
    throw new Error("No se pudo verificar el contenido completo de asistencia para este dia.");
  }
  // The renderer keeps its original bounded response; only persistence uses the full day.
  return { response: seed, hydration };
}

export async function cacheAttendanceRemoteSnapshot({
  appViewId,
  config,
  contractId,
  ownerKey,
  response,
  snapshotComplete,
  store,
  readFence = stateUpdateReadFence(response),
}: CacheAttendanceRemoteSnapshotInput) {
  assertVerifiedAttendanceDayScope(response,{ownerKey,contractId,appViewId});
  if(config.operationalCalendar && (response.operationalDayContract?.version!==1 || response.operationalDayContract.calendarKey!==operationalCalendarKey(config.operationalCalendar)))throw Error("La respuesta no acredita el calendario operativo. Se conserva la copia compatible.");
  if (config.captureTime) {
    const expected=config.captureTime;
    if(!response.captureTime || response.captureTime.version!==1 || response.captureTime.fieldId!==expected.fieldId || response.captureTime.timeZone!==expected.timeZone || [...response.items.flatMap(i=>i.attendance?[i.attendance]:[]),...response.latest].some(r=>!r.captureTime || r.captureTime.version!==1 || r.captureTime.fieldId!==expected.fieldId || r.captureTime.timeZone!==expected.timeZone || (r.captureTime.value===null ? r.captureTime.source!==null : !validCaptureInstant(r.captureTime.value) || r.captureTime.source!=="DEVICE_CONFIRMATION"))) throw new Error("La respuesta no acredita la captura automática. La copia compatible se conserva sin certificar esta descarga.");
  }
  const complete = snapshotComplete ?? isAttendanceRemoteSnapshotComplete(response);
  const refreshedAt = new Date().toISOString();
  const targetEntityTypeId = response.targetEntityType.id;
  // Keep the endpoint's current authoritative and every distinct latest event. Converting
  // the whole response into a map by person would replace current and discard other IDs.
  const items = attendanceResponseToStateUpdateItems({ ...response, latest: [] }, config);
  const latest = response.latest.flatMap(event => {
    const item = attendanceResponseToStateUpdateItems({ ...response, items: [], latest: [event] }, config)[0];
    if (!item?.current) return [];
    return [{ ...item.current, date: response.date, subject: item.subject }];
  });
  const subjectsWithCurrentResponse = new Set(items.map(item => item.subject.id));
  for (const event of latest) {
    if (subjectsWithCurrentResponse.has(event.subject.id)) continue;
    // Core already orders Attendance latest by the same criterion as current. Use its
    // first representation only when that subject was not included in this response.
    items.push({ subject: event.subject, current: event });
    subjectsWithCurrentResponse.add(event.subject.id);
  }
  const result = await store.upsertStateUpdateSnapshot({
    ...(readFence ? {readFence} : {}),
    subjectPresentation:response.subjectPresentation,
    appViewId,
    complete,
    ...(attendanceHistoryMode(config)==="append"?{historyMode:"append" as const,uniqueness:"subject-date" as const}:{}),
    contractId,
    date: response.date,
    projectionDefinition: {
      sourceEntityTypeId: response.sourceEntityType.id, subjectFieldId: config.personFieldId, dateFieldId: config.dateFieldId,
      stateFields: attendanceStateFields(response.statuses, { statusFieldId: config.statusFieldId }),
      extraFields: response.contextFields?.map(f => ({ id: f.id, required: f.required })), observationFieldId: config.observationFieldId,
    },
    items,
    latest,
    expectedRemoteEventCount: complete ? response.summary.totalRegistered : undefined,
    ownerKey,
    targetEntityTypeId,
  });

  const persistedComplete = complete && result.contentVerified === true;
  if (persistedComplete) {
    await store.markAttendanceDaySnapshotHydrated({
      appViewId,
      contractId,
      date: response.date,
      ownerKey,
      refreshedAt,
      targetEntityTypeId,
    });
  }

  return {
    complete: persistedComplete,
    lastSuccessfulRefreshAt: persistedComplete ? refreshedAt : null,
    staleSyncedRemoved: result.staleSyncedRemoved,
  };
}

export function hasSuccessfulAttendanceDayHydration(
  hydration?: Pick<AttendanceDaySnapshotHydration, "lastSuccessfulRefreshAt"> | null,
) {
  return typeof hydration?.lastSuccessfulRefreshAt === "string" && hydration.lastSuccessfulRefreshAt.length > 0;
}

export function deriveAttendanceMonthStatus(
  hydrations: (Pick<AttendanceDaySnapshotHydration, "lastSuccessfulRefreshAt"> | null | undefined)[],
): AttendanceMonthStatus {
  const hydratedCount = hydrations.filter(hasSuccessfulAttendanceDayHydration).length;

  if (hydrations.length > 0 && hydratedCount === hydrations.length) {
    return "complete";
  }

  return hydratedCount > 0 ? "partial" : "none";
}

export function currentMonthDateKeys(anchor: Date) {
  const year = anchor.getFullYear();
  const month = anchor.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  return Array.from({ length: daysInMonth }, (_, index) => formatLocalDateInput(new Date(year, month, index + 1)));
}

export function attendanceDaySnapshotScopeKey({
  appViewId,
  contractId,
  date,
  ownerKey,
  targetEntityTypeId,
}: AttendanceDaySnapshotScope) {
  return [ownerKey, contractId, appViewId, targetEntityTypeId, date].join(":");
}

function formatLocalDateInput(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/** Preparation and receipt admission must name the same month, including before a month boundary cutover. */
export function attendancePreparationPeriod(now:Date,calendar?:OperationalCalendar){
  if(!calendar)return{date:formatLocalDateInput(now),dates:currentMonthDateKeys(now)};
  const date=resolveOperationalDay(now,calendar).date,[year,month]=date.split("-").map(Number);
  return{date,dates:Array.from({length:new Date(Date.UTC(year,month,0)).getUTCDate()},(_,index)=>`${date.slice(0,7)}-${String(index+1).padStart(2,"0")}`)};
}
