import { useState } from "react";
import { Pressable, Text, View, StyleSheet } from "react-native";
import type { IndependentResolutionCommand, OperationIntegrity } from "../lib/operation-integrity";
import { colors } from "../theme/paint";

/** Inline extension of the existing conflict list. Decisions do not own the capture form. */
export function IndependentOperationConflict(props: {
  subject: string;
  date?: string;
  capturedAt?: string;
  remoteCapturedAt?: string | null;
  remoteUpdatedAt?: string | null;
  presentation?: OperationIntegrity["presentation"];
  allowAdditional: boolean;
  reviewRequired?:boolean;
  pendingError?:string|null;
  otherDecision?:IndependentResolutionCommand["action"];
  onDecision(action: IndependentResolutionCommand["action"]): Promise<void>;
  children?: React.ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [deferred, setDeferred] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function decide(action: IndependentResolutionCommand["action"]) {
    if (busy) return;
    setBusy(true);
    try {
      await props.onDecision(action);
      setMessage("Decisión guardada en este dispositivo. Pendiente de confirmación de Opco.");
    } catch {
      setMessage("No se pudo guardar la decisión. Tu intención se conserva; vuelve a revisar el conflicto.");
    } finally { setBusy(false); }
  }
  const p = props.presentation;
  const instant = (value: string) => new Date(value).toLocaleString();
  return <View testID="independent-operation-conflict" style={styles.card}>
    <Text style={styles.title}>{p?.title ?? "Operación independiente por resolver"}</Text>
    <Text>{props.subject}{props.date ? ` · ${props.date}` : ""}</Text>
    {!deferred ? <>
      <Text>{p?.description ?? "Ya existe un registro. Tu captura se conserva y no se ha confirmado como otra operación."}</Text>
      {props.remoteCapturedAt ? <Text>Captura existente: {instant(props.remoteCapturedAt)}</Text> : props.remoteUpdatedAt ? <Text>Registro existente, última modificación: {instant(props.remoteUpdatedAt)}</Text> : null}
      {props.capturedAt ? <Text>Tu captura: {instant(props.capturedAt)}</Text> : null}
      {props.children}
      {props.pendingError?<Text>{props.pendingError}</Text>:null}
      {props.otherDecision?<Text>Otra sesión ya {props.otherDecision==="DISCARD"?"descartó esta intención":"confirmó esta operación adicional"}. Tu decisión distinta se conserva y no se aplicó. Revisa el resultado antes de decidir de nuevo.</Text>:null}
      {props.reviewRequired?<Text>El registro existente cambió. Revisa los datos actuales antes de decidir de nuevo; tu captura original se conserva.</Text>:null}
      <Text>{p?.question ?? "¿Realizaste físicamente otra operación?"}</Text>
      <View style={styles.actions}>
        {props.allowAdditional ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void decide("CONFIRM_ADDITIONAL")} style={styles.button}><Text>{p?.confirmLabel ?? "Sí, confirmar operación adicional"}</Text></Pressable> : null}
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => void decide("DISCARD")} style={styles.button}><Text>{p?.discardLabel ?? "No, descartar mi registro"}</Text></Pressable>
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => setDeferred(true)} style={styles.button}><Text>Revisar después</Text></Pressable>
      </View>
    </> : <Pressable accessibilityRole="button" onPress={() => setDeferred(false)} style={styles.button}><Text>Revisar conflicto conservado</Text></Pressable>}
    {message ? <Text accessibilityLiveRegion="polite">{message}</Text> : null}
  </View>;
}
const styles = StyleSheet.create({
  card: { gap: 8, padding: 12, borderWidth: 1, borderColor: colors.primary, borderRadius: 8 },
  title: { fontWeight: "700" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  button: { padding: 12, borderWidth: 1, borderColor: colors.primary, borderRadius: 6, minHeight: 44 },
});

/** FACT conflicts remain consultable without inserting large cards into an active capture. */
export function IndependentConflictDisclosure(props:{defer:boolean;count:number;scope:string;children:React.ReactNode}){
 const [selection,setSelection]=useState({scope:props.scope,expanded:false});
 if(!props.defer)return <>{props.children}</>;
 const expanded=selection.scope===props.scope&&selection.expanded;
 return <View style={{gap:8}}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setSelection({scope:props.scope,expanded:!expanded})} style={styles.button}>
    <Text>{expanded?"Ocultar conflictos pendientes":"Ver conflictos pendientes"} ({props.count})</Text>
  </Pressable>
  {expanded?props.children:null}
 </View>;
}
