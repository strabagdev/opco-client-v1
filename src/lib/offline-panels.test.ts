import { describe, expect, it, vi } from "vitest";

import { PanelSnapshotScope } from "./local-db";
import { loadPanelDatasetWithOfflineCache, PANEL_DISCOVERY_SNAPSHOT_DATASET_ID } from "./offline-panels";
import { OpcoNetworkError, PanelResponse } from "./opco-api";

declare const require: (id: string) => { readFileSync: (path: string, encoding: string) => string };

describe("offline panel cache", () => {
  it("stores successful PANEL dataset responses and falls back to compatible snapshots on network errors", async () => {
    const store = new MemoryPanelStore();
    const panel = panelResponse("revision_1");
    const api = {
      getPanel: vi.fn()
        .mockResolvedValueOnce(panel)
        .mockRejectedValueOnce(new OpcoNetworkError()),
    };

    await expect(loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: {
        datasetId: "records",
        filters: { status: "option_1" },
        page: 1,
        pageSize: 25,
        search: "PET",
      },
      store,
      token: "token_1",
    })).resolves.toMatchObject({
      fromCache: false,
      offline: false,
      panel,
    });

    await expect(loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      configRevision: "revision_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: {
        datasetId: "records",
        filters: { status: "option_1" },
        page: 1,
        pageSize: 25,
        search: "PET",
      },
      store,
      token: "token_1",
    })).resolves.toMatchObject({
      fromCache: true,
      offline: true,
      panel: {
        metrics: [
          expect.objectContaining({
            id: "total-records",
            value: 7,
          }),
        ],
      },
    });
  });

  it("rejects snapshots with an incompatible configRevision", async () => {
    const store = new MemoryPanelStore();
    const api = {
      getPanel: vi.fn()
        .mockResolvedValueOnce(panelResponse("revision_old"))
        .mockRejectedValueOnce(new OpcoNetworkError()),
    };

    await loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: {
        datasetId: "records",
        page: 1,
        pageSize: 25,
      },
      store,
      token: "token_1",
    });

    await expect(loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      configRevision: "revision_new",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: {
        datasetId: "records",
        page: 1,
        pageSize: 25,
      },
      store,
      token: "token_1",
    })).rejects.toBeInstanceOf(OpcoNetworkError);
  });

  it("keeps a composed result inside one matching filter snapshot", async () => {
    const store = new MemoryPanelStore();
    const panel = { ...panelResponse("revision_1"), moduleResults: [{ moduleId: "combined", value: 0.75, reason: null }] };
    const api = { getPanel: vi.fn().mockResolvedValueOnce(panel).mockRejectedValue(new OpcoNetworkError()) };
    const base = { api, appViewId: "panel_1", contractId: "contract_1", ownerKey: "owner_1", token: "token_1", store };
    await loadPanelDatasetWithOfflineCache({ ...base, query: { datasetId: "records", filters: { status: "a" }, page: 1, pageSize: 25 } });
    const cached = await loadPanelDatasetWithOfflineCache({ ...base, configRevision: "revision_1",
      query: { datasetId: "records", filters: { status: "a" }, page: 1, pageSize: 25 } });
    expect(cached.panel.moduleResults).toEqual([{ moduleId: "combined", value: 0.75, reason: null }]);
    await expect(loadPanelDatasetWithOfflineCache({ ...base, configRevision: "revision_1",
      query: { datasetId: "records", filters: { status: "b" }, page: 1, pageSize: 25 } }))
      .rejects.toBeInstanceOf(OpcoNetworkError);
  });

  it("requires a known config revision before using a composed snapshot offline", async () => {
    const store = new MemoryPanelStore();
    const api = { getPanel: vi.fn().mockResolvedValueOnce(panelResponse("revision_1")).mockRejectedValue(new OpcoNetworkError()) };
    const base = { api, appViewId: "panel_1", contractId: "contract_1", ownerKey: "owner_1", token: "token_1", store,
      query: { datasetId: "records", page: 1, pageSize: 25 } };
    await loadPanelDatasetWithOfflineCache(base);
    await expect(loadPanelDatasetWithOfflineCache({ ...base, requireConfigRevision: true }))
      .rejects.toBeInstanceOf(OpcoNetworkError);
  });

  it("preserves KPI currencyCode and percentScale in offline PANEL snapshots", async () => {
    const store = new MemoryPanelStore();
    const panel: PanelResponse = {
      ...panelResponse("revision_1"),
      metrics: [
        {
          calculatedAt: "2026-09-09T12:00:00.000Z",
          datasetId: "records",
          id: "amount",
          value: 1200,
          valueType: "NUMBER",
        },
        {
          calculatedAt: "2026-09-09T12:00:00.000Z",
          datasetId: "records",
          id: "progress",
          value: 0.25,
          valueType: "NUMBER",
        },
      ],
      modules: [
        {
          datasetId: "records",
          id: "amount-kpi",
          layout: { h: 2, w: 4, x: 0, y: 0 },
          visualization: {
            type: "KPI",
            config: {
              currencyCode: "CLP",
              format: "MONEY",
              label: "Monto",
              metricId: "amount",
            },
          },
        },
        {
          datasetId: "records",
          id: "progress-kpi",
          layout: { h: 2, w: 4, x: 4, y: 0 },
          visualization: {
            type: "KPI",
            config: {
              format: "PERCENT",
              label: "Avance",
              metricId: "progress",
              percentScale: "RATIO",
            },
          },
        },
      ],
    };
    const api = {
      getPanel: vi.fn()
        .mockResolvedValueOnce(panel)
        .mockRejectedValueOnce(new OpcoNetworkError()),
    };

    await loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: {
        datasetId: "records",
        page: 1,
        pageSize: 25,
      },
      store,
      token: "token_1",
    });

    const cached = await loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      configRevision: "revision_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: {
        datasetId: "records",
        page: 1,
        pageSize: 25,
      },
      store,
      token: "token_1",
    });

    expect(cached.panel.modules).toEqual([
      expect.objectContaining({
        visualization: expect.objectContaining({
          config: expect.objectContaining({ currencyCode: "CLP", format: "MONEY" }),
        }),
      }),
      expect.objectContaining({
        visualization: expect.objectContaining({
          config: expect.objectContaining({ format: "PERCENT", percentScale: "RATIO" }),
        }),
      }),
    ]);
    expect(cached.panel.metrics).toHaveLength(2);
  });


  it("preserves PANEL module coordinates when reading from the offline cache", async () => {
    const store = new MemoryPanelStore();
    const panel: PanelResponse = {
      ...panelResponse("revision_1"),
      modules: [
        {
          datasetId: "records",
          id: "total-documents",
          layout: { h: 2, w: 3, x: 9, y: 2 },
          title: "Total Documentos",
          visualization: {
            type: "KPI",
            config: { format: "NUMBER", label: "Total Documentos", metricId: "total-records" },
          },
        },
        {
          datasetId: "records",
          id: "table",
          layout: { h: 6, w: 12, x: 0, y: 4 },
          visualization: {
            type: "TABLE",
            config: { columns: [{ fieldId: "name" }], paginated: true, searchable: false },
          },
        },
      ],
    };
    const api = {
      getPanel: vi.fn()
        .mockResolvedValueOnce(panel)
        .mockRejectedValueOnce(new OpcoNetworkError()),
    };

    await loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: { datasetId: "records", page: 1, pageSize: 25 },
      store,
      token: "token_1",
    });

    const cached = await loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      configRevision: "revision_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: { datasetId: "records", page: 1, pageSize: 25 },
      store,
      token: "token_1",
    });

    expect(cached.panel.modules.map((module) => module.layout)).toEqual([
      { h: 2, w: 3, x: 9, y: 2 },
      { h: 6, w: 12, x: 0, y: 4 },
    ]);
  });

  it("loads discovery without datasetId and can recover the latest discovery snapshot offline", async () => {
    const store = new MemoryPanelStore();
    const panel = panelResponse("revision_1");
    const api = {
      getPanel: vi.fn()
        .mockResolvedValueOnce(panel)
        .mockRejectedValueOnce(new OpcoNetworkError()),
    };

    await loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: {
        page: 1,
        pageSize: 25,
      },
      snapshotDatasetId: PANEL_DISCOVERY_SNAPSHOT_DATASET_ID,
      store,
      token: "token_1",
    });

    expect(api.getPanel.mock.calls[0]?.[3]).toEqual({ page: 1, pageSize: 25 });

    await expect(loadPanelDatasetWithOfflineCache({
      api,
      appViewId: "panel_1",
      contractId: "contract_1",
      ownerKey: "owner_1",
      query: {
        page: 1,
        pageSize: 25,
      },
      snapshotDatasetId: PANEL_DISCOVERY_SNAPSHOT_DATASET_ID,
      store,
      token: "token_1",
    })).resolves.toMatchObject({
      fromCache: true,
      panel,
    });
  });

  it("does not create pending operations for PANEL snapshots", () => {
    const { readFileSync } = require("fs");
    const source = readFileSync("src/lib/offline-panels.ts", "utf8");

    expect(source).not.toContain("pending_operations");
    expect(source).not.toContain("enqueue");
  });
});

