import { revisionCapableRecordsFixture } from "../test/records-refresh-fixture";
import {presentationFingerprint} from "./subject-presentation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AppViewDefinitionCache, CachedAppViewDefinition, UpsertAppViewDefinitionInput } from "./app-view-definitions-cache";
import {
  ATTENDANCE_MONTH_PREWARM_CONCURRENCY,
  OFFLINE_PREPARATION_SLOW_THRESHOLD_MS,
  OfflinePreparationDiagnostics,
  parseOfflinePreparationDiagnostics,
  isOfflinePreparationDiagnosticsCurrent,
  offlinePreparationScopeKey,
  prewarmAssignedAppViewsOnce as verified_prewarmAssignedAppViewsOnce,
} from "./app-view-prewarm";
import { CachedEntityRecord } from "./offline-records";
import { AppView, AttendanceResponse, EntityDefinition, EntityRecord, OpcoApiError, OpcoNetworkError, StateUpdateResponse } from "./opco-api";
import { emptySyncTelemetry, SyncErrorPhase, SyncPhase, SyncTelemetry, SyncTelemetryScope } from "./sync-telemetry";
import { appViewsFixture, entityDefinitionFixture } from "../test/fixtures";
import {
  AttendanceDaySnapshotHydration,
  AttendanceDaySnapshotScope,
  StateUpdateSnapshotCoverage,
  StateUpdateSnapshotCoverageInput,
  StateUpdateScope,
  UpsertStateUpdateSnapshotInput,
} from "./state-update-offline";
import { currentMonthDateKeys } from "./attendance-snapshot-cache";
import { persistAppViews } from "./app-navigation-cache";

