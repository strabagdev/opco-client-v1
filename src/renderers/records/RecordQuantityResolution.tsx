import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { FormLayout } from '@/components/form-layout';
import { FormAction, FormActions } from '@/components/form-actions';
import { buildAppViewRecordHref } from '@/lib/app-views';
import { integerResolutionFingerprint, requireIntegerResolution, type IntegerResolutionSnapshot } from '@/lib/integer-replacement-resolution';
import type { EntityDefinition, RecordsAppView } from '@/lib/opco-api';
import { useSession } from '@/state/session';
import { colors } from '@/theme/paint';

export function RecordQuantityResolution({definition,appView,recordId}: {definition:EntityDefinition;appView:RecordsAppView;recordId:string}) {
  const {api,definitionCache,ownerKey,selectedContractId,token,connectivityStatus,syncPendingRecords,refreshRecordsSyncSummary}=useSession();
  const generation=api.getAuthSessionGeneration();
  const scope=JSON.stringify([ownerKey,selectedContractId,appView.id,definition.id,recordId,generation,integerResolutionFingerprint(definition)]);
  const currentRef=useRef<string|null>(scope),connection=useRef(connectivityStatus),connectionEpoch=useRef(0);
  useLayoutEffect(()=>{currentRef.current=scope;return()=>{currentRef.current=null;};},[scope]);
  useLayoutEffect(()=>{connection.current=connectivityStatus;connectionEpoch.current+=1;},[connectivityStatus]);
  const [snapshot,setSnapshot]=useState<IntegerResolutionSnapshot|null>(null);
  const [loadedScope,setLoadedScope]=useState<string|null>(null);
  const [choices,setChoices]=useState<Record<string,string>>({});
  const [error,setError]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);
  const current=useCallback(()=>currentRef.current===scope && api.isAuthSessionCurrent(generation),[api,generation,scope]);
  useEffect(()=>{
    let active=true;
    if(!ownerKey||!selectedContractId||!definitionCache.getIntegerResolutionSnapshot)return;
    void definitionCache.getIntegerResolutionSnapshot({ownerKey,contractId:selectedContractId,entityTypeId:definition.id,recordId})
      .then(value=>{if(!active||!current())return;if(!value)throw new Error('No hay una operación pendiente para revisar.');requireIntegerResolution(value,definition);setSnapshot(value);setChoices({});setError(null);setBusy(false);setLoadedScope(scope);})
      .catch(reason=>{if(active&&current()){setSnapshot(null);setBusy(false);setChoices({});setLoadedScope(scope);setError(reason instanceof Error?reason.message:'No fue posible revisar la cantidad.');}});
    return()=>{active=false;};
    // A new definition or scope must retire the review, not inherit its choice.
  },[api,definitionCache,definition,ownerKey,selectedContractId,recordId,scope,current]);
  async function confirm(){
    if(!snapshot||loadedScope!==scope||!ownerKey||!selectedContractId||!token||!definitionCache.resolveIntegerReplacement||connection.current!=='online'||!current())return;
    const epoch=connectionEpoch.current;
    const active=()=>current()&&connection.current==='online'&&connectionEpoch.current===epoch;
    setBusy(true);setError(null);
    try{
      const fresh=await api.getEntityDefinition(token,selectedContractId,definition.id);
      if(!active())return;
      if(integerResolutionFingerprint(fresh.entity)!==integerResolutionFingerprint(definition))throw new Error('La definición cambió. Cancela y vuelve a revisar la cantidad; el pendiente se conserva.');
      if(snapshot.operation.operation==='UPDATE'){
        const remote=await api.getEntityRecord(token,selectedContractId,definition.id,snapshot.operation.serverRecordId!);
        if(!active())return;
        if(remote.record.updatedAt!==snapshot.record.conflictRemoteUpdatedAt)throw new Error('La cantidad cambió en Opco. Vuelve a revisar el conflicto antes de decidir.');
      }
      const record=await definitionCache.resolveIntegerReplacement({ownerKey,contractId:selectedContractId,entityTypeId:definition.id,recordId,snapshot,definition:fresh.entity,choices,isActive:active});
      if(!current())return;
      await refreshRecordsSyncSummary();
      if(!current())return;
      void syncPendingRecords();
      router.replace(buildAppViewRecordHref(appView.id,record.id));
    }catch(reason){if(current())setError(reason instanceof Error?reason.message:'No fue posible confirmar la cantidad.');}
    finally{if(current())setBusy(false);}
  }
  const fields=snapshot&&loadedScope===scope?requireIntegerResolution(snapshot,definition):[];
  const values=snapshot?.operation.payload.values as Record<string,unknown>|undefined;
  return <ScrollView contentContainerStyle={{padding:20,gap:16}}><FormLayout>
    <Text accessibilityRole="header" style={{fontSize:22,fontWeight:'600',color:colors.text}}>Revisar cantidad</Text>
    <Text style={{color:colors.text}}>El envío anterior contiene cantidades que requieren tu decisión. Confirma la cantidad definitiva antes de volver a enviarlo.</Text>
    {fields.map(({target,source})=><View key={target.id} style={{gap:10}}>
      <Text style={{color:colors.text}}>Cantidad del formulario anterior · {source.name}: {String(values?.[source.key]??'Sin informar')}</Text>
      <Text style={{color:colors.text}}>Cantidad del campo vigente · {target.name}: {String(values?.[target.key]??'Sin informar')}</Text>
      <Text style={{color:colors.text}}>Cantidad definitiva · {target.name}</Text>
      <TextInput accessibilityLabel={`Cantidad definitiva: ${target.name}`} keyboardType="number-pad" editable={!busy} value={choices[target.id]??''} onChangeText={value=>setChoices(previous=>({...previous,[target.id]:value}))}
        style={{padding:12,minHeight:44,backgroundColor:colors.surfaceSubtle,color:colors.text,borderRadius:8}} />
    </View>)}
    {error&&loadedScope===scope?<Text accessibilityRole="alert" style={{color:colors.danger}}>{error}</Text>:null}
    {connectivityStatus!=='online'?<Text style={{color:colors.text}}>Requiere conexión para comprobar y confirmar la cantidad. El pendiente se conserva.</Text>:null}
    <FormActions>
      <FormAction variant="secondary" label="Cancelar" onPress={()=>router.back()} disabled={busy} />
      <FormAction label={busy?'Comprobando…':'Confirmar cantidad'} onPress={()=>void confirm()} disabled={busy||!snapshot||loadedScope!==scope||connectivityStatus!=='online'} />
    </FormActions>
  </FormLayout></ScrollView>;
}
