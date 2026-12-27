import { stateUpdateScheduleMetadata } from "../../../lib/state-update-schedule";
import { decimalPlaces, decimalFractionLength, formatConfiguredDecimal } from "../../../lib/decimal-precision";
import { resolveStateUpdateSelectExtra, type StateUpdateExtraValuesFormat } from "../../../lib/state-update-extras";
import {
  EntityField,
  EntityFieldType,
  EntityRecordValue,
  StateUpdateBatchResult,
  StateUpdateCurrentFieldValue,
  StateUpdateEntry,
  StateUpdateField,
  StateUpdateLatestItem,
  StateUpdateOption,
  StateUpdateResponse,
} from "@/lib/opco-api";
import type { CachedStateUpdateRecord } from "@/lib/state-update-offline";

export const STATE_UPDATE_SEARCH_DEBOUNCE_MS = 300;

export type StateUpdateFormValues = Record<string, string | boolean>;

export type StateUpdateLatestRow = {
  fieldId: string;
  label: string;
  value: string;
};

export type StateUpdateOfflineHistoryState = "absent" | "complete" | "partial" | null;

export function isStateUpdateVisualRequestCurrent(activeRequestId: number, requestId: number | undefined) {
  return requestId === undefined || activeRequestId === requestId;
}

export function mergeStateUpdateResponseWithLocalConflicts(
  response: StateUpdateResponse,
  conflicts: CachedStateUpdateRecord[],
): StateUpdateResponse {
  if (conflicts.length === 0) {
    return response;
  }

  const conflictsBySubject = new Map(conflicts.map((record) => [record.subject.id, record]));
  const localLatest = conflicts.map(stateUpdateConflictLatestItem);
  const remoteLatest = (response.latest ?? []).filter((item) => !conflicts.some((record) =>
    stateUpdateConflictReplacesLatest(response, record, item)));

  return {
    ...response,
    items: response.items.map((item) => {
      const local = conflictsBySubject.get(item.subject.id);

      if (!local) {
        return item;
      }

      return {
        ...item,
        current: {
          ...stateUpdateScheduleMetadata(local),
          extraValues: local.extraValues,
          extraValuesFormat: local.extraValuesFormat,
          recordId: local.localRecordId,
          stateValues: local.stateValues,
          updatedAt: local.updatedAt ?? item.current?.updatedAt ?? "",
        },
      };
    }),
    latest: mergeStateUpdateLatestUpdates(localLatest, remoteLatest),
    summary: {
      ...response.summary,
      conflictCount: conflicts.length,
    },
  };
}

function stateUpdateConflictReplacesLatest(
  response: StateUpdateResponse,
  conflict: CachedStateUpdateRecord,
  item: StateUpdateLatestItem,
) {
  if (response.uniqueness === "none" || item.subject.id !== conflict.subject.id) {
    return false;
  }

  if (response.uniqueness === "subject-date") {
    return (item.date ?? response.date ?? null)?.slice(0, 10) === (conflict.date ?? response.date ?? null)?.slice(0, 10);
  }

  return true;
}

export function stateUpdateConflictLatestItem(record: CachedStateUpdateRecord): StateUpdateLatestItem {
  return {
    ...stateUpdateScheduleMetadata(record),
    date: record.date ?? null,
    extraValues: record.extraValues,
    extraValuesFormat: record.extraValuesFormat,
    recordId: record.localRecordId,
    stateValues: record.stateValues,
    subject: record.subject,
    updatedAt: record.updatedAt ?? record.conflictRemoteUpdatedAt ?? "",
  };
}

export function resolveStateUpdateOfflineHistoryState({
  cachedRecordCount,
  storedCoverage,
}: {
  cachedRecordCount: number;
  storedCoverage?: Exclude<StateUpdateOfflineHistoryState, "absent" | null> | null;
}): Exclude<StateUpdateOfflineHistoryState, null> {
  return storedCoverage ?? (cachedRecordCount > 0 ? "partial" : "absent");
}

export function stateUpdateOfflineHistoryMessage({
  coverage,
  hasItems,
  readFailed,
}: {
  coverage: StateUpdateOfflineHistoryState;
  hasItems: boolean;
  readFailed: boolean;
}) {
  if (readFailed) return null;
  if (coverage === "absent") return "Información no disponible sin conexión.";
  if (coverage === "partial") return "Cobertura offline parcial. Se muestran las actualizaciones preparadas.";
  if (coverage === "complete" && !hasItems) return "Sin actualizaciones";

  return null;
}

