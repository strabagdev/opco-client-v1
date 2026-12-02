import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "../test/sqlite-script";
import { PanelCompatibilityError } from "./panel-compatibility";
import { isAnalysisExperience } from "./consultation-purpose";
// Real PANEL reader/effect and SQLite file with reopen; transport is synthetic.
// @ts-expect-error Node types are intentionally absent from Expo config.
import { spawn } from "node:child_process";
// @ts-expect-error Node types are intentionally absent from Expo config.
import { mkdtempSync, rmSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ts from "typescript";
import * as consultationRead from "./consultation-revision-read";
import { initialPanelFilterInputs } from "../renderers/panels/use-panel-filter-inputs";
import { PanelDefinitionError, coherentCachedPanelViews } from "./panel-definition";
import { activateExperienceActivityScope, reportExperienceActivity, getExperienceActivitySnapshot, resetExperienceActivityForTests } from "./experience-activity";
import { continuousShellActivity } from "./shell-status-presentation";
import { getPanelReadEvents, panelReadRows } from "./panel-read-diagnostics";
import { getLocalDatabase, __resetLocalDatabaseForTests } from "./local-db";
import { loadPanelDatasetWithOfflineCache, PANEL_DISCOVERY_SNAPSHOT_DATASET_ID, PanelReadCancelledError, PanelLocalReadError, PanelSnapshotMissingError } from "./offline-panels";
import { prewarmAssignedAppViewsOnce } from "./app-view-prewarm";
import { OpcoNetworkError, OpcoApiError, type PanelResponse, type PanelAppView } from "./opco-api";
import { panelDatasetQueryKey, missingRequiredPanelFilters, defaultPageSizeForDataset } from "../renderers/panels/panel-renderer-logic";
// Test-only legacy source override demonstrates the public regression against HEAD.
let reconciliationReader = loadPanelDatasetWithOfflineCache;
if (process.env.PANEL_RECONCILIATION_LEGACY) {
 const source = readFileSync(process.env.PANEL_RECONCILIATION_LEGACY, "utf8");
 const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
 const exports: Record<string, unknown> = {};
 new Function("require", "exports", code)((id: string) => { if (id === "./opco-api") return { OpcoNetworkError }; throw Error("Unexpected legacy dependency " + id); }, exports);
 reconciliationReader = exports.loadPanelDatasetWithOfflineCache as typeof reconciliationReader;
}
vi.mock("react-native",()=>({AppState:{addEventListener:()=>({remove(){}})}}));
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
let directory:string,db:ReturnType<typeof sqliteFile>,store:ReturnType<typeof getLocalDatabase>;
async function open(){__resetLocalDatabaseForTests();db=sqliteFile(directory+"/opco-client-v10-epoch2.db");sqlite.openDatabaseAsync.mockResolvedValue(db);store=getLocalDatabase();await store.getSelectedContractId();}
beforeEach(async()=>{directory=mkdtempSync("/tmp/panel-read-diag-");await open();});
afterEach(async()=>{await db.closeAsync();__resetLocalDatabaseForTests();rmSync(directory,{recursive:true,force:true});});
const scope={ownerKey:"synthetic-tenant:user",contractId:"synthetic-contract",appViewId:"synthetic-panel",datasetId:"reportes"};
const query={datasetId:scope.datasetId,filters:{equipo:"synthetic-equipment"} as Record<string,unknown>,page:1,pageSize:25,search:""};
const view={id:scope.appViewId,name:"Consulta sintética",slug:"synthetic",type:"PANEL",active:true,sortOrder:1,icon:null,configRevision:"r1",config:{schemaVersion:1,datasets:[{id:"reportes",source:{type:"ENTITY",entityTypeId:"synthetic-target"},filters:[{type:"PANEL_FILTER",fieldId:"equipment",filterId:"equipo",operator:"EQ"}],transformation:{type:"RECORDS",fieldIds:["code"],pagination:{pageSize:25}}}],filters:[{id:"equipo",label:"Equipo",valueType:"RECORD",required:false}],modules:[{id:"table",datasetId:"reportes",visualization:{type:"TABLE",config:{columns:[{fieldId:"code"}],paginated:true}},layout:{x:0,y:0,w:12,h:6}}]}} as PanelAppView;
function panel(version="new",rows=1,hasMore=false):PanelResponse{return{appView:{id:scope.appViewId,name:"Sintético",slug:"synthetic"},configRevision:"r1",schemaVersion:1,calculatedAt:"2026-11-02T00:00:00Z",datasets:[{id:scope.datasetId,schema:{fields:[{id:"code",name:"Código",type:"TEXT"}]},rows:Array.from({length:rows},(_,i)=>({id:"synthetic-row-"+i,values:{code:version}})),pagination:{page:1,pageSize:25,total:hasMore?30:rows,hasMore}}],filters:view.config.filters??[],modules:view.config.modules??[],metrics:[]};}
const deferred=<T=void>()=>{let resolve!:(v:T)=>void,reject!:(e:Error)=>void;const promise=new Promise<T>((r,j)=>{resolve=r;reject=j});return{promise,resolve,reject};};
// Real OpcoApi exposes getReady. Retain that precondition in synthetic online fixtures.
function options(api:any,extra:any={}){return{...scope,api:{getReady:vi.fn(async()=>({status:"ready"})),...api},configRevision:"r1",store,token:"synthetic",query,...extra};}
async function seed(p=panel(),q=query){const api={getPanel:vi.fn().mockResolvedValue(p)};await loadPanelDatasetWithOfflineCache(options(api,{query:q}));return api;}
async function reopen(){await db.closeAsync();await open();}
const renderer=readFileSync(process.env.PANEL_READ_SOURCE ?? "src/renderers/panels/PanelRenderer.tsx","utf8");
const ast=ts.createSourceFile("PanelRenderer.tsx",renderer,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
let effect:ts.Expression|undefined,deps:ts.Expression|undefined,pageFn:ts.FunctionDeclaration|undefined;
function visit(n:ts.Node){if(ts.isCallExpression(n)&&n.expression.getText(ast)==="useEffect"&&n.arguments[0]?.getText(ast).includes("async function loadDatasets")){effect=n.arguments[0];deps=n.arguments[1];}if(ts.isFunctionDeclaration(n)&&n.name?.text==="configuredPageSize")pageFn=n;ts.forEachChild(n,visit);}visit(ast);if(!effect||!deps||!pageFn)throw Error("actual effect not found");
const effectCode=ts.transpileModule(effect.getText(ast).replace("void loadDatasets();","captureTask(loadDatasets());"),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText.trim().replace(/^"use strict";\s*/, "").replace(/;$/,"");
const pageCode=ts.transpileModule(pageFn.getText(ast),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
const configuredPageSize=new Function("defaultPageSizeForDataset",pageCode+";return configuredPageSize;")(defaultPageSizeForDataset);
function rendererFixture(api:any){api={getReady:vi.fn(async()=>({status:"ready"})),...api};const model={datasetStates:{} as Record<string,any>,reconciled:null as any},refs={datasetStatesRef:{current:model.datasetStates},requestSeq:{current:0},readScopeRef:{current:""},connectionRef:{current:{scopeKey:JSON.stringify([scope.ownerKey,scope.contractId,view.id,view.configRevision]),knownOffline:false}}};let connectionKey="",connectionVersion=0;const env:any={...refs,api,authGeneration:1,analysis:false,appView:view,ownerKey:scope.ownerKey,selectedContractId:scope.contractId,token:"synthetic",definitionCache:store,configuredFilters:view.config.filters,hasComposedKpi:false,datasetIdsKey:scope.datasetId,normalizedFiltersKey:JSON.stringify(query.filters),pages:{[scope.datasetId]:1},searchByDataset:{},retryVersion:0,connectivityStatus:"online",DATASET_KEY_SEPARATOR:"\u0000",PANEL_DISCOVERY_SNAPSHOT_DATASET_ID,panelDatasetQueryKey,configuredPageSize,missingRequiredPanelFilters,loadPanelDatasetWithOfflineCache,PanelLocalReadError,PanelSnapshotMissingError,PanelDefinitionError,PanelCompatibilityError,OpcoApiError,adoptedScopeRef:{current:null},setReconciled:(value:any)=>{model.reconciled=value;},assignedScopeKey:JSON.stringify([scope.ownerKey,scope.contractId,view.id,view.configRevision]),
setDatasetStates:(next:any)=>{model.datasetStates=typeof next==="function"?next(model.datasetStates):next;refs.datasetStatesRef.current=model.datasetStates;}};
api.isAuthSessionCurrent ??= (generation:number) => generation === env.authGeneration;
function run(changes:any={}){Object.assign(env,changes);env.knownOffline=env.connectivityStatus==="offline";env.analysis=isAnalysisExperience(env.appView);env.datasetScopeKey=JSON.stringify([env.ownerKey,env.selectedContractId,env.appView.id,env.appView.configRevision??JSON.stringify(env.appView.config)]);
const nextConnectionKey=JSON.stringify([env.datasetScopeKey,env.authGeneration,env.knownOffline]);
if(connectionKey!==nextConnectionKey){connectionKey=nextConnectionKey;connectionVersion++;}
env.readContextKey=JSON.stringify([env.datasetScopeKey,env.authGeneration,env.knownOffline,connectionVersion]);
env.readScopeKey=JSON.stringify([env.datasetScopeKey,env.authGeneration,env.knownOffline,connectionVersion,env.datasetIdsKey,env.normalizedFiltersKey,env.pages,env.searchByDataset,env.retryVersion]);
refs.readScopeRef.current=env.readScopeKey;
let done!:Promise<void>;const active={...env,captureTask:(p:Promise<void>)=>{done=p;}};const cleanup=new Function(...Object.keys(active),"return ("+effectCode+")();")(...Object.values(active));return{done,cleanup};}
function dependencies(){return new Function(...Object.keys(env),"return "+deps!.getText(ast))(...Object.values(env));}
return{model,refs,env,run,dependencies};}

it("visited exact query survives real close/reopen; fallback still starts API first",async()=>{await seed();await reopen();const api={getPanel:vi.fn().mockRejectedValue(new OpcoNetworkError())};const result=await loadPanelDatasetWithOfflineCache(options(api));expect(result).toMatchObject({fromCache:true,offline:true,panel:panel()});expect(api.getPanel).toHaveBeenCalledOnce();});
it("a never visited equipment combination is not inferred from an unfiltered snapshot",async()=>{await seed(panel(),{...query,filters:{}});await reopen();const error=new OpcoNetworkError();const api={getPanel:vi.fn().mockRejectedValue(error)};expect(await store.getPanelSnapshot({...scope,...query,configRevision:"r1"})).toBeNull();await expect(loadPanelDatasetWithOfflineCache(options(api))).rejects.toBe(error);});
it("cache identity includes owner/contract/AppView/dataset/revision/filter/search/page/size",async()=>{await seed();await reopen();const base={...scope,...query,configRevision:"r1"};for(const change of [{ownerKey:"another:user"},{contractId:"other"},{appViewId:"other"},{datasetId:"other"},{configRevision:"r2"},{filters:{equipo:"other"}},{search:"other"},{page:2},{pageSize:50}])expect(await store.getPanelSnapshot({...base,...change})).toBeNull();expect(await store.getPanelSnapshot({...base,search:"  "})).not.toBeNull();});
it("unknown revision uses latest snapshot of exact query; known different revision rejects",async()=>{await seed();await reopen();expect(await store.getPanelSnapshot({...scope,...query})).not.toBeNull();expect(await store.getPanelSnapshot({...scope,...query,configRevision:"r2"})).toBeNull();});
it("empty visited result survives reopen as valid; absent cache still throws network error",async()=>{await seed(panel("empty",0));await reopen();const api={getPanel:vi.fn().mockRejectedValue(new OpcoNetworkError())};const result=await loadPanelDatasetWithOfflineCache(options(api));expect(result.panel.datasets[0].rows).toEqual([]);expect(result.panel.datasets[0].pagination.total).toBe(0);await expect(loadPanelDatasetWithOfflineCache(options(api,{query:{...query,page:2}}))).rejects.toBeInstanceOf(OpcoNetworkError);});
it("a partial page keeps its authoritative pagination, without making another page available",async()=>{await seed(panel("page",25,true));await reopen();const api={getPanel:vi.fn().mockRejectedValue(new OpcoNetworkError())};const result=await loadPanelDatasetWithOfflineCache(options(api));expect(result.panel.datasets[0].pagination).toMatchObject({total:30,hasMore:true});expect(await store.getPanelSnapshot({...scope,...query,page:2,configRevision:"r1"})).toBeNull();});
it("a stored analytical result stays unavailable offline without starting transport",async()=>{await seed();const held=deferred<PanelResponse>(),entered=deferred();const api={getPanel:vi.fn(async()=>{entered.resolve();return held.promise})};const get=vi.spyOn(store,"getPanelSnapshot");const f=rendererFixture(api);const attempt=f.run({connectivityStatus:"offline"});await attempt.done;expect(api.getPanel).not.toHaveBeenCalled();expect(get).not.toHaveBeenCalled();expect(f.model.datasetStates.reportes).toMatchObject({isLoading:false,fromCache:false,panel:null,error:"Disponible sólo con conexión a internet"});attempt.cleanup();});

it("a failed current dataset remains an error until its explicit retry receives a valid current result",async()=>{
 const api={getPanel:vi.fn().mockRejectedValueOnce(new OpcoApiError("Fallo sintético","HTTP_ERROR",503)).mockResolvedValueOnce(panel("recovered"))};
 const f=rendererFixture(api),a=f.run();await a.done;
 expect(f.model.datasetStates.reportes).toMatchObject({isLoading:false,error:"Fallo sintético",errorCode:"PANEL_READ_FAILED",panel:null});a.cleanup();
 const b=f.run({retryVersion:1});await b.done;
 expect(f.model.datasetStates.reportes).toMatchObject({isLoading:false,error:null,errorCode:null});expect(f.model.datasetStates.reportes.panel.datasets[0].rows[0].values.code).toBe("recovered");b.cleanup();
});
it("low-level cache miss and SQLite read failure remain distinct without reopening analytical UI",async()=>{
 const api={getPanel:vi.fn().mockRejectedValue(new OpcoNetworkError())};
 await expect(loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true}))).rejects.toMatchObject({name:"PanelSnapshotMissingError"});
 const original=store.getPanelSnapshot;store.getPanelSnapshot=vi.fn(async()=>{throw Error("synthetic SQLite read fault")});
 try {await expect(loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true}))).rejects.toMatchObject({code:"PANEL_LOCAL_READ_FAILED",message:"No pudimos leer la consulta guardada en este dispositivo. Puedes reintentar."});}
 finally {store.getPanelSnapshot=original;}
 const f=rendererFixture(api),attempt=f.run({connectivityStatus:"offline"});await attempt.done;
 expect(f.model.datasetStates.reportes.errorCode).toBe("PANEL_READ_FAILED");expect(f.model.datasetStates.reportes.error).toBe("Disponible sólo con conexión a internet");expect(f.model.datasetStates.reportes.fromCache).toBe(false);expect(api.getPanel).not.toHaveBeenCalled();attempt.cleanup();
});
it("HTTP validation/auth errors are not hidden with a compatible snapshot",async()=>{await seed();const error=new OpcoApiError("synthetic forbidden","FORBIDDEN",403);const api={getPanel:vi.fn().mockRejectedValue(error)};await expect(loadPanelDatasetWithOfflineCache(options(api))).rejects.toBe(error);});
it("offline to online changes the dataset effect dependency; an absent query recovers",async()=>{const api={getPanel:vi.fn().mockResolvedValue(panel())};const f=rendererFixture(api);const a=f.run({connectivityStatus:"offline"});await a.done;const before=f.dependencies();f.env.connectivityStatus="online";f.env.knownOffline=false;expect(f.dependencies()).not.toEqual(before);expect(f.model.datasetStates.reportes.error).not.toBeNull();a.cleanup();const b=f.run({retryVersion:1});await b.done;expect(f.model.datasetStates.reportes.error).toBeNull();expect(api.getPanel).toHaveBeenCalledOnce();b.cleanup();});
it("explicit analytical retry revalidates an already loaded exact query",async()=>{const api={getPanel:vi.fn().mockResolvedValue(panel())};const f=rendererFixture(api);const a=f.run();await a.done;a.cleanup();const b=f.run({retryVersion:1});await b.done;expect(api.getPanel).toHaveBeenCalledTimes(2);b.cleanup();});
it("late result of a different query and late Core readiness error cannot replace current display",async()=>{const held=deferred<PanelResponse>(),entered=deferred();const api={getPanel:vi.fn(async()=>{entered.resolve();return held.promise})};const f=rendererFixture(api);const a=f.run();await entered.promise;a.cleanup();api.getPanel.mockResolvedValueOnce(panel("current"));const b=f.run({normalizedFiltersKey:JSON.stringify({equipo:"other-equipment"})});await b.done;held.resolve(panel("old"));await a.done;expect(f.model.datasetStates.reportes.panel.datasets[0].rows[0].values.code).toBe("current");b.cleanup();
 const localHeld=deferred<{status:string}>(),localEntered=deferred();f.env.api.getReady=vi.fn(async()=>{localEntered.resolve();return localHeld.promise;});
 const c=f.run({normalizedFiltersKey:"{}"});await localEntered.promise;c.cleanup();f.env.api.getReady=vi.fn(async()=>({status:"ready"}));api.getPanel.mockResolvedValueOnce(panel("fresh"));
 const d=f.run({normalizedFiltersKey:JSON.stringify(query.filters)});await d.done;localHeld.reject(Error("retired Core failure"));await c.done;
 expect(f.model.datasetStates.reportes.error).toBeNull();expect(f.model.datasetStates.reportes.panel.datasets[0].rows[0].values.code).toBe("fresh");d.cleanup();});

