import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { checkPublishedRelease, executingRelease, preparePublishedShell, sameRelease, VERSION_RELOAD_KEY, versionDiagnostic, versionStatus, versionWorkerSnapshot, verifyReloadDocument, type VersionCheck } from '../lib/app-version';
import { getExecutingWebBundleName } from '../lib/pwa';
import { reloadApplicationAfterLocalWrites } from '../lib/local-db';
import { colors } from '../theme/paint';
import { typography } from '../theme/tokens';
import { FormAction, FormActions } from './form-actions';

export function useAppVersion({ open, scope, writesActive }: { open: boolean; scope: string; writesActive: boolean }) {
  const [executed] = useState(executingRelease), [bundle] = useState(getExecutingWebBundleName);
  const [check, setCheck] = useState<VersionCheck | null>(null), [workers, setWorkers] = useState<Awaited<ReturnType<typeof versionWorkerSnapshot>>>({ active: null, waiting: null, installing: null });
  const [online, setOnline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine);
  const [updating, setUpdating] = useState(false);
  const [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(false), [message, setMessage] = useState<string | null>(null);
  const current = useRef({ scope, writesActive }), generation = useRef(0), mounted = useRef(false), running = useRef(false);
  useLayoutEffect(() => { current.current = { scope, writesActive }; }, [scope, writesActive]);
  useEffect(() => { mounted.current=true; return () => { mounted.current=false; }; }, []);
  useEffect(() => { const ticket=++generation.current; void Promise.resolve().then(()=>{if(mounted.current&&generation.current===ticket){setConfirm(false);setMessage(null);}}); }, [scope]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const changed = () => { setOnline(navigator.onLine); generation.current++; setCheck(c=>c?{...c,invalidated:true}:null); setConfirm(false); };
    addEventListener('online',changed); addEventListener('offline',changed);
    return () => { removeEventListener('online',changed); removeEventListener('offline',changed); };
  }, []);
  async function refresh() {
    if (running.current) return;
    const ticket=++generation.current, capturedScope=current.current.scope; running.current=true; setBusy(true);
    try { const [next,sw]=await Promise.all([checkPublishedRelease(),versionWorkerSnapshot()]);
      if(mounted.current&&generation.current===ticket&&current.current.scope===capturedScope){setCheck(next);setWorkers(sw);
        try { const target=JSON.parse(sessionStorage.getItem(VERSION_RELOAD_KEY)??'null');
          if(target&&next.result==='verified'){setMessage(sameRelease(executed,target)&&sameRelease(executed,next.published)?`Se cargó la versión ${executed!.version}.`:'No se pudo confirmar la versión solicitada frente a la publicación vigente. Consulta la información de versión; no se recargará automáticamente.');sessionStorage.removeItem(VERSION_RELOAD_KEY);}
        }catch{ /* unavailable sessionStorage is not required for safe use */ }
      }
    } finally { running.current=false; if(mounted.current)setBusy(false); }
  }
  useEffect(() => { if(open&&Platform.OS==='web')void refresh(); /* explicit menu opening, no polling */ }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  async function update() {
    if(running.current)return;
    const ticket=++generation.current, capturedScope=current.current.scope;
    const valid=()=>mounted.current&&generation.current===ticket&&current.current.scope===capturedScope;
    setConfirm(false);setMessage(null);running.current=true;setBusy(true);setUpdating(true);
    try {
      if(current.current.writesActive)throw Error('Hay un envío activo. Espera a que termine antes de actualizar.');
      const latest=await checkPublishedRelease();
      if(!valid())return;setCheck(latest);
      if(latest.result!=='verified'||!latest.published)throw Error('No se pudo comprobar si hay actualizaciones. La página actual se conserva.');
      const target=latest.published;
      if(sameRelease(executed,target)){setMessage('Esta pestaña ya ejecuta la versión publicada.');return;}
      await preparePublishedShell(target);
      if(!valid())return;
      // Verify publication again: a deployment/rollback can race with installation.
      const final=await checkPublishedRelease();
      if(!valid())return;setCheck(final);
      if(final.result!=='verified'||!sameRelease(final.published,target))throw Error('La publicación cambió durante la descarga. Compruébala de nuevo; no se recargó.');
      await verifyReloadDocument(target);
      if(!valid())return;
      if(current.current.writesActive)throw Error('Comenzó un envío. Espera a que termine antes de actualizar.');
      await reloadApplicationAfterLocalWrites(()=>{
        if(!valid()||current.current.writesActive)throw Error('Cambió la sesión o comenzó un envío. No se recargó.');
        try{sessionStorage.setItem(VERSION_RELOAD_KEY,JSON.stringify(target));}catch{ /* no loop / no storage requirement */ }
        window.location.reload();
      });
    } catch(error) { if(valid())setMessage(error instanceof Error?error.message:'No se pudo actualizar. La página actual se conserva.'); }
    finally { running.current=false;if(mounted.current){setBusy(false);setUpdating(false);} }
  }
  async function copy() {
    const scope=current.current.scope, ticket=generation.current;
    const valid=()=>mounted.current&&scope===current.current.scope&&ticket===generation.current;
    const sw=await versionWorkerSnapshot();if(!mounted.current||scope!==current.current.scope||ticket!==generation.current)return;setWorkers(sw);
    try{await navigator.clipboard.writeText(versionDiagnostic(executed,bundle,check,sw));if(valid())setMessage('Información de versión copiada.');}
    catch{if(valid())setMessage('No se pudo copiar. Consulta la información de versión en Diagnóstico.');}
  }
  return { executed,bundle,check,workers,online,busy,updating,confirm,message,refresh,update,copy,ask:()=>{setMessage(null);setConfirm(true);},cancel:()=>setConfirm(false) };
}
export function AppVersionMenu({ value }: { value: ReturnType<typeof useAppVersion> }) {
  if(Platform.OS!=='web')return null;
  const label=versionStatus(value.executed,value.check,value.online), different=value.check?.result==='verified'&&!value.check.invalidated&&!sameRelease(value.executed,value.check.published);
  return <View style={s.section}>
    <Text style={s.title}>{value.executed?`Versión ${value.executed.version}`:'Versión anterior'}</Text>
    <Text selectable style={s.text}>{label}</Text>
    {value.message?<Text accessibilityLiveRegion="polite" style={s.text}>{value.message}</Text>:null}
    {value.confirm?<View style={s.section}>
      <Text style={s.text}>Actualizar recarga esta pestaña y descarta sus cambios sin guardar. Los registros guardados y pendientes se conservan. Las otras pestañas no se recargan.</Text>
      <FormActions><FormAction label="Cancelar actualización" variant="secondary" disabled={value.busy} onPress={value.cancel}/><FormAction label="Recargar y actualizar" disabled={value.busy} busy={value.busy} onPress={()=>{void value.update();}}/></FormActions>
    </View>:<FormActions>
      <FormAction label="Comprobar actualizaciones" variant="secondary" disabled={value.busy} onPress={()=>{void value.refresh();}}/>
      {different&&value.online?<FormAction label="Actualizar aplicación" disabled={value.busy} onPress={value.ask}/>:null}
    </FormActions>}
    <FormAction label="Copiar información de versión" variant="secondary" disabled={value.busy} onPress={()=>{void value.copy();}}/>
  </View>;
}
export function AppVersionDiagnostic({ value }: { value: ReturnType<typeof useAppVersion> }) {
  if(Platform.OS!=='web')return null;
  return <View style={s.section}><Text style={s.title}>Versión de esta pestaña</Text><Text selectable style={s.text}>{versionDiagnostic(value.executed,value.bundle,value.check,value.workers)}</Text><FormAction label="Copiar información de versión" onPress={()=>{void value.copy();}}/></View>;
}
const s=StyleSheet.create({section:{gap:10},title:{...typography.section,color:colors.text},text:{...typography.meta,color:colors.textSecondary}});
