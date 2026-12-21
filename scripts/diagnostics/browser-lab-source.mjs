// Test-build-only bridge. The application source/entrypoint is never modified.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

export function installBrowserLab(source, destination) {
  const text = fs.readFileSync(path.join(source, 'src/lib/state-update-prewarm-current-investigation.test.ts'), 'utf8');
  const ast = ts.createSourceFile('canonical.ts', text, ts.ScriptTarget.Latest, true);
  const wanted = ['bounds requests, preserves all events without duplicates and keeps partial latest separate', 'repeated partial preparation preserves append intentions, conflicts and outbox byte for byte'];
  const bodies = [];
  function visit(n) { if (ts.isCallExpression(n) && n.arguments[0] && ts.isStringLiteral(n.arguments[0]) && wanted.includes(n.arguments[0].text)) bodies[wanted.indexOf(n.arguments[0].text)] = n.arguments[1].getText(ast); ts.forEachChild(n, visit); }
  visit(ast); if (bodies.length !== 2 || bodies.some(x => !x)) throw Error('Canonical A/B bodies missing');
  const start = text.indexOf('const scope ='), fixtureStart = text.indexOf('function fixture('), fixtureEnd = text.indexOf('async function prepare(', fixtureStart);
  let definitions = text.slice(start, text.indexOf('let harness:', start));
  definitions = definitions.replace('const subjects = Array.from({length:130}', 'let subjects = Array.from({length:130}');
  const fixture = text.slice(fixtureStart, fixtureEnd);
  const lab = `// @ts-nocheck -- included ONLY in a disposable browser diagnostic build.
import { getLocalDatabase, closeLocalDatabase } from '../lib/local-db';
import { prewarmAssignedAppViewsOnce } from '../lib/app-view-prewarm';
import { revisionCapableRecordsFixture } from './records-refresh-fixture';
import { comparisonFingerprint } from '../lib/search-comparison';
import { createOpcoApi } from '../lib/opco-api';
import { refreshEntityRecordsCache } from '../lib/offline-records';
import { syncPendingRecordsOnce } from '../sync/records-sync';
import { syncPendingStateUpdatesOnce } from '../sync/state-update-sync';
${definitions}
let store=getLocalDatabase(), currentProfile=null, real=null;
const jobs=new Map(), wrapped=new WeakMap();let sequence=0;
function assert(value,message='Diagnostic invariant failed'){if(!value)throw Error(message);}
function canonical(v){if(Array.isArray(v))return v.map(canonical);if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,canonical(v[k])]));return v;}
function expect(value){return{toBe:x=>assert(Object.is(value,x),'toBe'),toBeNull:()=>assert(value===null,'toBeNull'),toEqual:x=>assert(JSON.stringify(canonical(value))===JSON.stringify(canonical(x)),'toEqual'),toBeGreaterThan:x=>assert(value>x,'toBeGreaterThan'),toBeLessThanOrEqual:x=>assert(value<=x,'toBeLessThanOrEqual'),not:{toBe:x=>assert(!Object.is(value,x),'not.toBe')}};}
const raw=()=>{const d=globalThis.__opcoClientLocalDatabaseState?.coordinatedDatabase;assert(d,'Application singleton not ready');return d;};
const harness={db:new Proxy({}, {get:(_,key)=>(...args)=>raw()[key](...args)})};
function measured(name,args,at,value){if(!currentProfile)return;const elapsed=performance.now()-at,b=currentProfile.sql[name]??={count:0,wallMs:0,rows:0,valueChars:0};b.count++;b.wallMs+=elapsed;const rows=Array.isArray(value)?value:name==='getFirstAsync'&&value?[value]:[];b.rows+=rows.length;for(const row of rows)b.valueChars+=typeof row?.value==='string'?row.value.length:0;if(name!=='withTransactionAsync'){const source=String(args[0]).replace(/\\s+/g,' ').trim(),q=(currentProfile.queries??={})[source]??={count:0,wallMs:0,maxMs:0,rows:0,valueChars:0};q.count++;q.wallMs+=elapsed;q.maxMs=Math.max(q.maxMs,elapsed);q.rows+=rows.length;for(const row of rows)q.valueChars+=typeof row?.value==='string'?row.value.length:0;}}
function observedFailure(name,error){if(currentProfile)currentProfile.errors.push({method:name,code:error.code??null,message:String(error.message)});}
function attachRaw(db){if(wrapped.has(db))return wrapped.get(db);
 // Observe the error-preserving facade, not convenience methods bypassed by it.
 // Only physical exec is wrapped underneath; SDK transaction dispatch keeps its receiver.
 const exec=db.execAsync.bind(db);db.execAsync=async function(...args){const at=performance.now();try{const value=await exec(...args);measured('execAsync',args,at,value);return value;}catch(error){observedFailure('execAsync',error);throw error;}};
 const methods=new Map();const result=new Proxy(db,{get(target,name){const value=Reflect.get(target,name,target);if(['getAllAsync','getFirstAsync','runAsync','withTransactionAsync'].includes(name)){if(!methods.has(name))methods.set(name,async(...args)=>{const at=performance.now();try{const result=await Reflect.apply(value,target,args);measured(name,args,at,result);return result;}catch(error){observedFailure(name,error);throw error;}});return methods.get(name);}return typeof value==='function'?value.bind(target):value;}});wrapped.set(db,result);return result;}
globalThis.__opcoObserveRaw=attachRaw;
async function observe(){await store.getSelectedContractId();
 globalThis.__opcoConcurrencyProfile={coordinator(name,waitMs,executionMs){if(!currentProfile)return;const b=currentProfile.coordinator[name]??={count:0,waitMs:0,maxWaitMs:0,executionMs:0};b.count++;b.waitMs+=waitMs;b.maxWaitMs=Math.max(b.maxWaitMs,waitMs);b.executionMs+=executionMs;}};
}
function begin(name){assert(!currentProfile,'One diagnostic per profile');currentProfile={name,started:performance.now(),sql:{},coordinator:{},errors:[],startHeap:performance.memory?.usedJSHeapSize??null};}
function end(){const p=currentProfile;currentProfile=null;return{...p,elapsedMs:performance.now()-p.started,endHeap:performance.memory?.usedJSHeapSize??null};}
${fixture}
async function prepare(f,signal){await prewarmAssignedAppViewsOnce({api:revisionCapableRecordsFixture(f.api),appViews:[view],ownerKey:scope.ownerKey,contractId:scope.contractId,store,token:'synthetic',signal});}
async function find(n){return(await store.searchStateUpdateSubjects({...scope,sourceEntityTypeId:'audit-subjects',search:'TOLVA '+String(n).padStart(3,'0')}))[0];}
async function reopen(){await closeLocalDatabase();store=getLocalDatabase();await observe();}
const cases={A:${bodies[0]},B:${bodies[1]}};
async function runCanonical(name){await observe();const existing=await raw().getFirstAsync("SELECT count(*) AS n FROM app_metadata WHERE key LIKE 'state_update_v10_snapshot:%'");assert(existing.n===0,'Fresh profile required; no cache reset is permitted');begin(name);try{await cases[name]();const integrity=await raw().getFirstAsync('PRAGMA integrity_check');assert(integrity.integrity_check==='ok');return{...end(),completed:true,sqliteVersion:(await raw().getFirstAsync('SELECT sqlite_version() AS version')).version};}catch(e){const p=end();throw Object.assign(e,{diagnostic:p});}}
function startJob(kind,work){const id=++sequence;const job={kind,state:'running'};jobs.set(id,job);Promise.resolve().then(work).then(result=>Object.assign(job,{state:'completed',result}),error=>Object.assign(job,{state:'failed',error:{message:error.message,code:error.code??null}}));return id;}
async function connect(f){const session=globalThis.__opcoR1Session;assert(session?.token&&session.ownerKey===f.org+':'+f.user&&session.contractId===f.contract,'Actual UI session required');store=session.store;real={f,api:session.api,token:session.token,ownerKey:session.ownerKey};const views=(await real.api.getAppViews(real.token,f.contract)).views;real.views=views;await store.upsertAppViews(real.ownerKey,f.contract,views,new Date().toISOString());await observe();return{ownerKey:real.ownerKey,views:views.length,actualUiSession:true};}
function realContext(){const session=globalThis.__opcoR1Session;assert(session?.token&&session.ownerKey===real.ownerKey,'Actual UI session must remain current');return{...real,api:session.api,token:session.token};}
async function realPrepare(){const x=realContext();return prewarmAssignedAppViewsOnce({api:x.api,appViews:x.views,ownerKey:x.ownerKey,contractId:x.f.contract,store,token:x.token});}
async function refreshRecords(){const x=realContext();return refreshEntityRecordsCache({api:x.api,contractId:x.f.contract,entityTypeId:x.f.entity,ownerKey:x.ownerKey,store,token:x.token});}
async function sync(){const x=realContext();return{state:await syncPendingStateUpdatesOnce({api:x.api,ownerKey:x.ownerKey,store,token:x.token}),records:await syncPendingRecordsOnce({api:x.api,ownerKey:x.ownerKey,store,token:x.token})};}
async function records(count,prefix){const x=real,ids=[];for(let i=0;i<count;i++){const r=await store.createLocalRecord({ownerKey:x.ownerKey,contractId:x.f.contract,entityTypeId:x.f.entity,values:{codigo:prefix+'-'+String(i).padStart(3,'0'),ubicacion:'LOCAL'}});ids.push(r.localId);}return ids;}
async function updateRecord(code,value){const x=realContext();const row=await raw().getFirstAsync("SELECT local_id FROM entity_records WHERE owner_key=? AND entity_type_id=? AND json_extract(values_json,'$.codigo')=?",x.ownerKey,x.f.entity,code);assert(row);return store.updateLocalRecord({ownerKey:x.ownerKey,contractId:x.f.contract,entityTypeId:x.f.entity,recordId:row.local_id,values:{codigo:code,ubicacion:value}});}
async function status(){const x=realContext();return{records:await raw().getAllAsync('SELECT local_id,server_id,values_json,remote_updated_at,sync_status,sync_error_code FROM entity_records WHERE owner_key=? AND entity_type_id=?',x.ownerKey,x.f.entity),outbox:await raw().getAllAsync('SELECT id,client_request_id,operation,entity_type_id,local_record_id,payload_json FROM pending_operations WHERE owner_key=?',x.ownerKey),integrity:await raw().getFirstAsync('PRAGMA integrity_check')};}
async function runStress(n){await observe();assert(n>=130);subjects=Array.from({length:n},(_,i)=>({id:'subject-'+String(i).padStart(3,'0'),displayName:'TOLVA '+String(i).padStart(3,'0')+' sintética'}));const f=fixture();begin('stress-'+n);try{await prepare(f);const proof=await store.getStateUpdateCurrentCoverage({...scope,sourceEntityTypeId:'audit-subjects'});assert(proof.status==='complete'&&proof.totalSubjects===n,'Stress coverage');const local=await store.saveStateUpdateLocally({...scope,subjectRecordId:subjects[115].id,subjectDisplayName:subjects[115].displayName,stateFields:[],stateValues:[{fieldId:'revision',value:'STRESS-LOCAL'}]});const before=await raw().getAllAsync('SELECT * FROM pending_operations ORDER BY id');await prepare(f);expect(await raw().getAllAsync('SELECT * FROM pending_operations ORDER BY id')).toEqual(before);assert((await find(115)).current.stateValues[0].value==='STRESS-LOCAL');assert((await raw().getFirstAsync('PRAGMA integrity_check')).integrity_check==='ok');return{...end(),completed:true,subjects:n,events:217,pending:before.length,localId:local.localRecordId};}catch(e){end();throw e;}}
globalThis.__opcoConcurrencyLab={runStress,runCanonical,connect,observe,status,records,updateRecord,refreshRecords,realPrepare,sync,profileBegin:begin,profileEnd:end,startJob:kind=>startJob(kind,kind==='prepare'?realPrepare:kind==='refresh'?refreshRecords:sync),job:id=>jobs.get(id)};
`;
  fs.mkdirSync(path.join(destination, 'src/test'), { recursive: true });
  fs.writeFileSync(path.join(destination, 'src/test/concurrency-browser-lab.ts'), lab);
  const entry = path.join(destination, 'app/_layout.tsx'); fs.writeFileSync(entry, 'import "../src/test/concurrency-browser-lab";\n' + fs.readFileSync(entry, 'utf8'));
  const coordinator = path.join(destination, 'src/lib/local-db.ts'); let code = fs.readFileSync(coordinator, 'utf8');
  code = code.replace('preserveSQLiteStatementErrors(await SQLite.openDatabaseAsync(DATABASE_NAME))','(globalThis as any).__opcoObserveRaw(preserveSQLiteStatementErrors(await SQLite.openDatabaseAsync(DATABASE_NAME)))');
  code = code.replace('const queuedAtMs = Date.now();', 'const queuedAtMs = Date.now();const __diagQueued=performance.now();').replace('const startedAtMs = Date.now();', 'const startedAtMs = Date.now();const __diagStarted=performance.now();');
  for (const state of ['completed', 'error']) code = code.replace(`completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs, "${state}");`, `(globalThis as any).__opcoConcurrencyProfile?.coordinator(name,__diagStarted-__diagQueued,performance.now()-__diagStarted);completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs,"${state}");`);
  fs.writeFileSync(coordinator, code);
}
