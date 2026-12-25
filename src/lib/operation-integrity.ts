/** Business semantics, independent of renderer names, record IDs and transport retries. */
export type OperationIntegrity = {
  version: 1;
  semantics: "STATE" | "FACT";
  allowAdditionalResolution?: boolean;
  presentation?: Partial<Record<"title" | "description" | "question" | "confirmLabel" | "discardLabel", string>>;
};
export type IndependentOperation = { version: 1; kind: "CREATE" | "UPDATE"; policyKey: string };
export type OperationReceipt = {
  version: 1; clientRequestId: string; semantics: "FACT"; kind: "CREATE" | "UPDATE";
  outcome: "ACCEPTED" | "CONFLICT"; policyKey: string;
};
export function parseOperationIntegrity(value: unknown): OperationIntegrity | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "object" || Array.isArray(value)) throw Error("Invalid operation integrity configuration");
  const v=value as Record<string,unknown>;
  if(v.version!==1 || !["STATE","FACT"].includes(String(v.semantics)) ||
    v.allowAdditionalResolution!==undefined && typeof v.allowAdditionalResolution!=="boolean" ||
    v.semantics!=="FACT" && v.allowAdditionalResolution===true) throw Error("Invalid operation integrity configuration");
  const result:OperationIntegrity={version:1,semantics:v.semantics as OperationIntegrity["semantics"]};
  if(v.allowAdditionalResolution!==undefined)result.allowAdditionalResolution=v.allowAdditionalResolution as boolean;
  if(v.presentation!==undefined){
    if(!v.presentation || typeof v.presentation!=="object" || Array.isArray(v.presentation))throw Error("Invalid conflict presentation");
    result.presentation={};
    for(const [key,text]of Object.entries(v.presentation)){
      if(!["title","description","question","confirmLabel","discardLabel"].includes(key)||typeof text!=="string"||!text.trim()||text.length>400)throw Error("Invalid conflict presentation");
      result.presentation[key as keyof NonNullable<OperationIntegrity["presentation"]>]=text.trim();
    }
  }
  return result;
}
export function isOperationalFact(raw: unknown): raw is {operationIntegrity:OperationIntegrity} {
  const config=raw as {operationIntegrity?:OperationIntegrity}|null;
  return config?.operationIntegrity?.version===1 && config.operationIntegrity.semantics==="FACT";
}
function canonical(value:unknown):string {
  if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
  if(value&&typeof value==="object")return "{"+Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>JSON.stringify(k)+":"+canonical(v)).join(",")+"}";
  return JSON.stringify(value)??"null";
}
/** Canonical comparison only. Never rewrites a signed definition or a frozen request. */
export function operationPolicyKey(raw:unknown):string {
  const c=raw as Record<string,unknown>,attendance=c.workflowKey==="attendance"||c.attendanceRepetitionPolicy!==undefined;
  const policy=String(c.repetitionPolicy??c.attendanceRepetitionPolicy??"ONE_PER_DAY");
  const extras=attendance?[...(c.contextFieldIds as string[]??c.extraFieldIds as string[]??[]),...(c.observationFieldId?[c.observationFieldId]:[])]:c.extraFieldIds??[];
  const integrity=c.operationIntegrity as OperationIntegrity|undefined;
  return canonical([1,integrity?{version:integrity.version,semantics:integrity.semantics}:undefined,c.sourceEntityTypeId,c.targetEntityTypeId,c.subjectFieldId??c.personFieldId,c.dateFieldId??null,
    attendance?[c.statusFieldId??(c.stateFields as {fieldId:string}[])[0]?.fieldId]:(c.stateFields as {fieldId:string}[])?.map(f=>f.fieldId),
    extras,attendance?policy:c.historyMode,attendance?"subject-date":c.uniqueness,c.captureTime,c.operationalCalendar]);
}

