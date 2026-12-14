import type { EntityRecord, EntityDefinition } from "./opco-api";
import {normalizePreparedAppViewDefinition,type PreparedAppViewDefinition} from "./app-view-definitions-cache";
import {revisionHash} from "./revision-receipts";
export type AttendanceCatalogScope={ownerKey:string;contractId:string;appViewId:string;entityTypeId:string};
export type AttendanceCatalogPage={version:1;contractId:string;appViewId:string;entityTypeId:string;revision:string;baseRevision:string|null;mode:"full"|"delta"|"unchanged";page:number;pageSize:number;total:number;complete:boolean;records:EntityRecord[];tombstones:string[]};
export type AttendanceCatalogPreparation={sourceDefinition:EntityDefinition;viewDefinition:PreparedAppViewDefinition};
export type AttendanceCatalogState={revision:string;total:number;validatedAt:string;contentHash:string;preparationHash?:string};
export type AttendanceCatalogUpdate={scope:AttendanceCatalogScope;baseRevision:string|null;expectedLocalRevision?:string|null;revision:string;mode:"full"|"delta"|"unchanged";records:EntityRecord[];tombstones:string[];preparation?:AttendanceCatalogPreparation;assertCurrent():void};
export type AttendanceCatalogStore={getAttendanceCatalogLocalRevision?(scope:AttendanceCatalogScope):Promise<string|null>;getAttendanceCatalogDataState?(scope:AttendanceCatalogScope):Promise<AttendanceCatalogState|null>;getAttendanceCatalogState(scope:AttendanceCatalogScope):Promise<AttendanceCatalogState|null>;applyAttendanceCatalog(update:AttendanceCatalogUpdate):Promise<AttendanceCatalogState>};
export type AttendanceCatalogApi={getAuthSessionGeneration():number;getAttendanceCatalog(token:string,contractId:string,appViewId:string,query:{since?:string;expected?:string;page:number}):Promise<AttendanceCatalogPage>};
const sessions=new WeakMap<object,Map<string,{generation:number;revision:string;execution:object}>>();
// Shared executions belong to the API session, not the first mounted observer.
const executions=new WeakMap<object,Map<string,Promise<AttendanceCatalogState>>>();
const validity=new WeakMap<object,Map<string,{generation:number;preparationHash?:string}>>();
export async function prepareAttendanceCatalog(input:{api:AttendanceCatalogApi;store:AttendanceCatalogStore;token:string;scope:AttendanceCatalogScope;revalidate?:boolean;preparation?:AttendanceCatalogPreparation}) {
  const {api,store,scope,token}=input,generation=api.getAuthSessionGeneration(),key=JSON.stringify(scope);
  // The getter is stable through the existing read-only preparation API wrappers.
  // An observer's lifecycle does not own or retire a valid shared execution.
  const sessionKey=api.getAuthSessionGeneration;
  const preparation=input.preparation?{...input.preparation,viewDefinition:normalizePreparedAppViewDefinition(input.preparation.viewDefinition)}:undefined;
  const preparationHash=preparation?await revisionHash(preparation):undefined;
  if(api.getAuthSessionGeneration()!==generation)throw Error("CATALOG_SESSION_RETIRED");
  let active=validity.get(sessionKey);if(!active){active=new Map();validity.set(sessionKey,active);}
  let stamp=active.get(key);
  if(!stamp || stamp.generation!==generation || stamp.preparationHash!==preparationHash){stamp={generation,preparationHash};active.set(key,stamp);}
  const assertCurrent=()=>{if(api.getAuthSessionGeneration()!==generation || active.get(key)!==stamp)throw Error("CATALOG_SESSION_RETIRED");};
  let known=sessions.get(sessionKey);if(!known){known=new Map();sessions.set(sessionKey,known);}
  let flights=executions.get(sessionKey);if(!flights){flights=new Map();executions.set(sessionKey,flights);}
  const flightKey=JSON.stringify([generation,key,preparationHash]);
  const existing=flights.get(flightKey);if(existing)return existing;
  const execution={};
  const task=(async()=>{
    const base=await store.getAttendanceCatalogState(scope)??await store.getAttendanceCatalogDataState?.(scope);assertCurrent();
    const expectedLocalRevision=base?.revision??await store.getAttendanceCatalogLocalRevision?.(scope)??null;assertCurrent();
    const verified=known.get(key);
    if(!input.revalidate && base && verified?.generation===generation && verified.revision===base.revision && (!preparation || base.preparationHash===preparationHash))return base;
    const records:EntityRecord[]=[],tombstones:string[]=[],seen=new Set<string>();
    let revision:string|undefined,mode:AttendanceCatalogPage["mode"]|undefined,total:number|undefined;
    for(let page=1;page<=1000000;page++) {
      const response=await api.getAttendanceCatalog(token,scope.contractId,scope.appViewId,{since:base?.revision,expected:revision,page});assertCurrent();
      if(response.version!==1 || response.contractId!==scope.contractId || response.appViewId!==scope.appViewId || response.entityTypeId!==scope.entityTypeId || response.baseRevision!==(base?.revision??null) || response.page!==page || response.pageSize!==100 || !Number.isSafeInteger(response.total) || response.total<0 || !response.revision || !["full","delta","unchanged"].includes(response.mode) || !Array.isArray(response.records) || !Array.isArray(response.tombstones))throw Error("CATALOG_SCOPE_OR_PAGE_MISMATCH");
      if(revision && (revision!==response.revision || mode!==response.mode || total!==response.total))throw Error("CATALOG_REVISION_CHANGED");
      revision=response.revision;mode=response.mode;total=response.total;
      if(mode==="unchanged") {
        if(!base || revision!==base.revision || page!==1 || response.total!==0 || response.records.length || response.tombstones.length || response.complete!==true)throw Error("CATALOG_INVALID_UNCHANGED");
        const current=await store.getAttendanceCatalogState(scope)??await store.getAttendanceCatalogDataState?.(scope);assertCurrent();
        if(!current || current.revision!==base.revision)throw Error("CATALOG_LOCAL_CHANGED");
        const saved=await store.applyAttendanceCatalog({scope,baseRevision:base.revision,expectedLocalRevision,revision,mode:"unchanged",records:[],tombstones:[],preparation,assertCurrent});assertCurrent();
        known.set(key,{generation,revision,execution});return saved;
      }
      for(const record of response.records){if(typeof record.id!=="string" || !record.id || !record.values || typeof record.displayName!=="string" || typeof record.updatedAt!=="string" || seen.has(record.id))throw Error("CATALOG_INVALID_RECORD");seen.add(record.id);records.push(record);}
      for(const id of response.tombstones){if(mode!=="delta" || typeof id!=="string" || !id || seen.has(id))throw Error("CATALOG_INVALID_TOMBSTONE");seen.add(id);tombstones.push(id);}
      const expected=Math.min(100,Math.max(0,total-(page-1)*100));
      if(response.records.length+response.tombstones.length!==expected || response.complete!==(page*100>=total))throw Error("CATALOG_INCOMPLETE");
      if(response.complete){
        if(seen.size!==total)throw Error("CATALOG_INCOMPLETE");
        const saved=await store.applyAttendanceCatalog({scope,baseRevision:base?.revision??null,expectedLocalRevision,revision,mode,records,tombstones,preparation,assertCurrent});assertCurrent();
        known.set(key,{generation,revision,execution});return saved;
      }
    }
    throw Error("CATALOG_PAGE_LIMIT");
  })();
  flights.set(flightKey,task);
  try{return await task;}catch(error){if(known.get(key)?.execution===execution)known.delete(key);throw error;}finally{if(flights.get(flightKey)===task)flights.delete(flightKey);}
}