describe("app view prewarm", () => {
  let store: MemoryPrewarmStore;

  beforeEach(() => {
    store = new MemoryPrewarmStore();
    vi.useRealTimers();
  });

  it("joins the same request, but a real invalidation while preparing leaves one trailing run", async () => {
    let release!: () => void, started!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const first = new Promise<void>(resolve => { started = resolve; });
    const api = { getEntityDefinition: vi.fn(async () => { started(); await held; return { entity: entityDefinitionFixture }; }),
      getAttendanceWorkflow: vi.fn(), getStateUpdateWorkflow: vi.fn(), getEntityRecords: vi.fn() };
    const input = { api, store, ownerKey: "org:owner", contractId: "contract", token: "synthetic", appViews: [appViewsFixture[0]] };
    const a = prewarmAssignedAppViewsOnce(input); await first;
    expect(prewarmAssignedAppViewsOnce(input)).toBe(a);
    const invalidated = prewarmAssignedAppViewsOnce({ ...input, invalidationKey: "reconnect-1", trigger: "reconnect" });
    prewarmAssignedAppViewsOnce({ ...input, invalidationKey: "reconnect-1", trigger: "reconnect" });
    prewarmAssignedAppViewsOnce({ ...input, invalidationKey: "sync-2", trigger: "reconnect" });
    expect(api.getEntityDefinition).toHaveBeenCalledOnce();
    release(); await Promise.all([a, invalidated]);
    expect(api.getEntityDefinition).toHaveBeenCalledTimes(2);
    expect(store.offlinePreparationDiagnostics?.status).toBe("completed");
    await prewarmAssignedAppViewsOnce(input);
    expect(api.getEntityDefinition).toHaveBeenCalledTimes(3); // No TTL or complete-as-freshness shortcut.
  });

  it("queues changed AppView definitions while isolating other users/contracts", async () => {
    let release!: () => void, started!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const first = new Promise<void>(resolve => { started = resolve; });
    const api = { getEntityDefinition: vi.fn(async () => { started(); await held; return { entity: entityDefinitionFixture }; }),
      getAttendanceWorkflow: vi.fn(), getStateUpdateWorkflow: vi.fn(), getEntityRecords: vi.fn() };
    const view = appViewsFixture[0] as Extract<AppView, { type: "RECORDS" }>;
    const input = { api, store, ownerKey: "org:owner", contractId: "contract", token: "synthetic", appViews: [view] };
    const a = prewarmAssignedAppViewsOnce(input); await first;
    const changed = { ...view, config: { entityTypeId: "changed-source" } };
    const b = prewarmAssignedAppViewsOnce({ ...input, appViews: [changed] });
    const c = prewarmAssignedAppViewsOnce({ ...input, ownerKey: "org:other" });
    const d = prewarmAssignedAppViewsOnce({ ...input, contractId: "other" });
    release(); await Promise.all([a, b, c, d]);
    expect(api.getEntityDefinition).toHaveBeenCalledTimes(4);
    expect(api.getEntityDefinition).toHaveBeenCalledWith("synthetic", "contract", "changed-source");
    expect(store.definitions.get("org:owner:contract:" + view.id)?.definition.appView.config).toEqual(changed.config);
  });

  it("requires the Home list to persist before preparing definitions, including an empty assignment list", async () => {
    vi.spyOn(store, "upsertAppViews").mockRejectedValueOnce(new Error("private cache failure"));
    const api = { getEntityDefinition: vi.fn(), getEntityRecords: vi.fn(), getAttendanceWorkflow: vi.fn(), getStateUpdateWorkflow: vi.fn() };
    await prewarmAssignedAppViewsOnce({ api, appViews: [], contractId: "contract", ownerKey: "org:owner", store, token: "synthetic" });
    expect(store.offlinePreparationDiagnostics).toMatchObject({ status: "failed", homeList: { status: "error", count: 0, errorCode: "HOME_CACHE_WRITE_FAILED" } });
    expect(api.getEntityDefinition).not.toHaveBeenCalled();
    await prewarmAssignedAppViewsOnce({ api, appViews: [], contractId: "contract", ownerKey: "org:owner", store, token: "synthetic" });
    expect(store.offlinePreparationDiagnostics).toMatchObject({ status: "completed", homeList: { status: "persisted", count: 0 } });
    expect(parseOfflinePreparationDiagnostics(JSON.stringify(store.offlinePreparationDiagnostics))?.homeList?.status).toBe("persisted");
  });

  it("does not certify a list receipt from another scope or another assignment set", async () => {
    const homeListWrite = persistAppViews({ cache: store, ownerKey: "org:different-owner", contractId: "contract", views: [], syncedAt: "2026-10-26T12:00:00Z" });
    await prewarmAssignedAppViewsOnce({ api: { getEntityDefinition: vi.fn(), getEntityRecords: vi.fn(), getAttendanceWorkflow: vi.fn(), getStateUpdateWorkflow: vi.fn() },
      homeListWrite, appViews: [], contractId: "contract", ownerKey: "org:owner", store, token: "synthetic" });
    expect(store.offlinePreparationDiagnostics).toMatchObject({ status: "failed", homeList: { status: "error", errorCode: "HOME_CACHE_SCOPE_MISMATCH" } });
    expect(JSON.stringify(store.offlinePreparationDiagnostics)).not.toContain("different-owner");
  });

  it("can report 11 processed and one failure without any Attendance operation", async () => {
    const template = appViewsFixture[0] as Extract<AppView, { type: "RECORDS" }>;
    const views: AppView[] = Array.from({ length: 11 }, (_, index) => ({
      ...template, id: `synthetic-records-${index}`, slug: `synthetic-records-${index}`,
      config: { entityTypeId: index === 10 ? "failed-source" : "entity_1" },
    }));
    const api = {
      getEntityDefinition: vi.fn(async (_token: string, _contract: string, entity: string) => {
        if (entity === "failed-source") throw new Error("controlled definition failure");
        return { entity: entityDefinitionFixture };
      }),
      getAttendanceWorkflow: vi.fn(), getStateUpdateWorkflow: vi.fn(), getEntityRecords: vi.fn(),
    };
    const telemetry: OfflinePreparationDiagnostics[] = [];
    await prewarmAssignedAppViewsOnce({ api, appViews: views, contractId: "synthetic-contract", ownerKey: "org:synthetic-owner", store, token: "test-only", onTelemetry: async value => { telemetry.push(value); } });
    expect(telemetry.at(-1)).toMatchObject({ status: "failed", appViews: { completed: 11, failed: 1, running: 0, total: 11 } });
    expect(api.getAttendanceWorkflow).not.toHaveBeenCalled();
    expect(api.getStateUpdateWorkflow).not.toHaveBeenCalled();
  });

  it("persists the failed experience even when later successes replace lastAppView, and retries without retained failures", async () => {
    const views = Array.from({ length: 11 }, (_, index) => ({
      ...appViewsFixture[0], type: "RECORDS" as const,
      id: `safe-view-${index}`, name: `Synthetic experience ${index}`,
      config: { entityTypeId: index === 0 ? "failure" : "entity_1" },
    }));
    let fail = true;
    const api = {
      getEntityDefinition: vi.fn(async (_token: string, _contract: string, entity: string) => {
        if (entity === "failure" && fail) throw new OpcoApiError("private record or token", "private payload", 503, { secret: true });
        return { entity: entityDefinitionFixture };
      }),
      getAttendanceWorkflow: vi.fn(), getStateUpdateWorkflow: vi.fn(), getEntityRecords: vi.fn(),
    };
    const run = () => prewarmAssignedAppViewsOnce({ api, appViews: views, contractId: "contract", ownerKey: "org:owner", store, token: "secret-token" });
    await run();
    const serialized = JSON.stringify(store.offlinePreparationDiagnostics);
    const persisted = parseOfflinePreparationDiagnostics(serialized)!;
    expect(persisted).toMatchObject({ status: "failed", appViews: { completed: 11, failed: 1 } });
    expect(persisted.lastAppView?.result).toBe("success");
    expect(persisted.failedAppViews).toEqual([expect.objectContaining({
      appViewName: "Synthetic experience 0", stage: "definition_load", errorCode: "HTTP_ERROR", httpStatus: 503,
    })]);
    expect(persisted.runId).toMatch(/^prewarm-/);
    expect(serialized).not.toMatch(/private|secret-token|secret/);
    expect([...store.definitions.values()].filter(entry => entry.status === "ready")).toHaveLength(10);
    fail = false;
    await run();
    expect(store.offlinePreparationDiagnostics).toMatchObject({ status: "completed", failedAppViews: [], appViews: { completed: 11, failed: 0 } });
    expect(api.getEntityDefinition).toHaveBeenCalledTimes(4); // shared definitions are loaded once per run
  });

  it("keeps multiple failures with their own phases and resets them at the start of a new run", async () => {
    const views = ["definition-fails", "write-fails", "succeeds"].map((id) => ({
      ...appViewsFixture[0], type: "RECORDS" as const, id, name: `Synthetic ${id}`,
      config: { entityTypeId: id },
    }));
    let failing = true;
    store.failDefinitionUpsertFor = "write-fails";
    const api = {
      getEntityDefinition: vi.fn(async (_token: string, _contract: string, entity: string) => {
        if (failing && entity === "definition-fails") throw new OpcoApiError("private", "private", 403);
        return { entity: entityDefinitionFixture };
      }),
      getAttendanceWorkflow: vi.fn(), getStateUpdateWorkflow: vi.fn(), getEntityRecords: vi.fn(),
    };
    const updates: OfflinePreparationDiagnostics[] = [];
    const run = () => prewarmAssignedAppViewsOnce({ api, appViews: views, contractId: "contract", ownerKey: "org:owner", store, token: "test", onTelemetry: value => { updates.push(JSON.parse(JSON.stringify(value))); } });
    await run();
    const first = parseOfflinePreparationDiagnostics(JSON.stringify(store.offlinePreparationDiagnostics))!;
    expect(first.appViews).toEqual({ completed: 3, failed: 2, running: 0, total: 3 });
    expect(first.failedAppViews).toEqual([
      expect.objectContaining({ appViewName: "Synthetic definition-fails", stage: "definition_load", errorCode: "HTTP_ERROR", httpStatus: 403 }),
      expect.objectContaining({ appViewName: "Synthetic write-fails", stage: "sqlite_write", errorCode: "Error", httpStatus: null }),
    ]);
    expect(new Set(first.failedAppViews?.map(entry => entry.fingerprint)).size).toBe(2);
    failing = false;
    store.failDefinitionUpsertFor = null;
    updates.length = 0;
    await run();
    expect(updates[0].failedAppViews).toEqual([]);
    expect(updates[0].runId).not.toBe(first.runId);
    expect(updates.every(value => value.runId === updates[0].runId && value.failedAppViews?.length === 0)).toBe(true);
    expect(store.offlinePreparationDiagnostics?.status).toBe("completed");
  });

  it.each([
    ["UNIQUE constraint failed: private_column", "SQLITE_CONSTRAINT_UNIQUE"],
    ["Error finalizing statement: private_value", "STATEMENT_FINALIZATION_FAILED"],
    ["private_value", "Error"],
  ])("captures safe diagnostic categories without copying message %s", async (message, expectedCode) => {
    const api = {
      getEntityDefinition: vi.fn(async () => { throw new Error(message); }),
      getAttendanceWorkflow: vi.fn(), getStateUpdateWorkflow: vi.fn(), getEntityRecords: vi.fn(),
    };
    await prewarmAssignedAppViewsOnce({ api, appViews: [appViewsFixture[0]], contractId: "contract", ownerKey: "org:owner", store, token: "test" });
    const persisted = parseOfflinePreparationDiagnostics(JSON.stringify(store.offlinePreparationDiagnostics))!;
    expect(persisted.failedAppViews?.[0].errorCode).toBe(expectedCode);
    expect(JSON.stringify(persisted)).not.toContain("private_");
  });

  it("prepares records definitions, attendance statuses, source records, and the current month snapshots", async () => {
    const api = {
      getAttendanceWorkflow: vi.fn(async (_token, _contractId, _appViewId, query: { date: string }) => ({
        appView: { id: "view_workflow", name: "Tomar asistencia", slug: "tomar-asistencia" },
        contextFields: [{
          id: "shift_field",
          key: "turno",
          name: "Turno",
          options: [{ label: "Día", optionId: "shift_day", order: 0, value: "dia" }],
          required: true,
          type: "SELECT" as const,
        }],
        date: query.date,
        items: [],
        latest: [],
        sourceEntityType: { id: "entity_people", name: "Personas" },
        statuses: [
          { isDefaultCheckIn: true, label: "Presente", optionId: "status_present" },
          { isDefaultCheckIn: false, label: "Ausente", optionId: "status_absent" },
        ],
        summary: { totalRegistered: 0 },
        targetEntityType: { id: "entity_attendance", name: "Asistencias" },
      })),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, entityTypeId: string, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: entityTypeId === "entity_people" ? 1 : 0, totalPages: 1 },
        records: entityTypeId === "entity_people"
          ? [{ displayName: "Ana", id: "person_1", updatedAt: "2026-08-25T12:00:00.000Z", values: { nombre: "Ana" } }]
          : [],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: appViewsFixture,
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(api.getEntityDefinition).toHaveBeenCalledWith("token_1", "contract_1", "entity_1");
    expect(api.getAttendanceWorkflow).toHaveBeenCalledTimes(currentMonthDateKeys(new Date()).length);
    expect(api.getEntityRecords).toHaveBeenCalledWith("token_1", "contract_1", "entity_people", {
      page: 1,
      pageSize: 100,
    });
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_records")).resolves.toMatchObject({
      definition: { kind: "records" },
      status: "ready",
    });
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_workflow")).resolves.toMatchObject({
      definition: {
        kind: "state-update",
        stateFields: [{
          defaultOptionId: "status_present",
          fieldId: "field_attendance_status",
        }],
        extraFields: [{
          id: "shift_field",
          name: "Turno",
          options: [{
            value: "dia",
          }],
          required: true,
          type: "SELECT",
        }],
      },
      status: "ready",
    });
    const monthDates = currentMonthDateKeys(new Date());

    expect(store.snapshots).toHaveLength(monthDates.length);
    expect(store.snapshots[0]).toMatchObject({
      appViewId: "view_workflow",
      complete: true,
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "entity_attendance",
    });
    expect([...store.snapshots.map((snapshot) => snapshot.date)].sort()).toEqual([...monthDates].sort());
    expect(api.getEntityRecords).toHaveBeenCalledTimes(1);
    await expect(store.getAttendanceDaySnapshotHydration({
      appViewId: "view_workflow",
      contractId: "contract_1",
      date: monthDates[0],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "entity_attendance",
    })).resolves.toMatchObject({
      lastSuccessfulRefreshAt: expect.any(String),
    });
  });

  it("prepares RELATION context metadata without claiming or downloading its catalog", async () => {
    const api = {
      getAttendanceWorkflow: vi.fn(async (_token, _contract, _view, query: { date: string }) => ({ ...attendanceWorkflowResponse(query.date), contextFields: [{ id: "related", key: "related_key", name: "Related context", required: true, type: "RELATION" as const, config: { relation: { targetEntityTypeId: "catalog", relationKind: "ONE" } } }] })),
      getStateUpdateWorkflow: vi.fn(), getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async () => ({ pagination: { page: 1, pageSize: 100, total: 0, totalPages: 1 }, records: [] })),
    };
    await prewarmAssignedAppViewsOnce({ api, appViews: appViewsFixture, contractId: "contract_1", ownerKey: "org_1:user_1", store, token: "synthetic" });
    expect((await store.getAppViewDefinition("org_1:user_1", "contract_1", "view_workflow"))?.definition).toMatchObject({ kind: "state-update", extraFields: [expect.objectContaining({ type: "RELATION", config: { relation: { targetEntityTypeId: "catalog", relationKind: "ONE" } } })] });
    expect(api.getEntityRecords.mock.calls.some(call => (call as unknown[])[2] === "catalog")).toBe(false);
  });

  it("caches partial Attendance prewarm days without marking them as fully hydrated", async () => {
    const api = {
      getAttendanceWorkflow: vi.fn(async (_token, _contractId, _appViewId, query: { date: string }) => ({
        appView: { id: "view_workflow", name: "Tomar asistencia", slug: "tomar-asistencia" },
        date: query.date,
        items: [],
        latest: [{
          attendanceRecordId: "attendance_1",
          person: { displayName: "Ana", id: "person_1" },
          statusLabel: "Presente",
          statusOptionId: "status_present",
          updatedAt: "2026-08-25T12:00:00.000Z",
        }],
        sourceEntityType: { id: "entity_people", name: "Personas" },
        statuses: [
          { isDefaultCheckIn: true, label: "Presente", optionId: "status_present" },
        ],
        summary: { totalRegistered: 2 },
        targetEntityType: { id: "entity_attendance", name: "Asistencias" },
      })),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 1, totalPages: 1 },
        records: [{ displayName: "Ana", id: "person_1", updatedAt: "2026-08-25T12:00:00.000Z", values: { nombre: "Ana" } }],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[1]],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    const monthDates = currentMonthDateKeys(new Date());

    expect(store.snapshots).toHaveLength(monthDates.length);
    expect(store.snapshots.every((snapshot) => snapshot.complete === false)).toBe(true);
    expect(store.snapshots[0]).toMatchObject({
      complete: false,
    });
    await expect(store.getAttendanceDaySnapshotHydration({
      appViewId: "view_workflow",
      contractId: "contract_1",
      date: monthDates[0],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "entity_attendance",
    })).resolves.toBeNull();
  });

  it("builds current month date keys without including adjacent months", () => {
    expect(currentMonthDateKeys(new Date(2026, 1, 14))).toEqual([
      "2026-02-01",
      "2026-02-02",
      "2026-02-03",
      "2026-02-04",
      "2026-02-05",
      "2026-02-06",
      "2026-02-07",
      "2026-02-08",
      "2026-02-09",
      "2026-02-10",
      "2026-02-11",
      "2026-02-12",
      "2026-02-13",
      "2026-02-14",
      "2026-02-15",
      "2026-02-16",
      "2026-02-17",
      "2026-02-18",
      "2026-02-19",
      "2026-02-20",
      "2026-02-21",
      "2026-02-22",
      "2026-02-23",
      "2026-02-24",
      "2026-02-25",
      "2026-02-26",
      "2026-02-27",
      "2026-02-28",
    ]);
    expect(currentMonthDateKeys(new Date(2028, 1, 14))).toHaveLength(29);
  });

  it("limits concurrent Attendance month requests", async () => {
    let attendanceCalls = 0;
    let activeMonthRequests = 0;
    let maxMonthRequests = 0;
    const api = {
      getAttendanceWorkflow: vi.fn(async (_token, _contractId, _appViewId, query: { date: string }) => {
        attendanceCalls += 1;

        if (attendanceCalls > 1) {
          activeMonthRequests += 1;
          maxMonthRequests = Math.max(maxMonthRequests, activeMonthRequests);
          await new Promise((resolve) => setTimeout(resolve, 0));
          activeMonthRequests -= 1;
        }

        return attendanceWorkflowResponse(query.date);
      }),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 1, totalPages: 1 },
        records: [{ displayName: "Ana", id: "person_1", updatedAt: "2026-08-25T12:00:00.000Z", values: { nombre: "Ana" } }],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[1]],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(maxMonthRequests).toBeLessThanOrEqual(ATTENDANCE_MONTH_PREWARM_CONCURRENCY);
    expect(maxMonthRequests).toBeGreaterThan(1);
  });

  it("continues hydrating other Attendance month days when one day fails", async () => {
    const monthDates = currentMonthDateKeys(new Date());
    const failedDate = monthDates.find((date) => date !== formatLocalDateInput(new Date())) ?? monthDates[0];
    const api = {
      getAttendanceWorkflow: vi.fn(async (_token, _contractId, _appViewId, query: { date: string }) => {
        if (query.date === failedDate) {
          throw new Error("day failed");
        }

        return attendanceWorkflowResponse(query.date);
      }),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 1, totalPages: 1 },
        records: [{ displayName: "Ana", id: "person_1", updatedAt: "2026-08-25T12:00:00.000Z", values: { nombre: "Ana" } }],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[1]],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(store.snapshots.map((snapshot) => snapshot.date)).not.toContain(failedDate);
    expect(store.snapshots).toHaveLength(monthDates.length - 1);
    await expect(store.getAttendanceDaySnapshotHydration({
      appViewId: "view_workflow",
      contractId: "contract_1",
      date: failedDate,
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "entity_attendance",
    })).resolves.toBeNull();
    await expect(store.getAttendanceDaySnapshotHydration({
      appViewId: "view_workflow",
      contractId: "contract_1",
      date: monthDates.find((date) => date !== failedDate)!,
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "entity_attendance",
    })).resolves.toMatchObject({
      lastSuccessfulRefreshAt: expect.any(String),
    });
  });

  it("does not duplicate concurrent prewarm triggers for the same owner and contract", async () => {
    const api = {
      getAttendanceWorkflow: vi.fn(async (_token, _contractId, _appViewId, query: { date: string }) => ({
        appView: { id: "view_workflow", name: "Tomar asistencia", slug: "tomar-asistencia" },
        date: query.date,
        items: [],
        latest: [],
        sourceEntityType: { id: "entity_people", name: "Personas" },
        statuses: [],
        summary: { totalRegistered: 0 },
        targetEntityType: { id: "entity_attendance", name: "Asistencias" },
      })),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 0, totalPages: 1 },
        records: [],
      })),
    };

    await Promise.all([
      prewarmAssignedAppViewsOnce({
        api,
        appViews: appViewsFixture,
        contractId: "contract_1",
        ownerKey: "org_1:user_1",
        store,
        token: "token_1",
      }),
      prewarmAssignedAppViewsOnce({
        api,
        appViews: appViewsFixture,
        contractId: "contract_1",
        ownerKey: "org_1:user_1",
        store,
        token: "token_1",
      }),
    ]);

    expect(api.getAttendanceWorkflow).toHaveBeenCalledTimes(currentMonthDateKeys(new Date()).length);
    expect(api.getEntityDefinition).toHaveBeenCalledTimes(2);
  });

  it("reuses a shared source entity definition within one prewarm run", async () => {
    const stateUpdateView: AppView = {
      config: {
        historyMode: "append",
        sourceEntityTypeId: "entity_1",
        stateFields: [],
        subjectFieldId: "field_equipment",
        targetEntityTypeId: "entity_states",
        uniqueness: "subject",
        workflowKey: "state-update",
      },
      icon: "workflow",
      id: "view_equipment_state",
      name: "Estado de equipos",
      slug: "estado-equipos",
      sortOrder: 3,
      type: "WORKFLOW",
    };
    const api = {
      getAttendanceWorkflow: vi.fn(),
      getStateUpdateWorkflow: vi.fn(async () => ({
        appView: { id: stateUpdateView.id, name: stateUpdateView.name, slug: stateUpdateView.slug },
        historyMode: "append",
        sourceEntityType: { id: "entity_1", name: "Equipos" },
        subjectFieldId: "field_equipment",
        targetEntityType: { id: "entity_states", name: "Estados" },
        uniqueness: "subject",
      }) as StateUpdateResponse),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 0, totalPages: 1 },
        records: [],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[0], stateUpdateView],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(api.getEntityDefinition).toHaveBeenCalledTimes(1);
    expect(api.getEntityDefinition).toHaveBeenCalledWith("token_1", "contract_1", "entity_1");
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_records")).resolves.toMatchObject({
      status: "ready",
    });
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", stateUpdateView.id)).resolves.toMatchObject({
      status: "ready",
    });
  });

  it("records sanitized prewarm telemetry from running to completed", async () => {
    const telemetry: OfflinePreparationDiagnostics[] = [];
    const api = {
      getAttendanceWorkflow: vi.fn(),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[0]],
      contractId: "contract_1",
      onTelemetry: (diagnostics) => {
        telemetry.push(diagnostics);
      },
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(telemetry[0]).toMatchObject({
      appViews: { completed: 0, failed: 0, running: 1, total: 1 },
      status: "running",
    });
    expect(telemetry.at(-1)).toMatchObject({
      appViews: { completed: 1, failed: 0, running: 0, total: 1 },
      status: "completed",
    });
    expect(telemetry.at(-1)?.lastAppView?.fingerprint).toMatch(/^fp_/);
    expect(telemetry.at(-1)?.scopeKey).toBe(offlinePreparationScopeKey("org_1:user_1", "contract_1"));
    expect(JSON.stringify(telemetry)).not.toContain("view_records");
    await expect(store.getOfflinePreparationDiagnostics("org_1:user_1")).resolves.toMatchObject({
      status: "completed",
    });
  });

  it("isolates offline preparation results by owner and contract", () => {
    const diagnostics = {
      appViews: { completed: 1, failed: 0, running: 0, total: 1 },
      lastAppView: null,
      prewarmCompletedAt: "2026-09-22T10:00:01.000Z",
      prewarmDurationMs: 1000,
      prewarmStartedAt: "2026-09-22T10:00:00.000Z",
      scopeKey: offlinePreparationScopeKey("owner_1", "contract_1"),
      slow: false,
      slowestStages: [],
      status: "completed" as const,
    };

    expect(isOfflinePreparationDiagnosticsCurrent(diagnostics, "owner_1", "contract_1")).toBe(true);
    expect(isOfflinePreparationDiagnosticsCurrent(diagnostics, "owner_1", "contract_2")).toBe(false);
    expect(isOfflinePreparationDiagnosticsCurrent(diagnostics, "owner_2", "contract_1")).toBe(false);
    expect(isOfflinePreparationDiagnosticsCurrent({ ...diagnostics, scopeKey: null }, "owner_1", "contract_1")).toBe(false);
  });

  it("identifies a slow AppView stage without changing prewarm behavior", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-08-30T10:00:00.000Z"));
    const api = {
      getAttendanceWorkflow: vi.fn(),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => {
        vi.setSystemTime(new Date(Date.now() + OFFLINE_PREPARATION_SLOW_THRESHOLD_MS + 1));
        return { entity: entityDefinitionFixture };
      }),
      getEntityRecords: vi.fn(),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[0]],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(store.offlinePreparationDiagnostics?.slow).toBe(true);
    expect(store.offlinePreparationDiagnostics?.slowestStages[0]).toMatchObject({
      stage: "definition_load",
    });
  });

  it("records failed AppViews without hiding completed ones", async () => {
    const api = {
      getAttendanceWorkflow: vi.fn(),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi
        .fn()
        .mockResolvedValueOnce({ entity: entityDefinitionFixture })
        .mockRejectedValueOnce(new Error("boom")),
      getEntityRecords: vi.fn(),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [
        appViewsFixture[0],
        {
          ...appViewsFixture[0],
          config: { entityTypeId: "entity_failed" },
          id: "view_failed",
          type: "RECORDS" as const,
        },
      ],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(store.offlinePreparationDiagnostics).toMatchObject({
      appViews: { completed: 2, failed: 1, running: 0, total: 2 },
      status: "failed",
    });
  });

  it("waits for every AppView after a local failure-marker error and allows a later successful retry", async () => {
    const failingView = {
      ...appViewsFixture[0],
      config: { entityTypeId: "entity_1" },
      type: "RECORDS" as const,
    } satisfies AppView;
    const succeedingView: AppView = {
      ...appViewsFixture[0],
      config: { entityTypeId: "entity_2" },
      id: "view_records_2",
      name: "Second records view",
      slug: "second-records-view",
      type: "RECORDS" as const,
    };
    let resolveSecondDefinition!: (value: { entity: EntityDefinition }) => void;
    const secondDefinition = new Promise<{ entity: EntityDefinition }>((resolve) => {
      resolveSecondDefinition = resolve;
    });
    const telemetry: OfflinePreparationDiagnostics[] = [];
    const api = {
      getAttendanceWorkflow: vi.fn(),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn((_token: string, _contractId: string, entityTypeId: string) =>
        entityTypeId === "entity_1" ? Promise.reject(new Error("definition unavailable")) : secondDefinition,
      ),
      getEntityRecords: vi.fn(),
    };

    await store.upsertAppViewDefinition({
      appViewId: failingView.id,
      appViewType: failingView.type,
      contractId: "contract_1",
      definition: { appView: failingView, entityDefinition: entityDefinitionFixture, kind: "records" },
      lastPreparedAt: "2026-09-29T10:00:00.000Z",
      ownerKey: "org_1:user_1",
      status: "ready",
      workflowKey: null,
    });
    store.failDefinitionUpsertFor = failingView.id;

    const params = {
      api,
      appViews: [failingView, succeedingView],
      contractId: "contract_1",
      onTelemetry: (diagnostics: OfflinePreparationDiagnostics) => {
        telemetry.push(diagnostics);
      },
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
      trigger: "home" as const,
    };
    const firstRun = prewarmAssignedAppViewsOnce(params);

    await vi.waitFor(() => expect(api.getEntityDefinition).toHaveBeenCalledTimes(2));
    const duplicateTrigger = prewarmAssignedAppViewsOnce({ ...params, trigger: "reconnect" });

    expect(duplicateTrigger).toBe(firstRun);
    resolveSecondDefinition({ entity: entityDefinitionFixture });
    await expect(firstRun).resolves.toBeUndefined();

    const firstTerminalIndex = telemetry.findIndex((entry) => entry.status !== "running");
    expect(firstTerminalIndex).toBeGreaterThanOrEqual(0);
    expect(telemetry.slice(firstTerminalIndex + 1)).toEqual([]);
    expect(telemetry[firstTerminalIndex]).toMatchObject({
      appViews: { completed: 2, failed: 1, running: 0, total: 2 },
      status: "failed",
      trigger: "home",
    });
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", failingView.id)).resolves.toMatchObject({
      definition: { kind: "records" },
      status: "ready",
    });

    store.failDefinitionUpsertFor = null;
    api.getEntityDefinition.mockResolvedValue({ entity: entityDefinitionFixture });
    await prewarmAssignedAppViewsOnce({ ...params, trigger: "manual-retry" });

    expect(telemetry.at(-1)).toMatchObject({
      appViews: { completed: 2, failed: 0, running: 0, total: 2 },
      status: "completed",
      trigger: "manual-retry",
    });
    expect(telemetry.at(-1)?.runId).not.toBe(telemetry[firstTerminalIndex].runId);
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", failingView.id)).resolves.toMatchObject({
      definition: { kind: "records" },
      status: "ready",
    });
  });

  it("does not let telemetry failures block the actual prewarm", async () => {
    store.failTelemetry = true;
    const api = {
      getAttendanceWorkflow: vi.fn(),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[0]],
      contractId: "contract_1",
      onTelemetry: () => {
        throw new Error("diagnostics unavailable");
      },
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_records")).resolves.toMatchObject({
      status: "ready",
    });
  });

  it("marks an empty Attendance source hydration as a successful full refresh", async () => {
    const api = {
      getAttendanceWorkflow: vi.fn(async () => ({
        appView: { id: "view_workflow", name: "Tomar asistencia", slug: "tomar-asistencia" },
        date: "2026-08-25",
        items: [],
        latest: [],
        sourceEntityType: { id: "entity_people", name: "Personas" },
        statuses: [],
        summary: { totalRegistered: 0 },
        targetEntityType: { id: "entity_attendance", name: "Asistencias" },
      })),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 0, totalPages: 1 },
        records: [],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[1]],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    await expect(store.getSyncTelemetry({
      contractId: "contract_1",
      entityTypeId: "entity_people",
      ownerKey: "org_1:user_1",
    })).resolves.toMatchObject({
      lastFullRefreshCompletedAt: expect.any(String),
      lastSuccessfulSyncAt: expect.any(String),
      syncPhase: "idle",
    });
  });

  it("keeps a previous ready definition when a later prewarm hits a network error", async () => {
    const api = {
      getAttendanceWorkflow: vi.fn(async () => {
        throw new OpcoNetworkError();
      }),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi
        .fn()
        .mockResolvedValueOnce({ entity: entityDefinitionFixture })
        .mockRejectedValueOnce(new OpcoNetworkError()),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 0, totalPages: 1 },
        records: [],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[0]],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });
    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[0]],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_records")).resolves.toMatchObject({
      definition: { kind: "records" },
      status: "ready",
    });
  });

  it("stores subject-only state-update definitions with normalized empty collections", async () => {
    const stateUpdateView: AppView = {
      config: {
        historyMode: "append",
        sourceEntityTypeId: "procedures",
        stateFields: [{ fieldId: "field_status", required: true }],
        subjectFieldId: "field_procedure",
        targetEntityTypeId: "versions",
        uniqueness: "subject",
        workflowKey: "state-update",
      },
      icon: "workflow",
      id: "view_state_update",
      name: "Versionado",
      slug: "versionado",
      sortOrder: 5,
      type: "WORKFLOW",
    };
    const api = {
      getAttendanceWorkflow: vi.fn(),
      getStateUpdateWorkflow: vi.fn(async () => ({
        appView: { id: "view_state_update", name: "Versionado", slug: "versionado" },
        historyMode: "append",
        sourceEntityType: { id: "procedures", name: "Procedimientos" },
        subjectFieldId: "field_procedure",
        targetEntityType: { id: "versions", name: "Versionado" },
        uniqueness: "subject",
      }) as StateUpdateResponse),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 0, totalPages: 1 },
        records: [],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [stateUpdateView],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(api.getStateUpdateWorkflow).toHaveBeenCalledWith("token_1", "contract_1", "view_state_update", {
      date: undefined,
    });
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_state_update")).resolves.toMatchObject({
      definition: {
        dateFieldId: undefined,
        extraFields: [],
        historyMode: "append",
        kind: "state-update",
        sourceEntityTypeId: "procedures",
        stateFields: [],
        subjectFieldId: "field_procedure",
        targetEntityTypeId: "versions",
        uniqueness: "subject",
      },
      status: "ready",
    });
  });

  it("persists the initial state-update snapshot before completing prewarm", async () => {
    const stateUpdateView: AppView = {
      config: {
        historyMode: "append",
        sourceEntityTypeId: "procedures",
        stateFields: [{ fieldId: "field_status", required: true }],
        subjectFieldId: "field_procedure",
        targetEntityTypeId: "versions",
        uniqueness: "subject",
        workflowKey: "state-update",
      },
      icon: "workflow",
      id: "view_state_update",
      name: "Versionado Procedimientos",
      slug: "versionado-procedimientos",
      sortOrder: 5,
      type: "WORKFLOW",
    };
    const api = {
      getAttendanceWorkflow: vi.fn(),
      getStateUpdateWorkflow: vi.fn(async () => ({
        appView: {
          id: stateUpdateView.id,
          name: stateUpdateView.name,
          slug: stateUpdateView.slug,
        },
        extraFields: [],
        historyMode: "append",
        items: [],
        latest: [{
          recordId: "version_1",
          stateValues: [],
          subject: { displayName: "Procedimiento de prueba", id: "procedure_1" },
          updatedAt: "2026-10-02T12:00:00.000Z",
        }],
        sourceEntityType: { id: "procedures", name: "Procedimientos" },
        stateFields: [],
        subjectFieldId: "field_procedure",
        summary: { totalRegistered: 1 },
        targetEntityType: { id: "versions", name: "Versionado" },
        uniqueness: "subject",
      }) as StateUpdateResponse),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 1, totalPages: 1 },
        records: [{
          displayName: "Procedimiento de prueba",
          id: "procedure_1",
          updatedAt: "2026-10-02T11:00:00.000Z",
          values: {},
        }],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [stateUpdateView],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    expect(store.offlinePreparationDiagnostics).toMatchObject({
      appViews: { completed: 1, failed: 0, total: 1 },
      status: "completed",
    });
    expect(store.snapshots).toEqual([expect.objectContaining({
      appViewId: "view_state_update",
      complete: true,
      contractId: "contract_1",
      latest: [expect.objectContaining({ recordId: "version_1" })],
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "versions",
    })]);
    await expect(store.getStateUpdateSnapshotCoverage({
      appViewId: "view_state_update",
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "versions",
    })).resolves.toMatchObject({
      status: "complete",
      total: 1,
    });
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_state_update")).resolves.toMatchObject({
      definition: {
        sourceEntityTypeName: "Procedimientos",
        targetEntityTypeName: "Versionado",
      },
    });
  });

  it("marks paginated state-update preparation partial and does not complete when snapshot persistence fails", async () => {
    const stateUpdateView = stateUpdateAppViewFixture();
    const api = stateUpdatePrewarmApi(stateUpdateView, {
      hasMore: true,
      page: 1,
      pageSize: 20,
      total: 21,
    });

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [stateUpdateView],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    await expect(store.getStateUpdateSnapshotCoverage({
      appViewId: stateUpdateView.id,
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      targetEntityTypeId: "versions",
    })).resolves.toMatchObject({ status: "partial" });

    const failingStore = new MemoryPrewarmStore();
    failingStore.failSnapshotUpsert = true;
    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [stateUpdateView],
      contractId: "contract_2",
      ownerKey: "org_1:user_1",
      store: failingStore,
      token: "token_1",
    });

    expect(failingStore.offlinePreparationDiagnostics).toMatchObject({
      appViews: { completed: 1, failed: 1, total: 1 },
      status: "failed",
    });
    expect(failingStore.coverage).toEqual(new Map());
  });

  it("isolates definitions by owner and contract and reconciles revoked AppViews", async () => {
    const api = {
      getAttendanceWorkflow: vi.fn(async () => ({
        appView: { id: "view_workflow", name: "Tomar asistencia", slug: "tomar-asistencia" },
        date: "2026-08-25",
        items: [],
        latest: [],
        sourceEntityType: { id: "entity_people", name: "Personas" },
        statuses: [],
        summary: { totalRegistered: 0 },
        targetEntityType: { id: "entity_attendance", name: "Asistencias" },
      })),
      getStateUpdateWorkflow: vi.fn(),
      getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
      getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
        pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 0, totalPages: 1 },
        records: [],
      })),
    };

    await prewarmAssignedAppViewsOnce({
      api,
      appViews: appViewsFixture,
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });
    await prewarmAssignedAppViewsOnce({
      api,
      appViews: [appViewsFixture[0]],
      contractId: "contract_1",
      ownerKey: "org_1:user_1",
      store,
      token: "token_1",
    });

    await expect(store.getAppViewDefinition("org_1:user_2", "contract_1", "view_records")).resolves.toBeNull();
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_2", "view_records")).resolves.toBeNull();
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_workflow")).resolves.toBeNull();
    await expect(store.getAppViewDefinition("org_1:user_1", "contract_1", "view_records")).resolves.toMatchObject({
      status: "ready",
    });
  });
});

