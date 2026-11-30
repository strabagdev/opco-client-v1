import { describe, expect, it } from "vitest";
import { beginPanelRead, recordPanelRead, getPanelReadEvents, panelReadRows, subscribePanelReadEvents, recordPanelReadTransport, panelReadFailure } from "./panel-read-diagnostics";
import { RevisionReceiptError } from "./revision-receipts";
const key = { ownerKey: "private-owner", contractId: "private-contract", appViewId: "private-view", datasetId: "private-dataset", configRevision: "a".repeat(64), filters: { privateFilter: "private-record-value" }, search: "private-search", page: 1, pageSize: 25 };
describe("PANEL sanitized read diagnostics", () => {
  it("logs actual read/write revision and key fingerprints, never values or identity", () => {
    const read = beginPanelRead(key); recordPanelRead(read, "response", "received", "b".repeat(64)); recordPanelRead(read, "snapshot_write", "persisted", "b".repeat(64));
    const next = beginPanelRead({ ...key, configRevision: "b".repeat(64) }); recordPanelRead(next, "snapshot_read", "hit", "b".repeat(64));
    const own = getPanelReadEvents().filter(e => e.readId === read.readId || e.readId === next.readId);
    expect(own[1].keyFingerprint).toBe(own[2].keyFingerprint); expect(own[1].expectedRevision).toBe("a".repeat(64)); expect(own[1].actualRevision).toBe("b".repeat(64));
    const copied = JSON.stringify(panelReadRows(getPanelReadEvents(), key.ownerKey, key.contractId));
    for (const value of [key.ownerKey, key.contractId, key.appViewId, key.datasetId, key.search, "privateFilter", "private-record-value"]) expect(copied).not.toContain(value);
  });
  it("does not expose arbitrary revision/error strings or let observers fail a read", () => {
    const read = beginPanelRead(key); const stop = subscribePanelReadEvents(() => { throw new Error("observer failure"); });
    expect(() => recordPanelRead(read, "definition", "failed", "Bearer private-token", "payload: private-token")).not.toThrow(); stop();
    const value = JSON.stringify(getPanelReadEvents()); expect(value).not.toContain("private-token"); expect(value).not.toContain("Bearer"); expect(getPanelReadEvents().at(-1)?.errorCode).toBeNull();
  });
  it("filters exact scopes even if fingerprints collide", () => {
    const a = beginPanelRead({ ...key, ownerKey: "Aa" }), b = beginPanelRead({ ...key, ownerKey: "BB" });
    recordPanelRead(a, "snapshot_read", "hit"); recordPanelRead(b, "snapshot_read", "miss");
    expect(getPanelReadEvents().at(-1)?.scopeFingerprint).toBe(getPanelReadEvents().at(-2)?.scopeFingerprint);
    const selected = panelReadRows(getPanelReadEvents(), "Aa", key.contractId).map(([, value]) => JSON.parse(value));
    expect(selected).toHaveLength(1); expect(selected[0].result).toBe("hit");
  });
  it("bounds history and uses the same safe rows for display and copy", () => {
    for (let n = 0; n < 90; n++) recordPanelRead(beginPanelRead(key), "snapshot_read", "miss", undefined, "PANEL_SNAPSHOT_MISSING");
    expect(getPanelReadEvents()).toHaveLength(80); expect(panelReadRows(getPanelReadEvents(), key.ownerKey, key.contractId)).toHaveLength(80);
    expect(panelReadRows(getPanelReadEvents(), "different", key.contractId)).toEqual([["PANEL", "Sin lectura registrada para el scope activo"]]);
  });
});

it("retains HTTP success separately from a later validation failure, without inventing a response revision",()=>{
 const read=beginPanelRead(key);
 recordPanelReadTransport({diagnosticRequestId:read.readId,httpStatus:200,operationResult:"success",errorCode:null} as never);
 recordPanelRead(read,"request","failed",undefined,"PANEL_READ_FAILED",undefined,panelReadFailure(new RevisionReceiptError("REVISION_REMOTE_CHANGED")));
 expect(getPanelReadEvents().at(-1)).toMatchObject({readId:read.readId,errorCode:"PANEL_READ_FAILED",causeCode:"REVISION_REMOTE_CHANGED",httpStatus:200,actualRevision:null});
 expect(JSON.stringify(panelReadRows(getPanelReadEvents(),key.ownerKey,key.contractId))).not.toContain(key.ownerKey);
});

it("rejects arbitrary error messages/codes/statuses and transport events outside an existing read",()=>{
 const before=getPanelReadEvents().length;
 recordPanelReadTransport({diagnosticRequestId:"unknown-read",httpStatus:500} as never);expect(getPanelReadEvents()).toHaveLength(before);
 const failure=panelReadFailure({code:"Bearer private-token SELECT values",status:999,message:"Private name SQL token"});
 expect(failure).toEqual({causeCode:"UNCLASSIFIED_READ_FAILURE",causeType:null,httpStatus:null});
 expect(panelReadFailure({code:"DB_UNAVAILABLE",status:503})).toEqual({causeCode:"DB_UNAVAILABLE",causeType:null,httpStatus:503});
 const read=beginPanelRead(key);recordPanelRead(read,"request","failed",undefined,"PANEL_READ_FAILED",undefined,failure);
 expect(JSON.stringify(getPanelReadEvents().at(-1))).not.toMatch(/private-token|Private name|SELECT values/);
});

it("uses the PANEL read ID in the existing HTTP diagnostic header without changing its query", async () => {
  const { createOpcoApi } = await import("./opco-api");
  let requestUrl = "", requestId = "";
  const api = createOpcoApi({ apiUrl: "https://synthetic.invalid", fetcher: async (url, init) => {
    requestUrl = String(url); requestId = new Headers(init?.headers).get("X-Opco-Request-Id") ?? "";
    return Response.json({ ok: true, data: { schemaVersion: 1, configRevision: "a".repeat(64), datasets: [], filters: [], modules: [] } });
  } });
  await api.getPanel("synthetic", "contract", "view", { datasetId: "rows", page: 1, pageSize: 25 }, { diagnosticRequestId: "panel-read-synthetic" });
  expect(requestId).toBe("panel-read-synthetic"); expect(new URL(requestUrl).searchParams.toString()).toBe("datasetId=rows&page=1&pageSize=25");
});

it("keeps a safe exception category and HTTP separately from its private message",()=>{
 const read=beginPanelRead(key);recordPanelReadTransport({diagnosticRequestId:read.readId,httpStatus:200,operationResult:"success"} as never);
 recordPanelRead(read,"request","failed",undefined,"PANEL_READ_FAILED",undefined,panelReadFailure(new TypeError("private identity Bearer secret SELECT value")));
 expect(getPanelReadEvents().at(-1)).toMatchObject({causeType:"TypeError",causeCode:"UNCLASSIFIED_READ_FAILURE",httpStatus:200,actualRevision:null});
 const copied=JSON.stringify(panelReadRows(getPanelReadEvents(),key.ownerKey,key.contractId));expect(copied).not.toMatch(/private identity|Bearer secret|SELECT value/);
 expect(panelReadFailure({name:"private identity",message:"secret"}).causeType).toBeNull();
});
