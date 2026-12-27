import { describe, expect, it } from "vitest";

import { CachedStateUpdateRecord } from "@/lib/state-update-offline";
import { EntityField, EntityRecordValue, StateUpdateBatchResult, StateUpdateField, StateUpdateResponse } from "@/lib/opco-api";
import {
  buildEffectiveStateSnapshot,
  stateFieldValidationErrors,
  compositeContextInstruction,
  buildStateUpdateLatestRows,
  buildStateUpdateConflictRows,
  defaultStateValues,
  formValueFromStateValue,
  formatStateValueLabel,
  isStateUpdateVisualRequestCurrent,
  mergeStateUpdateLatestUpdates,
  mergeStateUpdateResponseWithLocalConflicts,
  resolveStateUpdateOfflineHistoryState,
  stateUpdateOfflineHistoryMessage,
  stateUpdateLatestMatchesSearch,
} from "./state-update-workflow-logic";

describe("state-update durable conflict projection", () => {
  it("keeps a scoped local conflict visible after a successful remote refresh", () => {
    const remote: StateUpdateResponse = {
      appView: { id: "view_1", name: "Estados", slug: "estados" },
      extraFields: [],
      historyMode: "update-current",
      items: [{
        current: {
          recordId: "remote_1",
          stateValues: [{ fieldId: "status_field", label: "Operativo", optionId: "operational" }],
          updatedAt: "2026-10-02T12:00:00.000Z",
        },
        subject: { displayName: "Equipo 1", id: "subject_1" },
      }],
      latest: [{
        recordId: "remote_1",
        stateValues: [{ fieldId: "status_field", label: "Operativo", optionId: "operational" }],
        subject: { displayName: "Equipo 1", id: "subject_1" },
        updatedAt: "2026-10-02T12:00:00.000Z",
      }],
      sourceEntityType: { id: "source_1", name: "Equipos" },
      stateFields,
      subjectFieldId: "subject_field",
      summary: { conflictCount: 0, totalRegistered: 1 },
      targetEntityType: { id: "target_1", name: "Estados" },
      uniqueness: "subject",
    };
    const conflict: CachedStateUpdateRecord = {
      conflictRemoteStateValues: [{ fieldId: "status_field", label: "Operativo", optionId: "operational" }],
      conflictRemoteUpdatedAt: "2026-10-02T12:00:00.000Z",
      localRecordId: "state_update_view_1_current_subject_1",
      stateValues: [{ fieldId: "status_field", label: "En espera", optionId: "waiting" }],
      subject: { displayName: "Equipo 1", id: "subject_1" },
      syncStatus: "conflict",
      updatedAt: "2026-10-02T11:55:00.000Z",
    };

    const merged = mergeStateUpdateResponseWithLocalConflicts(remote, [conflict]);

    expect(merged.summary).toMatchObject({ conflictCount: 1, totalRegistered: 1 });
    expect(merged.items[0].current?.stateValues[0].label).toBe("En espera");
    expect(merged.latest).toHaveLength(1);
    expect(merged.latest?.[0].stateValues?.[0].label).toBe("En espera");
    expect(conflict.conflictRemoteStateValues?.[0].label).toBe("Operativo");
  });

  it("leaves responses without local conflicts unchanged", () => {
    const remote = { summary: { conflictCount: 0, totalRegistered: 0 } } as unknown as StateUpdateResponse;

    expect(mergeStateUpdateResponseWithLocalConflicts(remote, [])).toBe(remote);
  });

  it("rejects a conflict read completed after its request was invalidated", () => {
    expect(isStateUpdateVisualRequestCurrent(7, 6)).toBe(false);
    expect(isStateUpdateVisualRequestCurrent(7, 7)).toBe(true);
  });
});

const stateFields: StateUpdateField[] = [{
  fieldId: "status_field",
  label: "Estado",
  options: [
    { label: "Presente", optionId: "present_option" },
    { label: "Ausente", optionId: "absent_option" },
  ],
  required: true,
}];