class MemoryPrewarmStore implements AppViewDefinitionCache {
  navigation = new Map<string, { views: AppView[]; syncedAt: string }>();
  async upsertAppViews(ownerKey: string, contractId: string, views: AppView[], syncedAt: string) {
    this.navigation.set(JSON.stringify([ownerKey, contractId]), { views, syncedAt });
  }
  definitions = new Map<string, CachedAppViewDefinition>();
  entityDefinitions = new Map<string, EntityDefinition>();
  failDefinitionUpsertFor: string | null = null;
  failTelemetry = false;
  offlinePreparationDiagnostics: OfflinePreparationDiagnostics | null = null;
  records = new Map<string, CachedEntityRecord[]>();
  snapshots: UpsertStateUpdateSnapshotInput[] = [];
  attendanceHydration = new Map<string, AttendanceDaySnapshotHydration>();
  coverage = new Map<string, StateUpdateSnapshotCoverage>();
  failSnapshotUpsert = false;
  telemetry = new Map<string, SyncTelemetry>();

  async getOfflinePreparationDiagnostics(_ownerKey: string) {
    return this.offlinePreparationDiagnostics;
  }

  async setOfflinePreparationDiagnostics(_ownerKey: string, diagnostics: OfflinePreparationDiagnostics) {
    if (this.failTelemetry) {
      throw new Error("telemetry unavailable");
    }

    this.offlinePreparationDiagnostics = diagnostics;
  }

