import { readAttendancePresentationBatch } from "./attendance-presentation-work";
import { filterAttendanceDayGroups } from "./attendance-day-search";
import { AttendanceDaySearchControl } from "./attendance-day-search-control";
import type { WorkflowSearchComparison } from "../../../lib/search-comparison";
import { revisionCanonical } from "../../../lib/revision-receipts";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { FormAction } from "../../../components/form-actions";
import { SubjectIdentity } from "../../../components/subject-identity";
import { subjectPresentationDiagnostic, subjectPresentationView } from "../../../lib/subject-presentation-display";
import type { SubjectPresentationDefinition } from "../../../lib/subject-presentation";
import { actionSurface } from "../../../theme/operational-presentation";
import { recordAttendanceLocalRead } from "./attendance-local-read-trace";
import { ReadFieldList } from "../../../components/read-field-list";
import type { AttendanceContextField } from "../../../lib/opco-api";
import { colors as p } from "../../../theme/paint";
import { distinctAttendancePresentations, groupAttendancePresentations, loadAttendanceRecordPresentation, readAttendancePresentedSubjects, type AttendancePresentationScope,
  type AttendanceReadRecord, type AttendanceRecordPresentation, type AttendancePresentationStore } from "./attendance-record-presentation";

/** Exact IDs, no shortening or position-derived labels. Selection/copy never constructs a command. */
export async function copyAttendanceReference(id: string) {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(id);
    return;
  }
  if (typeof document === "undefined") throw Error("Selecciona el ID completo para copiarlo.");
  const input = document.createElement("textarea");
  input.value = id; input.readOnly = true; input.style.position = "fixed"; input.style.opacity = "0";
  const focused = document.activeElement;
  document.body.appendChild(input);
  try {
    input.select();
    if (!document.execCommand("copy")) throw Error("Selecciona el ID completo para copiarlo.");
  } finally {
    input.remove();
    if (focused instanceof HTMLElement) focused.focus();
  }
}

