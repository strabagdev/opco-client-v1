import { operationForCreateCommand } from "./record-create-command";
import { syncPendingRecordsOnce } from "../sync/records-sync";
import { OpcoApiError, OpcoNetworkError } from "./opco-api";
import { recordsRefreshFixture, signRecordsPage } from "../test/records-refresh-fixture";
import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "../test/sqlite-script";
// @ts-expect-error Node types absent from Expo config.
import { spawn } from "node:child_process";
// @ts-expect-error Node types absent from Expo config.
import { mkdtempSync, rmSync } from "node:fs";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { getLocalDatabase, __resetLocalDatabaseForTests } from "./local-db";
import { refreshEntityRecordsCache } from "./offline-records";
const sqlite=vi.hoisted(()=>({openDatabaseAsync:vi.fn()}));vi.mock("expo-sqlite",()=>sqlite);
function sqliteFile(path: string) {
  const worker = spawn("python3", ["-u", "-c", `
import sqlite3,json,sys
c=sqlite3.connect(sys.argv[1], isolation_level=None)
c.row_factory=sqlite3.Row
${PYTHON_SQLITE_SCRIPT_EXECUTOR}
for line in sys.stdin:
 try:
  q=json.loads(line); sql=q['sql']; args=q.get('args',[])
  if q['kind']=='exec':
   if sql.strip() in ('BEGIN','COMMIT','ROLLBACK'): c.execute(sql)
   else: exec_sqlite_script(sql)
   result=None
  else:
   cur=c.execute(sql,args)
   result=[dict(r) for r in cur.fetchall()] if q['kind']=='read' else {'changes':cur.rowcount}
  print(json.dumps({'result':result}))
 except Exception as e: print(json.dumps({'error':str(e)}))
c.close()
`, path]);
  const queue: { resolve(value: unknown): void; reject(error: Error): void }[] = [];
  let buffer = "";
  worker.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const end = buffer.indexOf("\n");
      const reply = JSON.parse(buffer.slice(0, end)) as { result: unknown; error?: string };
      buffer = buffer.slice(end + 1);
      const task = queue.shift()!;
      if (reply.error) task.reject(new Error(reply.error));
      else task.resolve(reply.result);
    }
  });
  const exit = new Promise<void>((resolve, reject) => {
    worker.on("exit", (code: number) => code === 0 ? resolve() : reject(new Error(`sqlite test worker exit ${code}`)));
    worker.on("error", reject);
  });
  const query = (kind: string, sql: string, args: unknown[] = []) => new Promise<unknown>((resolve, reject) => {
    queue.push({ resolve, reject });
    worker.stdin.write(JSON.stringify({ kind, sql, args }) + "\n");
  });
  let closing = false;
  return {
    withTransactionAsync: async (task: () => Promise<void>) => {
      await query("exec", "BEGIN");
      try { await task(); await query("exec", "COMMIT"); }
      catch (error) { await query("exec", "ROLLBACK"); throw error; }
    },
    execAsync: (sql: string) => query("exec", sql),
    getAllAsync: (sql: string, ...args: unknown[]) => query("read", sql, args),
    getFirstAsync: async (sql: string, ...args: unknown[]) => (await query("read", sql, args) as Record<string, unknown>[])[0] ?? null,
    runAsync: (sql: string, ...args: unknown[]) => query("write", sql, args),
    closeAsync: () => {
      if (!closing) { closing = true; worker.stdin.end(); }
      return exit;
    },
  };
}