class MemoryPanelStore {
  private snapshots = new Map<string, { panel: PanelResponse; syncedAt: string }>();

  async upsertPanelSnapshot(input: PanelSnapshotScope & { panel: PanelResponse; syncedAt?: string }) {
    this.snapshots.set(this.key({ ...input, configRevision: input.configRevision ?? input.panel.configRevision }), {
      panel: input.panel,
      syncedAt: input.syncedAt ?? "2026-09-09T00:00:00.000Z",
    });
  }

  async getPanelSnapshot(input: PanelSnapshotScope) {
    if (!input.configRevision) {
      const wanted = JSON.parse(this.key({ ...input, configRevision: "__any__" }));
      for (const [key, snapshot] of this.snapshots.entries()) {
        const candidate = JSON.parse(key);
        if (
          candidate.appViewId === wanted.appViewId &&
          candidate.contractId === wanted.contractId &&
          candidate.datasetId === wanted.datasetId &&
          candidate.ownerKey === wanted.ownerKey &&
          candidate.page === wanted.page &&
          candidate.pageSize === wanted.pageSize &&
          candidate.search === wanted.search &&
          JSON.stringify(candidate.filters) === JSON.stringify(wanted.filters)
        ) {
          return snapshot;
        }
      }
    }

    return this.snapshots.get(this.key(input)) ?? null;
  }

