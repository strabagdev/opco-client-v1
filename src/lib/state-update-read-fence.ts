/** Ephemeral ordering proof only: never serialized, never permission or a receipt. */
export type StateUpdateReadFence = { isCurrent(): boolean };
const shared=globalThis as typeof globalThis & { __opcoStateUpdateReadEpochs?: Map<string,number>; __opcoStateUpdateResponseFences?: WeakMap<object,StateUpdateReadFence> };
const epochs=shared.__opcoStateUpdateReadEpochs??=new Map<string,number>();
const responses=shared.__opcoStateUpdateResponseFences??=new WeakMap<object,StateUpdateReadFence>();
const key=(contractId:string,appViewId:string,date?:string)=>JSON.stringify([contractId,appViewId,date??null]);
export function beginStateUpdateRead(contractId:string,appViewId:string,date?:string):StateUpdateReadFence {
 const scope=key(contractId,appViewId,date),generation=epochs.get(scope)??0;
 return {isCurrent:()=>(epochs.get(scope)??0)===generation};
}
export function invalidateStateUpdateReads(contractId:string,appViewId:string,date?:string) {
 for(const value of date?[undefined,date]:[undefined]) {const scope=key(contractId,appViewId,value);epochs.set(scope,(epochs.get(scope)??0)+1);}
}
export function bindStateUpdateRead<T extends object>(response:T,fence:StateUpdateReadFence|undefined):T {
 if(fence)responses.set(response,fence);return response;
}
export const stateUpdateReadFence=(response:object)=>responses.get(response);