  async getAppViewDefinition(ownerKey: string, contractId: string, appViewId: string) {
    return this.definitions.get(`${ownerKey}:${contractId}:${appViewId}`) ?? null;
  }

  async listAppViewDefinitions(ownerKey: string, contractId: string) {
    return [...this.definitions.values()].filter(
      (definition) => definition.ownerKey === ownerKey && definition.contractId === contractId,
    );
  }

  async reconcileAppViewDefinitions(ownerKey: string, contractId: string, assignedAppViewIds: string[]) {
    for (const [key, definition] of this.definitions) {
      if (
        definition.ownerKey === ownerKey &&
        definition.contractId === contractId &&
        !assignedAppViewIds.includes(definition.appViewId)
      ) {
        this.definitions.delete(key);
      }
    }
  }

  async upsertAppViewDefinition(input: UpsertAppViewDefinitionInput) {
    if (input.appViewId === this.failDefinitionUpsertFor) {
      throw new Error("definition write unavailable");
    }

    this.definitions.set(`${input.ownerKey}:${input.contractId}:${input.appViewId}`, {
      appViewId: input.appViewId,
      appViewType: input.appViewType,
      contractId: input.contractId,
      definition: input.definition,
      lastPreparedAt: input.lastPreparedAt,
      ownerKey: input.ownerKey,
      status: input.status,
      workflowKey: input.workflowKey ?? null,
    });
  }