const extraFields: EntityField[] = [
  {
    id: "shift_field",
    key: "shift_field",
    name: "Turno",
    options: [
      { active: true, id: "shift_a", label: "Turno A", order: 1, value: "turno_a" },
      { active: true, id: "shift_b", label: "Turno B", order: 2, value: "turno_b" },
    ],
    order: 1,
    required: false,
    type: "SELECT",
  },
  {
    id: "group_field",
    key: "group_field",
    name: "Grupo",
    options: [
      { active: true, id: "group_1", label: "Grupo 1", order: 1, value: "grupo_1" },
      { active: true, id: "group_2", label: "Grupo 2", order: 2, value: "grupo_2" },
    ],
    order: 2,
    required: false,
    type: "MULTISELECT",
  },
  {
    id: "observation_field",
    key: "observation_field",
    name: "Observacion",
    order: 3,
    required: false,
    type: "TEXTAREA",
  },
];

const multiStateFields: StateUpdateField[] = [
  {
    fieldId: "status_field",
    label: "Estatus",
    options: [
      { label: "Vigente", optionId: "status_active" },
      { label: "En revision", optionId: "status_review" },
      { label: "Archivado", optionId: "status_archived" },
    ],
    required: true,
  },
  {
    fieldId: "version_field",
    label: "Version",
    options: [
      { label: "1", optionId: "version_1" },
      { label: "2", optionId: "version_2" },
      { label: "3", optionId: "version_3" },
    ],
    required: true,
  },
];

describe("state-update offline history presentation", () => {
  it("distinguishes a prepared empty snapshot from absent and legacy partial coverage", () => {
    expect(resolveStateUpdateOfflineHistoryState({
      cachedRecordCount: 0,
      storedCoverage: "complete",
    })).toBe("complete");
    expect(resolveStateUpdateOfflineHistoryState({
      cachedRecordCount: 0,
      storedCoverage: null,
    })).toBe("absent");
    expect(resolveStateUpdateOfflineHistoryState({
      cachedRecordCount: 1,
      storedCoverage: null,
    })).toBe("partial");
  });

  it("distinguishes prepared empty, absent, partial, and failed reads", () => {
    expect(stateUpdateOfflineHistoryMessage({
      coverage: "complete",
      hasItems: false,
      readFailed: false,
    })).toBe("Sin actualizaciones");
    expect(stateUpdateOfflineHistoryMessage({
      coverage: "absent",
      hasItems: false,
      readFailed: false,
    })).toBe("Información no disponible sin conexión.");
    expect(stateUpdateOfflineHistoryMessage({
      coverage: "partial",
      hasItems: true,
      readFailed: false,
    })).toContain("Cobertura offline parcial");
    expect(stateUpdateOfflineHistoryMessage({
      coverage: "complete",
      hasItems: false,
      readFailed: true,
    })).toBeNull();
  });
});

const scalarStateFields: StateUpdateField[] = [
  {
    fieldId: "condition_field",
    label: "Condicion",
    options: [],
    required: true,
    type: "TEXT",
  },
  {
    fieldId: "counter_field",
    label: "Contador",
    options: [],
    required: true,
    type: "INTEGER",
  },
  {
    fieldId: "score_field",
    label: "Score",
    options: [],
    required: true,
    type: "DECIMAL",
  },
  {
    fieldId: "budget_field",
    label: "Presupuesto",
    options: [],
    required: true,
    type: "MONEY",
  },
  {
    fieldId: "due_date_field",
    label: "Fecha limite",
    options: [],
    required: true,
    type: "DATE",
  },
  {
    fieldId: "active_field",
    label: "Activo",
    options: [],
    required: true,
    type: "BOOLEAN",
  },
];