const scope={ownerKey:"org:user",contractId:"contract",entityTypeId:"entity"};
const record=(id:string)=>({id,displayName:id,updatedAt:"2026-12-18T00:00:00.000Z",values:{}});
let directory:string,db:ReturnType<typeof sqliteFile>,store:ReturnType<typeof getLocalDatabase>;
beforeEach(async()=>{directory=mkdtempSync("/tmp/sync-critical-");db=sqliteFile(directory+"/test.db");sqlite.openDatabaseAsync.mockResolvedValue(db);__resetLocalDatabaseForTests();store=getLocalDatabase();await store.getSelectedContractId();await store.upsertRemoteRecords({...scope,cachedAt:"2020-01-01T00:00:00Z",records:["A","B","C","D"].map(record)});});
afterEach(async()=>{await db.closeAsync();__resetLocalDatabaseForTests();rmSync(directory,{recursive:true,force:true});});
it("S03 refuses an unverifiable offset snapshot and keeps C",async()=>{
 const api={getEntityRecords:vi.fn(async(_t:string,_c:string,_e:string,q:{page?:number}={})=>q.page===1?{records:[record("A"),record("B")],pagination:{page:1,pageSize:2,total:4,totalPages:2}}:{records:[record("D")],pagination:{page:2,pageSize:2,total:3,totalPages:2}})};
 await expect(refreshEntityRecordsCache({...scope,api,store,token:"synthetic",pageSize:2})).rejects.toThrow();
 expect((await store.listCachedRecords(scope)).records.map(r=>r.id).sort()).toEqual(["A","B","C","D"]);
});