  async upsertEntityDefinition(
    contractId: string,
    entityTypeId: string,
    definition: EntityDefinition,
    _syncedAt: string,
  ) {
    this.entityDefinitions.set(`${contractId}:${entityTypeId}`, definition);
  }

  async listCachedRecords({
    contractId,
    entityTypeId,
    ownerKey,
    page = 1,
    pageSize = 25,
  }: {
    contractId: string;
    entityTypeId: string;
    ownerKey: string;
    page?: number;
    pageSize?: number;
  }) {
    const records = this.records.get(`${ownerKey}:${contractId}:${entityTypeId}`) ?? [];

    return {
      fromCache: true,
      offline: false,
      pagination: {
        page,
        pageSize,
        total: records.length,
        totalPages: Math.max(1, Math.ceil(records.length / pageSize)),
      },
      records: records.slice((page - 1) * pageSize, page * pageSize),
    };
  }

  async reconcileRemoteRecordsSnapshot({
    contractId,
    entityTypeId,
    ownerKey,
    records,
  }: {
    contractId: string;
    entityTypeId: string;
    ownerKey: string;
    records: EntityRecord[];
  }) {
    this.records.set(`${ownerKey}:${contractId}:${entityTypeId}`, records.map((record) => ({
      ...record,
      conflictRemoteDisplayName: null,
      conflictRemoteUpdatedAt: null,
      conflictRemoteValues: null,
      localId: record.id,
      remoteUpdatedAt: record.updatedAt,
      serverId: record.id,
      syncErrorCode: null,
      syncErrorMessage: null,
      syncStatus: "synced",
    })));
  }