  private key(input: PanelSnapshotScope) {
    return JSON.stringify({
      appViewId: input.appViewId,
      configRevision: input.configRevision ?? "",
      contractId: input.contractId,
      datasetId: input.datasetId,
      filters: stable(input.filters ?? {}),
      ownerKey: input.ownerKey,
      page: input.page,
      pageSize: input.pageSize,
      search: input.search ?? "",
    });
  }
}

function panelResponse(configRevision: string): PanelResponse {
  return {
    appView: { id: "panel_1", name: "Panel", slug: "panel" },
    calculatedAt: "2026-09-09T12:00:00.000Z",
    configRevision,
    datasets: [
      {
        id: "records",
        pagination: { hasMore: false, page: 1, pageSize: 25, total: 1 },
        rows: [{ id: "record_1", values: { name: "A" } }],
        schema: { fields: [{ id: "name", name: "Nombre", type: "TEXT" }] },
      },
    ],
    filters: [],
    modules: [],
    metrics: [
      {
        calculatedAt: "2026-09-09T12:00:00.000Z",
        datasetId: "records",
        id: "total-records",
        value: 7,
        valueType: "NUMBER",
      },
    ],
    schemaVersion: 1,
  };
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).sort(([left], [right]) => left.localeCompare(right)));
  }
  return value;
}

it("analytical reads require Core; the low-level unclassified cache API retains stored copies",async()=>{
 const store=new MemoryPanelStore(),panel=panelResponse("revision_1"),api={getReady:vi.fn(async()=>({status:"ready"})),getPanel:vi.fn(async()=>panel)};
 const input={api,appViewId:"panel_1",ownerKey:"owner_1",contractId:"contract_1",token:"synthetic",query:{datasetId:"records",page:1,pageSize:25},store,requireOnline:true};
 expect((await loadPanelDatasetWithOfflineCache(input)).offline).toBe(false);const read=vi.spyOn(store,"getPanelSnapshot");
 await expect(loadPanelDatasetWithOfflineCache({...input,knownOffline:true})).rejects.toMatchObject({code:"ANALYSIS_ONLINE_REQUIRED"});expect(read).not.toHaveBeenCalled();api.getPanel.mockRejectedValueOnce(new OpcoNetworkError());await expect(loadPanelDatasetWithOfflineCache(input)).rejects.toMatchObject({code:"ANALYSIS_UPDATE_FAILED"});expect(read).not.toHaveBeenCalled();expect((await loadPanelDatasetWithOfflineCache({...input,requireOnline:false,knownOffline:true})).offline).toBe(true);expect(read).toHaveBeenCalledTimes(1);
});