it("retired same-query success cannot overwrite the durable newer snapshot",async()=>{const held=deferred<PanelResponse>(),entered=deferred();const api={getPanel:vi.fn(async()=>{entered.resolve();return held.promise})};const f=rendererFixture(api);const a=f.run();await entered.promise;a.cleanup();api.getPanel.mockResolvedValueOnce(panel("R2"));const b=f.run({normalizedFiltersKey:JSON.stringify({equipo:"other-equipment"})});await b.done;b.cleanup();api.getPanel.mockResolvedValueOnce(panel("R2"));const c=f.run({normalizedFiltersKey:JSON.stringify(query.filters)});await c.done;held.resolve(panel("R1"));await a.done;expect(f.model.datasetStates.reportes.panel.datasets[0].rows[0].values.code).toBe("R2");await reopen();const cached=await store.getPanelSnapshot({...scope,...query,configRevision:"r1"});expect(cached?.panel.datasets[0].rows[0].values.code).toBe("R2");c.cleanup();});
it("an old scope writes only to its own cache and cannot publish after scope cleanup",async()=>{const held=deferred<PanelResponse>(),entered=deferred();const api={getPanel:vi.fn(async()=>{entered.resolve();return held.promise})};const f=rendererFixture(api);const a=f.run();await entered.promise;a.cleanup();api.getPanel.mockResolvedValueOnce(panel("other-scope"));const b=f.run({ownerKey:"other:user",selectedContractId:"other-contract"});await b.done;held.resolve(panel("old-owner"));await a.done;expect(f.model.datasetStates.reportes.panel.datasets[0].rows[0].values.code).toBe("other-scope");expect(await store.getPanelSnapshot({...scope,...query,configRevision:"r1"})).toBeNull();expect((await store.getPanelSnapshot({...scope,...query,ownerKey:"other:user",contractId:"other-contract",configRevision:"r1"}))?.panel.datasets[0].rows[0].values.code).toBe("other-scope");b.cleanup();});
it("PANEL is metadata-only in global preparation and does not obtain dataset snapshots",async()=>{const api={getPanel:vi.fn(),getEntityDefinition:vi.fn(),getEntityRecords:vi.fn(),getStateUpdateWorkflow:vi.fn(),getAttendanceWorkflow:vi.fn()};await prewarmAssignedAppViewsOnce({api,appViews:[view],ownerKey:scope.ownerKey,contractId:scope.contractId,store,token:"synthetic"});expect(api.getPanel).not.toHaveBeenCalled();expect(await store.getPanelSnapshot({...scope,...query,configRevision:"r1"})).toBeNull();expect((await store.getOfflinePreparationDiagnostics(scope.ownerKey))?.status).toBe("completed");});
it("panel reads and reopen preserve pending/conflict rows and durable outbox byte-for-byte",async()=>{const local=await store.createLocalRecord({ownerKey:scope.ownerKey,contractId:scope.contractId,entityTypeId:"synthetic-target",values:{code:"synthetic-pending"}});await db.runAsync("UPDATE entity_records SET sync_status='conflict' WHERE local_id=?",local.localId);const before={rows:await db.getAllAsync("SELECT * FROM entity_records"),outbox:await db.getAllAsync("SELECT * FROM pending_operations")};await seed();await reopen();const api={getPanel:vi.fn().mockRejectedValue(new OpcoNetworkError())};await loadPanelDatasetWithOfflineCache(options(api));expect({rows:await db.getAllAsync("SELECT * FROM entity_records"),outbox:await db.getAllAsync("SELECT * FROM pending_operations")}).toEqual(before);expect(await db.getFirstAsync("PRAGMA integrity_check")).toEqual({integrity_check:"ok"});});