describe("state-update effective state snapshot", () => {
  it("sends every state field when only status changes", () => {
    expect(buildEffectiveStateSnapshot({
      currentStateValues: [
        { fieldId: "status_field", label: "Vigente", optionId: "status_active" },
        { fieldId: "version_field", label: "2", optionId: "version_2" },
      ],
      fields: multiStateFields,
      formValues: {
        status_field: "status_review",
        version_field: "version_2",
      },
    })).toEqual({
      error: null,
      hasChanges: true,
      stateValues: [
        { fieldId: "status_field", optionId: "status_review" },
        { fieldId: "version_field", optionId: "version_2" },
      ],
    });
  });

  it("keeps the current status when only version changes", () => {
    expect(buildEffectiveStateSnapshot({
      currentStateValues: [
        { fieldId: "status_field", label: "Vigente", optionId: "status_active" },
        { fieldId: "version_field", label: "2", optionId: "version_2" },
      ],
      fields: multiStateFields,
      formValues: {
        status_field: "status_active",
        version_field: "version_3",
      },
    })).toMatchObject({
      hasChanges: true,
      stateValues: [
        { fieldId: "status_field", optionId: "status_active" },
        { fieldId: "version_field", optionId: "version_3" },
      ],
    });
  });

  it("uses both new values when both state fields change", () => {
    expect(buildEffectiveStateSnapshot({
      currentStateValues: [
        { fieldId: "status_field", label: "Vigente", optionId: "status_active" },
        { fieldId: "version_field", label: "2", optionId: "version_2" },
      ],
      fields: multiStateFields,
      formValues: {
        status_field: "status_archived",
        version_field: "version_3",
      },
    })).toMatchObject({
      hasChanges: true,
      stateValues: [
        { fieldId: "status_field", optionId: "status_archived" },
        { fieldId: "version_field", optionId: "version_3" },
      ],
    });
  });

  it("builds the first event without current values", () => {
    expect(buildEffectiveStateSnapshot({
      fields: multiStateFields,
      formValues: {
        status_field: "status_active",
        version_field: "version_1",
      },
    })).toMatchObject({
      hasChanges: true,
      stateValues: [
        { fieldId: "status_field", optionId: "status_active" },
        { fieldId: "version_field", optionId: "version_1" },
      ],
    });
  });

  it("blocks required state fields that still have no effective value", () => {
    expect(buildEffectiveStateSnapshot({
      fields: multiStateFields,
      formValues: {
        status_field: "status_active",
      },
    })).toEqual({
      error: "Version es obligatorio.",
      hasChanges: true,
      stateValues: [
        { fieldId: "status_field", optionId: "status_active" },
      ],
    });
  });

  it("uses a valid configured default when no current or form value exists", () => {
    expect(buildEffectiveStateSnapshot({
      fields: [{
        ...multiStateFields[0],
        defaultOptionId: "status_active",
      }],
      formValues: {},
    })).toEqual({
      error: null,
      hasChanges: true,
      stateValues: [
        { fieldId: "status_field", optionId: "status_active" },
      ],
    });
  });

  it("does not invent null values for optional fields without an effective value", () => {
    expect(buildEffectiveStateSnapshot({
      fields: [{
        ...multiStateFields[0],
        required: false,
      }],
      formValues: {},
    })).toEqual({
      error: null,
      hasChanges: false,
      stateValues: [],
    });
  });

  it("keeps the N=1 unchanged state as a snapshot without treating it as a change", () => {
    expect(buildEffectiveStateSnapshot({
      currentStateValues: [{ fieldId: "status_field", label: "Vigente", optionId: "status_active" }],
      fields: [multiStateFields[0]],
      formValues: {
        status_field: "status_active",
      },
    })).toEqual({
      error: null,
      hasChanges: false,
      stateValues: [
        { fieldId: "status_field", optionId: "status_active" },
      ],
    });
  });

  it("builds scalar state field snapshots with typed values", () => {
    expect(buildEffectiveStateSnapshot({
      currentStateValues: [
        { fieldId: "condition_field", label: "Anterior", optionId: null, value: "Anterior" },
        { fieldId: "counter_field", label: "0", optionId: null, value: 0 },
        { fieldId: "score_field", label: "1.5", optionId: null, value: 1.5 },
        { fieldId: "budget_field", label: "10", optionId: null, value: 10 },
        { fieldId: "due_date_field", label: "2026-08-30", optionId: null, value: "2026-08-30T00:00:00.000Z" },
        { fieldId: "active_field", label: "No", optionId: null, value: false },
      ],
      fields: scalarStateFields,
      formValues: {
        active_field: true,
        budget_field: "0",
        condition_field: " Operando ",
        counter_field: "0",
        due_date_field: "2026-09-01",
        score_field: "2.75",
      },
    })).toEqual({
      error: null,
      hasChanges: true,
      stateValues: [
        { fieldId: "condition_field", optionId: null, value: "Operando" },
        { fieldId: "counter_field", optionId: null, value: 0 },
        { fieldId: "score_field", optionId: null, value: 2.75 },
        { fieldId: "budget_field", optionId: null, value: 0 },
        { fieldId: "due_date_field", optionId: null, value: "2026-09-01" },
        { fieldId: "active_field", optionId: null, value: true },
      ],
    });
  });

  it("validates required scalar values by their field type", () => {
    expect(buildEffectiveStateSnapshot({
      fields: [scalarStateFields[1]],
      formValues: { counter_field: "1.5" },
    })).toMatchObject({ error: "Contador debe ser un entero valido." });

    expect(buildEffectiveStateSnapshot({
      fields: [scalarStateFields[4]],
      formValues: { due_date_field: "2026-02-31" },
    })).toMatchObject({ error: "Fecha limite debe ser una fecha valida." });
  });

  it("derives generic state field form values and labels by type", () => {
    expect(defaultStateValues(scalarStateFields)).toMatchObject({ active_field: false });
    expect(formValueFromStateValue(scalarStateFields[4], {
      fieldId: "due_date_field",
      label: "2026-09-01",
      optionId: null,
      value: "2026-09-01T00:00:00.000Z",
    })).toBe("2026-09-01");
    expect(formatStateValueLabel(scalarStateFields[5], {
      fieldId: "active_field",
      label: null,
      optionId: null,
      value: false,
    })).toBe("No");
  });
});