export type IndependentResolutionCommand={version:1;clientRequestId:string;action:"CONFIRM_ADDITIONAL"|"DISCARD";expectedRecordId:string;expectedUpdatedAt:string;policyKey:string};
export type IndependentResolutionReceipt={version:1;intentRequestId:string;action:"CONFIRM_ADDITIONAL"|"DISCARD";appView:{id:string};resolverUserId:string;resolvedAt:string;originalRecordId:string;result:({result:"DISCARDED";subjectRecordId:string}|{result:"CREATED";recordId:string;updatedAt:string;subjectRecordId:string;operationReceipt:OperationReceipt;captureTime?:import("./capture-time").CaptureTimeRead})};
export type IndependentIntentRead={clientRequestId:string;intent:{version:1;operatorUserId:string;clientRequestId:string;policyKey:string;receivedAt:string;original:Record<string,unknown>};result:import("./opco-api").StateUpdateBatchResult;resolution:IndependentResolutionReceipt|null};

/** Omission by an older Core is not an explicit change back to STATE. */
export function preserveKnownFact<T extends {id:string;type:string;config:unknown}>(incoming:T, previous?:{id:string;type:string;config:unknown}):T {
 if(incoming.type!=="WORKFLOW"||previous?.type!=="WORKFLOW"||incoming.id!==previous.id||!isOperationalFact(previous.config))return incoming;
 const next=incoming.config as {operationIntegrity?:OperationIntegrity;targetEntityTypeId?:string};
 const prior=previous.config as typeof next;
 if(next.operationIntegrity!==undefined||next.targetEntityTypeId!==prior.targetEntityTypeId)return incoming;
 return {...incoming,config:{...next,operationIntegrity:prior.operationIntegrity}};
}
export const independentPolicyFenceKey=(ownerKey:string,contractId:string,appViewId:string)=>"independent_policy_fence:"+JSON.stringify([ownerKey,contractId,appViewId]);

/** Own central provenance can recover a legacy body only after every persisted business field agrees. */
export function independentOriginalMatchesPayload(original:Record<string,unknown>,payload:import("./state-update-offline").OfflineStateUpdatePayload){
 if(typeof original.clientRequestId!=="string"||!original.clientRequestId||typeof original.subjectRecordId!=="string"||!original.subjectRecordId||typeof payload.subjectRecordId!=="string"||!payload.subjectRecordId||!Array.isArray(payload.stateValues)||payload.stateValues.some(value=>!value||typeof value.fieldId!=="string")||new Set(payload.stateValues.map(value=>value.fieldId)).size!==payload.stateValues.length||!original.states||typeof original.states!=="object"||Array.isArray(original.states))return false;
 const body=(value:Record<string,unknown>,local:boolean)=>({
  subjectRecordId:value.subjectRecordId,date:local?value.date:value.dateValue,
  states:local?Object.fromEntries((value.stateValues as import("./state-update-offline").OfflineStateUpdatePayload["stateValues"]).map(state=>[state.fieldId,state.optionId??state.value])):value.states,
  extraValues:value.extraValues??{},expectedUpdatedAt:value.expectedUpdatedAt??null,overwrite:value.overwrite===true,
  targetRecordId:value.targetRecordId??null,repetitionPolicy:value.repetitionPolicy??"ONE_PER_DAY",repetitionAcknowledged:value.repetitionAcknowledged===true,
  eventOccurredAt:value.eventOccurredAt??null,captureTime:value.captureTime??null,operationalDay:value.operationalDay??null,writeCommand:value.writeCommand??null,schedule:value.schedule??null,identity:value.identity??null,
 });
 return original.clientRequestId===payload.clientRequestId && canonical(body(original,false))===canonical(body(payload,true));
}

/** Presentation and exception permission are revalidated separately; they never change a fact's identity. */
export function operationPoliciesEqual(left:string,right:string){
 const normalize=(key:string)=>{const parts=JSON.parse(key);if(!Array.isArray(parts)||parts[0]!==1||!parts[1]||parts[1].version!==1||parts[1].semantics!=="FACT")throw Error("INVALID_OPERATION_POLICY");return canonical([parts[0],{version:parts[1].version,semantics:parts[1].semantics},...parts.slice(2)]);};
 try{return normalize(left)===normalize(right);}catch{return false;}
}
