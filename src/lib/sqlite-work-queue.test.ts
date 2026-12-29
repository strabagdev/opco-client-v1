import {describe,expect,it} from "vitest";
import {createSQLiteWorkQueue,sqliteWorkPriority,isIndependentSQLiteCacheRead} from "./sqlite-work-queue";
const deferred=()=>{let resolve!:()=>void;const promise=new Promise<void>(r=>{resolve=r;});return{promise,resolve};};
describe("shared SQLite scheduling",()=>{
 it("never preempts active work and promotes an interactive transaction over independent waiting snapshots",async()=>{
  const active=deferred(),started=deferred(),order:string[]=[];const q=createSQLiteWorkQueue(async()=>{});
  const a=q.schedule(async()=>{order.push("active");started.resolve();await active.promise;},"background");await started.promise;
  const b=q.schedule(async()=>{order.push("snapshot");},"background"),c=q.schedule(async()=>{order.push("capture");},"interactive");
  expect(order).toEqual(["active"]);active.resolve();await Promise.all([a.result,b.result,c.result]);expect(order).toEqual(["active","capture","snapshot"]);
 });
 it("does not cross an unknown SQL/lifecycle causal fence or reorder interactive writes",async()=>{
  const gate=deferred(),started=deferred(),order:string[]=[];const q=createSQLiteWorkQueue(async()=>{});
  const a=q.schedule(async()=>{started.resolve();await gate.promise;},"barrier");await started.promise;
  const jobs=([['snapshot','background'],['fence','barrier'],['capture1','interactive'],['capture2','interactive']]as const).map(([name,priority])=>q.schedule(async()=>{order.push(name);},priority));gate.resolve();await Promise.all([a.result,...jobs.map(j=>j.result)]);expect(order).toEqual(['snapshot','fence','capture1','capture2']);
 });
 it("guarantees oldest background progress after at most three interactive overtakes",async()=>{
  const gate=deferred(),started=deferred(),order:string[]=[];const q=createSQLiteWorkQueue(async()=>{});const a=q.schedule(async()=>{started.resolve();await gate.promise;},"barrier");await started.promise;
  const bg=q.schedule(async()=>{order.push('background');},'background');const captures=Array.from({length:8},(_,i)=>q.schedule(async()=>{order.push('capture'+i);},'interactive'));gate.resolve();await Promise.all([a.result,bg.result,...captures.map(x=>x.result)]);expect(order.slice(0,4)).toEqual(['capture0','capture1','capture2','background']);
 });
 it("yields before a secondary task, then rechecks for input without changing background FIFO",async()=>{
  const gate=deferred(),yielded=deferred(),order:string[]=[];let yields=0;const q=createSQLiteWorkQueue(async()=>{if(++yields===1){yielded.resolve();await gate.promise;}});
  const b=q.schedule(async()=>{order.push('background1');},'background');await yielded.promise;const c=q.schedule(async()=>{order.push('capture');},'interactive'),d=q.schedule(async()=>{order.push('background2');},'background');gate.resolve();await Promise.all([b.result,c.result,d.result]);expect(order).toEqual(['capture','background1','background2']);
 });
 it("a failed operation cannot poison the queue and drain includes all previously queued work",async()=>{
  const q=createSQLiteWorkQueue(async()=>{}),order:string[]=[];const first=q.schedule(async()=>{throw Error('rollback');},'interactive');const handled=first.result.catch(e=>e.message);const second=q.schedule(async()=>{order.push('next');},'background');await second.drained;expect(await handled).toBe('rollback');expect(order).toEqual(['next']);await second.result;
 });
 it("starts a new flight when sequential callers enqueue across drain completion microtasks",async()=>{
  const q=createSQLiteWorkQueue(async()=>{});let completed=0;
  for(let i=0;i<100;i++){await q.schedule(async()=>{completed++;},'barrier').result;await Promise.resolve();}
  expect(completed).toBe(100);
 });
 it("only explicitly reviewed transactions can be reordered; ordinary SQL remains a fence",()=>{
  expect(sqliteWorkPriority('read:app_metadata')).toBe('barrier');expect(sqliteWorkPriority('transaction:unlabeled')).toBe('barrier');expect(sqliteWorkPriority('transaction:state-update-save')).toBe('interactive');expect(sqliteWorkPriority('transaction:records-create')).toBe('interactive');expect(sqliteWorkPriority('transaction:attendance-snapshot')).toBe('background');
 });
});

it("allows capture to overtake reviewed waiting cache reads but retains unknown/auth/write fences",()=>{
 expect(sqliteWorkPriority('read:entity_records')).toBe('read');
 expect(sqliteWorkPriority('read:app_view_definitions')).toBe('read');
 expect(sqliteWorkPriority('read:sync_telemetry')).toBe('read');
 expect(sqliteWorkPriority('read:app_metadata')).toBe('barrier');
 expect(sqliteWorkPriority('write:entity_records')).toBe('barrier');
 expect(sqliteWorkPriority('read:unknown')).toBe('barrier');
});

it("does not classify auth, unknown or mixed-table metadata as independent cache reads",()=>{
 const query="SELECT key,value FROM app_metadata WHERE key>=? AND key<?";
 expect(isIndependentSQLiteCacheRead(query,["state_update_v10_snapshot:[", "state_update_v10_snapshot:]"])).toBe(true);
 expect(isIndependentSQLiteCacheRead(query,["session-owner", "z"])).toBe(false);
 expect(isIndependentSQLiteCacheRead("DELETE FROM app_metadata WHERE key=?",["state_update_v10_snapshot:["])).toBe(false);
 expect(isIndependentSQLiteCacheRead("SELECT * FROM app_metadata JOIN pending_operations ON 1=1",["state_update_v10_snapshot:["])).toBe(false);
 expect(sqliteWorkPriority("read:cache_projection")).toBe("read");
});

it("cache reads remain reorderable without adding a browser timer for every SQL statement",async()=>{
 const yieldControl=deferred(),yielded=()=>yieldControl.promise,q=createSQLiteWorkQueue(yielded);
 expect(await q.schedule(async()=>42,"read").result).toBe(42);
});

it("prioritizes one scoped interactive subject read using the same bounded fairness as capture",()=>{
 expect(sqliteWorkPriority("transaction:state-update-subject-read")).toBe("interactive");
});