describe("state-update latest updates", () => {
  it("inserts newly saved updates at the beginning and removes duplicates", () => {
    const merged = mergeStateUpdateLatestUpdates([
      latestUpdate("state_new", "Equipo nuevo"),
      latestUpdate("state_existing", "Equipo actualizado"),
    ], [
      latestUpdate("state_existing", "Equipo actualizado"),
      latestUpdate("state_old", "Equipo antiguo"),
    ]);

    expect(merged.map((item) => item.recordId)).toEqual(["state_new", "state_existing", "state_old"]);
  });

  it("respects active search when deciding whether to show a newly saved update", () => {
    expect(stateUpdateLatestMatchesSearch(latestUpdate("state_1", "Bomba de agua"), " bomba ")).toBe(true);
    expect(stateUpdateLatestMatchesSearch(latestUpdate("state_1", "Bomba de agua"), "equipo")).toBe(false);
  });

  it("does not duplicate dateFieldId when it is already included in dynamic fields", () => {
    const rows = buildStateUpdateLatestRows(latestResponse({
      dateField: dateExtraField("DATE"),
      dateFieldId: "date_field",
      extraFields: [dateExtraField("DATE"), versionExtraField],
    }), {
      ...latestUpdate("state_1", "Procedimiento A"),
      date: "2026-09-06T00:00:00.000Z",
      extraValues: {
        date_field: "2026-09-06T00:00:00.000Z",
        version_field: "3",
      },
    });

    expect(rows).toEqual([
      { fieldId: "status_field", label: "Estado", value: "Vigente" },
      { fieldId: "date_field", label: "Fecha", value: "06-09-2026" },
      { fieldId: "version_field", label: "Version", value: "3" },
    ]);
    expect(rows.filter((row) => row.fieldId === "date_field")).toHaveLength(1);
  });

  it("renders dateFieldId once as the workflow date when it is not included in dynamic fields", () => {
    const rows = buildStateUpdateLatestRows(latestResponse({
      dateField: dateExtraField("DATE"),
      dateFieldId: "date_field",
      extraFields: [versionExtraField],
    }), {
      ...latestUpdate("state_1", "Procedimiento A"),
      date: "2026-09-06",
      extraValues: {
        version_field: "3",
      },
    });

    expect(rows).toEqual([
      { fieldId: "status_field", label: "Estado", value: "Vigente" },
      { fieldId: "version_field", label: "Version", value: "3" },
      { fieldId: "date_field", label: "Fecha", value: "06-09-2026" },
    ]);
  });

  it("formats DATETIME latest values with time instead of rendering raw ISO values", () => {
    const rows = buildStateUpdateLatestRows(latestResponse({
      dateField: dateExtraField("DATETIME"),
      dateFieldId: "date_field",
      extraFields: [dateExtraField("DATETIME")],
    }), {
      ...latestUpdate("state_1", "Procedimiento A"),
      date: "2026-09-06T14:45:00.000Z",
      extraValues: {
        date_field: "2026-09-06T14:45:00.000Z",
      },
    });

    expect(rows).toHaveLength(2);
    expect(rows[1]?.fieldId).toBe("date_field");
    expect(rows[1]?.value).toContain("2026");
    expect(rows[1]?.value).toMatch(/\d{2}:\d{2}/);
    expect(rows[1]?.value).not.toBe("2026-09-06T14:45:00.000Z");
  });

  it("formats a production latest fields payload by configured dateFieldId even when the item field has no type", () => {
    const rows = buildStateUpdateLatestRows(latestResponse({
      dateField: dateExtraField("DATE"),
      dateFieldId: "date_field",
      extraFields: [],
    }), {
      ...latestUpdate("state_1", "Procedimiento A"),
      date: "2026-09-06T00:00:00.000Z",
      fields: [
        { fieldId: "date_field", label: "Fecha", value: "2026-09-06T00:00:00.000Z" },
        { fieldId: "version_field", label: "Version", value: "3" },
      ],
    });

    expect(rows).toEqual([
      { fieldId: "date_field", label: "Fecha", value: "06-09-2026" },
      { fieldId: "version_field", label: "Version", value: "3" },
      { fieldId: "status_field", label: "Estado", value: "Vigente" },
    ]);
    expect(rows.filter((row) => row.fieldId === "date_field")).toHaveLength(1);
  });

  it("uses DATETIME formatting for production latest fields when the configured dateField is DATETIME", () => {
    const rows = buildStateUpdateLatestRows(latestResponse({
      dateField: dateExtraField("DATETIME"),
      dateFieldId: "date_field",
    }), {
      ...latestUpdate("state_1", "Procedimiento A"),
      fields: [
        { fieldId: "date_field", label: "Fecha y hora", value: "2026-09-06T14:45:00.000Z" },
      ],
    });

    expect(rows[0]?.fieldId).toBe("date_field");
    expect(rows[0]?.value).toContain("2026");
    expect(rows[0]?.value).toMatch(/\d{2}:\d{2}/);
    expect(rows[0]?.value).not.toBe("2026-09-06T14:45:00.000Z");
  });

  it("does not format ISO-looking text when the fieldId is not the configured dateFieldId", () => {
    const rows = buildStateUpdateLatestRows(latestResponse({
      dateField: dateExtraField("DATE"),
      dateFieldId: "date_field",
    }), {
      ...latestUpdate("state_1", "Procedimiento A"),
      fields: [
        { fieldId: "comment_field", label: "Comentario", value: "2026-09-06T00:00:00.000Z" },
      ],
    });

    expect(rows.find((row) => row.fieldId === "comment_field")?.value).toBe("2026-09-06T00:00:00.000Z");
  });

  it("deduplicates any dynamic field by fieldId before rendering", () => {
    const rows = buildStateUpdateLatestRows(latestResponse({
      extraFields: [versionExtraField, { ...versionExtraField, name: "Version duplicada" }],
    }), {
      ...latestUpdate("state_1", "Procedimiento A"),
      extraValues: {
        version_field: "3",
      },
    });

    expect(rows.filter((row) => row.fieldId === "version_field")).toHaveLength(1);
    expect(rows.map((row) => row.label)).toEqual(["Estado", "Version"]);
  });
});