export function formatLocalDateInput(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export function shiftLocalDate(value: string, amount: number) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);

  date.setDate(date.getDate() + amount);

  return formatLocalDateInput(date);
}

export function normalizeStateUpdateSearch(value: string) {
  return value.trim();
}

export function shouldSearchStateUpdateSubjects(value: string) {
  return normalizeStateUpdateSearch(value).length > 0;
}

export function defaultStateValues(fields: StateUpdateField[]) {
  return fields.reduce<StateUpdateFormValues>((values, field) => {
    values[field.fieldId] = stateFieldType(field) === "BOOLEAN" ? false : field.defaultOptionId ?? "";

    return values;
  }, {});
}

export function buildEffectiveStateSnapshot({
  currentStateValues,
  fields,
  formValues,
}: {
  currentStateValues?: StateUpdateCurrentFieldValue[];
  fields: StateUpdateField[];
  formValues: StateUpdateFormValues;
}) {
  const currentValues = currentStateValues ?? [];
  const stateValues: StateUpdateEntry["stateValues"] = [];
  let hasChanges = false;
  let error: string | null = null;

  for (const field of fields) {
    const snapshot = buildEffectiveFieldSnapshot({
      currentValue: currentStateValue(currentValues, field.fieldId),
      field,
      formValue: formValues[field.fieldId],
      applyDefault: currentStateValues === undefined,
    });

    if (snapshot.error) {
      error = snapshot.error;
      break;
    }

    if (snapshot.value) {
      stateValues.push(snapshot.value);
    }

    hasChanges = hasChanges || snapshot.hasChanges;
  }

  return { error, hasChanges, stateValues };
}

export function stateFieldValidationErrors(input: Parameters<typeof buildEffectiveStateSnapshot>[0]) {
  return Object.fromEntries(input.fields.flatMap(field => {
    const result = buildEffectiveStateSnapshot({ ...input, fields: [field] });
    return result.error ? [[field.fieldId, result.error]] : [];
  }));
}

export function stateFieldOptionLabel(field: StateUpdateField, optionId: string | null | undefined) {
  if (!optionId) {
    return null;
  }

  return field.options.find((option) => option.optionId === optionId)?.label ?? null;
}

export function activeStateOptions(field: StateUpdateField): StateUpdateOption[] {
  return [...field.options]
    .filter((option) => option.active !== false)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
}

export function currentStateValue(values: StateUpdateCurrentFieldValue[], fieldId: string) {
  return values.find((value) => value.fieldId === fieldId) ?? null;
}

function normalizeOptionId(value: string | null | undefined) {
  const normalized = value?.trim();

  return normalized ? normalized : null;
}

function validStateFieldOption(field: StateUpdateField, optionId: string | null | undefined) {
  if (!optionId) {
    return null;
  }

  return field.options.find((option) => option.optionId === optionId && option.active !== false) ?? null;
}

function buildEffectiveFieldSnapshot({
  currentValue,
  field,
  formValue,
  applyDefault,
}: {
  currentValue: StateUpdateCurrentFieldValue | null;
  field: StateUpdateField;
  formValue: string | boolean | undefined;
  applyDefault: boolean;
}) {
  if (stateFieldType(field) === "SELECT") {
    const formOptionId = normalizeOptionId(typeof formValue === "string" ? formValue : undefined);
    const currentOptionId = normalizeOptionId(currentValue?.optionId);
    const defaultOptionId = applyDefault && formValue === undefined ? validStateFieldOption(field, field.defaultOptionId)?.optionId ?? null : null;
    const effectiveOptionId = formOptionId ?? currentOptionId ?? defaultOptionId;

    if (!effectiveOptionId) {
      return missingStateFieldSnapshot(field);
    }

    if (!validStateFieldOption(field, effectiveOptionId)) {
      return { error: `${field.label} tiene una opcion no valida.`, hasChanges: false, value: null };
    }

    return {
      error: null,
      hasChanges: effectiveOptionId !== currentOptionId,
      value: { fieldId: field.fieldId, optionId: effectiveOptionId },
    };
  }

  const formStateValue = normalizeScalarStateValue(field, formValue);
  const currentState = normalizeCurrentScalarStateValue(field, currentValue);
  const effectiveValue = formStateValue.hasValue ? formStateValue.value : currentState.value;

  if (formStateValue.error) {
    return { error: formStateValue.error, hasChanges: false, value: null };
  }

  if (!hasNonEmptyScalarValue(field, effectiveValue)) {
    return missingStateFieldSnapshot(field);
  }

  return {
    error: null,
    hasChanges: !stateScalarValuesEqual(field, currentState.value, effectiveValue),
    value: {
      fieldId: field.fieldId,
      optionId: null,
      value: effectiveValue,
    },
  };
}