it("low-level compatible snapshot reader remains available without reopening the analytical renderer",async()=>{
 await seed();await reopen();const api={getPanel:vi.fn().mockRejectedValue(new OpcoNetworkError())};
 const lowLevel=await loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true}));expect(lowLevel.fromCache).toBe(true);
 const f=rendererFixture(api),attempt=f.run({connectivityStatus:"offline"});await attempt.done;attempt.cleanup();
 expect(f.model.datasetStates.reportes.fromCache).toBe(false);expect(f.model.datasetStates.reportes.panel).toBeNull();expect(api.getPanel).not.toHaveBeenCalled();
});

async function waitFor(check:()=>boolean){for(let n=0;n<200;n++){if(check())return;await new Promise(r=>setTimeout(r,1));}throw Error("test scheduling barrier not reached");}
it("retires a queued snapshot inside the coordinator, before it can overwrite R2",async()=>{
 await seed(panel("R0"));const original=db.runAsync;const entered=deferred(),release=deferred();let oldInserts=0;
 db.runAsync=async(sql:string,...args:unknown[])=>{if(sql.includes("app_metadata")&&args.includes("barrier")){entered.resolve();await release.promise;}if(sql.includes("INSERT INTO panel_snapshots")&&args.includes(JSON.stringify(panel("R1"))))oldInserts++;return original(sql,...args);};
 const blocker=store.setSelectedContractId("barrier");await entered.promise;let active=true;
 const old=store.upsertPanelSnapshot({...scope,...query,configRevision:"r1",panel:panel("R1"),assertActive:()=>{if(!active)throw new PanelReadCancelledError();}});const rejected=expect(old).rejects.toBeInstanceOf(PanelReadCancelledError);await waitFor(()=>store.getSQLiteCoordinatorDiagnostics().waitingTotal>0);active=false;
 const fresh=store.upsertPanelSnapshot({...scope,...query,configRevision:"r1",panel:panel("R2")});release.resolve();await blocker;await rejected;await fresh;db.runAsync=original;
 expect(oldInserts).toBe(0);await reopen();expect((await store.getPanelSnapshot({...scope,...query,configRevision:"r1"}))?.panel.datasets[0].rows[0].values.code).toBe("R2");
});
it("rolls back an INSERT retired during execution, then commits the queued R2 writer",async()=>{
 await seed(panel("R0"));const original=db.runAsync,entered=deferred(),release=deferred();let active=true;
 db.runAsync=async(sql:string,...args:unknown[])=>{const result=await original(sql,...args);if(sql.includes("INSERT INTO panel_snapshots")&&args.includes(JSON.stringify(panel("R1")))){entered.resolve();await release.promise;}return result;};
 const old=store.upsertPanelSnapshot({...scope,...query,configRevision:"r1",panel:panel("R1"),assertActive:()=>{if(!active)throw new PanelReadCancelledError();}});const rejected=expect(old).rejects.toBeInstanceOf(PanelReadCancelledError);await entered.promise;active=false;
 const fresh=store.upsertPanelSnapshot({...scope,...query,configRevision:"r1",panel:panel("R2")});await waitFor(()=>store.getSQLiteCoordinatorDiagnostics().waitingTotal>0);release.resolve();await rejected;await fresh;db.runAsync=original;
 await reopen();expect((await store.getPanelSnapshot({...scope,...query,configRevision:"r1"}))?.panel.datasets[0].rows[0].values.code).toBe("R2");expect(await db.getFirstAsync("PRAGMA integrity_check")).toEqual({integrity_check:"ok"});
});
it("a retired discovery response cannot write its executed dataset alias after R2",async()=>{
 const original=store.upsertPanelSnapshot.bind(store),entered=deferred(),release=deferred();let active=true;
 store.upsertPanelSnapshot=async input=>{await original(input);if(input.datasetId===PANEL_DISCOVERY_SNAPSHOT_DATASET_ID&&input.panel.datasets[0].rows[0].values.code==="R1"){entered.resolve();await release.promise;}};
 const q={page:1,pageSize:25,filters:query.filters,search:""};const old=loadPanelDatasetWithOfflineCache(options({getPanel:vi.fn().mockResolvedValue(panel("R1"))},{query:q,isActive:()=>active}));const rejected=expect(old).rejects.toBeInstanceOf(PanelReadCancelledError);await entered.promise;active=false;
 await loadPanelDatasetWithOfflineCache(options({getPanel:vi.fn().mockResolvedValue(panel("R2"))},{query:q}));release.resolve();await rejected;store.upsertPanelSnapshot=original;await reopen();
 for(const datasetId of [PANEL_DISCOVERY_SNAPSHOT_DATASET_ID,scope.datasetId])expect((await store.getPanelSnapshot({...scope,...query,datasetId,configRevision:"r1"}))?.panel.datasets[0].rows[0].values.code).toBe("R2");
});
it("transaction failure retains the prior snapshot and the queue continues",async()=>{
 await seed(panel("R0"));const original=db.runAsync;db.runAsync=async(sql:string,...args:unknown[])=>{const result=await original(sql,...args);if(sql.includes("INSERT INTO panel_snapshots")&&args.includes(JSON.stringify(panel("R1"))))throw Error("synthetic write failure");return result;};
 await expect(store.upsertPanelSnapshot({...scope,...query,configRevision:"r1",panel:panel("R1")})).rejects.toThrow("synthetic write failure");db.runAsync=original;
 expect((await store.getPanelSnapshot({...scope,...query,configRevision:"r1"}))?.panel.datasets[0].rows[0].values.code).toBe("R0");await seed(panel("R2"));await reopen();expect((await store.getPanelSnapshot({...scope,...query,configRevision:"r1"}))?.panel.datasets[0].rows[0].values.code).toBe("R2");
});
it("a failed online update retains the exact valid copy; never borrows other filters",async()=>{
 await seed(panel("R2"));const api={getPanel:vi.fn().mockRejectedValue(new OpcoNetworkError())};expect((await loadPanelDatasetWithOfflineCache(options(api))).panel).toEqual(panel("R2"));await expect(loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true,query:{...query,filters:{equipo:"never-visited"}}}))).rejects.toBeInstanceOf(PanelSnapshotMissingError);await reopen();expect((await store.getPanelSnapshot({...scope,...query,configRevision:"r1"}))?.panel).toEqual(panel("R2"));
});
it("cached empty and paginated results are usable known-offline without API",async()=>{
 await seed(panel("empty",0));await reopen();const api={getPanel:vi.fn()};const empty=await loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true}));expect(empty.panel.datasets[0]).toMatchObject({rows:[],pagination:{total:0,hasMore:false}});
 await seed(panel("partial",25,true));await reopen();const partial=await loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true}));expect(partial.panel.datasets[0].pagination).toMatchObject({total:30,hasMore:true});expect(api.getPanel).not.toHaveBeenCalled();
 await expect(loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true,query:{...query,page:2}}))).rejects.toBeInstanceOf(PanelSnapshotMissingError);
});