  async upsertStateUpdateSnapshot(input: UpsertStateUpdateSnapshotInput) {
    if (this.failSnapshotUpsert) {
      throw new Error("snapshot write unavailable");
    }
    this.snapshots.push(input);

    return { staleSyncedRemoved: input.complete ? 1 : 0, contentVerified: true };
  }

  async getStateUpdateSnapshotCoverage(input: StateUpdateScope) {
    return this.coverage.get(stateUpdateCoverageKey(input)) ?? null;
  }

  async markStateUpdateSnapshotCoverage(input: StateUpdateSnapshotCoverageInput) {
    this.coverage.set(stateUpdateCoverageKey(input), {
      downloadedThroughPage: input.pagination.page,
      lastSuccessfulRefreshAt: input.refreshedAt ?? new Date().toISOString(),
      pageSize: input.pagination.pageSize,
      status: input.pagination.page === 1 && !input.pagination.hasMore ? "complete" : "partial",
      total: input.pagination.total,
    });
  }

  async getAttendanceDaySnapshotHydration(input: AttendanceDaySnapshotScope) {
    return this.attendanceHydration.get(attendanceHydrationKey(input)) ?? null;
  }

  async markAttendanceDaySnapshotHydrated(input: AttendanceDaySnapshotScope & { refreshedAt?: string }) {
    this.attendanceHydration.set(attendanceHydrationKey(input), {
      lastSuccessfulRefreshAt: input.refreshedAt ?? new Date().toISOString(),
    });
  }