export type AttendanceGroupRead = { records: AttendanceReadRecord[]; complete: boolean; isCurrent?: () => boolean };
export function AttendanceRecordList({ records, fields, statuses = [], scope, store, selectedRecordId, onEdit,
  grouped = false, compact = false, daySearch = false, searchComparison, totalCount, onLoadGroup, subjectConfig, subjectDefinition, onReadError, onPresentationDiagnostic, isCurrent }: {
  records: AttendanceReadRecord[]; fields: AttendanceContextField[]; statuses?: {optionId: string; label: string}[];
  scope: AttendancePresentationScope | null; store: AttendancePresentationStore;
  selectedRecordId?: string; onEdit?(record: AttendanceReadRecord): void;
  grouped?: boolean; compact?: boolean; totalCount?: number; daySearch?: boolean; searchComparison?: WorkflowSearchComparison;
  onLoadGroup?(subjectId: string): Promise<AttendanceGroupRead | null>;
  subjectConfig?: unknown; subjectDefinition?: SubjectPresentationDefinition;
  onReadError?(message: string): void;
  onPresentationDiagnostic?(message: string | null): void;
  isCurrent?(): boolean;
}) {
  // Local and remote metadata may serialize the same properties in a different order.
  // Compare every value canonically; actual scope/definition changes still retire rows.
  const key = revisionCanonical([scope, records, fields, statuses, subjectConfig, subjectDefinition]);
  const searchScope = revisionCanonical([scope, subjectConfig, subjectDefinition]);
  const [search, setSearch] = useState({ scope: searchScope, current: isCurrent, text: "" });
  const searchCurrent = search.scope === searchScope && search.current === isCurrent;
  if (!searchCurrent) setSearch({ scope: searchScope, current: isCurrent, text: "" });
  const query = searchCurrent ? search.text : "";
  const presentationScope = revisionCanonical([scope, fields, statuses, subjectConfig, subjectDefinition]);
  // Canonicalization compares values; it must not rewrite signed/fingerprinted metadata.
  // Publish the original snapshot only after commit, before the passive read effect.
  const serializedInput = JSON.stringify([scope, records, fields, statuses, subjectConfig, subjectDefinition]);
  const readInput = useRef(serializedInput);
  useLayoutEffect(() => { readInput.current = serializedInput; }, [serializedInput]);
  const [state, setState] = useState<{ key: string; presentationScope: string; rows: AttendanceRecordPresentation[]; isCurrent?: () => boolean; error?: string }>();
  useEffect(() => {
    let active = true;
    const [capturedScope, capturedRecords, capturedFields, capturedStatuses, capturedConfig, capturedDefinition] = JSON.parse(readInput.current) as [typeof scope, typeof records, typeof fields, typeof statuses, typeof subjectConfig, typeof subjectDefinition];
    if (!capturedScope) return;
    let batch: Awaited<ReturnType<NonNullable<typeof store.getCachedRecordBatch>>> | null = null;
    const cacheReads = new Map<string, ReturnType<typeof store.getCachedRecord>>();
    const dailyReads = new Map<string, ReturnType<typeof store.getAttendanceDailyRecords>>();
    const reader: AttendancePresentationStore = {
      getCachedRecord: query => {
        if (batch && query.ownerKey === capturedScope.ownerKey && query.contractId === capturedScope.contractId && query.entityTypeId === capturedScope.targetEntityTypeId) {
          if (query.appViewId === capturedScope.appViewId && query.date === capturedScope.date && batch.scoped.has(query.recordId)) return Promise.resolve(batch.scoped.get(query.recordId)!);
          if (!query.appViewId && batch.physical.has(query.recordId)) return Promise.resolve(batch.physical.get(query.recordId)!);
        }
        const key = JSON.stringify(query); if (!cacheReads.has(key)) cacheReads.set(key, store.getCachedRecord(query)); return cacheReads.get(key)!; },
      getAttendanceDailyRecords: query => { const key = JSON.stringify(query); if (!dailyReads.has(key)) dailyReads.set(key, store.getAttendanceDailyRecords(query)); return dailyReads.get(key)!; },
    };
    void (async () => {
      if (store.getCachedRecordBatch) batch = await store.getCachedRecordBatch({ownerKey: capturedScope.ownerKey, contractId: capturedScope.contractId,
        entityTypeId: capturedScope.targetEntityTypeId, appViewId: capturedScope.appViewId, date: capturedScope.date, recordIds: capturedRecords.map(record => record.recordId)});
      if (!active || isCurrent?.() === false) return null;
      return readAttendancePresentedSubjects(store, capturedScope, capturedRecords.map(record => record.person), capturedConfig ?? undefined, capturedDefinition);
    })()
      .then(people => people && readAttendancePresentationBatch(capturedRecords, (record, index) => loadAttendanceRecordPresentation(reader, capturedScope,
        {...record, person: people[index]}, capturedFields, capturedStatuses), () => active && isCurrent?.() !== false))
      .then(rows => { if (rows && active && isCurrent?.() !== false) {
        const distinct = distinctAttendancePresentations(rows);
        recordAttendanceLocalRead(capturedScope, grouped ? "grouped-list/presented" : "person-list/presented", distinct.flatMap(row => [row.record.recordId, row.reference, ...(row.serverId ? [row.serverId] : [])]), true, distinct.length);
        setState({ key, presentationScope, rows: distinct, isCurrent });
        onPresentationDiagnostic?.(subjectPresentationDiagnostic(distinct.map(row=>row.record.person),capturedConfig??undefined,capturedDefinition));
      } })
      .catch(() => { if (active && isCurrent?.() !== false) {
        const error = "No pudimos leer las referencias y etiquetas locales. Los cambios siguen guardados; consulta Revisar cambio para leer su identidad exacta.";
        setState(previous => previous?.presentationScope === presentationScope && previous.isCurrent?.() !== false
          ? { ...previous, error } : { key, presentationScope, rows: [], isCurrent, error });
        onReadError?.(error);
      } });
    return () => { active = false; };
  }, [key, presentationScope, store, grouped, onReadError, onPresentationDiagnostic, isCurrent]);
  // A new presentation read is not a new query. Retain compatible rows and their
  // keyed groups, but never data from a retired scope/session/definition.
  const compatible = state?.presentationScope === presentationScope && state.isCurrent?.() !== false ? state : undefined;
  const incomingIds = new Set(records.map(record => record.recordId));
  const current = compatible ? { ...compatible, rows: compatible.rows.filter(row =>
    [row.record.recordId, row.reference, row.serverId].some(id => id && incomingIds.has(id))) } : undefined;
  if (records.length === 0 && !daySearch) return null;
  const rowProps = (row: AttendanceRecordPresentation) => ({ row, compact,
    selected: Boolean(selectedRecordId && [row.record.recordId, row.reference, row.serverId].includes(selectedRecordId)),
    onEdit: onEdit ? () => onEdit(row.record) : undefined });
  const groups = groupAttendancePresentations(current?.rows ?? []);
  const visibleGroups = daySearch ? filterAttendanceDayGroups(groups, query, { subjectConfig, subjectDefinition,
    comparison: searchComparison, sourceEntityTypeId: scope?.sourceEntityTypeId }) : groups;
  const complete = totalCount !== undefined && current?.rows.length === totalCount;
  return <View style={s.list}>
    {daySearch ? <AttendanceDaySearchControl value={query} onChange={text => { if (isCurrent?.() !== false) setSearch({ scope: searchScope, current: isCurrent, text }); }}
      people={visibleGroups.length} records={visibleGroups.reduce((count, group) => count + group.rows.length, 0)}
      partialPresentation={subjectConfig !== undefined && groups.some(group => !subjectPresentationView(group.subject, subjectConfig, subjectDefinition).complete)}
      complete={complete || records.length === 0 && totalCount === 0} ready={Boolean(current) || records.length === 0 && totalCount === 0} /> : null}
    {!current ? <Text accessibilityLiveRegion="polite" style={s.hint}>Leyendo registros…</Text> : null}
    {current?.error && !onReadError ? <Text accessibilityRole="alert" style={s.hint}>{current.error}</Text> : null}
    {grouped ? visibleGroups.map(group => <AttendanceRecordGroup
      key={revisionCanonical([scope, group.subject.id])} group={group} complete={current?.rows.length === totalCount}
      fields={fields} statuses={statuses} scope={scope} store={store} rowProps={rowProps}
      onLoad={onLoadGroup} subjectConfig={subjectConfig} subjectDefinition={subjectDefinition} onReadError={onReadError} isCurrent={isCurrent} />)
      : current?.rows.map(row => <AttendanceRecordRow key={JSON.stringify([row.referenceKind, row.reference])} {...rowProps(row)} />)}
  </View>;
}