it("malformed persisted JSON is a safe local read failure, never an empty query",async()=>{
 await seed();await db.runAsync("UPDATE panel_snapshots SET panel_json=?", "{synthetic-invalid-json");const api={getPanel:vi.fn()};
 await expect(loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true}))).rejects.toBeInstanceOf(PanelLocalReadError);expect(api.getPanel).not.toHaveBeenCalled();
 expect((await db.getFirstAsync("SELECT COUNT(*) AS n FROM panel_snapshots") as {n:number}).n).toBe(1);await seed(panel("R2"));await reopen();expect((await loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true}))).panel.datasets[0].rows[0].values.code).toBe("R2");
});
it("changing owner or definition never retains the previous query as compatible",async()=>{
 const api={getPanel:vi.fn().mockResolvedValue(panel("R2"))},f=rendererFixture(api);let attempt=f.run();await attempt.done;attempt.cleanup();
 attempt=f.run({ownerKey:"another:user",connectivityStatus:"offline"});await attempt.done;expect(f.model.datasetStates.reportes.panel).toBeNull();expect(f.model.datasetStates.reportes.errorCode).toBe("PANEL_READ_FAILED");expect(f.model.datasetStates.reportes.error).toBe("Disponible sólo con conexión a internet");attempt.cleanup();
 attempt=f.run({ownerKey:scope.ownerKey,appView:{...view,configRevision:"r2"}});await attempt.done;expect(f.model.datasetStates.reportes.panel).toBeNull();expect(f.model.datasetStates.reportes.errorCode).toBe("PANEL_READ_FAILED");expect(f.model.datasetStates.reportes.error).toBe("Disponible sólo con conexión a internet");attempt.cleanup();expect(api.getPanel).toHaveBeenCalledOnce();
 expect((await store.getPanelSnapshot({...scope,...query,configRevision:"r1"}))?.panel.datasets[0].rows[0].values.code).toBe("R2");
});