describe("state-update conflict rows", () => {
  it("keeps state-only conflicts unchanged", () => {
    expect(buildStateUpdateConflictRows(conflictResult({
      existingStateValues: [{ fieldId: "status_field", label: "Ausente", optionId: "absent_option" }],
      requestedStateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
    }), stateFields, extraFields)).toEqual([{
      existing: "Ausente",
      fieldId: "status_field",
      fieldType: "STATE",
      label: "Estado",
      requested: "Presente",
      technicalExisting: "absent_option",
      technicalRequested: "present_option",
    }]);
  });

  it("renders SELECT and MULTISELECT extraValue conflicts with labels from the definition", () => {
    expect(buildStateUpdateConflictRows(conflictResult({
      extraValues: [
        { fieldId: "shift_field", localValue: "turno_a", remoteValue: "turno_b" },
        { fieldId: "group_field", localValue: ["grupo_1"], remoteValue: ["grupo_2"] },
      ],
      existingExtraValues: {
        group_field: ["grupo_2"],
        shift_field: "turno_b",
      },
      requestedExtraValues: {
        group_field: ["grupo_1"],
        shift_field: "turno_a",
      },
    }), stateFields, extraFields)).toMatchObject([
      {
        existing: "Turno B",
        fieldId: "shift_field",
        label: "Turno",
        requested: "Turno A",
        technicalExisting: "turno_b",
        technicalRequested: "turno_a",
      },
      {
        existing: "Grupo 2",
        fieldId: "group_field",
        label: "Grupo",
        requested: "Grupo 1",
        technicalExisting: ["grupo_2"],
        technicalRequested: ["grupo_1"],
      },
    ]);
  });

  it("renders extraValue conflicts from difference metadata when value maps are not present", () => {
    expect(buildStateUpdateConflictRows(conflictResult({
      extraValues: [
        { fieldId: "shift_field", localValue: "turno_a", remoteValue: "turno_b" },
      ],
    }), stateFields, extraFields)).toMatchObject([
      {
        existing: "Turno B",
        fieldId: "shift_field",
        label: "Turno",
        requested: "Turno A",
      },
    ]);
  });

  it("renders mixed stateValues and TEXTAREA extraValues", () => {
    expect(buildStateUpdateConflictRows(conflictResult({
      existingExtraValues: { observation_field: "Remoto" },
      existingStateValues: [{ fieldId: "status_field", label: "Ausente", optionId: "absent_option" }],
      requestedExtraValues: { observation_field: "Local" },
      requestedStateValues: [{ fieldId: "status_field", label: "Presente", optionId: "present_option" }],
    }), stateFields, extraFields)).toMatchObject([
      { existing: "Ausente", fieldId: "status_field", requested: "Presente" },
      { existing: "Remoto", fieldId: "observation_field", label: "Observacion", requested: "Local" },
    ]);
  });

  it("renders scalar stateValue conflicts with technical values", () => {
    expect(buildStateUpdateConflictRows(conflictResult({
      existingStateValues: [{ fieldId: "active_field", label: null, optionId: null, value: false }],
      requestedStateValues: [{ fieldId: "active_field", label: null, optionId: null, value: true }],
    }), [scalarStateFields[5]], extraFields)).toEqual([{
      existing: "No",
      fieldId: "active_field",
      fieldType: "STATE",
      label: "Activo",
      requested: "Si",
      technicalExisting: false,
      technicalRequested: true,
    }]);
  });

  it("keeps unknown extra fields visible with a technical fallback", () => {
    expect(buildStateUpdateConflictRows(conflictResult({
      existingExtraValues: { field_unknown_context: "remoto" },
      requestedExtraValues: { field_unknown_context: "local" },
    }), stateFields, [])).toEqual([{
      existing: "remoto",
      fieldId: "field_unknown_context",
      fieldType: null,
      label: "Campo field_un",
      requested: "local",
      technicalExisting: "remoto",
      technicalRequested: "local",
    }]);
  });
});