function missingStateFieldSnapshot(field: StateUpdateField) {
  if (field.required) {
    return { error: `${field.label} es obligatorio.`, hasChanges: false, value: null };
  }

  return { error: null, hasChanges: false, value: null };
}

function normalizeScalarStateValue(field: StateUpdateField, value: string | boolean | undefined) {
  if (stateFieldType(field) === "BOOLEAN") {
    return { error: null, hasValue: typeof value === "boolean", value: value === true };
  }

  const textValue = typeof value === "string" ? value.trim() : "";

  if (!textValue) {
    return { error: null, hasValue: false, value: null };
  }

  if (stateFieldType(field) === "INTEGER") {
    if (!/^-?\d+$/.test(textValue)) {
      return { error: `${field.label} debe ser un entero valido.`, hasValue: false, value: null };
    }

    return { error: null, hasValue: true, value: Number.parseInt(textValue, 10) };
  }

  if (stateFieldType(field) === "DECIMAL" || stateFieldType(field) === "MONEY") {
    if (!/^-?\d+(\.\d+)?$/.test(textValue)) {
      return { error: `${field.label} debe ser un decimal valido.`, hasValue: false, value: null };
    }

    const places = stateFieldType(field) === "DECIMAL" ? decimalPlaces(field.config) : undefined;
    if (places !== undefined && decimalFractionLength(textValue)! > places) return { error: `${field.label}: máximo ${places} decimales; sin redondeo.`, hasValue: false, value: null };
    return { error: null, hasValue: true, value: places === undefined ? Number.parseFloat(textValue) : textValue };
  }

  if (stateFieldType(field) === "DATE" && !isValidStateDateValue(textValue)) {
    return { error: `${field.label} debe ser una fecha valida.`, hasValue: false, value: null };
  }

  return { error: null, hasValue: true, value: textValue };
}

function normalizeCurrentScalarStateValue(field: StateUpdateField, currentValue: StateUpdateCurrentFieldValue | null) {
  if (!currentValue || currentValue.value === undefined) {
    return { value: null };
  }

  if (stateFieldType(field) === "DATE" && typeof currentValue.value === "string") {
    return { value: currentValue.value.slice(0, 10) };
  }

  return { value: currentValue.value };
}

function hasNonEmptyScalarValue(field: StateUpdateField, value: unknown) {
  if (stateFieldType(field) === "BOOLEAN") {
    return typeof value === "boolean";
  }

  if (value === null || value === undefined) {
    return false;
  }

  return typeof value !== "string" || value.trim().length > 0;
}

function stateScalarValuesEqual(field: StateUpdateField, currentValue: unknown, requestedValue: unknown) {
  return JSON.stringify(normalizeComparableStateScalar(field, currentValue)) ===
    JSON.stringify(normalizeComparableStateScalar(field, requestedValue));
}

function normalizeComparableStateScalar(field: StateUpdateField, value: unknown) {
  if (stateFieldType(field) === "DATE" && typeof value === "string") {
    return value.slice(0, 10);
  }

  return value;
}

export function formValueFromStateValue(field: StateUpdateField, value: StateUpdateCurrentFieldValue | null | undefined) {
  if (stateFieldType(field) === "SELECT") {
    return value?.optionId ?? "";
  }

  if (stateFieldType(field) === "BOOLEAN") {
    return value?.value === true;
  }

  if (stateFieldType(field) === "DATE" && typeof value?.value === "string") {
    return value.value.slice(0, 10);
  }

  return value?.value === null || value?.value === undefined ? "" : String(value.value);
}