it("reconciled R2 data survives reopen but cannot replace assigned analysis metadata or open offline",async()=>{
 const next={...view,configRevision:"r2",config:{...view.config,layout:{columns:12,rowHeight:96}}};const api={getPanel:vi.fn().mockResolvedValue({...panel("R2"),configRevision:"r2"}),getAppViews:vi.fn().mockResolvedValue({views:[next]})};
 await store.upsertPanelSnapshot({...scope,...query,configRevision:"r1",panel:panel("R1")});await store.upsertAppViews(scope.ownerKey,scope.contractId,[view],"2026-11-02T00:00:00.000Z");
 const result=await reconciliationReader(options(api,{appView:view}));expect(result.definition).toEqual(next);expect(api.getAppViews).toHaveBeenCalledOnce();
 await reopen();const cached=await store.getAppViews(scope.ownerKey,scope.contractId);expect(cached!.views[0]).toMatchObject({type:"PANEL",configRevision:"r1"});const coherent=await coherentCachedPanelViews(store,scope,cached!.views,view.id);expect(coherent[0]).toMatchObject({type:"PANEL",configRevision:"r1"});expect((await store.getCoherentPanelDefinition(scope))?.configRevision).toBe("r2");
 await expect(loadPanelDatasetWithOfflineCache(options(api,{appView:next,configRevision:next.configRevision,knownOffline:true}))).rejects.toMatchObject({code:"ANALYSIS_ONLINE_REQUIRED"});expect((await store.getPanelSnapshot({...scope,...query,configRevision:"r2"}))?.panel.datasets[0].rows[0].values.code).toBe("R2");expect((await store.getPanelSnapshot({...scope,...query,configRevision:"r1"}))?.panel.datasets[0].rows[0].values.code).toBe("R1");expect(api.getPanel).toHaveBeenCalledOnce();
});
it("a failed reconciliation preserves R1 and raw R2 without accrediting R2 or retrying automatically",async()=>{
 const api={getPanel:vi.fn().mockResolvedValue({...panel("R2"),configRevision:"r2"}),getAppViews:vi.fn().mockResolvedValue({views:[view]})};await seed(panel("R1"));await expect(loadPanelDatasetWithOfflineCache(options(api,{appView:view}))).rejects.toMatchObject({code:"PANEL_DEFINITION_UNAVAILABLE"});
 expect(api.getPanel).toHaveBeenCalledOnce();expect(api.getAppViews).toHaveBeenCalledOnce();expect(await store.getCoherentPanelDefinition(scope)).toBeNull();expect(await store.getPanelSnapshot({...scope,...query,configRevision:"r1"})).not.toBeNull();expect(await store.getPanelSnapshot({...scope,...query,configRevision:"r2"})).not.toBeNull();
});
it("coherent definition receipt rolls back atomically with a retired snapshot and preserves the older definition",async()=>{
 const api={getPanel:vi.fn().mockResolvedValue(panel("R1"))};await loadPanelDatasetWithOfflineCache(options(api,{appView:view}));const original=db.runAsync,entered=deferred(),release=deferred();let active=true;
 db.runAsync=async(sql:string,...args:unknown[])=>{const result=await original(sql,...args);if(sql.includes("app_metadata")&&args.some(a=>typeof a==="string"&&a.includes('"configRevision":"r2"'))){entered.resolve();await release.promise;}return result;};
 const next={...view,configRevision:"r2"};const pending=store.upsertPanelSnapshot({...scope,...query,configRevision:"r2",panel:{...panel("R2"),configRevision:"r2"},definition:next,assertActive(){if(!active)throw new PanelReadCancelledError();}});const rejected=expect(pending).rejects.toBeInstanceOf(PanelReadCancelledError);await entered.promise;active=false;release.resolve();await rejected;db.runAsync=original;await reopen();expect((await store.getCoherentPanelDefinition(scope))?.configRevision).toBe("r1");expect(await store.getPanelSnapshot({...scope,...query,configRevision:"r2"})).toBeNull();
});
it("coherent receipts stay scoped and do not survive missing snapshot content as authority",async()=>{
 await loadPanelDatasetWithOfflineCache(options({getPanel:vi.fn().mockResolvedValue(panel())},{appView:view}));expect(await store.getCoherentPanelDefinition({...scope,ownerKey:"other"})).toBeNull();expect(await store.getCoherentPanelDefinition({...scope,contractId:"other"})).toBeNull();expect(await store.getCoherentPanelDefinition({...scope,appViewId:"other"})).toBeNull();await db.runAsync("DELETE FROM panel_snapshots");expect(await store.getCoherentPanelDefinition(scope)).toBeNull();
});
it("diagnostics distinguish R1 response expectation from R2 committed/read keys without query values",async()=>{
 const next={...view,configRevision:"r2"};const api={getPanel:vi.fn().mockResolvedValue({...panel("R2"),configRevision:"r2"}),getAppViews:vi.fn().mockResolvedValue({views:[next]})};await loadPanelDatasetWithOfflineCache(options(api,{appView:view}));await loadPanelDatasetWithOfflineCache(options(api,{knownOffline:true,configRevision:"r2"}));
 const events=getPanelReadEvents();const write=[...events].reverse().find(e=>e.phase==="snapshot_write"&&e.result==="persisted")!,read=events.at(-1)!;expect(read.result).toBe("hit");expect(read.keyFingerprint).toBe(write.keyFingerprint);expect(write.expectedRevision).not.toBe(write.actualRevision);const copy=JSON.stringify(panelReadRows(events,scope.ownerKey,scope.contractId));expect(copy).not.toContain("synthetic-equipment");expect(copy).not.toContain(scope.ownerKey);
});
it("a retired cached read is diagnosed as cancellation, not a storage failure",async()=>{
 await seed();const original=store.getPanelSnapshot.bind(store),entered=deferred(),release=deferred();let active=true;store.getPanelSnapshot=async input=>{entered.resolve();await release.promise;return original(input);};
 const pending=loadPanelDatasetWithOfflineCache(options({getPanel:vi.fn()},{knownOffline:true,isActive:()=>active}));const rejected=expect(pending).rejects.toBeInstanceOf(PanelReadCancelledError);await entered.promise;active=false;release.resolve();await rejected;store.getPanelSnapshot=original;
 const last=getPanelReadEvents().at(-1)!;expect(last).toMatchObject({phase:"snapshot_read",result:"cancelled",errorCode:"PANEL_READ_CANCELLED"});expect(last.errorCode).not.toBe("PANEL_LOCAL_READ_FAILED");
});