function conflictResult({
  existingExtraValues,
  existingStateValues = [],
  extraValues,
  requestedExtraValues,
  requestedStateValues = [],
}: {
  existingExtraValues?: Record<string, EntityRecordValue>;
  existingStateValues?: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>["existing"]["stateValues"];
  extraValues?: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>["extraValues"];
  requestedExtraValues?: Record<string, EntityRecordValue>;
  requestedStateValues?: Extract<StateUpdateBatchResult, { result: "CONFLICT" }>["requested"]["stateValues"];
}): Extract<StateUpdateBatchResult, { result: "CONFLICT" }> {
  return {
    existing: {
      extraValues: existingExtraValues,
      recordId: "state_1",
      stateValues: existingStateValues,
      updatedAt: "2026-08-26T12:00:00.000Z",
    },
    extraValues,
    requested: {
      extraValues: requestedExtraValues,
      stateValues: requestedStateValues,
    },
    result: "CONFLICT",
    subjectRecordId: "person_1",
  };
}

function latestUpdate(recordId: string, subjectName: string) {
  return {
    date: "2026-08-22",
    recordId,
    stateValues: [{ fieldId: "status_field", label: "Vigente", optionId: "status_active" }],
    subject: { displayName: subjectName, id: `${recordId}_subject` },
    updatedAt: "2026-08-22T12:00:00.000Z",
  };
}

