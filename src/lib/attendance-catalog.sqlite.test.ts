import {appViewsFixture,entityDefinitionFixture} from "../test/fixtures";
import {hasSuccessfulHydration,getAppViewOfflineReadiness} from "./app-view-definitions-cache";
import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "../test/sqlite-script";
// Runtime regression against real SQLite v10 storage and the shared functions.
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { spawn } from "node:child_process";
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { mkdtempSync, rmSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getLocalDatabase, __resetLocalDatabaseForTests } from "./local-db";
import {prepareAttendanceCatalog,type AttendanceCatalogPage,type AttendanceCatalogScope,type AttendanceCatalogPreparation} from "./attendance-catalog";
const sqlite = vi.hoisted(() => ({
  openDatabaseAsync: vi.fn()
}));
vi.mock("expo-sqlite", () => sqlite);
function sqliteHarness(databasePath = ":memory:") {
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
 except Exception as e: print(json.dumps({'error':str(e),'sqliteCode':getattr(e,'sqlite_errorcode',None),'sqliteName':getattr(e,'sqlite_errorname',None)}))
`, databasePath]);
  let buffer = "";
  const queue: {
    resolve: (value: any) => void;
    reject: (error: Error) => void;
  }[] = [];
  worker.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const end = buffer.indexOf("\n");
      const reply = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      const task = queue.shift()!;
      if (reply.error) task.reject(Object.assign(new Error(reply.error), {
        sqliteCode: reply.sqliteCode,
        sqliteName: reply.sqliteName
      }));else task.resolve(reply.result);
    }
  });
  const query = (kind: string, sql: string, args: unknown[] = []) => new Promise<any>((resolve, reject) => {
    queue.push({
      resolve,
      reject
    });
    worker.stdin.write(JSON.stringify({
      kind,
      sql,
      args
    }) + "\n");
  });
  const db = {
    execAsync: (sql: string) => query("exec", sql),
    getAllAsync: (sql: string, ...args: unknown[]) => query("read", sql, args),
    getFirstAsync: async (sql: string, ...args: unknown[]) => (await query("read", sql, args))[0] ?? null,
    runAsync: vi.fn((sql: string, ...args: unknown[]) => query("write", sql, args)),
    withTransactionAsync: async (task: () => Promise<void>) => {
      await query("exec", "BEGIN");
      try {
        await task();
        await query("exec", "COMMIT");
      } catch (error) {
        await query("exec", "ROLLBACK");
        throw error;
      }
    },
    closeAsync: async () => {
      worker.kill();
    }
  };
  return {
    db,
    stop: () => worker.kill()
  };
}


const scope:AttendanceCatalogScope={ownerKey:"synthetic:owner",contractId:"synthetic-contract",appViewId:"synthetic-attendance",entityTypeId:"synthetic-people"};
let harness:ReturnType<typeof sqliteHarness>,store:ReturnType<typeof getLocalDatabase>,directory:string;
beforeEach(async()=>{directory=mkdtempSync("/tmp/opco-new-catalog-");__resetLocalDatabaseForTests();harness=sqliteHarness(directory+"/db.sqlite");sqlite.openDatabaseAsync.mockResolvedValue(harness.db);store=getLocalDatabase();await store.getSelectedContractId();});
afterEach(()=>{harness.stop();__resetLocalDatabaseForTests();rmSync(directory,{recursive:true,force:true});});
const record=(id:string,value=id)=>({id,displayName:"Synthetic "+value,updatedAt:"2026-12-13T12:00:00.000Z",values:{code:value}});
const page=(extra:Partial<AttendanceCatalogPage>={}):AttendanceCatalogPage=>({version:1,contractId:scope.contractId,appViewId:scope.appViewId,entityTypeId:scope.entityTypeId,revision:"r1",baseRevision:null,mode:"full",page:1,pageSize:100,total:2,complete:true,records:[record("one"),record("two")],tombstones:[],...extra});
function api(){let generation=1;return{getAuthSessionGeneration:()=>generation,next:()=>generation++,getAttendanceCatalog:vi.fn(async(_token:string,_contractId:string,_appViewId:string,_query:{since?:string;expected?:string;page:number})=>page())};}
async function rows(){return harness.db.getAllAsync("SELECT * FROM entity_records ORDER BY local_id");}
it("persists initial complete, reuses warm and validates unchanged in a new generation without pages",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});expect((await rows()).length).toBe(2);
 await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});expect(remote.getAttendanceCatalog).toHaveBeenCalledTimes(1);
 remote.next();remote.getAttendanceCatalog.mockResolvedValue(page({mode:"unchanged",baseRevision:"r1",total:0,records:[]}));
 await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});expect(remote.getAttendanceCatalog).toHaveBeenCalledTimes(2);expect(remote.getAttendanceCatalog.mock.calls[1][3]).toEqual({since:"r1",expected:undefined,page:1});expect((await rows()).length).toBe(2);
});
it("atomically applies one addition, modification and explicit tombstone without retransferring all persons",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});remote.next();
 remote.getAttendanceCatalog.mockResolvedValue(page({mode:"delta",baseRevision:"r1",revision:"r2",total:3,records:[record("three"),record("one","changed")],tombstones:["two"]}));
 await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});
 expect((await rows()).map((row:any)=>[row.server_id,JSON.parse(row.values_json)])).toEqual([["one",{code:"changed"}],["three",{code:"three"}]]);expect((await store.getAttendanceCatalogState(scope))?.revision).toBe("r2");
});
it("keeps previous data and revision on page interruption, then recovers the entire delta",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});const before=await rows();remote.next();
 const first=page({mode:"delta",baseRevision:"r1",revision:"r2",total:101,complete:false,records:Array.from({length:100},(_,i)=>record("new-"+i))});
 remote.getAttendanceCatalog.mockResolvedValueOnce(first).mockRejectedValueOnce(Error("synthetic interruption"));
 await expect(prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"})).rejects.toThrow("synthetic interruption");expect(await rows()).toEqual(before);expect((await store.getAttendanceCatalogState(scope))?.revision).toBe("r1");
 remote.getAttendanceCatalog.mockResolvedValueOnce(first).mockResolvedValueOnce(page({mode:"delta",baseRevision:"r1",revision:"r2",page:2,total:101,records:[record("new-100")]}));
 await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});expect((await rows()).length).toBe(103);
});
it("reopens SQLite with the same complete content, while offline reads do not claim fresh remote validation",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});const before=await rows(),state=await store.getAttendanceCatalogState(scope);
 harness.stop();__resetLocalDatabaseForTests();harness=sqliteHarness(directory+"/db.sqlite");sqlite.openDatabaseAsync.mockResolvedValue(harness.db);store=getLocalDatabase();
 expect(await rows()).toEqual(before);expect(await store.getAttendanceCatalogState(scope)).toEqual(state);
 remote.next();remote.getAttendanceCatalog.mockRejectedValue(Error("offline"));await expect(prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"})).rejects.toThrow("offline");expect(await rows()).toEqual(before);expect(await store.getAttendanceCatalogState(scope)).toEqual(state);
});
it.each(["ownerKey","contractId","appViewId","entityTypeId"] as const)("does not adopt a receipt from another %s",async key=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});expect(await store.getAttendanceCatalogState({...scope,[key]:"foreign"})).toBeNull();
});
it("retires late responses from an old auth generation even with the same token",async()=>{
 const remote=api();let release!:(value:AttendanceCatalogPage)=>void;remote.getAttendanceCatalog.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
 const pending=prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});while(!release)await new Promise(resolve=>setTimeout(resolve,0));remote.next();release(page());
 await expect(pending).rejects.toThrow("CATALOG_SESSION_RETIRED");expect(await rows()).toEqual([]);expect(await store.getAttendanceCatalogState(scope)).toBeNull();
});
it("preserves physical receipts, ACK binding, bodies, keys and outbox when rejecting an unsafe source",async()=>{
 await store.upsertRemoteRecords({...scope,records:[{...record("physical-receipt"),values:{__opcoStateUpdateRemote:{format:1,recordId:"complete-remote-id"},clientRequestId:"complete-request-key",body:{states:["original"]}}}]});
 const before=await rows(),outbox=await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id");
 const remote=api();await expect(prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"})).rejects.toThrow("CATALOG_LOCAL_INTENT_OR_RECEIPT");
 expect(await rows()).toEqual(before);expect(await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id")).toEqual(outbox);expect(await store.getAttendanceCatalogState(scope)).toBeNull();
});

it("rolls back all catalog writes and the revision if generation retires inside the transaction",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});const before=await rows(),state=await store.getAttendanceCatalogState(scope);let checks=0;
 await expect(store.applyAttendanceCatalog({scope,baseRevision:"r1",revision:"r2",mode:"delta",records:[record("three")],tombstones:["one"],assertCurrent:()=>{if(++checks===2)throw Error("retired inside transaction");}})).rejects.toThrow("retired inside transaction");
 expect(checks).toBe(2);expect(await rows()).toEqual(before);expect(await store.getAttendanceCatalogState(scope)).toEqual(state);
});
it("shares one valid session execution across callers and releases the flight after failure",async()=>{
 const remote=api();let release!:(value:AttendanceCatalogPage)=>void;remote.getAttendanceCatalog.mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;}));
 const one=prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});while(!release)await new Promise(resolve=>setTimeout(resolve,0));
 const two=prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"});release(page());expect(await two).toEqual(await one);expect(remote.getAttendanceCatalog).toHaveBeenCalledTimes(1);
 remote.next();remote.getAttendanceCatalog.mockRejectedValueOnce(Error("controlled failure"));await expect(prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"})).rejects.toThrow("controlled failure");
 remote.getAttendanceCatalog.mockResolvedValueOnce(page({mode:"unchanged",baseRevision:"r1",total:0,records:[]}));await expect(prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic"})).resolves.toMatchObject({revision:"r1",total:2});
});

function preparation():AttendanceCatalogPreparation{
 const view=appViewsFixture.find(item=>item.type==="WORKFLOW"&&item.config.workflowKey==="attendance");
 if(!view||view.type!=="WORKFLOW"||view.config.workflowKey!=="attendance")throw Error("Fixture attendance missing");
 const appView={...view,id:scope.appViewId,config:{...view.config,sourceEntityTypeId:scope.entityTypeId,targetEntityTypeId:"synthetic-target",personFieldId:"synthetic-person",dateFieldId:"synthetic-date",statusFieldId:"synthetic-status"}};
 return {sourceDefinition:{...entityDefinitionFixture,id:scope.entityTypeId,fields:[{...entityDefinitionFixture.fields[0],id:"catalog-code",key:"code"}]},viewDefinition:{appView,kind:"state-update",historyMode:"update-current",uniqueness:"subject-date",sourceEntityTypeId:scope.entityTypeId,targetEntityTypeId:"synthetic-target",subjectFieldId:"synthetic-person",dateFieldId:"synthetic-date",stateFields:[{fieldId:"synthetic-status",label:"Synthetic state",required:true,options:[{optionId:"synthetic-option",label:"Synthetic present"}]}],extraFields:[]}};
}
async function readiness(){return{telemetry:await store.getSyncTelemetry(scope),view:await store.getAppViewDefinition(scope.ownerKey,scope.contractId,scope.appViewId),source:await store.getEntityDefinition(scope.contractId,scope.entityTypeId),state:await store.getAttendanceCatalogState(scope)};}
it("full preparation durably publishes catalog, definition and the existing hydration marker together",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});const result=await readiness();expect(hasSuccessfulHydration(result.telemetry)).toBe(true);expect(result.view?.status).toBe("ready");expect(result.view?.definition).toMatchObject({kind:"state-update",sourceEntityTypeId:scope.entityTypeId});expect(result.source?.definition).toEqual(preparation().sourceDefinition);expect(result.state?.preparationHash).toBeTruthy();
 const requestCount=remote.getAttendanceCatalog.mock.calls.length;await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});expect(remote.getAttendanceCatalog).toHaveBeenCalledTimes(requestCount);
});
it("unchanged repairs missing readiness metadata without downloading people again",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});const before=await rows();
 await harness.db.runAsync("DELETE FROM app_view_definitions WHERE owner_key=? AND contract_id=? AND app_view_id=?",scope.ownerKey,scope.contractId,scope.appViewId);
 remote.next();remote.getAttendanceCatalog.mockResolvedValue(page({mode:"unchanged",baseRevision:"r1",records:[],total:0}));await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});
 const result=await readiness();expect(result.view?.status).toBe("ready");expect(hasSuccessfulHydration(result.telemetry)).toBe(true);expect(await rows()).toEqual(before);expect(remote.getAttendanceCatalog).toHaveBeenCalledTimes(2);expect(result.state?.preparationHash).toBeTruthy();
});
it("delta completes readiness while retaining untouched identities and atomically applying a tombstone",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});const before=await rows();remote.next();remote.getAttendanceCatalog.mockResolvedValue(page({mode:"delta",baseRevision:"r1",revision:"r2",total:2,records:[record("new")],tombstones:["two"]}));await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});
 expect((await rows()).map((r:any)=>r.server_id).sort()).toEqual(["new","one"]);expect((await rows()).find((r:any)=>r.server_id==="one")).toEqual(before.find((r:any)=>r.server_id==="one"));const result=await readiness();expect(hasSuccessfulHydration(result.telemetry)).toBe(true);expect(result.view?.status).toBe("ready");expect(result.state?.revision).toBe("r2");
});
it("reopening SQLite preserves the prepared definition and durable hydration proof",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});const before=await readiness();harness.stop();__resetLocalDatabaseForTests();harness=sqliteHarness(directory+"/db.sqlite");sqlite.openDatabaseAsync.mockResolvedValue(harness.db);store=getLocalDatabase();expect(await readiness()).toEqual(before);expect(hasSuccessfulHydration((await readiness()).telemetry)).toBe(true);
});
it("partial failure preserves the previous catalog, source/view definitions, revision and hydration timestamps",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});const before=await readiness(),records=await rows();remote.next();const changed=preparation();changed.sourceDefinition.name="Synthetic changed definition";
 remote.getAttendanceCatalog.mockResolvedValueOnce(page({mode:"full",baseRevision:"r1",revision:"r2",total:101,complete:false,records:Array.from({length:100},(_,i)=>record("partial-"+i))})).mockRejectedValueOnce(Error("controlled partial failure"));
 await expect(prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:changed})).rejects.toThrow("controlled partial failure");expect(await readiness()).toEqual(before);expect(await rows()).toEqual(records);
});

it("catalog completion alone never certifies an incomplete attendance month",async()=>{
 const remote=api(),metadata=preparation();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:metadata});const ready=await readiness();
 const input={appView:metadata.viewDefinition.appView,definition:ready.view,sourceTelemetry:ready.telemetry,attendanceDayHydration:{lastSuccessfulRefreshAt:new Date().toISOString()}};
 expect(getAppViewOfflineReadiness({...input,attendanceMonthStatus:"partial"}).offlineReady).toBe(false);
 expect(getAppViewOfflineReadiness({...input,attendanceMonthStatus:"complete"}).offlineReady).toBe(true);
});

const secondScope={...scope,appViewId:"synthetic-attendance-second"};
function viewPreparation(other=secondScope){const p=preparation();return {...p,viewDefinition:{...p.viewDefinition,appView:{...p.viewDefinition.appView,id:other.appViewId}}};}
async function applyShared(target:AttendanceCatalogScope,revision:string,baseRevision:string|null,mode:"full"|"delta"|"unchanged",records=mode==="unchanged"?[]:[record("one"),record("two")],tombstones:string[]=[],assertCurrent=()=>{}){
 return store.applyAttendanceCatalog({scope:target,revision,baseRevision,mode,records,tombstones,preparation:viewPreparation(target),assertCurrent});
}
async function seedShared(){await applyShared(scope,"r1",null,"full");await applyShared(secondScope,"r1",null,"full");}
async function immutableWork(){return {receipts:await harness.db.getAllAsync("SELECT * FROM entity_records WHERE entity_type_id='withdrawals' ORDER BY local_id"),outbox:await harness.db.getAllAsync("SELECT * FROM pending_operations ORDER BY id"),snapshots:await harness.db.getAllAsync("SELECT * FROM app_metadata WHERE key LIKE 'state_update_v10_snapshot:%' ORDER BY key")};}
async function seedUnrelatedWork(){
 await store.upsertRemoteRecords({...scope,entityTypeId:"withdrawals",records:[{...record("remote-withdrawal"),values:{__opcoStateUpdateRemote:{format:1,recordId:"remote-withdrawal"},clientRequestId:"original-key",body:{states:["original"]}}}]});
 const row=(await harness.db.getAllAsync("SELECT local_id FROM entity_records WHERE entity_type_id='withdrawals'"))[0];
 await harness.db.runAsync("INSERT INTO pending_operations(id,client_request_id,operation,owner_key,contract_id,entity_type_id,local_record_id,payload_json,created_at,updated_at) VALUES(?,?,'STATE_UPDATE',?,?,?,?,?,?,?)","original-command","original-key",scope.ownerKey,scope.contractId,"withdrawals",row.local_id,JSON.stringify({clientRequestId:"original-key",body:{states:["original"]}}),"2026-12-13","2026-12-13");
 await harness.db.runAsync("INSERT INTO app_metadata(key,value) VALUES(?,?)","state_update_v10_snapshot:shared-control",JSON.stringify({recordId:"remote-withdrawal",values:{state:"original"}}));
}
it("shared sequential delta applies data once and prepares both views at the canonical revision",async()=>{
 await seedShared();await seedUnrelatedWork();const work=await immutableWork();await applyShared(scope,"r2","r1","delta",[record("three")],["two"]);const first=await rows();
 await applyShared(secondScope,"r2","r1","delta",[record("three")],["two"]);expect(await rows()).toEqual(first);
 for(const s of [scope,secondScope]){expect(await store.getAttendanceCatalogState(s)).toMatchObject({revision:"r2",total:2,preparationHash:expect.any(String)});expect((await store.getAppViewDefinition(s.ownerKey,s.contractId,s.appViewId))?.status).toBe("ready");}expect(await immutableWork()).toEqual(work);
});
it("shared concurrent delta commits exactly one set of person mutations",async()=>{
 await seedShared();const calls=harness.db.runAsync.mock.calls.length;
 await Promise.all([applyShared(scope,"r2","r1","delta",[record("three")],["two"]),applyShared(secondScope,"r2","r1","delta",[record("three")],["two"])]);
 expect(harness.db.runAsync.mock.calls.slice(calls).filter(([sql])=>sql.startsWith("INSERT INTO entity_records")||sql.startsWith("DELETE FROM entity_records"))).toHaveLength(2);
 expect((await store.getAttendanceCatalogState(scope))?.revision).toBe("r2");expect((await store.getAttendanceCatalogState(secondScope))?.revision).toBe("r2");
});
it("second view validates the canonical base with unchanged without retransferring persons",async()=>{
 await seedShared();await applyShared(scope,"r2","r1","delta",[record("three")],["two"]);const remote=api();remote.getAttendanceCatalog.mockResolvedValue(page({appViewId:secondScope.appViewId,revision:"r2",baseRevision:"r2",mode:"unchanged",total:0,records:[]}));
 await prepareAttendanceCatalog({api:remote,store,scope:secondScope,token:"synthetic",preparation:viewPreparation()});expect(remote.getAttendanceCatalog.mock.calls[0][3].since).toBe("r2");expect((await store.getAttendanceCatalogState(secondScope))?.revision).toBe("r2");
});
it("shared rollback restores canonical revision, view proofs and unrelated work before retry",async()=>{
 await seedShared();await seedUnrelatedWork();const before=await rows(),work=await immutableWork(),metadata=await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key");let checks=0;
 await expect(applyShared(scope,"r2","r1","delta",[record("three")],["two"],()=>{if(++checks===2)throw Error("controlled rollback");})).rejects.toThrow("controlled rollback");expect(await rows()).toEqual(before);expect(await immutableWork()).toEqual(work);expect(await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(metadata);
 await Promise.all([applyShared(scope,"r2","r1","delta",[record("three")],["two"]),applyShared(secondScope,"r2","r1","delta",[record("three")],["two"])]);expect((await store.getAttendanceCatalogState(secondScope))?.revision).toBe("r2");expect(await immutableWork()).toEqual(work);
});
it("shared stale delta and full cannot roll back a newer canonical commit",async()=>{
 await seedShared();await applyShared(scope,"r2","r1","delta",[record("three")],["two"]);await applyShared(secondScope,"r3","r2","delta",[record("four")]);const before=await rows(),metadata=await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key");
 for(const mode of ["delta","full"] as const)await expect(applyShared(scope,"r2","r1",mode,[record("three")],["two"])).rejects.toThrow("CATALOG_BASE_CHANGED");expect(await rows()).toEqual(before);expect(await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(metadata);
});
it("shared catalog isolates owner and contract and cannot adopt foreign revisions",async()=>{
 await seedShared();const before=await rows();for(const s of [{...scope,contractId:"another-contract"},{...scope,ownerKey:"another-owner"}])await expect(applyShared(s,"r2","r1","delta",[record("three")])).rejects.toThrow("CATALOG_BASE_CHANGED");expect(await rows()).toEqual(before);
 const foreign={...scope,contractId:"another-contract"};await applyShared(foreign,"foreign-r1",null,"full",[record("foreign")]);await applyShared(scope,"r2","r1","delta",[record("three")],["two"]);expect((await store.getAttendanceCatalogState(foreign))?.revision).toBe("foreign-r1");expect((await rows()).filter((r:any)=>r.contract_id===foreign.contractId).map((r:any)=>r.server_id)).toEqual(["foreign"]);
});
it("shared reopening preserves canonical revision, both ready views and immutable work",async()=>{
 await seedShared();await seedUnrelatedWork();await Promise.all([applyShared(scope,"r2","r1","delta",[record("three")],["two"]),applyShared(secondScope,"r2","r1","delta",[record("three")],["two"])]);const before=await rows(),work=await immutableWork(),states=await Promise.all([store.getAttendanceCatalogState(scope),store.getAttendanceCatalogState(secondScope)]);
 harness.stop();__resetLocalDatabaseForTests();harness=sqliteHarness(directory+"/db.sqlite");sqlite.openDatabaseAsync.mockResolvedValue(harness.db);store=getLocalDatabase();expect(await rows()).toEqual(before);expect(await immutableWork()).toEqual(work);expect(await Promise.all([store.getAttendanceCatalogState(scope),store.getAttendanceCatalogState(secondScope)])).toEqual(states);
});
it("shared same-revision contradictory content is rejected rather than silently reused",async()=>{
 await seedShared();await applyShared(scope,"r2","r1","delta",[record("three")],["two"]);const before=await rows();await expect(applyShared(secondScope,"r2","r1","delta",[record("three","contradictory")],["two"])).rejects.toThrow("CATALOG_CONTENT_MISMATCH");expect(await rows()).toEqual(before);
});
it("shared full repair binds the local checkpoint without treating an incomplete copy as a valid delta base",async()=>{
 await seedShared();await seedUnrelatedWork();const work=await immutableWork();await harness.db.runAsync("DELETE FROM entity_records WHERE owner_key=? AND contract_id=? AND entity_type_id=? AND server_id=?",scope.ownerKey,scope.contractId,scope.entityTypeId,"two");expect(await store.getAttendanceCatalogState(scope)).toBeNull();expect(store.getAttendanceCatalogDataState).toBeTypeOf("function");expect(await store.getAttendanceCatalogDataState!(scope)).toBeNull();const remote=api();
 await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});expect(remote.getAttendanceCatalog.mock.calls[0][3].since).toBeUndefined();expect((await store.getAttendanceCatalogState(scope))?.revision).toBe("r1");expect((await rows()).filter((r:any)=>r.entity_type_id===scope.entityTypeId).map((r:any)=>r.server_id)).toEqual(["one","two"]);expect(await immutableWork()).toEqual(work);
});
it("shared same-revision reuse still rejects a retired view generation before publishing its proof",async()=>{
 await seedShared();await applyShared(scope,"r2","r1","delta",[record("three")],["two"]);const metadata=await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key"),before=await rows();
 await expect(applyShared(secondScope,"r2","r1","delta",[record("three")],["two"],()=>{throw Error("CATALOG_SESSION_RETIRED");})).rejects.toThrow("CATALOG_SESSION_RETIRED");expect(await rows()).toEqual(before);expect(await harness.db.getAllAsync("SELECT * FROM app_metadata ORDER BY key")).toEqual(metadata);expect(await store.getAttendanceCatalogState(secondScope)).toBeNull();
});

it("late failure cannot evict a newer same-generation preparation proof",async()=>{
 const remote=api();let rejectOld!:(reason:Error)=>void;
 remote.getAttendanceCatalog.mockImplementationOnce(()=>new Promise<AttendanceCatalogPage>((_resolve,reject)=>{rejectOld=reject;}));
 const oldPreparation=preparation(),freshPreparation=preparation();freshPreparation.viewDefinition.appView.name="Synthetic revised view";
 const old=prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:oldPreparation}).then(()=>null,error=>error);
 while(!rejectOld)await new Promise(resolve=>setTimeout(resolve,0));
 remote.getAttendanceCatalog.mockResolvedValueOnce(page({revision:"fresh-r2"}));
 const fresh=await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:freshPreparation});const persisted=await rows();
 expect(fresh.revision).toBe("fresh-r2");expect(remote.getAuthSessionGeneration()).toBe(1);
 rejectOld(new Error("controlled old transport failure"));expect(await old).toMatchObject({message:"controlled old transport failure"});
 remote.getAttendanceCatalog.mockResolvedValue(page({revision:"fresh-r2",baseRevision:"fresh-r2",mode:"unchanged",total:0,records:[]}));
 expect(await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:freshPreparation})).toEqual(fresh);
 expect(remote.getAttendanceCatalog).toHaveBeenCalledTimes(2);expect(await rows()).toEqual(persisted);
 expect(await store.getAttendanceCatalogState(scope)).toEqual(fresh);
});
it("a full new epoch replaces retired-source members atomically without retaining the deleted person",async()=>{
 const remote=api();await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});await seedUnrelatedWork();const work=await immutableWork();remote.next();
 remote.getAttendanceCatalog.mockResolvedValue(page({revision:"new-epoch-r1",baseRevision:"r1",total:1,records:[record("one","modified while retired")]}));
 const ready=await prepareAttendanceCatalog({api:remote,store,scope,token:"synthetic",preparation:preparation()});
 expect(ready).toMatchObject({revision:"new-epoch-r1",total:1,preparationHash:expect.any(String)});
 const people=(await rows()).filter((x:any)=>x.entity_type_id===scope.entityTypeId);expect(people.map((x:any)=>x.server_id)).toEqual(["one"]);expect(JSON.parse(people[0].values_json).code).toBe("modified while retired");expect(await immutableWork()).toEqual(work);
});