export function formatStateValueLabel(field: StateUpdateField, value: StateUpdateCurrentFieldValue | null | undefined) {
  if (!value) {
    return null;
  }

  if (stateFieldType(field) === "SELECT") {
    return value.label ?? stateFieldOptionLabel(field, value.optionId);
  }

  if (stateFieldType(field) === "DATE" && typeof value.label === "string" &&
      /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value.label)) {
    return formatStateUpdateDateLikeValue(value.label, "DATE");
  }

  return value.label ?? formatStateScalarLabel(field, value.value);
}

function formatStateScalarLabel(field: StateUpdateField, value: unknown) {
  if (value === null || value === undefined || (typeof value === "string" && !value.trim())) {
    return null;
  }

  const type = stateFieldType(field);

  if (type === "BOOLEAN") {
    return value === true ? "Si" : "No";
  }

  if (type === "DECIMAL") return formatConfiguredDecimal(value, field.config);

  if (type === "DATE" || type === "DATETIME") {
    return formatStateUpdateDateLikeValue(String(value), type);
  }

  return String(value);
}

export function stateFieldType(field: StateUpdateField) {
  return field.type ?? "SELECT";
}

export function buildStateUpdateLatestRows(
  response: Pick<StateUpdateResponse, "dateField" | "dateFieldId" | "extraFields" | "stateFields"> | null,
  item: StateUpdateLatestItem,
): StateUpdateLatestRow[] {
  if (!response) {
    return [];
  }

  const rows: StateUpdateLatestRow[] = [];
  const renderedFieldIds = new Set<string>();
  const dateFieldType = resolveStateUpdateDateFieldType(response);

  for (const field of item.fields ?? []) {
    appendStateUpdateLatestRow(rows, renderedFieldIds, {
      fieldId: field.fieldId,
      label: field.label,
      value: formatStateUpdateLatestRowValue({
        dateFieldId: response.dateFieldId,
        dateFieldType,
        fieldId: field.fieldId,
        fallbackType: null,
        value: field.value,
      }),
    });
  }

  for (const field of response.stateFields) {
    appendStateUpdateLatestRow(rows, renderedFieldIds, {
      fieldId: field.fieldId,
      label: field.label,
      value: formatStateUpdateLatestRowValue({
        dateFieldId: response.dateFieldId,
        dateFieldType,
        fieldId: field.fieldId,
        fallbackType: stateFieldType(field),
        value: formatStateValueLabel(field, item.stateValues?.find((value) => value.fieldId === field.fieldId)),
      }),
    });
  }

  for (const field of response.extraFields) {
    appendStateUpdateLatestRow(rows, renderedFieldIds, {
      fieldId: field.id,
      label: field.name,
      value: formatStateUpdateLatestRowValue({
        dateFieldId: response.dateFieldId,
        dateFieldType,
        fieldId: field.id,
        fallbackType: field.type,
        value: item.extraValues && Object.hasOwn(item.extraValues, field.id) ? item.extraValues[field.id] : item.extraValues?.[field.key],
        valueField: field,
        extraValuesFormat: item.extraValuesFormat,
      }),
    });
  }

  if (response.dateField && item.date) {
    appendStateUpdateLatestRow(rows, renderedFieldIds, {
      fieldId: response.dateField.id,
      label: response.dateField.name,
      value: formatStateUpdateLatestRowValue({
        dateFieldId: response.dateFieldId,
        dateFieldType,
        fieldId: response.dateField.id,
        fallbackType: response.dateField.type,
        value: item.date,
        valueField: response.dateField,
      }),
    });
  }

  return rows;
}

function appendStateUpdateLatestRow(
  rows: StateUpdateLatestRow[],
  renderedFieldIds: Set<string>,
  row: { fieldId: string; label: string; value: string | null },
) {
  if (renderedFieldIds.has(row.fieldId) || !row.value?.trim()) {
    return;
  }

  renderedFieldIds.add(row.fieldId);
  rows.push({ fieldId: row.fieldId, label: row.label, value: row.value });
}

