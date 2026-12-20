import {canConsumeGenericReceipt} from "./revision-negotiation";
import {recordSelectiveReuseDiagnostic} from "./selective-reuse";
import type { AppView, EntityDefinitionResponse, EntityRecordsResponse, EntityRecordsQuery, OpcoApi } from "./opco-api";
import type { RevisionReceiptStore } from "./revision-receipt-storage";
import type { RecordsRevisionContext,VerifiedRecordsRead } from "./records-revision-storage";
import { recordsCoveragePlan, recordsRevisionQuery, assertRecordsPage } from "./records-revision-contract";
import { assertRevisionMatches, assertRevisionScope, revisionCanonical, revisionHash, RevisionReceiptError, validateRevisionDownload, type RevisionDownload, type RevisionResource } from "./revision-receipts";

type Api = Pick<OpcoApi,"getEntityDefinition"|"getEntityRecords"> & Partial<Pick<OpcoApi,"getRevisionRead"|"getOfflineRevisionManifest"|"genericReuseEnabled">> & {readonly recordsSnapshotRetryLimit?:0};
function requireProof(v:unknown,code:string):asserts v {if(!v)throw new RevisionReceiptError(code);}
const reason = (e:unknown) => e && typeof e==="object" && "code"in e && typeof e.code==="string" && /^[A-Z][A-Z0-9_]{0,79}$/.test(e.code)?e.code:"RECORDS_REVISION_UNAVAILABLE";
/** Observes demand reads; a negotiated complete receipt may supply the verified local copy. No new collection is scheduled. */
export async function createRecordsRevisionRead(input:{api:Api;store:Partial<RevisionReceiptStore>;token:string;ownerKey:string;contractId:string;appView:AppView;query?:EntityRecordsQuery;isCurrent():boolean}):Promise<{api:Api;reused?:VerifiedRecordsRead;finish():Promise<void>}> {
 const status=async(code:string,partial=false)=>{try{if(input.isCurrent())await input.store.recordRecordsRevisionStatus?.({...input,appViewId:input.appView.id,reason:code,partial});}catch{/* Diagnostics cannot block records or outbox. */}};
 const fallback={api:input.api,async finish(){await status("RECORDS_REVISION_UNAVAILABLE");}};
 if(!input.api.getRevisionRead || !input.api.getOfflineRevisionManifest || !input.store.beginRecordsRevisionRead || !input.store.commitRecordsRevisionReceipt)return fallback;
 let context:RecordsRevisionContext;const downloads:RevisionDownload[]=[],normalizedHashes=new WeakMap<RevisionDownload,string>(),revisions=new Map<string,string>();
 const current=()=>requireProof(input.isCurrent(),"REVISION_SCOPE_RETIRED");
 try {
  current();const manifest=await input.api.getOfflineRevisionManifest(input.token,input.contractId,{ownerKey:input.ownerKey,isCurrent:input.isCurrent});const scope={...manifest.scope,ownerKey:input.ownerKey};assertRevisionScope(scope,manifest);current();
  context={scope,manifest,sessionId:crypto.randomUUID(),appViewId:input.appView.id,isCurrent:input.isCurrent};await input.store.beginRecordsRevisionRead(context);
  await read({kind:"views"});
  requireProof(((downloads[0].normalized as {views:AppView[]}).views??[]).some(v=>revisionCanonical(v)===revisionCanonical(input.appView)),"RECORDS_CONFIGURATION_CHANGED");
  const query=recordsRevisionQuery(input.query??{}),eligible=Object.keys(query).every(k=>["page","pageSize"].includes(k))&&Number(query.page??1)===1;
  if(input.api.genericReuseEnabled&&eligible&&input.store.inspectRecordsRevisionCoverage){
   const consume=async(m:typeof manifest)=>{
    let accepted:VerifiedRecordsRead|undefined;
    const observation=await input.store.inspectRecordsRevisionCoverage!({scope,manifest:m,appView:input.appView,page:1,pageSize:Number(query.pageSize??25),isCurrent:input.isCurrent,
     onVerified:async(receipt,storage,local)=>{if(await canConsumeGenericReceipt({manifest:m,receipt,appViewId:input.appView.id,kind:"unfiltered-collection",storage,isCurrent:input.isCurrent}))accepted=local;}});
    return observation.status==="match_shadow"&&input.isCurrent()?accepted:undefined;
   };
   if(await consume(manifest)){
    const last=await input.api.getOfflineRevisionManifest(input.token,input.contractId,{ownerKey:input.ownerKey,isCurrent:input.isCurrent,expected:manifest});current();
    const reused=await consume(last);if(reused){recordSelectiveReuseDiagnostic("RECORDS_REUSED",true);return{api:input.api,reused,async finish(){}};}
   }
  }

 }catch(error){await status(reason(error));if(error&&typeof error==="object"&&"status"in error&&[401,403].includes(Number(error.status)))throw error;
  if(error instanceof RevisionReceiptError&&["REVISION_SCOPE_RETIRED","REVISION_SCOPE_MISMATCH","RECORDS_CONFIGURATION_CHANGED"].includes(error.code))throw error;
  return fallback;
 }
 async function read(resource:RevisionResource) {
  current();const q={...resource.query};delete q.page;const frame=revisionCanonical({...resource,query:q});const page=Number(resource.query?.page??1),expected=page>1?revisions.get(frame):undefined;
  requireProof(page<=1||expected,"READ_REVISION_REQUIRED");
  const d=await input.api.getRevisionRead!(input.token,input.contractId,resource,expected);current();
  await validateRevisionDownload(d);assertRevisionMatches(context.manifest,d.readRevision);current();
  if(expected)requireProof(d.readRevision.revision===expected,"REVISION_PAGES_MIXED");
  if(resource.kind==="records"){
   assertRecordsPage(d);const data=d.normalized as EntityRecordsResponse;
   const previous=downloads.filter(x=>x.resource.kind==="records");
   const first=previous[0]?.normalized as EntityRecordsResponse|undefined;
   requireProof(!first || first.pagination.total===data.pagination.total,"RECORDS_COVERAGE_INCOMPLETE");
   const ids=[...previous.flatMap(x=>(x.normalized as EntityRecordsResponse).records),...data.records].map(r=>r.id);
   requireProof(ids.every(id=>typeof id==="string"&&!!id)&&new Set(ids).size===ids.length,"RECORDS_COVERAGE_INCOMPLETE");
  }
  normalizedHashes.set(d,await revisionHash(d.normalized));downloads.push(d);revisions.set(frame,d.readRevision.revision);return d.normalized;
 }
 return {api:{
  recordsSnapshotRetryLimit: 0,
  getOfflineRevisionManifest: input.api.getOfflineRevisionManifest.bind(input.api),
  getRevisionRead: async (_token:string,contract:string,resource:RevisionResource,expected?:string) => {
   requireProof(contract===input.contractId && resource.kind==="records" && input.appView.type==="RECORDS" && resource.entityTypeId===input.appView.config.entityTypeId,"REVISION_SCOPE_MISMATCH");
   if (Number(resource.query?.page??1)===1) {
    for(let i=downloads.length-1;i>=0;i--)if(downloads[i].resource.kind==="records")downloads.splice(i,1);
   }
   const normalized=await read(resource);const d=downloads.find(value=>value.normalized===normalized);
   requireProof(d,"REVISION_DOWNLOAD_UNAVAILABLE");
   requireProof(!expected || d.readRevision.revision===expected,"REVISION_PAGES_MIXED");return d;
  },
  getEntityDefinition:async(_token:string,contract:string,entity:string)=>{requireProof(contract===input.contractId && input.appView.type==="RECORDS" && entity===input.appView.config.entityTypeId,"REVISION_SCOPE_MISMATCH");return await read({kind:"definition",entityTypeId:entity}) as EntityDefinitionResponse;},
  getEntityRecords:async(_token:string,contract:string,entity:string,query={})=>{requireProof(contract===input.contractId && input.appView.type==="RECORDS" && entity===input.appView.config.entityTypeId,"REVISION_SCOPE_MISMATCH");return await read({kind:"records",entityTypeId:entity,query:recordsRevisionQuery(query)}) as EntityRecordsResponse;},
 } as Pick<OpcoApi,"getEntityDefinition"|"getEntityRecords">,
 async finish() {
  try{
   current();const filtered=downloads.some(d=>d.resource.kind==="records"&&Object.keys(d.resource.query??{}).some(k=>!["page","pageSize"].includes(k)));
   if(filtered){await status("RECORDS_QUERY_PARTIAL",true);return;}
   const plan=recordsCoveragePlan(input.appView,downloads),manifest=await input.api.getOfflineRevisionManifest!(input.token,input.contractId,{ownerKey:input.ownerKey,isCurrent:input.isCurrent,expected:context.manifest});assertRevisionScope(context.scope,manifest);current();
   for(const d of downloads){await validateRevisionDownload(d);assertRevisionMatches(manifest,d.readRevision);requireProof(await revisionHash(d.normalized)===normalizedHashes.get(d),"RECORDS_RESPONSE_MUTATED");}
   await input.store.commitRecordsRevisionReceipt!({...context,manifest},plan);await status("RECORDS_MANIFEST_MATCH_SHADOW");
  }catch(error){await status(reason(error),downloads.some(d=>d.resource.kind==="records"));}
 }};
}