  async getSyncTelemetry(scope: SyncTelemetryScope) {
    return this.telemetry.get(telemetryKey(scope)) ?? null;
  }

  async markSyncPhase(input: SyncTelemetryScope & { attemptedAt?: string; phase: SyncPhase }) {
    const current = this.telemetry.get(telemetryKey(input)) ?? emptySyncTelemetry(input);

    this.telemetry.set(telemetryKey(input), {
      ...current,
      lastSyncAttemptAt: input.attemptedAt ?? new Date().toISOString(),
      syncPhase: input.phase,
    });
  }

  async markSyncPhaseCompleted(input: SyncTelemetryScope & { completedAt?: string; phase: SyncErrorPhase }) {
    const current = this.telemetry.get(telemetryKey(input)) ?? emptySyncTelemetry(input);
    const completedAt = input.completedAt ?? new Date().toISOString();

    this.telemetry.set(telemetryKey(input), {
      ...current,
      lastFullRefreshCompletedAt: input.phase === "refreshing" ? completedAt : current.lastFullRefreshCompletedAt,
      lastReconcileCompletedAt: input.phase === "reconciling" ? completedAt : current.lastReconcileCompletedAt,
      lastSuccessfulSyncAt: input.phase === "reconciling" ? completedAt : current.lastSuccessfulSyncAt,
      lastSyncErrorAt: null,
      lastSyncErrorCode: null,
      lastSyncErrorPhase: null,
      syncPhase: "idle",
    });
  }
}