export function formatLatestExtraValue(field: EntityField, value: unknown, format?: StateUpdateExtraValuesFormat) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (field.type === "RELATION") {
    const values = Array.isArray(value) ? value : [value];
    return values.map(item => {
      if (item && typeof item === "object" && "displayName" in item && typeof item.displayName === "string") return item.displayName;
      const id = item && typeof item === "object" && "id" in item ? item.id : item;
      return field.options?.find(option => option.value === id)?.label ?? "Registro relacionado no disponible en esta copia";
    }).join(", ");
  }

  if (field.type === "SELECT") {
    const normalized = String(value);
    return resolveStateUpdateSelectExtra(field, value, format).label ?? normalized;
  }

  if (field.type === "MULTISELECT") {
    const values = Array.isArray(value) ? value : [value];
    const labels = values
      .map((item) => {
        const normalized = String(item);
        return resolveStateUpdateSelectExtra(field, item, format).label ?? normalized;
      })
      .filter((item) => item.trim().length > 0);

    return labels.length > 0 ? labels.join(", ") : null;
  }

  if (field.type === "DECIMAL") return formatConfiguredDecimal(value, field.config);

  if (field.type === "DATE" || field.type === "DATETIME") {
    return formatStateUpdateDateLikeValue(String(value), field.type);
  }

  if (typeof value === "boolean") {
    return value ? "Si" : "No";
  }

  if (Array.isArray(value)) {
    return value.map(item => typeof item === "object" && item && "displayName" in item ? String(item.displayName) : String(item)).join(", ");
  }

  if (typeof value === "object") {
    return "displayName" in value && typeof value.displayName === "string" ? value.displayName : JSON.stringify(value);
  }

  return String(value);
}

function formatStateUpdateLatestRowValue({
  dateFieldId,
  dateFieldType,
  fallbackType,
  fieldId,
  value,
  valueField,
  extraValuesFormat,
}: {
  dateFieldId?: string;
  dateFieldType: "DATE" | "DATETIME" | null;
  fallbackType?: EntityFieldType | string | null;
  fieldId: string;
  value: unknown;
  valueField?: EntityField;
  extraValuesFormat?: StateUpdateExtraValuesFormat;
}) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  if (dateFieldId && fieldId === dateFieldId) {
    const type = dateFieldType ?? (fallbackType === "DATETIME" ? "DATETIME" : "DATE");

    return formatStateUpdateDateLikeValue(String(value), type);
  }

  if (valueField) {
    return formatLatestExtraValue(valueField, value, extraValuesFormat);
  }

  return String(value);
}

function resolveStateUpdateDateFieldType(
  response: Pick<StateUpdateResponse, "dateField" | "dateFieldId" | "extraFields" | "stateFields">,
) {
  if (!response.dateFieldId) {
    return null;
  }

  const type = response.dateField?.type ??
    response.extraFields.find((field) => field.id === response.dateFieldId || field.key === response.dateFieldId)?.type ??
    response.stateFields.find((field) => field.fieldId === response.dateFieldId)?.type;

  return type === "DATETIME" ? "DATETIME" : type === "DATE" ? "DATE" : null;
}

