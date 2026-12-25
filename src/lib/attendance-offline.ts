import type { PreparedAppViewDefinition } from "./app-view-definitions-cache";
import type { AppView, AttendanceResponse } from "./opco-api";
import { attendanceHistoryMode } from "./attendance-repetition";
import {attendanceRepetitionMetadata, type AttendanceRepetitionCommand} from "./attendance-repetition";
import { readAttendanceContextValue } from "./attendance-context-values";
import {workflowWriteMetadata, type WorkflowWriteMetadata} from "./workflow-write-contract";
import {
  AttendanceContextField,
  AttendanceContextValues,
  AttendanceItem,
  AttendanceLatestItem,
  AttendanceStatusOption,
  AttendanceWorkflowConfig,
  EntityRecordValue,
  StateUpdateField,
  StateUpdateItem,
  StateUpdateLatestItem,
} from "./opco-api";
import { CachedStateUpdateRecord } from "./state-update-offline";

export type AttendanceSyncStatus = "synced" | "pending" | "syncing" | "failed" | "conflict";

export type CachedAttendanceRecord = AttendanceRepetitionCommand & WorkflowWriteMetadata & {
  independentOperation?: CachedStateUpdateRecord["independentOperation"];
  independentResolution?: CachedStateUpdateRecord["independentResolution"];
  independentConflict?: CachedStateUpdateRecord["independentConflict"];
  independentReviewRequired?:boolean;
  independentResolutionDisagreement?:CachedStateUpdateRecord["independentResolutionDisagreement"];
  conflictRemoteCaptureTime?: CachedStateUpdateRecord["conflictRemoteCaptureTime"];
  conflictRemoteEventOccurredAt?:string;
  conflictRemoteContextValues?: Record<string, EntityRecordValue>;
  conflictRemoteObservation?: string | null;
  conflictIdentity?: string;
  attempts?: number;
  conflictRemoteStatusLabel?: string | null;
  conflictRemoteStatusOptionId?: string | null;
  conflictRemoteUpdatedAt?: string | null;
  date: string;
  contextValues?: Record<string, EntityRecordValue>;
  expectedUpdatedAt?: string | null;
  localRecordId: string;
  observation?: string | null;
  person: {
    displayName: string;
    id: string;
  };
  statusLabel?: string | null;
  statusOptionId: string | null;
  syncErrorCode?: string | null;
  syncErrorMessage?: string | null;
  syncStatus: AttendanceSyncStatus;
  updatedAt?: string | null;
};

export function getAttendanceStatusLabel(statuses: AttendanceStatusOption[], statusOptionId: string) {
  return statuses.find((status) => status.optionId === statusOptionId)?.label ?? null;
}

export function attendanceStateFields(
  statuses: AttendanceStatusOption[],
  config: Pick<AttendanceWorkflowConfig, "defaultCheckInOptionId" | "statusFieldId">,
  statusField?: Pick<StateUpdateField, "fieldId" | "label" | "name"> | null,
): StateUpdateField[] {
  const defaultOptionId = config.defaultCheckInOptionId ?? statuses.find((status) => status.isDefaultCheckIn)?.optionId;

  return [{
    defaultOptionId,
    fieldId: config.statusFieldId,
    label: statusField?.label || statusField?.name || "Estado",
    options: statuses.map((status, index) => ({
      label: status.label,
      optionId: status.optionId,
      order: index,
    })),
    required: true,
  }];
}

export function attendanceStatusesFromStateFields(
  stateFields: StateUpdateField[],
  statusFieldId: string,
  defaultCheckInOptionId?: string,
): AttendanceStatusOption[] {
  const statusField = stateFields.find((field) => field.fieldId === statusFieldId) ?? stateFields[0];

  if (!statusField) {
    return [];
  }

  const defaultOptionId = defaultCheckInOptionId ?? statusField.defaultOptionId;

  return statusField.options.map((option) => ({
    isDefaultCheckIn: defaultOptionId ? option.optionId === defaultOptionId : false,
    label: option.label,
    optionId: option.optionId,
  }));
}

export function stateUpdateItemToAttendanceItem(
  item: StateUpdateItem,
  statusFieldId: string,
  observationFieldId?: string,
  contextFields?: AttendanceContextField[],
): AttendanceItem {
  const status = item.current?.stateValues.find((value) => value.fieldId === statusFieldId);

  return {
    attendance: item.current
      ? {
          ...(item.current.captureTime ? {captureTime:item.current.captureTime}:{}),
          ...(item.current.eventOccurredAt ? {eventOccurredAt:item.current.eventOccurredAt} : {}),
          observation: readObservation(item.current.extraValues, observationFieldId),
          contextValues: readContextValues(item.current.extraValues, observationFieldId, contextFields),
          recordId: item.current.recordId,
          statusLabel: status?.label ?? null,
          statusOptionId: status?.optionId ?? null,
          updatedAt: item.current.updatedAt,
        }
      : null,
    person: item.subject,
  };
}

export function stateUpdateLatestToAttendanceLatest(
  item: StateUpdateLatestItem,
  statusFieldId: string,
  contextFields?: AttendanceContextField[],
  observationFieldId?: string,
): AttendanceLatestItem {
  const status = item.stateValues?.find((value) => value.fieldId === statusFieldId);

  return {
    attendanceRecordId: item.recordId,
    ...(observationFieldId ? { observation: readObservation(item.extraValues, observationFieldId) } : {}),
    ...(item.captureTime?{captureTime:item.captureTime}:{}),
    ...(item.eventOccurredAt?{eventOccurredAt:item.eventOccurredAt}:{}),
    ...(item.extraValues ? { contextValues: readContextValues(item.extraValues, undefined, contextFields) } : {}),
    person: item.subject,
    statusLabel: status?.label ?? null,
    statusOptionId: status?.optionId ?? null,
    updatedAt: item.updatedAt,
  };
}

