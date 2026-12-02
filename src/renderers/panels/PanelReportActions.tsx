import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {Platform,Text,View} from "react-native";
import {useIsFocused} from "expo-router";
import type {PanelAppView,PanelResponse} from "../../lib/opco-api";
import type {OpcoApi} from "../../lib/opco-api";
import {assertPanelReportPacket,panelReportBlob,panelReportCellLabel,panelReportDateTimeLabel,panelReportFilterLabels,panelReportMetricGroups,panelReportPeriodLabel,panelReportScopeLabel,type PanelReportPacket} from "../../lib/panel-report";
import {FormAction,FormActions} from "../../components/form-actions";
import {ReadFieldList} from "../../components/read-field-list";
import {InlineHelp} from "../../components/inline-help";
import {FormRow} from "../../components/form-layout";

type Props={appView:PanelAppView;api:OpcoApi;token:string|null;contractId:string|null;scope:string;offline:boolean;blocked:boolean;filters:Record<string,unknown>;searchByDataset:Record<string,string>;revision?:string;limits?:NonNullable<PanelResponse["reporting"]>["limits"];controls?:ReactNode;leadingActions?:ReactNode;onActivity(value:{scope:string;active:boolean;message:string|null}):void;onVisible(scope:string|null):void};
export function PanelReportActions({appView,api,token,contractId,scope,offline,blocked,filters,searchByDataset,revision,limits,controls,leadingActions,onActivity,onVisible}:Props){
 const focused=useIsFocused();
 const [state,setState]=useState<{scope:string;packet:PanelReportPacket|null;active:boolean;message:string|null}>({scope,packet:null,active:false,message:null});
 const [page,setPage]=useState(0);const current=focused&&state.scope===scope?state:null,packet=!offline&&!blocked?current?.packet:null;
 const latest=useRef(scope),request=useRef(0),urls=useRef(new Map<string,string>()),mounted=useRef(true);
 // A query value may recur; retire both its packet and generation at every committed scope change.
 useLayoutEffect(()=>{latest.current=focused?scope:"";request.current++;setState({scope,packet:null,active:false,message:null});return()=>{latest.current="";};},[scope,focused]);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current++;urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();};},[]);
 useEffect(()=>{urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();onVisible(null);setPage(0);},[scope,focused,onVisible]);
 useEffect(()=>{onActivity({scope,active:current?.active??false,message:current?.message??null});},[scope,current?.active,current?.message,onActivity]);
 const active=current?.active??false;
 async function prepare(){if(!focused||offline||blocked||!token||!contractId||!revision||active)return;const ticket=++request.current,generation=api.getAuthSessionGeneration();const valid=()=>mounted.current&&latest.current===scope&&ticket===request.current&&api.isAuthSessionCurrent(generation);
  setState({scope,packet:null,active:true,message:null});onVisible(null);
  try{const result=await api.getPanelReport(token,contractId,appView.id,{filters,searchByDataset,expectedRevision:revision});if(!valid())return;assertPanelReportPacket(result,appView.id,revision);setState({scope,packet:result,active:false,message:null});setPage(0);onVisible(scope);}
  catch(error){if(valid())setState({scope,packet:null,active:false,message:error instanceof Error?error.message:"No fue posible preparar el informe. Conservamos los filtros."});}
  finally{if(valid())setState(s=>s.scope===scope?{...s,active:false}:s);}
 }
 async function download(format:"XLSX"|"PDF"){if(!packet||Platform.OS!=="web")return;const captured=scope,ticket=request.current,generation=api.getAuthSessionGeneration();
  try{const file=packet.files.find(f=>f.format===format);if(!file)return;const blob=await panelReportBlob(file);if(!mounted.current||latest.current!==captured||request.current!==ticket||!api.isAuthSessionCurrent(generation))return;
   const old=urls.current.get(format);if(old)URL.revokeObjectURL(old);const url=URL.createObjectURL(blob);urls.current.set(format,url);const a=document.createElement("a");a.href=url;a.download=file.name;document.body.appendChild(a);a.click();a.remove();
  }catch(error){if(mounted.current&&latest.current===captured&&request.current===ticket&&api.isAuthSessionCurrent(generation))setState(s=>({...s,message:error instanceof Error?error.message:"No se pudo descargar el archivo completo."}));}
 }
 const tableRows=packet?.report.tables.reduce((n,t)=>n+t.rows.length,0)??0;
 return <View testID="panel-report" style={{gap:12,paddingVertical:12}}>
  <FormRow testID="panel-report-controls">{controls}<View style={{minWidth:0,maxWidth:"100%",flexShrink:1}}><FormActions>{leadingActions}<FormAction label={packet?"Regenerar informe":"Descargar"} busy={active} busyLabel="Preparando informe completo…" disabled={!focused||offline||blocked||active||!revision||!limits||Platform.OS!=="web"} onPress={()=>void prepare()}/>
   {limits?<InlineHelp testID="panel-download-limits" label="Límites de descarga" detail={`Hasta ${limits.maxRows} filas de detalle, ${limits.maxPdfPages} páginas PDF y ${Math.floor(limits.maxBytes/1024/1024)} MiB. Si se excede, reduce el período o los filtros. No se truncan resultados.`}/>:null}
   {active?<FormAction label="Cancelar preparación" variant="secondary" onPress={()=>{request.current++;setState({scope,packet:null,active:false,message:null});onVisible(null);}}/>:null}
   {packet?.files.map(file=><FormAction key={file.format} label={file.format==="XLSX"?"Descargar Excel":"Descargar PDF"} onPress={()=>void download(file.format)}/>)}
  </FormActions></View></FormRow>
  {Platform.OS!=="web"?<Text>La descarga de archivos está disponible en Client Web.</Text>:null}
  {packet?<View testID="panel-report-preview" style={{gap:12}}><Text style={{fontWeight:"700"}}>Vista previa del informe · corte fijo · {panelReportPeriodLabel(packet.report.period)}</Text>
   <Text>Corte: {panelReportDateTimeLabel(packet.report.cutUtc,packet.report.timeZone)} · {packet.report.timeZone}</Text>
   <Text>{packet.report.notice}</Text><Text>Vista previa y archivos conservan este corte. «Regenerar informe» incorpora la información recibida hasta un nuevo corte.</Text><Text>{panelReportFilterLabels(packet.report).join(" · ")}</Text>
   {panelReportMetricGroups(packet.report).map((group,index)=><View key={index} style={{gap:6}}>
    {group.scope&&!panelReportFilterLabels(packet.report).includes(group.scope)&&group.scope!=="Período seleccionado"?<Text>{group.scope}</Text>:null}
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:12}}>{group.metrics.map(m=><View key={m.id} style={{minWidth:120,flexGrow:1,gap:3}}><Text>{m.label}</Text><Text style={{fontSize:20,fontWeight:"700"}}>{m.cell?panelReportCellLabel(m.cell,packet.report.timeZone):m.text}</Text></View>)}</View>
   </View>)}
   <Text>Vista previa paginada; los archivos contienen {tableRows} filas de detalle completas.</Text>
   {packet.report.tables.map(table=>{const zones=[...new Set(table.columns.filter(c=>c.type==="DATETIME").map(c=>c.timeZone??packet.report.timeZone))];return <View key={table.id} style={{gap:8}}><Text style={{fontWeight:"700"}}>{table.title}</Text>{panelReportScopeLabel(table.scope)!=="Período seleccionado"?<Text>{panelReportScopeLabel(table.scope)}</Text>:null}
    {zones.length===1?<Text>Horas: {zones[0]}</Text>:null}
    {panelReportFilterLabels(packet.report,table.filters).filter(value=>!panelReportFilterLabels(packet.report).includes(value)).map(value=><Text key={value}>{value}</Text>)}
    {!table.rows.length?<Text>Sin resultados para los filtros seleccionados.</Text>:null}
    {table.rows.slice(page*25,(page+1)*25).map(row=><View key={row.id} style={{borderTopWidth:1,paddingTop:8}}><ReadFieldList compact fields={row.cells.map((cell,i)=>({key:table.columns[i].id,fullWidth:false,label:table.columns[i].label+(zones.length>1&&cell.timeZone?` · ${cell.timeZone}`:""),values:[{text:panelReportCellLabel(cell,packet.report.timeZone),status:cell.value===null?"empty":"value"}]}))}/></View>)}
   </View>})}
   <FormActions><FormAction label="Anterior" disabled={page===0} onPress={()=>setPage(n=>Math.max(0,n-1))}/><Text>Página {page+1}</Text><FormAction label="Siguiente" disabled={packet.report.tables.every(t=>t.rows.length<=(page+1)*25)} onPress={()=>setPage(n=>n+1)}/><FormAction label="Volver al PANEL" variant="secondary" onPress={()=>{setState({scope,packet:null,active:false,message:null});onVisible(null);}}/></FormActions>
  </View>:null}
 </View>;
}
