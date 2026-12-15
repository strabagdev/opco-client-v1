import { expect, it, vi } from "vitest";
import { awaitAttendanceDelivery } from "./attendance-delivery";
function deferred<T>() { let resolve!: (value:T)=>void, reject!: (error:Error)=>void;const promise=new Promise<T>((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject}; }
it("a sync notification alone never certifies an ACK",async()=>{
 const sync=deferred<void>();let notify=()=>{};const stop=vi.fn(),readOutcome=vi.fn(async()=>"pending" as const),done=vi.fn();
 const waiting=awaitAttendanceDelivery({sync:()=>sync.promise,readOutcome,subscribe:listener=>{notify=listener;return stop;}}).then(done);
 notify();await Promise.resolve();await Promise.resolve();expect(readOutcome).toHaveBeenCalled();expect(done).not.toHaveBeenCalled();
 sync.resolve();await waiting;expect(done).toHaveBeenCalledWith({delivery:"pending",syncFailure:undefined});expect(stop).toHaveBeenCalledOnce();
});
it.each(["failed","conflict","superseded"] as const)("returns durable %s without disguising it as success",async outcome=>{
 const sync=deferred<void>();let notify=()=>{};const stop=vi.fn();
 const waiting=awaitAttendanceDelivery({sync:()=>sync.promise,readOutcome:async()=>outcome,subscribe:listener=>{notify=listener;return stop;}});
 notify();expect((await waiting).delivery).toBe(outcome);expect(stop).toHaveBeenCalledOnce();sync.resolve();
});
it("returns network failure as pending and releases the observer",async()=>{
 const error=Error("synthetic network failure"),stop=vi.fn();
 expect(await awaitAttendanceDelivery({sync:async()=>{throw error;},readOutcome:async()=>"pending",subscribe:()=>stop})).toEqual({delivery:"pending",syncFailure:error});expect(stop).toHaveBeenCalledOnce();
});
it("does not swallow an unreadable durable receipt or retain the observer",async()=>{
 const stop=vi.fn();await expect(awaitAttendanceDelivery({sync:async()=>{},readOutcome:async()=>{throw Error("unreadable receipt");},subscribe:()=>stop})).rejects.toThrow("unreadable receipt");expect(stop).toHaveBeenCalledOnce();
});

it("retires an observer immediately while its SQLite read is still held",async()=>{
 const controller=new AbortController(),sync=deferred<void>(),read=deferred<"confirmed">(),entered=deferred<void>(),stop=vi.fn();let notify=()=>{};
 const waiting=awaitAttendanceDelivery({signal:controller.signal,sync:()=>sync.promise,readOutcome:()=>{entered.resolve();return read.promise;},subscribe:listener=>{notify=listener;return stop;}});
 const rejected=expect(waiting).rejects.toThrow("ATTENDANCE_DELIVERY_RETIRED");notify();await entered.promise;
 controller.abort();expect(stop).toHaveBeenCalledOnce();read.resolve("confirmed");await rejected;expect(stop).toHaveBeenCalledOnce();sync.resolve();
});
it("retirement releases a sleeping observer without cancelling the sender",async()=>{
 const controller=new AbortController(),sender=deferred<void>(),started=deferred<void>(),stop=vi.fn(),read=vi.fn(async()=>"confirmed" as const);
 const waiting=awaitAttendanceDelivery({signal:controller.signal,sync:()=>{started.resolve();return sender.promise;},readOutcome:read,subscribe:()=>stop});
 const rejected=expect(waiting).rejects.toThrow("ATTENDANCE_DELIVERY_RETIRED");await started.promise;controller.abort();await rejected;
 expect(stop).toHaveBeenCalledOnce();expect(read).not.toHaveBeenCalled();sender.reject(Error("late synthetic sender failure"));await Promise.resolve();
});
it("does not subscribe or send for an already retired observer",async()=>{
 const controller=new AbortController();controller.abort();const sync=vi.fn(),subscribe=vi.fn(),readOutcome=vi.fn();
 await expect(awaitAttendanceDelivery({signal:controller.signal,sync,subscribe,readOutcome})).rejects.toThrow("ATTENDANCE_DELIVERY_RETIRED");
 expect(sync).not.toHaveBeenCalled();expect(subscribe).not.toHaveBeenCalled();expect(readOutcome).not.toHaveBeenCalled();
});