const ids=async()=> (await store.listCachedRecords({...scope,pageSize:100})).records.map(r=>r.id).sort();
function verified(rows=["B","C","D"].map(record)) {
 return recordsRefreshFixture({getEntityRecords:async(_t,_c,_e,q={})=>{
  const page=q.page??1,pageSize=q.pageSize??2;
  return {records:rows.slice((page-1)*pageSize,page*pageSize),pagination:{page,pageSize,total:rows.length,totalPages:Math.max(1,Math.ceil(rows.length/pageSize))}};
 }},scope);
}
const refresh=(api:ReturnType<typeof verified>, extra:Partial<Parameters<typeof refreshEntityRecordsCache>[0]>={})=>refreshEntityRecordsCache({...scope,api,store,token:"synthetic",pageSize:2,...extra});
it("S03 applies verified complete and legitimately empty snapshots",async()=>{
 await refresh(verified());expect(await ids()).toEqual(["B","C","D"]);
 await refresh(verified([]));expect(await ids()).toEqual([]);
});
it.each(["delete","insert","order","page","incomplete","revision","missing-proof"])("S03 preserves the last copy after inconsistent %s",async mode=>{
 const api=verified(["A","B","C","D"].map(record));const read=api.getRevisionRead;
 api.getRevisionRead=async(...args)=>{
  const d=await read(...args);if(args[2].query?.page!=="2")return d;
  if(mode==="missing-proof")return {...d,readRevision:undefined} as never;
  if(mode==="revision")return {...d,readRevision:{...d.readRevision,revision:"f".repeat(64)}};
  // Re-sign a protocol response whose pagination/content still fails full coverage checks.
  const data={...d.data,pagination:{...d.data.pagination},records:[...d.data.records]};
  if(mode==="delete"){data.pagination.total=3;data.records=[record("D")];}
  if(mode==="insert"){data.pagination.total=5;data.pagination.totalPages=3;}
  if(mode==="order")data.records=[record("B"),record("D")];
  if(mode==="page")data.pagination.page=1;
  if(mode==="incomplete")data.records=[];
  const manifest=await api.getOfflineRevisionManifest();
  return signRecordsPage(manifest,scope.contractId,args[2],data);
 };
 await expect(refresh(api)).rejects.toThrow();expect(await ids()).toEqual(["A","B","C","D"]);
});
it("S03 accepts different per-request manifest timestamps and nonces with identical bindings",async()=>{
 const api=verified();const manifest=api.getOfflineRevisionManifest;let n=0;
 api.getOfflineRevisionManifest=async()=>({...await manifest(),snapshot:{at:String(++n)},negotiation:{nonce:String(n)}});
 await refresh(api);expect(await ids()).toEqual(["B","C","D"]);
});
it("S03 retries a changed revision once and applies only the successful attempt",async()=>{
 const api=verified();const read=api.getRevisionRead;let failures=0;
 api.getRevisionRead=async(...args)=>{if(args[2].query?.page==="2"&&failures++===0)throw Object.assign(Error("changed"),{code:"READ_REVISION_CHANGED"});return read(...args);};
 await refresh(api);expect(failures).toBe(2);expect(await ids()).toEqual(["B","C","D"]);
});
it("S03 rolls back every upsert and deletion on SQLite application failure",async()=>{
 await db.execAsync("CREATE TRIGGER reject_cleanup BEFORE DELETE ON entity_records BEGIN SELECT RAISE(ABORT,'S03_INJECTED'); END;");
 await expect(refresh(verified([record("E")]))).rejects.toThrow("S03_INJECTED");
 expect(await ids()).toEqual(["A","B","C","D"]);
});
it("S03 keeps a concurrent local edit without manufacturing a conflict against an older response",async()=>{
 const api=verified();const read=api.getRevisionRead;
 api.getRevisionRead=async(...args)=>{const d=await read(...args);if(args[2].query?.page==="1")await store.updateLocalRecord({...scope,recordId:"C",values:{note:"local"}});return d;};
 await refresh(api);const c=await store.getCachedRecord({...scope,recordId:"C"});
 expect(c).toMatchObject({syncStatus:"pending_update",values:{note:"local"}});
 expect(await store.listPendingOperations(scope.ownerKey)).toHaveLength(1);
});
it("S03 preserves an ACK received during the refresh even when absent from its snapshot",async()=>{
 const local=await store.createLocalRecord({...scope,localId:"new-local",values:{note:"new"}});
 const operation=(await store.listPendingOperations(scope.ownerKey))[0];
 const api=verified([]);const read=api.getRevisionRead;
 api.getRevisionRead=async(...args)=>{const d=await read(...args);await store.completePendingOperation(operation,record("confirmed-after-start"));return d;};
 await refresh(api);expect(await ids()).toEqual(["confirmed-after-start"]);
 expect((await store.getCachedRecord({...scope,recordId:local.localId}))?.syncStatus).toBe("synced");
});
it("S03 fences an older generation across two facades of the same singleton",async()=>{
 const oldApi=verified(["A","B","C","D"].map(record));const read=oldApi.getRevisionRead;
 let resume!:()=>void,started!:()=>void;
 const waiting=new Promise<void>(resolve=>{started=resolve;});const blocked=new Promise<void>(resolve=>{resume=resolve;});
 oldApi.getRevisionRead=async(...args)=>{const d=await read(...args);if(args[2].query?.page==="1"){started();await blocked;}return d;};
 const old=refresh(oldApi).catch(error=>error);await waiting;
 await refresh(verified(),{store:getLocalDatabase()});resume();
 expect((await old).code).toBe("RECORDS_READ_CANCELLED");expect(await ids()).toEqual(["B","C","D"]);
});
it("S03 ignores an obsolete remote representation when the local synced version is newer",async()=>{
 await store.upsertRemoteRecords({...scope,records:[{...record("C"),updatedAt:"2026-12-19T00:00:00Z",displayName:"newer"}]});
 await refresh(verified());expect((await store.getCachedRecord({...scope,recordId:"C"}))?.displayName).toBe("newer");
});
it.each([false,true])("S01 lost CREATE response, offline edit, reopen and replay (remote changed=%s)",async remoteChanged=>{
 await store.createLocalRecord({...scope,localId:"created",clientRequestId:"original-key",values:{note:"A"}});
 const original={...record("server-created"),values:{note:"A"}};
 const remote=remoteChanged?{...original,updatedAt:"2026-12-19T00:00:00Z",values:{note:"C"}}:original;
 let lost=true;const writes:unknown[]=[];
 const api={createEntityRecord:vi.fn(async(_t:string,_c:string,_e:string,input:unknown)=>{writes.push(input);if(lost){lost=false;throw new OpcoNetworkError("lost after commit");}return {record:original};}),
  getEntityRecord:vi.fn(async()=>({record:remote})),updateEntityRecord:vi.fn(async()=>({record:{...original,updatedAt:"2026-12-20T00:00:00Z",values:{note:"B"}}}))};
 expect((await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"})).retriable).toBe(1);
 await store.updateLocalRecord({...scope,recordId:"created",values:{note:"B"}});
 await db.closeAsync();__resetLocalDatabaseForTests();db=sqliteFile(directory+"/test.db");sqlite.openDatabaseAsync.mockResolvedValue(db);store=getLocalDatabase();await store.getSelectedContractId();
 await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"});
 expect(writes).toEqual([{clientRequestId:"original-key",values:{note:"A"}},{clientRequestId:"original-key",values:{note:"A"}}]);
 const result=await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"});
 const local=await store.getCachedRecord({...scope,recordId:"created"});
 expect(local?.values).toEqual({note:"B"});expect(local?.syncStatus).toBe(remoteChanged?"conflict":"synced");
 if(remoteChanged){expect(result.conflicts).toBe(1);expect(api.updateEntityRecord).not.toHaveBeenCalled();expect(local?.conflictRemoteValues).toEqual({note:"C"});}
 else expect(api.updateEntityRecord).toHaveBeenCalledWith("synthetic",scope.contractId,scope.entityTypeId,original.id,expect.objectContaining({expectedUpdatedAt:original.updatedAt,values:{note:"B"}}));
});

it("S01 quarantines legacy dispatched CREATE without guessing its original payload",async()=>{
 await store.createLocalRecord({...scope,localId:"legacy",values:{note:"B"}});
 await db.runAsync("UPDATE pending_operations SET attempts=1 WHERE local_record_id='legacy'");
 const api={createEntityRecord:vi.fn(),getEntityRecord:vi.fn(),updateEntityRecord:vi.fn()};
 expect((await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"})).failed).toBe(1);
 expect(api.createEntityRecord).not.toHaveBeenCalled();
 expect(await store.getCachedRecord({...scope,recordId:"legacy"})).toMatchObject({values:{note:"B"},syncStatus:"failed",syncErrorCode:"CREATE_COMMAND_UNAVAILABLE"});
});
it("S03 preserves failed, syncing, conflict and pending intentions through empty reconciliation",async()=>{
 for(const status of ["pending_create","pending_update","failed","syncing","conflict"]){
  const local=await store.createLocalRecord({...scope,localId:status,values:{note:status}});
  await db.runAsync("UPDATE entity_records SET sync_status=? WHERE local_id=?",status,local.localId);
 }
 const before=await db.getAllAsync("SELECT * FROM pending_operations ORDER BY id");
 await refresh(verified([]));expect(await ids()).toEqual(["conflict","failed","pending_create","pending_update","syncing"]);
 expect(await db.getAllAsync("SELECT * FROM pending_operations ORDER BY id")).toEqual(before);
});
it("S03 rolls back a generation canceled during SQLite application",async()=>{
 let active=true;const api=verified([record("E")]);
 const run=db.runAsync;db.runAsync=async(sql,...args)=>{const result=await run(sql,...args);if(sql.includes("INSERT INTO entity_records"))active=false;return result;};
 await expect(refresh(api,{isActive:()=>active})).rejects.toMatchObject({code:"RECORDS_READ_CANCELLED"});
 db.runAsync=run;expect(await ids()).toEqual(["A","B","C","D"]);
});
it("S03 network loss retains the prior cache and reports offline fallback",async()=>{
 const api=verified();api.getRevisionRead=async()=>{throw new OpcoNetworkError("synthetic disconnect");};
 expect(await refresh(api)).toMatchObject({fromCache:true,offline:true});expect(await ids()).toEqual(["A","B","C","D"]);
});
it("S01 ACK preserves a separately edited remote duplicate and its outbox",async()=>{
 await store.createLocalRecord({...scope,localId:"uncertain-create",values:{note:"A"}});
 const create=(await store.listPendingOperations(scope.ownerKey)).find(op=>op.localRecordId==="uncertain-create")!;
 await store.upsertRemoteRecords({...scope,records:[record("downloaded-create")]});
 await store.updateLocalRecord({...scope,recordId:"downloaded-create",values:{note:"separate-intent"}});
 await expect(store.completePendingOperation(create,record("downloaded-create"))).rejects.toMatchObject({code:"LOCAL_RECORD_IDENTITY_CONFLICT"});
 expect(await store.getCachedRecord({...scope,recordId:"uncertain-create"})).toMatchObject({values:{note:"A"}});
 expect(await store.getCachedRecord({...scope,recordId:"downloaded-create"})).toMatchObject({values:{note:"separate-intent"},syncStatus:"pending_update"});
 expect(await store.listPendingOperations(scope.ownerKey)).toHaveLength(2);
});
it("S03 rolls back cancellation during the final diagnostic SQL read",async()=>{
 let active=true,reads=0;const read=db.getAllAsync;
 db.getAllAsync=async(sql,...args)=>{const result=await read(sql,...args);if(sql.includes("GROUP BY sync_status")&&++reads===3)active=false;return result;};
 // before-refresh count, after-upsert count, then the final count inside the application transaction.
 await expect(refresh(verified([record("E")]),{isActive:()=>active})).rejects.toMatchObject({code:"RECORDS_READ_CANCELLED"});
 db.getAllAsync=read;expect(await ids()).toEqual(["A","B","C","D"]);
});
it.each([false,true])("S01 original ACK preserves a newer downloaded C (later local edit=%s)",async edited=>{
 await store.createLocalRecord({...scope,localId:"ack-original",values:{note:"A"}});
 const pending=(await store.listPendingOperations(scope.ownerKey))[0];
 await store.markPendingOperationSyncing(pending.id,pending);
 const operation=operationForCreateCommand((await store.listPendingOperations(scope.ownerKey))[0]);
 if(edited)await store.updateLocalRecord({...scope,recordId:"ack-original",values:{note:"B"}});
 const original={...record("ack-server"),values:{note:"A"}};
 await store.upsertRemoteRecords({...scope,records:[{...original,updatedAt:"2026-12-19T00:00:00Z",values:{note:"C"}}]});
 await store.completePendingOperation(operation,original);
 const local=await store.getCachedRecord({...scope,recordId:"ack-original"});
 if(edited)expect(local).toMatchObject({values:{note:"B"},syncStatus:"conflict",remoteUpdatedAt:original.updatedAt,conflictRemoteValues:{note:"C"}});
 else expect(local).toMatchObject({values:{note:"C"},syncStatus:"synced",remoteUpdatedAt:"2026-12-19T00:00:00Z"});
});
it("S01 lost CREATE response without later edits confirms once after replay",async()=>{
 await store.createLocalRecord({...scope,localId:"simple",clientRequestId:"simple-key",values:{note:"A"}});
 let lost=true;const api={createEntityRecord:vi.fn(async()=>{if(lost){lost=false;throw new OpcoNetworkError("lost response");}return {record:{...record("simple-server"),values:{note:"A"}}};}),getEntityRecord:vi.fn(),updateEntityRecord:vi.fn()};
 await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"});
 expect((await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"})).completed).toBe(1);
 expect(await store.listPendingOperations(scope.ownerKey)).toEqual([]);
 expect(await store.getCachedRecord({...scope,recordId:"simple"})).toMatchObject({syncStatus:"synced",values:{note:"A"},serverId:"simple-server"});
});
it.each(["CREATE_RECEIPT_UNAVAILABLE","INVALID_FIELD_VALUE"])("S01 terminal rejection %s preserves B without an automatic replay loop",async code=>{
 await store.createLocalRecord({...scope,localId:"legacy-review",clientRequestId:"legacy-key",values:{note:"A"}});
 let lost=true;const api={createEntityRecord:vi.fn(async()=>{if(lost){lost=false;throw new OpcoNetworkError("lost");}throw new OpcoApiError("review required",code,409);}),getEntityRecord:vi.fn(),updateEntityRecord:vi.fn()};
 await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"});
 await store.updateLocalRecord({...scope,recordId:"legacy-review",values:{note:"B"}});
 await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"});
 expect(await store.getCachedRecord({...scope,recordId:"legacy-review"})).toMatchObject({values:{note:"B"},syncStatus:"failed",syncErrorCode:code});
 await syncPendingRecordsOnce({api,store,ownerKey:scope.ownerKey,token:"synthetic"});expect(api.createEntityRecord).toHaveBeenCalledTimes(2);
});


it("S03 hydrates explicit legacy manifest404 without deleting unseen C or claiming complete coverage",async()=>{
 const api={getOfflineRevisionManifest:async()=>{throw new OpcoApiError("Synthetic old Core","NOT_FOUND",404);},
 getRevisionRead:vi.fn(),getEntityRecords:vi.fn(async(_t:string,_c:string,_e:string,q:{page?:number}={})=>q.page===1?
 {records:[record("A"),record("B")],pagination:{page:1,pageSize:2,total:4,totalPages:2}}:
 {records:[record("D")],pagination:{page:2,pageSize:2,total:3,totalPages:2}})};
 let total:number|null|undefined;
 await refreshEntityRecordsCache({...scope,api,store,token:"synthetic",pageSize:2,onDiagnostics:d=>{total=d.remoteTotal;}});
 expect(total).toBeNull();expect(api.getRevisionRead).not.toHaveBeenCalled();
 expect((await store.listCachedRecords(scope)).records.map(r=>r.id).sort()).toEqual(["A","B","C","D"]);
 await db.closeAsync();db=sqliteFile(directory+"/test.db");sqlite.openDatabaseAsync.mockResolvedValue(db);__resetLocalDatabaseForTests();store=getLocalDatabase();
 expect((await store.listCachedRecords(scope)).records.map(r=>r.id).sort()).toEqual(["A","B","C","D"]);
});


it("S03 retains the previous collection when a composed read requires a whole-run retry",async()=>{
 const api={...verified(["A","B","C","D"].map(record)),recordsSnapshotRetryLimit:0 as const};
 const read=api.getRevisionRead;let calls=0;
 api.getRevisionRead=async(...args)=>{calls++;if(args[2].query?.page==="2")throw new OpcoApiError("Synthetic revision changed","READ_REVISION_CHANGED",409);return read(...args);};
 await expect(refresh(api)).rejects.toMatchObject({status:409,code:"READ_REVISION_CHANGED"});
 expect(calls).toBe(2);expect(await ids()).toEqual(["A","B","C","D"]);
});


it("S03 does not downgrade a composed revision context after a later manifest404",async()=>{
 const api={...verified(),recordsSnapshotRetryLimit:0 as const};const unbound=vi.spyOn(api,"getEntityRecords");
 api.getOfflineRevisionManifest=async()=>{throw new OpcoApiError("Synthetic retired endpoint","NOT_FOUND",404);};
 await expect(refresh(api)).rejects.toMatchObject({code:"RECORDS_COVERAGE_DEGRADED",reason:"RECORDS_REVISION_UNAVAILABLE"});
 expect(unbound).not.toHaveBeenCalled();expect(await ids()).toEqual(["A","B","C","D"]);
});

it.each([false,true])("compatibility: identity-only CREATE retains later edit=%s through reopen",async later=>{
 await store.createLocalRecord({...scope,localId:"legacy-ack",clientRequestId:"legacy-ack-key",values:{note:"A"}});
 const pending=(await store.listPendingOperations(scope.ownerKey))[0];await store.markPendingOperationSyncing(pending.id,pending);
 const operation=operationForCreateCommand((await store.listPendingOperations(scope.ownerKey))[0]);
 if(later)await store.updateLocalRecord({...scope,recordId:"legacy-ack",values:{note:"B"}});
 const remote={...record("legacy-server"),values:{note:"C"}};
 await store.completePendingOperation(operation,remote,{version:1,kind:"identity-only",clientRequestId:operation.clientRequestId,recordId:remote.id});
 await db.closeAsync();db=sqliteFile(directory+"/test.db");sqlite.openDatabaseAsync.mockResolvedValue(db);__resetLocalDatabaseForTests();store=getLocalDatabase();
 const local=await store.getCachedRecord({...scope,recordId:"legacy-ack"});
 if(later){
  expect(local).toMatchObject({values:{note:"B"},serverId:remote.id,remoteUpdatedAt:null,syncStatus:"conflict",syncErrorCode:"CREATE_BASE_UNAVAILABLE",conflictRemoteValues:{note:"C"}});
  const row=await db.getFirstAsync("SELECT operation,client_request_id,payload_json FROM pending_operations WHERE local_record_id=?","legacy-ack");
  expect(row).toMatchObject({operation:"UPDATE",client_request_id:"legacy-ack-key"});expect(JSON.parse(String(row!.payload_json))).toMatchObject({values:{note:"B"}});
  expect(await store.listPendingOperations(scope.ownerKey)).toEqual([]);
  const api={getEntityRecord:async()=>({record:remote})};
  await store.resolveRecordConflictWithLocal({...scope,recordId:"legacy-ack",api,token:"synthetic"});
  expect(await store.getCachedRecord({...scope,recordId:"legacy-ack"})).toMatchObject({values:{note:"B"},syncStatus:"pending_update",remoteUpdatedAt:remote.updatedAt});
 }else{
  expect(local).toMatchObject({values:{note:"C"},serverId:remote.id,syncStatus:"synced"});
  expect(await db.getFirstAsync("SELECT COUNT(*) total FROM pending_operations WHERE local_record_id=?","legacy-ack")).toEqual({total:0});
 }
 expect(await db.getFirstAsync("PRAGMA integrity_check")).toEqual({integrity_check:"ok"});
});
it("compatibility: mismatched acknowledgement never changes identity or consumes the outbox",async()=>{
 await store.createLocalRecord({...scope,localId:"wrong-ack",clientRequestId:"original-key",values:{note:"A"}});
 const operation=(await store.listPendingOperations(scope.ownerKey))[0];
 await expect(store.completePendingOperation(operation,record("server"),{version:1,kind:"identity-only",clientRequestId:"other-key",recordId:"server"})).rejects.toMatchObject({code:"CREATE_EVIDENCE_INVALID"});
 expect(await store.getCachedRecord({...scope,recordId:"wrong-ack"})).toMatchObject({serverId:null,values:{note:"A"},syncStatus:"pending_create"});
 expect(await store.listPendingOperations(scope.ownerKey)).toHaveLength(1);
});

it("V2 complete reconciliation reuses its transaction-local rows and pending lookup instead of per-record SELECTs",async()=>{
 const read=vi.spyOn(db,'getFirstAsync');await refresh(verified(['A','B','C','D'].map(record)));
 expect(read.mock.calls.filter(([sql])=>/server_id\s*=\s*\?/.test(sql))).toHaveLength(0);
 expect(read.mock.calls.filter(([sql])=>/^SELECT 1 FROM pending_operations WHERE local_record_id=/.test(sql))).toHaveLength(0);
 expect(await ids()).toEqual(['A','B','C','D']);
});
it("V2 prepares immutable remote values before a queued transaction can observe caller mutation",async()=>{
 let begin!:()=>void,release!:()=>void;const started=new Promise<void>(r=>{begin=r}),gate=new Promise<void>(r=>{release=r}),original=db.withTransactionAsync;
 vi.spyOn(db,'withTransactionAsync').mockImplementationOnce(async task=>{begin();await gate;return original(task);});
 const incoming={...record('A'),updatedAt:'2026-12-20T00:00:00Z',values:{note:'original-response'}};
 const write=store.upsertRemoteRecords({...scope,records:[incoming]});await started;incoming.values.note='mutated-after-queue';release();await write;
 const rows=await store.listCachedRecords(scope);expect(rows.records.find(r=>r.id==='A')?.values.note).toBe('original-response');
});
it("V2 never reuses a consumed row proof for repeated remote IDs",async()=>{
 const newest={...record('A'),updatedAt:'2026-12-20T00:00:00Z',values:{note:'newest'}};
 await store.reconcileRemoteRecordsSnapshot({...scope,records:[newest,record('A')]});
 const rows=await store.listCachedRecords(scope);expect(rows.records.find(r=>r.id==='A')?.values.note).toBe('newest');
});
it("V2 retains global pending protection even when its scope metadata disagrees with the referenced projection",async()=>{
 const foreign={...scope,ownerKey:'another:owner'};await store.createLocalRecord({...foreign,localId:'foreign-pending',values:{note:'local'}});
 const existing=await db.getFirstAsync('SELECT local_id FROM entity_records WHERE owner_key=? AND server_id=?',scope.ownerKey,'A');
 await db.runAsync('UPDATE pending_operations SET local_record_id=? WHERE local_record_id=?',existing!.local_id,'foreign-pending');
 const before=await db.getAllAsync('SELECT * FROM pending_operations');
 await refresh(verified([{...record('A'),updatedAt:'2026-12-20T00:00:00Z',values:{note:'remote'}},...['B','C','D'].map(record)]));
 expect((await store.getCachedRecord({...scope,recordId:'A'}))?.values).toEqual({});expect(await db.getAllAsync('SELECT * FROM pending_operations')).toEqual(before);
});