const versionExtraField: EntityField = {
  id: "version_field",
  key: "version_field",
  name: "Version",
  order: 2,
  required: false,
  type: "TEXT",
};

function dateExtraField(type: "DATE" | "DATETIME"): EntityField {
  return {
    id: "date_field",
    key: "date_field",
    name: "Fecha",
    order: 1,
    required: false,
    type,
  };
}

function latestResponse({
  dateField = null,
  dateFieldId = dateField?.id,
  extraFields = [],
  stateFields: fields = stateFields,
}: {
  dateField?: EntityField | null;
  dateFieldId?: string;
  extraFields?: EntityField[];
  stateFields?: StateUpdateField[];
}): Pick<StateUpdateResponse, "dateField" | "dateFieldId" | "extraFields" | "stateFields"> {
  return {
    dateField,
    dateFieldId,
    extraFields,
    stateFields: fields,
  };
}


describe("DATE state labels in online/offline current subtitles", () => {
  const field: StateUpdateField = { fieldId: "date-field", label: "Fecha", required: false, type: "DATE", options: [] };
  it.each(["2026-08-13", "2026-08-13T00:00:00.000Z"])("formats date labels without local timezone conversion: %s", (label) => {
    expect(formatStateValueLabel(field, { fieldId: field.fieldId, label, value: label, optionId: null })).toBe("13-08-2026");
    expect(formatStateValueLabel(field, { fieldId: field.fieldId, label: null, value: label, optionId: null })).toBe("13-08-2026");
  });
  it("keeps arbitrary TEXT and DATETIME labels unchanged", () => {
    const iso = "2026-08-13T00:00:00.000Z";
    for (const type of ["TEXT", "DATETIME"] as const) {
      expect(formatStateValueLabel({ ...field, type }, { fieldId: field.fieldId, label: iso, value: iso, optionId: null })).toBe(iso);
    }
    for (const label of ["Texto sin fecha", "2026-08-13 comentario libre"]) {
      expect(formatStateValueLabel(field, { fieldId: field.fieldId, label, value: null, optionId: null })).toBe(label);
    }
  });
});


it("explains missing configured context and rejects impossible calendar dates without inferring today", () => {
 const fields = [{fieldId:"shift",label:"Jornada",type:"SELECT",required:true,options:[{optionId:"a",label:"A"}]},{fieldId:"group",label:"Grupo",type:"SELECT",required:true,options:[{optionId:"one",label:"1"}]}] satisfies StateUpdateField[];
 expect(compositeContextInstruction("",fields,{})).toContain("una fecha válida (YYYY-MM-DD), Jornada, Grupo");
 expect(compositeContextInstruction("2026-02-30",fields,{shift:"a",group:"one"})).toContain("fecha válida");
 expect(compositeContextInstruction("2026-10-20",fields,{shift:"a"})).toBe("Completa Grupo antes de buscar.");
});

