import { automaticScreenSafe, createAutomaticVersionUpdater } from '../lib/automatic-version-update';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { checkPublishedRelease, executingRelease, preparePublishedShell, sameRelease, VERSION_RELOAD_KEY, versionDiagnostic, versionStatus, versionWorkerSnapshot, verifyReloadDocument, type VersionCheck } from '../lib/app-version';
import { getExecutingWebBundleName } from '../lib/pwa';
import { reloadApplicationAfterLocalWrites, subscribeSQLiteCoordinatorIdle } from '../lib/local-db';
import { colors } from '../theme/paint';
import { typography } from '../theme/tokens';
import { FormAction, FormActions } from './form-actions';

export function useAppVersion({ open, scope, writesActive, automaticEnabled=false, automaticSafe=false }: { open: boolean; scope: string; writesActive: boolean; automaticEnabled?:boolean; automaticSafe?:boolean }) {
  const [executed] = useState(executingRelease), [bundle] = useState(getExecutingWebBundleName);
  const [check, setCheck] = useState<VersionCheck | null>(null), [workers, setWorkers] = useState<Awaited<ReturnType<typeof versionWorkerSnapshot>>>({ active: null, waiting: null, installing: null });
  const [online, setOnline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine);
  const [updating, setUpdating] = useState(false);
  const [busy, setBusy] = useState(false), [confirm, setConfirm] = useState(false), [message, setMessage] = useState<string | null>(null);
  const current = useRef({ scope, writesActive,automaticSafe }), generation = useRef(0), mounted = useRef(false), running = useRef(false);
  useLayoutEffect(() => { current.current = { scope, writesActive,automaticSafe }; }, [scope, writesActive,automaticSafe]);
  useEffect(() => { mounted.current=true; return () => { mounted.current=false; }; }, []);
  useEffect(() => { const ticket=++generation.current; void Promise.resolve().then(()=>{if(mounted.current&&generation.current===ticket){setConfirm(false);setMessage(null);}}); }, [scope]);
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const changed = () => { setOnline(navigator.onLine); generation.current++; setCheck(c=>c?{...c,invalidated:true}:null); setConfirm(false); };
    addEventListener('online',changed); addEventListener('offline',changed);
    return () => { removeEventListener('online',changed); removeEventListener('offline',changed); };
  }, []);
  const automatic = useRef<ReturnType<typeof createAutomaticVersionUpdater>|null>(null);
  useEffect(()=>{
    if(!automaticEnabled||Platform.OS!=='web')return;
    const capturedScope=scope;
    const controller=createAutomaticVersionUpdater({executed,check:async()=>{const result=await checkPublishedRelease();if(mounted.current&&current.current.scope===capturedScope)setCheck(result);return result},prepare:preparePublishedShell,verify:verifyReloadDocument,close:reloadApplicationAfterLocalWrites,reload:()=>window.location.reload(),
      safe:()=>current.current.scope===capturedScope&&current.current.automaticSafe&&!current.current.writesActive&&automaticScreenSafe(window.location.pathname,false)&&(()=>{const db=(globalThis as typeof globalThis&{__opcoClientLocalDatabaseState?:{coordinatorActive:unknown;coordinatorWaiting:unknown[]}}).__opcoClientLocalDatabaseState;return !!db&&!db.coordinatorActive&&db.coordinatorWaiting.length===0})(),
      online:()=>navigator.onLine,visible:()=>document.visibilityState==='visible',
      acquire:()=>{if(running.current)return false;running.current=true;return true},release:()=>{running.current=false},
      storage:{getItem:k=>sessionStorage.getItem(k),setItem:(k,v)=>sessionStorage.setItem(k,v),removeItem:k=>sessionStorage.removeItem(k)}});
    const unsubscribeIdle=subscribeSQLiteCoordinatorIdle(()=>controller.reevaluate());
    automatic.current=controller;const online=()=>controller.request(true),foreground=()=>{if(document.visibilityState==='visible')controller.request(false)},input=()=>controller.reevaluate();
    addEventListener('online',online);addEventListener('pageshow',foreground);document.addEventListener('visibilitychange',foreground);document.addEventListener('input',input);document.addEventListener('change',input);document.addEventListener('focusout',input);
    const observer=new MutationObserver(input);observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['aria-modal','open','style']});controller.request(true);
    return()=>{unsubscribeIdle();controller.dispose();automatic.current=null;observer.disconnect();removeEventListener('online',online);removeEventListener('pageshow',foreground);document.removeEventListener('visibilitychange',foreground);document.removeEventListener('input',input);document.removeEventListener('change',input);document.removeEventListener('focusout',input)};
  },[automaticEnabled,scope,executed]);
  useEffect(()=>{automatic.current?.reevaluate()},[automaticSafe,writesActive]);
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
  const label=versionStatus(value.executed,value.check,value.online);
  return <View style={s.section}>
    <Text style={s.title}>{value.executed?`Versión ${value.executed.version}`:'Versión anterior'}</Text>
    <Text selectable style={s.text}>{label}</Text>
    {value.message?<Text accessibilityLiveRegion="polite" style={s.text}>{value.message}</Text>:null}
    <VersionUpdateActions value={value} />
    <FormAction label="Copiar información de versión" variant="secondary" disabled={value.busy} onPress={()=>{void value.copy();}}/>
  </View>;
}

