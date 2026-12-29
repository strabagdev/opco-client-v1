import {expect,it,vi} from "vitest";
import {createLocalProjectionRefresh} from "./local-projection-refresh";
const deferred=()=>{let resolve!:(v:number|undefined)=>void;return{promise:new Promise<number|undefined>(r=>{resolve=r;}),resolve:(v:number|undefined)=>resolve(v)}};
it("C1 equivalent concurrent and completed requests rebuild once, retaining metadata result",async()=>{
 const refresh=createLocalProjectionRefresh(),read=vi.fn(async()=>3);
 expect(await Promise.all([refresh.run("connection:1",read,()=>true),refresh.run("connection:1",read,()=>true)])).toEqual([3,3]);
 expect(await refresh.run("connection:1",read,()=>true)).toBe(3);expect(read).toHaveBeenCalledOnce();
});
it("C1 a later write during an active refresh runs afterwards and cannot be lost",async()=>{
 const refresh=createLocalProjectionRefresh(),hold=deferred(),events:string[]=[];
 const first=refresh.run("1",async()=>{events.push("old-start");const n=await hold.promise;events.push("old-end");return n;},()=>true);
 const next=refresh.run("2",async()=>{events.push("new");return 2;},()=>true);
 await vi.waitFor(()=>expect(events).toEqual(["old-start"]));expect(events).toEqual(["old-start"]);hold.resolve(1);await first;expect(await next).toBe(2);expect(events).toEqual(["old-start","old-end","new"]);
});
it("C1 invalidation, connection replacement and unknown tokens conservatively reread",async()=>{
 const refresh=createLocalProjectionRefresh(),read=vi.fn(async()=>0);
 await refresh.run("old:1",read,()=>true);refresh.invalidate();await refresh.run("old:1",read,()=>true);
 await refresh.run("new:1",read,()=>true);await refresh.run(undefined,read,()=>true);await refresh.run(undefined,read,()=>true);expect(read).toHaveBeenCalledTimes(5);
});
it("C1 failures never mark a projection reusable and do not poison later work",async()=>{
 const refresh=createLocalProjectionRefresh(),read=vi.fn(async()=>{throw Error("SQLite unavailable");});
 await expect(refresh.run("1",read,()=>true)).rejects.toThrow("SQLite unavailable");
 expect(await refresh.run("1",async()=>2,()=>true)).toBe(2);
});
it("C1 an obsolete context cannot publish or suppress a valid request",async()=>{
 const refresh=createLocalProjectionRefresh(),read=vi.fn(async()=>1);
 expect(await refresh.run("1",read,()=>false)).toBeUndefined();expect(read).not.toHaveBeenCalled();
 expect(await refresh.run("1",read,()=>true)).toBe(1);
});
it("C1 equivalent invalidated-during-read work remains eligible for retry",async()=>{
 const refresh=createLocalProjectionRefresh(),hold=deferred();let valid=true;
 const first=refresh.run("1",()=>hold.promise,()=>valid);await Promise.resolve();valid=false;hold.resolve(undefined);await first;
 expect(await refresh.run("1",async()=>4,()=>true)).toBe(4);
});
it("C1 a valid joined request retries if the first draft retired before publication",async()=>{
 const refresh=createLocalProjectionRefresh(),hold=deferred();let firstCurrent=true;
 const first=refresh.run("same",()=>hold.promise,()=>firstCurrent);
 const read=vi.fn(async()=>5),second=refresh.run("same",read,()=>true);
 firstCurrent=false;hold.resolve(undefined);await first;expect(await second).toBe(5);expect(read).toHaveBeenCalledOnce();
});