it("a successful read preserves the scheduled local conflict envelope in both current and latest",()=>{
  const application={schemaVersion:1 as const,bindingId:"binding",revisionId:"local-r1",revisionDigest:"local-digest",scheduleRecordId:"schedule",operationalDate:"2030-01-06",applied:{name:"Night",startTime:"20:00",endTime:"08:00",endDayOffset:1,timeZone:"America/Santiago",nominalMinutes:720,durationPolicy:"civil-clock" as const}};
  const remoteApplication={...application,revisionId:"remote-r2",revisionDigest:"remote-digest"};
  const subject={id:"subject",displayName:"Synthetic"};
  const remote:StateUpdateResponse={appView:{id:"view",name:"Synthetic",slug:"synthetic"},sourceEntityType:{id:"source",name:"Subjects"},targetEntityType:{id:"target",name:"Reports"},subjectFieldId:"subject-field",extraFields:[],stateFields:[],uniqueness:"subject-date-fields",historyMode:"update-current",items:[{subject,current:{recordId:"remote",stateValues:[],updatedAt:"2030-01-06T12:00:00Z",scheduleApplication:remoteApplication}}],latest:[]};
  const local:CachedStateUpdateRecord={localRecordId:"local",subject,syncStatus:"conflict",stateValues:[],updatedAt:"2030-01-06T11:00:00Z",scheduleApplication:application,conflictRemoteScheduleApplication:remoteApplication};
  const result=mergeStateUpdateResponseWithLocalConflicts(remote,[local]);
  expect(result.items[0].current?.scheduleApplication).toEqual(application);
  expect(result.latest?.[0].scheduleApplication).toEqual(application);
  expect(local.conflictRemoteScheduleApplication).toEqual(remoteApplication);
  expect(remote.items[0].current?.scheduleApplication).toEqual(remoteApplication);
});

it("reports each missing required field and retains satisfied partial-edit values including zero/false",()=>{
 const fields=[{fieldId:"count",label:"Count",required:true,type:"INTEGER",options:[]},{fieldId:"flag",label:"Flag",required:true,type:"BOOLEAN",options:[]},{fieldId:"choice",label:"Choice",required:true,type:"SELECT",options:[{optionId:"a",label:"A",value:"a"}]}] as StateUpdateField[];
 expect(stateFieldValidationErrors({fields,formValues:{}})).toEqual({count:"Count es obligatorio.",flag:"Flag es obligatorio.",choice:"Choice es obligatorio."});
 expect(stateFieldValidationErrors({fields,formValues:{count:"0",flag:false,choice:"a"}})).toEqual({});
 expect(buildEffectiveStateSnapshot({fields,formValues:{},currentStateValues:[{fieldId:"count",value:0,label:null,optionId:null},{fieldId:"flag",value:false,label:null,optionId:null},{fieldId:"choice",optionId:"a",label:"A"}]}).error).toBeNull();
});

it("a new SELECT uses its default only before input and never replaces an explicit empty or an existing draft",()=>{
 const field={fieldId:"choice",label:"Choice",required:true,type:"SELECT",defaultOptionId:"a",options:[{optionId:"a",label:"A",value:"a"},{optionId:"b",label:"B",value:"b"}]} as StateUpdateField;
 expect(buildEffectiveStateSnapshot({fields:[field],formValues:{}}).stateValues[0].optionId).toBe("a");
 expect(buildEffectiveStateSnapshot({fields:[field],formValues:{choice:"b"}}).stateValues[0].optionId).toBe("b");
 expect(buildEffectiveStateSnapshot({fields:[field],formValues:{choice:""}}).error).toBe("Choice es obligatorio.");
 expect(buildEffectiveStateSnapshot({fields:[field],currentStateValues:[],formValues:{}}).error).toBe("Choice es obligatorio.");
 expect(buildEffectiveStateSnapshot({fields:[field],currentStateValues:[{fieldId:"choice",optionId:"b",label:"B"}],formValues:{}}).stateValues[0].optionId).toBe("b");
});
