import {it,expect,vi} from 'vitest';
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import {writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {fileDatabase} from '../test/session-sqlite-fixture';
import {getLocalDatabase,__resetLocalDatabaseForTests,closeLocalDatabase,subscribeSQLiteCoordinatorIdle} from '../lib/local-db';
import {useAppVersion} from './app-version-menu';
const h=vi.hoisted(()=>{
 const slots:any[]=[],effects:any[]=[],observers:Function[]=[],events=new Map<string,Set<Function>>();let index=0,ei=0,queued=false,render:Function=()=>{};let pending:Function[]=[];
 return {events,observers,logs:[]as any[],check:vi.fn(),prepare:vi.fn(async()=>{}),verify:vi.fn(async()=>{}),reload:vi.fn(),sqlite:{openDatabaseAsync:vi.fn()},
 setRender(f:Function){render=f},begin(){index=0;ei=0;pending=[]},flush(){for(const f of pending.splice(0))f()},
 useRef(v:any){const i=index++;return slots[i]??=( {current:v})},
 useState(v:any){const i=index++;if(!slots[i])slots[i]={v:typeof v==='function'?v():v};return[slots[i].v,(v:any)=>{const next=typeof v==='function'?v(slots[i].v):v;if(Object.is(next,slots[i].v))return;slots[i].v=next;if(!queued){queued=true;Promise.resolve().then(()=>{queued=false;render()})}}]},
 useEffect(f:Function,deps:any[]){const i=ei++,old=effects[i];if(!old||!deps||deps.some((d,n)=>!Object.is(d,old.deps[n])))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:f()}})},
 cleanup(){for(const e of effects)e?.cleanup?.()},
 add(n:string,f:Function){if(!events.has(n))events.set(n,new Set());events.get(n)!.add(f)},remove(n:string,f:Function){events.get(n)?.delete(f)},
 };
});
vi.mock('react',async orig=>({...await orig<any>(),useRef:h.useRef,useState:h.useState,useEffect:h.useEffect,useLayoutEffect:h.useEffect}));
vi.mock('react-native',()=>({Platform:{OS:'web'},StyleSheet:{create:(v:any)=>v},ScrollView:()=>null,Text:()=>null,View:()=>null}));
vi.mock('./form-actions',()=>({FormAction:()=>null,FormActions:()=>null}));
vi.mock('expo-sqlite',()=>h.sqlite);
vi.mock('../lib/app-version',async orig=>({...await orig<any>(),executingRelease:()=>({schema:1,version:'2026.12.23.1',commit:'a'.repeat(40),bundle:'/_expo/static/js/web/entry-'+ 'a'.repeat(32)+'.js',bundleSHA256:'a'.repeat(64)}),checkPublishedRelease:h.check,preparePublishedShell:h.prepare,verifyReloadDocument:h.verify}));
vi.mock('../lib/pwa',()=>({getExecutingWebBundleName:()=> 'entry-'+ 'a'.repeat(32)+'.js'}));
const w=mkdtempSync('/tmp/opco-a011-hook-');
const immediate=(globalThis as unknown as {setImmediate:(callback:()=>void)=>void}).setImmediate;
it('ordinary A01 update must resume after real SQLite coordinator becomes idle without user or DOM events',async()=>{
 const timeline:any[]=[];let phase='init';let stopIdleObservation=()=>{};const log=(event:string,data:any={})=>{timeline.push({event,phase,clock:Date.now(),...data})};
 const doc={visibilityState:'visible',location:{pathname:'/'},activeElement:{tagName:'BODY'},body:{},querySelectorAll:()=>[],addEventListener:h.add,removeEventListener:h.remove};
 const storage=new Map();vi.stubGlobal('document',doc);vi.stubGlobal('window',{location:{pathname:'/',reload:h.reload},addEventListener:h.add,removeEventListener:h.remove});vi.stubGlobal('navigator',{onLine:true});vi.stubGlobal('addEventListener',h.add);vi.stubGlobal('removeEventListener',h.remove);vi.stubGlobal('sessionStorage',{getItem:(k:string)=>storage.get(k)??null,setItem:(k:string,v:string)=>storage.set(k,v),removeItem:(k:string)=>storage.delete(k)});
 vi.stubGlobal('MutationObserver',class{constructor(callback:Function){h.observers.push(callback)}observe(){}disconnect(){}});
 __resetLocalDatabaseForTests();const raw=fileDatabase(w+'/diagnostic.sqlite');h.sqlite.openDatabaseAsync.mockResolvedValue(raw);
 let release!:()=>void;const gate=new Promise<void>(r=>release=r);let entered!:()=>void;const started=new Promise<void>(r=>entered=r);
 try{
  const store=getLocalDatabase();await store.getSelectedContractId();const state=(globalThis as any).__opcoClientLocalDatabaseState;const db=state.coordinatedDatabase;
  await db.execAsync('CREATE TABLE a01_diagnostic_marker(id TEXT PRIMARY KEY);INSERT INTO a01_diagnostic_marker VALUES (\'preserved\');');
  raw.control.afterRead=async(sql:string)=>{if(sql==='SELECT 41 AS a01_blocker'){entered();await gate}};
  const held=db.getFirstAsync('SELECT 41 AS a01_blocker');await started;expect(state.coordinatorActive).not.toBeNull();phase='sqlite-busy';log('SQLITE_ACTIVE',{active:state.coordinatorActive.name});
  const idleStates:any[]=[];stopIdleObservation=subscribeSQLiteCoordinatorIdle(()=>{idleStates.push({active:state.coordinatorActive,waiting:state.coordinatorWaiting.length});log('IDLE_NOTIFICATION',{active:state.coordinatorActive,waiting:state.coordinatorWaiting.length})});
  vi.useFakeTimers({toFake:['setTimeout','clearTimeout','Date']});
  const target={schema:1,version:'2026.12.24.1',commit:'b'.repeat(40),bundle:'/_expo/static/js/web/entry-'+ 'b'.repeat(32)+'.js',bundleSHA256:'b'.repeat(64)};
  h.check.mockImplementation(async()=>{log('CHECK_PUBLICATION');return{at:new Date().toISOString(),result:'verified',published:target}});h.prepare.mockImplementation(async()=>{log('TARGET_PREPARED')});h.verify.mockImplementation(async()=>{log('VERIFY_RELOAD_DOCUMENT')});h.reload.mockImplementation(()=>log('RELOAD'));
  const TestComponent=()=>{h.begin();useAppVersion({open:false,scope:'stable-owner-contract-generation',writesActive:false,automaticEnabled:true,automaticSafe:true});h.flush()};h.setRender(TestComponent);TestComponent();TestComponent();expect(state.coordinatorIdleListeners.size).toBe(2);await vi.advanceTimersByTimeAsync(1100);
  expect(h.prepare).toHaveBeenCalledOnce();expect(h.check).toHaveBeenCalledTimes(2);expect(h.reload).not.toHaveBeenCalled();expect(state.coordinatorActive).not.toBeNull();log('ACTIVATION_DEFERRED_ONLY_SQLITE_BUSY',{waiting:state.coordinatorWaiting.length});
  phase='released-no-events';release();await held;for(let i=0;i<15;i++)await Promise.resolve();expect(idleStates.some(x=>x.active===null&&x.waiting===0)).toBe(true);log('SQLITE_IDLE_OBSERVED',{timerCount:vi.getTimerCount()});
  await new Promise<void>(r=>{const check=()=>h.reload.mock.calls.length?r():immediate(check);check()});
  await vi.advanceTimersByTimeAsync(30000);log('AFTER_30S',{reloads:h.reload.mock.calls.length,checks:h.check.mock.calls.length});
  await vi.advanceTimersByTimeAsync(90000);log('AFTER_120S',{reloads:h.reload.mock.calls.length,checks:h.check.mock.calls.length,timerCount:vi.getTimerCount()});
  const automatic=h.reload.mock.calls.length;expect.soft(automatic,'A01 must reevaluate after SQLite idle without another UI event').toBe(1);
  // GREEN: no DOM/control callback is emitted. The coordinator notification must suffice.
  await new Promise<void>(r=>{const check=()=>h.reload.mock.calls.length?r():immediate(check);check()});
  expect(h.reload).toHaveBeenCalledOnce();log('AUTOMATIC_ACTIVATION_WITHOUT_DOM_CONTROL');
  const verify=fileDatabase(w+'/diagnostic.sqlite');expect(await verify.getFirstAsync('SELECT id FROM a01_diagnostic_marker')).toEqual({id:'preserved'});expect(await verify.getFirstAsync('PRAGMA integrity_check')).toEqual({integrity_check:'ok'});await verify.closeAsync();
 }finally{release?.();h.cleanup();const state=(globalThis as any).__opcoClientLocalDatabaseState;expect(state.coordinatorIdleListeners.size).toBe(1);stopIdleObservation();expect(state.coordinatorIdleListeners.size).toBe(0);vi.useRealTimers();writeFileSync(w+'/timeline.json',JSON.stringify(timeline,null,2));await closeLocalDatabase();__resetLocalDatabaseForTests();vi.unstubAllGlobals();rmSync(w,{recursive:true,force:true})}
});