function formatStateUpdateDateLikeValue(value: string, type: "DATE" | "DATETIME") {
  if (type === "DATE") {
    const dateOnly = value.slice(0, 10);
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOnly);

    return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString("es-CL", {
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function compositeContextInstruction(date: string, fields: StateUpdateField[], values: Record<string, string>) {
  const missing = [
    ...(!isValidStateDateValue(date) ? ["una fecha válida (YYYY-MM-DD)"] : []),
    ...fields.filter(field => !field.options.some(option => option.optionId === values[field.fieldId])).map(field => field.label),
  ];
  return missing.length ? `Completa ${missing.join(", ")} antes de buscar.` : "Selecciona un contexto válido antes de buscar.";
}

function isValidStateDateValue(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);

  if (!match) {
    return false;
  }

  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);
  const date = new Date(year, month - 1, day);

  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function firstBlockingStateUpdateResult(results: StateUpdateBatchResult[]) {
  return results.find((result) => result.result === "CONFLICT" || result.result === "ERROR") ?? null;
}

export function hasSuccessfulStateUpdateResult(results: StateUpdateBatchResult[]) {
  return results.some((result) => (
    result.result === "CREATED" ||
    result.result === "UNCHANGED" ||
    result.result === "UPDATED"
  ));
}

export function stateUpdateSuccessLabel(result: StateUpdateBatchResult | undefined, updateLabel: string, createLabel: string) {
  if (!result) {
    return createLabel;
  }

  if (result.result === "UNCHANGED") {
    return "El estado ya estaba registrado.";
  }

  if (result.result === "UPDATED") {
    return updateLabel;
  }

  return createLabel;
}

export function stateUpdateLatestMatchesSearch(item: StateUpdateLatestItem, search: string) {
  const normalizedSearch = normalizeStateUpdateSearch(search).toLowerCase();

  return !normalizedSearch || item.subject.displayName.toLowerCase().includes(normalizedSearch);
}

export function mergeStateUpdateLatestUpdates(
  incoming: StateUpdateLatestItem[],
  current: StateUpdateLatestItem[],
) {
  const merged: StateUpdateLatestItem[] = [];
  const seen = new Set<string>();

  for (const item of [...incoming, ...current]) {
    if (seen.has(item.recordId)) {
      continue;
    }

    seen.add(item.recordId);
    merged.push(item);
  }

  return merged;
}

export type StateUpdateConflictRow = {
  existing: string | null;
  fieldId: string;
  fieldType?: string | null;
  label: string;
  requested: string | null;
  technicalExisting?: EntityRecordValue;
  technicalRequested?: EntityRecordValue;
};

export function buildStateUpdateConflictRows(
  conflict: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>,
  stateFields: StateUpdateField[],
  extraFields: EntityField[] = [],
) {
  return [
    ...stateConflictRows(conflict, stateFields),
    ...extraConflictRows(conflict, extraFields),
  ];
}

function stateConflictRows(
  conflict: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>,
  fields: StateUpdateField[],
) {
  return fields
    .map<StateUpdateConflictRow | null>((field) => {
      const existing = conflict.existing.stateValues.find((value) => value.fieldId === field.fieldId);
      const requested = conflict.requested.stateValues.find((value) => value.fieldId === field.fieldId);
      const existingLabel = formatStateValueLabel(field, existing);
      const requestedLabel = formatStateValueLabel(field, requested);

      if (stateConflictValuesEqual(field, existing, requested)) {
        return null;
      }

      return {
        existing: existingLabel,
        fieldId: field.fieldId,
        fieldType: "STATE",
        label: field.label,
        requested: requestedLabel,
        technicalExisting: technicalStateValue(field, existing),
        technicalRequested: technicalStateValue(field, requested),
      };
    })
    .filter((row): row is StateUpdateConflictRow => Boolean(row));
}

function stateConflictValuesEqual(
  field: StateUpdateField,
  existing: StateUpdateCurrentFieldValue | undefined,
  requested: StateUpdateCurrentFieldValue | undefined,
) {
  if (stateFieldType(field) === "SELECT") {
    return (existing?.optionId ?? null) === (requested?.optionId ?? null);
  }

  return stateScalarValuesEqual(field, existing?.value, requested?.value);
}

function technicalStateValue(
  field: StateUpdateField,
  value: StateUpdateCurrentFieldValue | undefined,
): EntityRecordValue {
  if (stateFieldType(field) === "SELECT") {
    return value?.optionId ?? null;
  }

  return value?.value ?? null;
}

function extraConflictRows(
  conflict: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>,
  fields: EntityField[],
) {
  const fieldIds = orderedExtraConflictFieldIds(conflict, fields);

  return fieldIds
    .map<StateUpdateConflictRow | null>((fieldId) => {
      const field = fields.find((candidate) => candidate.id === fieldId || candidate.key === fieldId);
      const metadata = conflict.extraValues?.find((value) => value.fieldId === fieldId);
      const existing = readConflictExtraValue(conflict.existing.extraValues, fieldId, field) ?? metadata?.remoteValue;
      const requested = readConflictExtraValue(conflict.requested.extraValues, fieldId, field) ?? metadata?.localValue;

      if (areExtraConflictValuesEqual(existing, requested)) {
        return null;
      }

      return {
        existing: formatExtraConflictValue(field, existing, conflict.existing.extraValuesFormat),
        fieldId,
        fieldType: metadata?.fieldType ?? field?.type ?? null,
        label: metadata?.fieldLabel ?? field?.name ?? fallbackFieldLabel(fieldId),
        requested: formatExtraConflictValue(field, requested, conflict.requested.extraValuesFormat),
        technicalExisting: existing,
        technicalRequested: requested,
      };
    })
    .filter((row): row is StateUpdateConflictRow => Boolean(row));
}

function orderedExtraConflictFieldIds(
  conflict: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>,
  fields: EntityField[],
) {
  const fieldIds = new Set<string>();

  for (const difference of conflict.extraValues ?? []) {
    fieldIds.add(difference.fieldId);
  }

  for (const fieldId of Object.keys(conflict.existing.extraValues ?? {})) {
    fieldIds.add(fieldId);
  }

  for (const fieldId of Object.keys(conflict.requested.extraValues ?? {})) {
    fieldIds.add(fieldId);
  }

  return [...fieldIds].sort((left, right) => {
    const leftField = fields.find((field) => field.id === left || field.key === left);
    const rightField = fields.find((field) => field.id === right || field.key === right);

    return (leftField?.order ?? Number.MAX_SAFE_INTEGER) - (rightField?.order ?? Number.MAX_SAFE_INTEGER);
  });
}

function readConflictExtraValue(
  values: Record<string, EntityRecordValue> | undefined,
  fieldId: string,
  field?: EntityField,
) {
  if (!values) {
    return undefined;
  }

  if (fieldId in values) {
    return values[fieldId];
  }

  if (field?.key && field.key in values) {
    return values[field.key];
  }

  if (field?.id && field.id in values) {
    return values[field.id];
  }

  return undefined;
}

function formatExtraConflictValue(field: EntityField | undefined, value: EntityRecordValue | undefined, format?: StateUpdateExtraValuesFormat) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (field?.type === "SELECT") {
    return resolveStateUpdateSelectExtra(field, value, format).label ?? String(value);
  }

  if (field?.type === "MULTISELECT") {
    const values: EntityRecordValue[] = Array.isArray(value) ? value as EntityRecordValue[] : [value];
    const labels = values
      .map((item) => optionLabel(field, item) ?? String(item))
      .filter((item) => item.trim().length > 0);

    return labels.length > 0 ? labels.join(", ") : null;
  }

  if (typeof value === "boolean") {
    return value ? "Si" : "No";
  }

  if (typeof value === "object") {
    const displayName = readDisplayName(value);
    return displayName ?? JSON.stringify(value);
  }

  return String(value);
}

function optionLabel(field: EntityField, value: EntityRecordValue) {
  const normalized = String(readRelationId(value) ?? value);

  return field.options?.find((option) => option.value === normalized || option.id === normalized)?.label ?? null;
}

function readDisplayName(value: object) {
  if ("displayName" in value && typeof value.displayName === "string") {
    return value.displayName;
  }

  if ("label" in value && typeof value.label === "string") {
    return value.label;
  }

  return null;
}

function readRelationId(value: EntityRecordValue) {
  return value && typeof value === "object" && !Array.isArray(value) && "id" in value
    ? (value as { id: unknown }).id
    : null;
}

function areExtraConflictValuesEqual(left: EntityRecordValue | undefined, right: EntityRecordValue | undefined) {
  return JSON.stringify(normalizeExtraConflictValue(left)) === JSON.stringify(normalizeExtraConflictValue(right));
}

function normalizeExtraConflictValue(value: EntityRecordValue | undefined): unknown {
  if (Array.isArray(value)) {
    return (value as EntityRecordValue[]).map(normalizeExtraConflictValue).sort();
  }

  if (value && typeof value === "object") {
    return JSON.stringify(value);
  }

  return value ?? null;
}

function fallbackFieldLabel(fieldId: string) {
  return `Campo ${fieldId.slice(0, 8)}`;
}

export function stateUpdateResolutionFeedback(outcome: "local" | "confirmed" | "pending" | "conflict" | "failed" | "superseded" | "discarded") {
  const messages = {
    local: "Resolucion local guardada con el estado de Opco.",
    confirmed: "Cambio confirmado por Opco.",
    discarded: "Tu registro fue descartado en Opco; el original se conserva.",
    pending: "Cambio guardado; envio pendiente.",
    conflict: "Opco devolvio un nuevo conflicto. Revisa ambas versiones.",
    failed: "El envio del cambio fallo. La intencion se conserva.",
    superseded: "La intencion seleccionada cambio durante la resolucion. Revisa el estado actual.",
  };
  return { message: messages[outcome], outcome };
}