/** The menu and diagnostic invoke the same C-15 actions and reload confirmation. */
function VersionUpdateActions({ value, compact = false }: { value: ReturnType<typeof useAppVersion>; compact?: boolean }) {
  const different=value.check?.result==='verified'&&!value.check.invalidated&&value.check.published&&!sameRelease(value.executed,value.check.published);
  return value.confirm?<View style={s.section}>
      <Text style={s.text}>Actualizar recarga esta pestaña y descarta sus cambios sin guardar. Los registros guardados y pendientes se conservan. Las otras pestañas no se recargan.</Text>
      <FormActions><FormAction label="Cancelar actualización" variant="secondary" disabled={value.busy} onPress={value.cancel}/><FormAction label="Recargar y actualizar" disabled={value.busy} busy={value.busy} onPress={()=>{void value.update();}}/></FormActions>
    </View>:<FormActions>
      <FormAction label={compact ? "Comprobar" : "Comprobar actualizaciones"} variant="secondary" disabled={value.busy} onPress={()=>{void value.refresh();}}/>
      {different&&value.online?<FormAction label="Actualizar aplicación" disabled={value.busy} onPress={value.ask}/>:null}
    </FormActions>;
}

/** Client diagnostics use the device's presentation zone, independently of experience calendars. */
export function formatVersionCheckTime(at?: string | null, timeZone?: string) {
  if (!at) return 'Sin comprobar';
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return 'Sin información';
  try {
    const zone = timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    return `${new Intl.DateTimeFormat('es-CL', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(date)} · ${zone}`;
  } catch { return `${date.toISOString()} · UTC`; }
}

export function AppVersionDiagnostic({ value }: { value: ReturnType<typeof useAppVersion> }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  if(Platform.OS!=='web')return null;
  return <View testID="diagnostic-version-header" style={s.diagnostic}>
    <View style={s.summary}>
      <Text style={s.title}>{value.executed?`Versión ${value.executed.version}`:'Versión anterior'}</Text>
      <Text selectable style={s.text}>{versionStatus(value.executed,value.check,value.online)}</Text>
      <Text selectable style={s.text}>Última comprobación: {formatVersionCheckTime(value.check?.at)}</Text>
    </View>
    {value.message?<Text accessibilityLiveRegion="polite" style={s.text}>{value.message}</Text>:null}
    <View style={s.diagnosticActions}>
      <View style={s.actionGroup}><VersionUpdateActions value={value} compact /></View>
      <View style={s.technicalActions}>
        <View style={s.technicalAction}><FormAction label={detailsOpen ? 'Ocultar detalles técnicos' : 'Ver detalles técnicos'} variant="secondary" onPress={()=>setDetailsOpen(open=>!open)} /></View>
        <View style={s.technicalAction}><FormAction label="Copiar información técnica" variant="secondary" disabled={value.busy} onPress={()=>{void value.copy();}} /></View>
      </View>
    </View>
    {detailsOpen?<ScrollView style={s.technical}><Text selectable style={s.text}>{versionDiagnostic(value.executed,value.bundle,value.check,value.workers)}</Text></ScrollView>:null}
  </View>;
}
const s=StyleSheet.create({section:{gap:10},title:{...typography.section,color:colors.text},text:{...typography.meta,color:colors.textSecondary},
  diagnostic:{gap:8,paddingHorizontal:16,paddingBottom:12,borderBottomWidth:1,borderColor:colors.border,flexShrink:0,minWidth:0},
  summary:{gap:2},diagnosticActions:{flexDirection:'row',flexWrap:'wrap',gap:8,alignItems:'center'},
  actionGroup:{minWidth:0,maxWidth:'100%',flexShrink:1},
  technicalActions:{flexDirection:'row',flexWrap:'wrap',gap:8,flexBasis:250,flexGrow:1,flexShrink:1,minWidth:0,maxWidth:'100%'},
  technicalAction:{flexBasis:120,flexGrow:1,minWidth:0,maxWidth:'100%'},
  technical:{maxHeight:140},
});