function renderedPanelOffline(f: ReturnType<typeof rendererFixture>) {
  let expression: ts.Expression | undefined;
  function read(node: ts.Node) {
    if (ts.isVariableDeclaration(node) && node.name.getText(ast) === "isOffline") expression = node.initializer;
    ts.forEachChild(node, read);
  }
  read(ast);
  if (!expression) throw new Error("Actual panel offline expression missing");
  return new Function("knownOffline", "datasetStates", "datasetScopeKey", "return " + expression.getText(ast))(
    f.env.knownOffline, f.model.datasetStates, f.env.datasetScopeKey,
  );
}

it("online revision-verified SQLite reuse does not label the panel offline", async () => {
  await seed();
  await reopen();
  const api = { getPanel: vi.fn() };
  const reuse = vi.spyOn(consultationRead, "createConsultationRevisionRead").mockResolvedValueOnce({
    api, assertActive() {}, finish: async () => {},
    reused: { response: panel("verified"), appView: view, verifiedAt: "2026-11-17T23:00:00.000Z" },
  });
  try {
    const f = rendererFixture(api), attempt = f.run();
    await attempt.done;
    expect(f.model.datasetStates.reportes.fromCache).toBe(true);
    expect(renderedPanelOffline(f)).toBe(false);
    expect(f.model.datasetStates.reportes.offline).toBe(false);
    expect(api.getPanel).not.toHaveBeenCalled();
    attempt.cleanup();
  } finally { reuse.mockRestore(); }
});

it("reconnection validates Core and fetches fresh data instead of showing the retained offline snapshot", async () => {
  await seed(panel("saved"));
  await reopen();
  const api = { getPanel: vi.fn().mockResolvedValue(panel("remote")) }, f = rendererFixture(api);
  let attempt = f.run({ connectivityStatus: "offline" });
  await attempt.done;
  expect(renderedPanelOffline(f)).toBe(true);
  expect(api.getPanel).not.toHaveBeenCalled();
  attempt.cleanup();
  attempt = f.run({ connectivityStatus: "online" });
  await attempt.done;
  expect(api.getPanel).toHaveBeenCalledOnce();
  expect(api.getPanel.mock.calls[0][3]).toMatchObject(query);
  expect(f.model.datasetStates.reportes.panel.datasets[0].rows[0].values.code).toBe("remote");
  expect(renderedPanelOffline(f)).toBe(false);
  attempt.cleanup();
});

it("online-offline-online revalidates even when the first result came from the server", async () => {
  const api = { getPanel: vi.fn().mockResolvedValue(panel("remote")) }, f = rendererFixture(api);
  for (const connectivityStatus of ["online", "offline", "online"]) {
    const attempt = f.run({ connectivityStatus });
    await attempt.done;
    expect(renderedPanelOffline(f)).toBe(connectivityStatus === "offline");
    attempt.cleanup();
  }
  expect(api.getPanel).toHaveBeenCalledTimes(2);
});