function telemetryKey(scope: SyncTelemetryScope) {
  return `${scope.ownerKey}:${scope.contractId}:${scope.entityTypeId}`;
}

function attendanceHydrationKey(scope: AttendanceDaySnapshotScope) {
  return `${scope.ownerKey}:${scope.contractId}:${scope.appViewId}:${scope.targetEntityTypeId}:${scope.date}`;
}

function stateUpdateCoverageKey(scope: StateUpdateScope) {
  return `${scope.ownerKey}:${scope.contractId}:${scope.appViewId}:${scope.targetEntityTypeId}:${scope.date ?? "all"}`;
}

function stateUpdateAppViewFixture(): AppView {
  return {
    config: {
      historyMode: "append",
      sourceEntityTypeId: "procedures",
      stateFields: [],
      subjectFieldId: "field_procedure",
      targetEntityTypeId: "versions",
      uniqueness: "subject",
      workflowKey: "state-update",
    },
    icon: "workflow",
    id: "view_state_update_partial",
    name: "Versionado Procedimientos",
    slug: "versionado-procedimientos",
    sortOrder: 5,
    type: "WORKFLOW",
  };
}

function stateUpdatePrewarmApi(
  appView: AppView,
  latestPagination: NonNullable<StateUpdateResponse["latestPagination"]>,
) {
  return {
    getAttendanceWorkflow: vi.fn(),
    getStateUpdateWorkflow: vi.fn(async () => ({
      appView: { id: appView.id, name: appView.name, slug: appView.slug },
      extraFields: [],
      historyMode: "append" as const,
      items: [],
      latest: [],
      latestPagination,
      sourceEntityType: { id: "procedures", name: "Procedimientos" },
      stateFields: [],
      subjectFieldId: "field_procedure",
      summary: { totalRegistered: latestPagination.total },
      targetEntityType: { id: "versions", name: "Versionado" },
      uniqueness: "subject" as const,
    })),
    getEntityDefinition: vi.fn(async () => ({ entity: entityDefinitionFixture })),
    getEntityRecords: vi.fn(async (_token, _contractId, _entityTypeId, query?: { page?: number; pageSize?: number }) => ({
      pagination: { page: query?.page ?? 1, pageSize: query?.pageSize ?? 100, total: 0, totalPages: 1 },
      records: [],
    })),
  };
}

function attendanceWorkflowResponse(date: string): AttendanceResponse {
  return {
    appView: { id: "view_workflow", name: "Tomar asistencia", slug: "tomar-asistencia" },
    date,
    items: [],
    latest: [],
    sourceEntityType: { id: "entity_people", name: "Personas" },
    statuses: [
      { isDefaultCheckIn: true, label: "Presente", optionId: "status_present" },
    ],
    summary: { totalRegistered: 0 },
    targetEntityType: { id: "entity_attendance", name: "Asistencias" },
  };
}

function formatLocalDateInput(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

it("does not announce complete preparation without visual metadata, while preserving the usable workflow definition",async()=>{
 const store=new MemoryPrewarmStore();const base=appViewsFixture[1] as Extract<AppView,{type:"WORKFLOW"}>;const config={version:1 as const,titleFieldIds:["visual-name"],secondaryFieldIds:[]};const view={...base,config:{...base.config,subjectPresentation:config}};
 const fields=[{id:"visual-name",key:"nombre",name:"Nombre visual",type:"TEXT",multiple:false}];const definition={version:1 as const,sourceEntityTypeId:"entity_people",config,fields,fingerprint:presentationFingerprint("entity_people",config,fields)};let prepared=false;
 const api={getAttendanceWorkflow:vi.fn(async(_t:string,_c:string,_v:string,q:{date:string})=>({...attendanceWorkflowResponse(q.date),...(prepared?{subjectPresentation:definition}:{})})),getStateUpdateWorkflow:vi.fn(),getEntityDefinition:vi.fn(async()=>({entity:entityDefinitionFixture})),getEntityRecords:vi.fn(async(_t:string,_c:string,_e:string,q?:{page?:number;pageSize?:number})=>({records:[{id:"one",displayName:"Legacy",updatedAt:"2026-10-28T10:00:00.000Z",values:{nombre:"Nombre preparado"}}],pagination:{page:q?.page??1,pageSize:q?.pageSize??100,total:1,totalPages:1}}))};
 const run=()=>prewarmAssignedAppViewsOnce({api,appViews:[view],contractId:"contract_1",ownerKey:"org_1:user_1",store,token:"synthetic"});await run();expect(store.offlinePreparationDiagnostics).toMatchObject({status:"failed",appViews:{failed:1}});expect(await store.getAppViewDefinition("org_1:user_1","contract_1",view.id)).toMatchObject({status:"ready",definition:{kind:"state-update"}});
 prepared=true;await run();expect(store.offlinePreparationDiagnostics).toMatchObject({status:"completed",appViews:{failed:0}});
});

// This existing harness models a revision-capable records endpoint.
const prewarmAssignedAppViewsOnce: typeof verified_prewarmAssignedAppViewsOnce = input => verified_prewarmAssignedAppViewsOnce({...input,api:revisionCapableRecordsFixture(input.api)});