export function AttendanceRecordGroup({ group, complete, fields, statuses, scope, store, rowProps, onLoad, subjectConfig, subjectDefinition, onReadError, isCurrent }: {
  group: ReturnType<typeof groupAttendancePresentations>[number]; complete: boolean;
  fields: AttendanceContextField[]; statuses: {optionId: string; label: string}[];
  scope: AttendancePresentationScope | null; store: AttendancePresentationStore;
  rowProps(row: AttendanceRecordPresentation): Parameters<typeof AttendanceRecordRow>[0];
  onLoad?(subjectId: string): Promise<AttendanceGroupRead | null>;
  subjectConfig?: unknown; subjectDefinition?: SubjectPresentationDefinition;
  onReadError?(message: string): void;
  isCurrent?(): boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const dataKey = revisionCanonical(group.rows);
  const generation = useRef(0);
  const [read, setRead] = useState<{key: string; rows?: AttendanceRecordPresentation[]; complete?: boolean; loading?: boolean; error?: string}>();
  useEffect(() => () => { generation.current += 1; }, [dataKey]);
  const current = read?.key === dataKey ? read : undefined;
  const rows = current?.rows ?? group.rows;
  const exact = current?.complete ?? complete;
  const single = exact && rows.length === 1 ? rowProps(rows[0]) : undefined;
  const subjectLabel = subjectPresentationView(group.subject, subjectConfig, subjectDefinition).title;
  const syncLabels = [...new Set(rows.flatMap(row => row.syncLabel ? [row.syncLabel] : []))];
  async function toggle() {
    setExpanded(!expanded);
    if (expanded || !onLoad || !scope || current?.loading) return;
    const request = ++generation.current;
    setRead({key: dataKey, loading: true});
    let readIsCurrent = () => isCurrent?.() !== false;
    const cancel = () => { if (request === generation.current && isCurrent?.() !== false) setRead({key: dataKey}); };
    try {
      const result = await onLoad(group.subject.id);
      if (!result) { cancel(); return; }
      readIsCurrent = () => isCurrent?.() !== false && result.isCurrent?.() !== false;
      if (request !== generation.current || !readIsCurrent()) { cancel(); return; }
      const loaded = await Promise.all(result.records.map(record => loadAttendanceRecordPresentation(store, scope, record, fields, statuses)));
      if (request === generation.current && readIsCurrent()) {
        const rows = distinctAttendancePresentations(result.complete ? loaded : [...group.rows, ...loaded]);
        if (scope) recordAttendanceLocalRead({ ...scope, subjectRecordId: group.subject.id }, "group/presented-detail",
          rows.flatMap(row => [row.record.recordId, row.reference, ...(row.serverId ? [row.serverId] : [])]), true, rows.length);
        setRead({key: dataKey, rows, complete: result.complete});
      } else cancel();
    } catch (error) {
      if (request === generation.current && readIsCurrent()) {
        const message = error instanceof Error ? error.message : "No pudimos actualizar el detalle. Se conservan los registros disponibles.";
        setRead({key: dataKey, error: message});
        onReadError?.(message);
      }
    }
  }
  return <View style={s.group} testID="attendance-record-group">
    <View style={s.heading}>
      <Pressable accessibilityRole="button" accessibilityState={{expanded, busy: current?.loading}}
        aria-expanded={expanded}
        accessibilityLabel={`${expanded ? "Ocultar" : "Consultar"} registros de ${subjectLabel} · ${rows.length}${exact ? "" : " disponibles"}`}
        onPress={() => void toggle()} style={interaction => [s.disclosure, actionSurface(false, interaction, false)]}>
        <View style={s.subject}>
          <SubjectIdentity subject={group.subject} config={subjectConfig} definition={subjectDefinition} titleStyle={s.title}
            titleSuffix={` · ${rows.length}${exact ? "" : " disponibles"}`} showIssue={false} />
          {single?.selected ? <Text style={s.selectedLabel}>Editando este registro</Text> : null}
          {syncLabels.length ? <Text style={s.hint}>{syncLabels.join(" · ")}</Text> : null}
        </View>
        {expanded ? <ChevronUp size={18} color={p.textSecondary} /> : <ChevronDown size={18} color={p.textSecondary} />}
      </Pressable>
      {single?.onEdit ? <AttendanceEditAction reference={single.row.reference} onEdit={single.onEdit} /> : null}
    </View>
    {expanded ? <View style={s.list}>
      {current?.loading ? <Text accessibilityLiveRegion="polite" style={s.hint}>Actualizando detalle…</Text> : null}
      {current?.error && !onReadError ? <Text accessibilityRole="alert" style={s.hint}>{current.error}</Text> : null}
      {!exact ? <Text style={s.hint}>Se muestran los registros disponibles en esta lectura; la cobertura del día puede ser parcial.</Text> : null}
      {rows.map(row => <AttendanceRecordRow key={JSON.stringify([row.referenceKind, row.reference])} {...rowProps(row)}
        onEdit={single?.onEdit ? undefined : rowProps(row).onEdit} compact subtleAction />)}
    </View> : null}
  </View>;
}

function AttendanceEditAction({ reference, onEdit }: { reference: string; onEdit(): void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={`Editar registro ${reference}`}
    onPress={event => { event.stopPropagation(); onEdit(); }}
    style={interaction => [s.editAction, actionSurface(false, interaction, false)]}>
    <Text style={s.link}>Editar</Text>
  </Pressable>;
}

export function AttendanceRecordRow({ row, selected = false, onEdit, compact = false, subtleAction = false }: {
  row: AttendanceRecordPresentation; selected?: boolean; onEdit?(): void; compact?: boolean; subtleAction?: boolean;
}) {
  const [feedback, setFeedback] = useState<string>();
  const [technical, setTechnical] = useState(false);
  const copy = async (id: string) => {
    try { await copyAttendanceReference(id); setFeedback("ID completo copiado."); }
    catch { setFeedback("No se pudo copiar automáticamente. Selecciona el ID completo para copiarlo."); }
  };
  return <View style={[s.row, selected && s.selected]} testID="attendance-record-row">
    <View style={s.heading}>
      <View style={s.subject}>
        <Text style={s.title}>{compact ? `${row.fields[0].label}: ${row.fields[0].values.map(v => v.text).join(", ")}` : row.record.person.displayName}</Text>
        {selected ? <Text style={s.selectedLabel}>Editando este registro</Text> : null}
        {row.syncLabel ? <Text style={s.hint}>{row.syncLabel}</Text> : null}
      </View>
      {onEdit ? subtleAction ? <AttendanceEditAction reference={row.reference} onEdit={onEdit} />
        : <FormAction label="Editar" accessibilityLabel={`Editar registro ${row.reference}`} onPress={onEdit} /> : null}
    </View>
    <ReadFieldList compact fields={compact ? row.fields.slice(1) : row.fields} />
    {subtleAction && typeof row.record.observation === "string" && row.record.observation.trim() ? <Text selectable style={s.observation}>{row.record.observation}</Text> : null}
    {row.capture ? <Text selectable style={s.timeText}>{row.capture.compact === "Hora de captura no disponible" ? row.capture.compact : `Hora de captura: ${row.capture.compact}`}</Text> : <View style={s.times}>
      {row.timestamps.map(t => <View key={t.label} style={s.time}><Text style={s.label}>{t.label}</Text><Text selectable style={s.timeText}>{t.text}</Text></View>)}
    </View>}
    <Pressable accessibilityRole="button" accessibilityState={{expanded: technical}}
      accessibilityLabel={`Detalle técnico de registro ${row.reference}`} onPress={() => setTechnical(!technical)}
      style={interaction => [s.technicalToggle, actionSurface(false, interaction, false)]}>
      <Text style={s.hint}>{technical ? "Ocultar detalle técnico" : "Detalle técnico"}</Text>
    </Pressable>
    {technical ? <View style={s.identification}>
    {row.capture ? <><Text style={s.label}>Detalle de captura</Text><Text selectable style={s.timeText}>{row.capture.detail}</Text>{row.timestamps.map(t=><View key={t.label}><Text style={s.label}>{t.label}</Text><Text selectable style={s.timeText}>{t.text}</Text></View>)}</>:null}
    <Text style={s.label}>{row.referenceKind === "local" ? "Referencia local fija" : row.referenceKind === "server" ? "Referencia del servidor" : "Referencia del registro"}</Text>
    <Text selectable style={s.reference} accessibilityLabel={`Referencia completa: ${row.reference}`}>{row.reference}</Text>
    <View style={s.actions}>
      <FormAction variant="secondary" label="Copiar referencia" accessibilityLabel={`Copiar referencia completa ${row.reference}`} onPress={() => void copy(row.reference)} />
    </View>
    {row.serverId && row.serverId !== row.reference ? <View style={s.server}>
      <Text style={s.label}>ID completo en servidor</Text><Text selectable style={s.reference}>{row.serverId}</Text>
      <FormAction variant="secondary" label="Copiar ID servidor" accessibilityLabel={`Copiar ID servidor ${row.serverId}`} onPress={() => void copy(row.serverId!)} />
    </View> : null}
    {feedback ? <Text accessibilityLiveRegion="polite" style={s.hint}>{feedback}</Text> : null}
    </View> : null}
  </View>;
}

const s = StyleSheet.create({
  list: { gap: 8, minWidth: 0 },
  group: { gap: 4, paddingVertical: 6, borderBottomWidth: 1, borderColor: p.border, minWidth: 0 },
  disclosure: { flex: 1, minWidth: 0, minHeight: 44, paddingVertical: 6, flexDirection: "row", alignItems: "center", gap: 8 },
  editAction: { minHeight: 44, minWidth: 52, paddingHorizontal: 8, paddingVertical: 8, justifyContent: "center", alignItems: "center", borderRadius: 4 },
  link: { color: p.primary, fontSize: 14, fontWeight: "600" },
  technicalToggle: { minHeight: 44, alignSelf: "flex-start", paddingVertical: 8, paddingHorizontal: 8, justifyContent: "center", borderRadius: 8 },
  row: { gap: 8, paddingVertical: 14, borderBottomWidth: 1, borderColor: p.border, minWidth: 0 },
  selected: { borderLeftWidth: 3, borderLeftColor: p.primary, paddingLeft: 12 },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: 12, minWidth: 0 },
  subject: { flex: 1, gap: 4, minWidth: 0 },
  identification: { gap: 6, borderTopWidth: 1, borderTopColor: p.border, paddingTop: 8, minWidth: 0 },
  selectedLabel: { color: p.primary, fontSize: 14, fontWeight: "700" },
  title: { color: p.text, fontSize: 16, fontWeight: "700" },
  label: { color: p.textSecondary, fontSize: 12, lineHeight: 18, fontWeight: "700" },
  reference: { color: p.textSecondary, fontSize: 12, lineHeight: 18, flexShrink: 1, minWidth: 0 },
  hint: { color: p.textSecondary, fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, minWidth: 0 },
  server: { alignItems: "flex-start", gap: 4, minWidth: 0 },
  times: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  time: { flexBasis: 220, flexGrow: 1, gap: 2, minWidth: 0 },
  timeText: { color: p.textSecondary, fontSize: 12, lineHeight: 18 },
  observation: { color: p.text, fontSize: 14, lineHeight: 20, minWidth: 0 },
});