it("TODAY reopen uses the exact new DATE and never borrows yesterday's SQLite snapshot", async () => {
  const relative = [{ id: "date", valueType: "DATE" as const, defaultValue: { type: "TODAY" as const, timeZone: "America/Santiago" } }];
  const yesterday = initialPanelFilterInputs(relative, new Date("2026-11-18T01:00:00Z"));
  const savedQuery = { ...query, filters: yesterday };
  await seed(panel("saved-17"), savedQuery);
  await reopen();
  const api = { getPanel: vi.fn() };
  const today = initialPanelFilterInputs(relative, new Date("2026-11-18T04:00:00Z"));
  expect(today).toEqual({ date: "2026-11-18" });
  await expect(loadPanelDatasetWithOfflineCache(options(api, { knownOffline: true, query: { ...query, filters: today } }))).rejects.toBeInstanceOf(PanelSnapshotMissingError);
  const manual = await loadPanelDatasetWithOfflineCache(options(api, { knownOffline: true, query: savedQuery }));
  expect(manual.panel.datasets[0].rows[0].values.code).toBe("saved-17");
  expect(api.getPanel).not.toHaveBeenCalled();
});

it("grouped exact snapshots retain full members, historical differences and pending work on reopen", async () => {
  const local = await store.createLocalRecord({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: "synthetic-target", values: { code: "pending" } });
  await db.runAsync("UPDATE entity_records SET sync_status='conflict' WHERE local_id=?", local.localId);
  const before = { rows: await db.getAllAsync("SELECT * FROM entity_records"), outbox: await db.getAllAsync("SELECT * FROM pending_operations") };
  const saved = panel("synthetic-complete");
  saved.datasets[0].rows.push({ ...saved.datasets[0].rows[0], id: "independent-second-event" });
  saved.panelCompatibility = { version: 1, status: "compatible", required: ["groups-v1"], accepted: ["groups-v1"], definitionRevision: saved.configRevision };
  saved.datasets[0].grouping = { relationFieldId: "person", totalRecords: 2, groups: [{ key: "relation:worker", relationRecordId: "worker", displayName: "Ficticio", count: 2, recordIds: saved.datasets[0].rows.map(row => row.id) }] };
  saved.datasets[0].pagination = { page: 1, pageSize: 1, total: 1, hasMore: false, unit: "GROUP" };
  saved.datasets[0].coverage = { source: "SERVER", includesPending: false };
  saved.datasets[0].rows[0].values["difference:historical"] = -2;
  await seed(saved, { ...query, pageSize: 1 });
  await reopen();
  const api = { getPanel: vi.fn() };
  const result = await loadPanelDatasetWithOfflineCache(options(api, { query: { ...query, pageSize: 1 }, knownOffline: true }));
  expect(result.panel).toEqual(saved);
  expect(result.panel.datasets[0].grouping?.groups[0].count).toBe(2);
  expect(result.panel.datasets[0].rows[0].values["difference:historical"]).toBe(-2);
  expect({ rows: await db.getAllAsync("SELECT * FROM entity_records"), outbox: await db.getAllAsync("SELECT * FROM pending_operations") }).toEqual(before);
  expect(api.getPanel).not.toHaveBeenCalled();
});


it("426 preserves the real SQLite consultation, conflict and outbox through close/reopen", async () => {
  const local = await store.createLocalRecord({ ownerKey: scope.ownerKey, contractId: scope.contractId, entityTypeId: "synthetic-target", values: { code: "pending-compatibility" } });
  await db.runAsync("UPDATE entity_records SET sync_status='conflict' WHERE local_id=?", local.localId);
  const original = panel("last-compatible"); await seed(original);
  const before = { rows: await db.getAllAsync("SELECT * FROM entity_records"), outbox: await db.getAllAsync("SELECT * FROM pending_operations"), snapshots: await db.getAllAsync("SELECT * FROM panel_snapshots") };
  const api = { getPanel: vi.fn(async () => { throw new OpcoApiError("Esta experiencia requiere actualizar Opco Client.", "PANEL_CLIENT_UPDATE_REQUIRED", 426); }) };
  await expect(loadPanelDatasetWithOfflineCache(options(api))).rejects.toMatchObject({ code: "PANEL_CLIENT_UPDATE_REQUIRED", status: 426 });
  await reopen();
  const cached = await loadPanelDatasetWithOfflineCache(options({ getPanel: vi.fn() }, { knownOffline: true }));
  expect(cached.panel).toEqual(original);
  expect({ rows: await db.getAllAsync("SELECT * FROM entity_records"), outbox: await db.getAllAsync("SELECT * FROM pending_operations"), snapshots: await db.getAllAsync("SELECT * FROM panel_snapshots") }).toEqual(before);
});

it("the renderer fixture binds analysis purpose instead of exposing a stored analytical result offline", async () => {
  await seed(panel("stored"));
  const api = { getPanel: vi.fn() };
  const read = vi.spyOn(store, "getPanelSnapshot");
  const f = rendererFixture(api);
  const attempt = f.run({ appView: { ...view, config: { ...view.config, purpose: "ANALYSIS" } }, connectivityStatus: "offline" });
  await attempt.done;
  expect(f.env.analysis).toBe(true);
  expect(f.model.datasetStates.reportes.panel).toBeNull();
  expect(f.model.datasetStates.reportes.error).toBe("Disponible sólo con conexión a internet");
  expect(api.getPanel).not.toHaveBeenCalled();
  expect(read).not.toHaveBeenCalled();
  attempt.cleanup();
  read.mockRestore();
});

it("the renderer fixture retires a held result after the session generation changes", async () => {
  const held = deferred<PanelResponse>(), entered = deferred();
  const api = { getPanel: vi.fn(async () => { entered.resolve(); return held.promise; }) };
  const f = rendererFixture(api), old = f.run();
  await entered.promise;
  api.getPanel.mockResolvedValueOnce(panel("new-generation"));
  const current = f.run({ authGeneration: 2 });
  await current.done;
  held.resolve(panel("old-generation"));
  await old.done;
  expect(f.model.datasetStates.reportes.panel.datasets[0].rows[0].values.code).toBe("new-generation");
  expect(f.model.datasetStates.reportes.error).toBeNull();
  expect(api.getPanel).toHaveBeenCalledTimes(2);
  old.cleanup();current.cleanup();
  await reopen();
  expect((await store.getPanelSnapshot({ ...scope, ...query, configRevision: "r1" }))?.panel.datasets[0].rows[0].values.code).toBe("new-generation");
  expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual([]);
});