export function stateUpdateConflictToAttendanceRecord(
  record: CachedStateUpdateRecord,
  statusFieldId: string,
  observationFieldId?: string,
  contextFields?: AttendanceContextField[],
): CachedAttendanceRecord {
  const status = record.stateValues.find((value) => value.fieldId === statusFieldId);
  const remoteStatus = record.conflictRemoteStateValues?.find((value) => value.fieldId === statusFieldId);

  return {
    ...attendanceRepetitionMetadata(record),
    independentOperation: record.independentOperation,
    independentResolution: record.independentResolution,
    independentConflict: record.independentConflict,
    independentReviewRequired: record.independentReviewRequired,
    independentResolutionDisagreement: record.independentResolutionDisagreement,
    conflictRemoteCaptureTime: record.conflictRemoteCaptureTime,
    conflictRemoteEventOccurredAt: record.conflictRemoteEventOccurredAt,
    conflictRemoteContextValues: record.conflictRemoteExtraValues && Object.fromEntries(Object.entries(record.conflictRemoteExtraValues).map(([fieldId,value])=>[fieldId,readAttendanceContextValue(contextFields?.find(field=>field.id===fieldId),value)??null])),
    conflictRemoteObservation: readObservation(record.conflictRemoteExtraValues,observationFieldId),
    conflictIdentity: record.conflictIdentity,
    attempts: record.attempts,
    conflictRemoteStatusLabel: remoteStatus?.label ?? null,
    conflictRemoteStatusOptionId: remoteStatus?.optionId ?? null,
    conflictRemoteUpdatedAt: record.conflictRemoteUpdatedAt,
    date: record.date ?? "",
    expectedUpdatedAt: record.expectedUpdatedAt,
    localRecordId: record.localRecordId,
    observation: readObservation(record.extraValues, observationFieldId),
    ...workflowWriteMetadata(record),
    contextValues: record.extraValues && Object.fromEntries(Object.entries(record.extraValues).map(([fieldId, value]) => [fieldId, readAttendanceContextValue(contextFields?.find(field => field.id === fieldId), value) ?? null])),
    person: record.subject,
    statusLabel: status?.label ?? null,
    statusOptionId: status?.optionId ?? null,
    syncErrorCode: record.syncErrorCode,
    syncErrorMessage: record.syncErrorMessage,
    syncStatus: record.syncStatus,
    updatedAt: record.updatedAt,
  };
}

function readObservation(extraValues: Record<string, EntityRecordValue> | undefined, observationFieldId?: string) {
  if (!extraValues || !observationFieldId) {
    return null;
  }

  const value = extraValues[observationFieldId];
  return typeof value === "string" ? value : null;
}

function readContextValues(extraValues: Record<string, EntityRecordValue> | undefined, observationFieldId?: string, fields?: AttendanceContextField[]) {
  if (!extraValues) {
    return undefined;
  }

  const contextValues = Object.fromEntries(Object.entries(extraValues)
    .filter(([fieldId]) => fieldId !== observationFieldId)
    .filter(([, value]) =>
      value === null ||
      typeof value === "string" ||
      Array.isArray(value) ||
      (Boolean(value) && typeof value === "object" && !Array.isArray(value) && ("optionId" in value || "id" in value)),
    ).map(([fieldId, value]) => [fieldId, readAttendanceContextValue(fields?.find(field => field.id === fieldId), value)])) as AttendanceContextValues;

  return Object.keys(contextValues).length > 0 ? contextValues : undefined;
}

/** Shared definition projection; this does not run preparation or certify coverage. */
export function attendancePreparedDefinition(appView: AppView, attendanceConfig: AttendanceWorkflowConfig, response: AttendanceResponse): Extract<PreparedAppViewDefinition, {kind: "state-update"}> {
  return {
            appView,
            dateFieldId: attendanceConfig.dateFieldId,
            extraFields: (response.contextFields ?? []).map((field) => field.type === "RELATION" ? ({
              ...field, active: true, key: field.key ?? field.id,
            }) : ({
              active: true,
              id: field.id,
              key: field.key ?? field.id,
              name: field.name,
              options: field.options.map((option) => ({
                active: true,
                id: option.optionId,
                label: option.label,
                order: option.order ?? 0,
                value: option.value ?? option.optionId,
              })),
              required: field.required,
              type: "SELECT" as const,
            })),
            historyMode: attendanceHistoryMode(attendanceConfig),
            kind: "state-update",
            workflowWriteContract: response.workflowWriteContract,
            captureTime:response.captureTime,
            operationalDayContract:response.operationalDayContract,
            ...(response.codeSearchField ? { codeSearchField: response.codeSearchField } : {}),
            ...(response.searchComparison ? { searchComparison: response.searchComparison } : {}),
            ...(response.subjectPresentation ? {subjectPresentation:response.subjectPresentation}:{}),
            sourceEntityTypeId: response.sourceEntityType.id,
            stateFields: attendanceStateFields(response.statuses, attendanceConfig, response.stateFields?.find((field) => field.fieldId === attendanceConfig.statusFieldId)),
            subjectFieldId: attendanceConfig.personFieldId,
            targetEntityTypeId: response.targetEntityType.id,
            uniqueness: "subject-date",
          };
}
