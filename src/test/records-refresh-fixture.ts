import {OpcoApiError} from "../lib/opco-api";
import type { EntityRecordsResponse, OpcoApi } from "../lib/opco-api";
import { revisionHash, revisionReadPath, type RevisionManifest, type RevisionResource } from "../lib/revision-receipts";
/** Synthetic protocol transport. Does not represent a real Core integration. */
export function recordsRefreshFixture(api: Pick<OpcoApi,"getEntityRecords">, scope: {ownerKey:string;contractId:string;entityTypeId:string}) {
  const manifest: RevisionManifest = {version:1,representationVersion:1,mode:"shadow",reuseAllowed:false,epoch:"synthetic",
    readDefinitionsRevision:"a".repeat(64),readBindingVector:{version:1,representationVersion:1,available:true,revision:"b".repeat(64)},
    scope:{organizationId:scope.ownerKey.split(":")[0],userId:scope.ownerKey.split(":")[1],applicationId:"synthetic",contractId:scope.contractId,authorizationFingerprint:"c".repeat(64)}};
  return {...api,getOfflineRevisionManifest:async()=>manifest,
    getRevisionRead:async(token:string,contractId:string,resource:RevisionResource)=>{
      const q=resource.query??{};
      const data:EntityRecordsResponse=await api.getEntityRecords(token,contractId,resource.entityTypeId!,{page:Number(q.page),pageSize:Number(q.pageSize)});
      return signRecordsPage(manifest,contractId,resource,data);
    }};
}
export async function signRecordsPage(manifest:RevisionManifest,contractId:string,resource:RevisionResource,data:EntityRecordsResponse) {
  const query=[...new URL(revisionReadPath(contractId,resource),"http://synthetic.invalid").searchParams.entries()].filter(([key])=>key!=="readRevisionVersion").sort(([a],[b])=>a<b?-1:a>b?1:0);
  const descriptor={kind:resource.kind,contractId,entityTypeId:resource.entityTypeId};
  const effectiveContext={date:null,from:null,to:null};
  const selectionFingerprint=await revisionHash({resource:descriptor,query:query.filter(([key])=>key!=="page"),effectiveContext});
  const requestFingerprint=await revisionHash({resource:descriptor,query,effectiveContext});
  const revision=await revisionHash({manifestVectorRevision:manifest.readBindingVector.revision,selectionFingerprint,representationVersion:1});
  return {resource,data,normalized:data,readRevision:{version:1 as const,representationVersion:1 as const,mode:"shadow" as const,reuseAllowed:false as const,clientMaySkipReads:false as const,coverageCertified:false as const,
    revision,manifestVectorRevision:manifest.readBindingVector.revision,epoch:manifest.epoch,authorizationFingerprint:manifest.scope.authorizationFingerprint,
    selectionFingerprint,requestFingerprint,contentHash:await revisionHash(data),snapshot:{isolation:"repeatable-read" as const,at:"2026-12-18T00:00:00Z"}}};
}

/** Legacy unit harnesses explicitly opt into a revision-capable synthetic records server. */
export function revisionCapableRecordsFixture<T extends Pick<OpcoApi,"getEntityRecords">>(api:T) {
 let ownerKey="";
 return {...api,
  getOfflineRevisionManifest:async(_token:string,contractId:string,input:{ownerKey?:string}={})=>{
   ownerKey=input.ownerKey??ownerKey;
   return recordsRefreshFixture(api,{ownerKey,contractId,entityTypeId:""}).getOfflineRevisionManifest();
  },
  getRevisionRead:async(token:string,contractId:string,resource:RevisionResource)=>{
   if(resource.kind!=="records")throw new OpcoApiError("Synthetic records-only server","NOT_FOUND",404);
   return recordsRefreshFixture(api,{ownerKey,contractId,entityTypeId:resource.entityTypeId!}).getRevisionRead(token,contractId,resource);
  }};
}