// Execute the actual renderer's pure status projection against its actual read effect.
// No separate status implementation and no command/intention inserted by this fixture.
function visibleReadReport(f:ReturnType<typeof rendererFixture>,extra:Record<string,unknown>={}) {
 const declarations:string[]=[];let argument:ts.Expression|undefined;
 function visit(node:ts.Node){
  if(ts.isVariableStatement(node)&&node.declarationList.declarations.some(d=>["reportedDatasetStates","reportedFailures"].includes(d.name.getText(ast))))declarations.push(node.getText(ast));
  if(ts.isCallExpression(node)&&node.expression.getText(ast)==="useExperienceActivityReporter")argument=node.arguments[1];
  ts.forEachChild(node,visit);
 }
 visit(ast);if(!argument)throw Error("actual reporter not found");
 const env={...f.env,datasetStates:f.model.datasetStates,activeDatasetIds:f.env.datasetIdsKey.split("\u0000"),normalizedFilters:JSON.parse(f.env.normalizedFiltersKey),reportCurrent:null,calendarIssue:null,ANALYSIS_OFFLINE_NOTICE:"Disponible sólo con conexión a internet",ANALYSIS_UPDATE_NOTICE:"No se pudo actualizar",...extra};
 const source=ts.transpileModule(declarations.join("\n")+"\nreturn "+argument.getText(ast),{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 return new Function(...Object.keys(env),source)(...Object.values(env));
}
function publishVisibleRead(report:any){
 reportExperienceActivity({...report,scopeKey:"visible",reporterId:"panel"});
 return continuousShellActivity({experienceActivity:getExperienceActivitySnapshot(),pendingCount:0} as never).attention;
}
function activateVisibleRead(){resetExperienceActivityForTests();activateExperienceActivityScope({scopeKey:"visible",reporterId:"panel",appViewId:scope.appViewId,appViewTitle:"Panel",appViewType:"PANEL"});}

it("does not use another dataset's success as prior data for the failed current query",async()=>{
 const f=rendererFixture({getPanel:vi.fn().mockRejectedValue(new OpcoApiError("Fallo sintético","HTTP_ERROR",503))});const a=f.run();await a.done;
 const failed=f.model.datasetStates.reportes;
 f.model.datasetStates.other={...failed,error:null,errorCode:null,panel:panel(),syncedAt:"2026-11-30T00:00:00.000Z"};
 f.env.datasetIdsKey="reportes\u0000other";activateVisibleRead();
 expect(publishVisibleRead(visibleReadReport(f))).toBe("No se pudieron cargar los datos");
 expect(getExperienceActivitySnapshot().errorCode).toBe("PANEL_READ_FAILED");
 a.cleanup();
});
it("keeps the same query's failure through a held retry and clears only its valid recovery",async()=>{
 const held=deferred<PanelResponse>(),entered=deferred();
 const api={getPanel:vi.fn().mockResolvedValueOnce(panel()).mockRejectedValueOnce(new OpcoApiError("Fallo sintético","HTTP_ERROR",503)).mockImplementationOnce(()=>{entered.resolve();return held.promise;})};
 const f=rendererFixture(api);const first=f.run();await first.done;first.cleanup();
 const second=f.run({retryVersion:1});await second.done;second.cleanup();activateVisibleRead();
 expect(publishVisibleRead(visibleReadReport(f))).toBe("Datos sin actualizar");
 const third=f.run({retryVersion:2});await entered.promise;
 expect(publishVisibleRead(visibleReadReport(f))).toBe("Datos sin actualizar");expect(getExperienceActivitySnapshot().activeRuns.length).toBeGreaterThan(0);
 held.resolve(panel("recovered"));await third.done;
 expect(publishVisibleRead(visibleReadReport(f))).toBeNull();expect(getExperienceActivitySnapshot().errorCode).toBeNull();third.cleanup();
});
it("retires the old query's visible failure before a new query or scope can report",async()=>{
 const f=rendererFixture({getPanel:vi.fn().mockRejectedValue(new OpcoApiError("Fallo sintético","HTTP_ERROR",503))});const a=f.run();await a.done;a.cleanup();activateVisibleRead();
 expect(publishVisibleRead(visibleReadReport(f))).toBe("No se pudieron cargar los datos");
 f.env.normalizedFiltersKey=JSON.stringify({equipo:"new"});expect(publishVisibleRead(visibleReadReport(f))).toBeNull();
 f.env.normalizedFiltersKey=JSON.stringify(query.filters);expect(publishVisibleRead(visibleReadReport(f))).toBe("No se pudieron cargar los datos");
 f.env.datasetScopeKey="new-contract-scope";expect(publishVisibleRead(visibleReadReport(f))).toBeNull();
});

it("keeps a missing required filter actionable without reporting a request that never failed",async()=>{
 const api={getPanel:vi.fn()},f=rendererFixture(api);const filters=(view.config.filters??[]).map(filter=>({...filter,required:true}));
 const a=f.run({configuredFilters:filters,normalizedFiltersKey:"{}",appView:{...view,config:{...view.config,filters}}});await a.done;activateVisibleRead();
 expect(api.getPanel).not.toHaveBeenCalled();expect(f.model.datasetStates.reportes.error).toContain("Selecciona Equipo");
 expect(publishVisibleRead(visibleReadReport(f))).toBeNull();expect(getExperienceActivitySnapshot().errorCode).toBeNull();a.cleanup();
});

// Same actual renderer effect, real isolated SQLite; API/auth are synthetic.
it("body feedback regression: same-query refresh keeps compatible analysis data until its valid response",async()=>{
 const held=deferred<PanelResponse>(),entered=deferred();
 const api={getPanel:vi.fn().mockResolvedValueOnce(panel("first")).mockImplementationOnce(()=>{entered.resolve();return held.promise;})};
 const f=rendererFixture(api),first=f.run();await first.done;first.cleanup();
 const saved=f.model.datasetStates.reportes.panel;
 const refresh=f.run({retryVersion:1});await entered.promise;
 try {expect(f.model.datasetStates.reportes).toMatchObject({isLoading:true,panel:saved});}
 finally {held.resolve(panel("refreshed"));await refresh.done;refresh.cleanup();}
 expect(f.model.datasetStates.reportes.panel.datasets[0].rows[0].values.code).toBe("refreshed");
 expect(api.getPanel).toHaveBeenCalledTimes(2);expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual([]);
});
it.each([{normalizedFiltersKey:JSON.stringify({equipo:"other"})},{authGeneration:2},{connectivityStatus:"offline"}])("body feedback does not reuse data after a real query/session/connection change %s",async(change)=>{
 const held=deferred<PanelResponse>(),entered=deferred();
 const api={getPanel:vi.fn().mockResolvedValueOnce(panel("first")).mockImplementationOnce(()=>{entered.resolve();return held.promise;})};
 const f=rendererFixture(api),first=f.run();await first.done;first.cleanup();
 const next=f.run(change);
 if(change.connectivityStatus){await next.done;expect(f.model.datasetStates.reportes.panel).toBeNull();next.cleanup();return;}
 await entered.promise;
 try {expect(f.model.datasetStates.reportes).toMatchObject({isLoading:true,panel:null});}
 finally {held.resolve(panel("new"));await next.done;next.cleanup();}
 expect(await db.getAllAsync("SELECT * FROM pending_operations")).toEqual([]);
});
