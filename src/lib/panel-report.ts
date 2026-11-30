/** One authorized Core snapshot; never stored in SQLite or used as offline analysis. */
export type ReportCell={type:string;value:string|number|boolean|null;text:string;timeZone?:string};
export type PanelReportPacket={report:{version:1;id:string;appViewId:string;revision:string;title:string;contract:string;cutUtc:string;timeZone:string;period:{from:string;to:string};filters:string[];notice:string;metrics:{id:string;label:string;value:number|string|null;text:string;scope:string;cell?:ReportCell}[];tables:{id:string;title:string;scope:string;filters:string[];order:string[];columns:{id:string;label:string;type:string;timeZone?:string}[];rows:{id:string;cells:ReportCell[]}[]}[]};files:{format:"XLSX"|"PDF";name:string;mime:string;base64:string;sha256:string}[]};
export async function panelReportBlob(file:PanelReportPacket["files"][number]){
 const bytes=Uint8Array.from(atob(file.base64),x=>x.charCodeAt(0));
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),b=>b.toString(16).padStart(2,"0")).join("");
 if(digest!==file.sha256)throw new Error("La descarga no está completa. Vuelve a preparar el informe.");
 return new Blob([bytes],{type:file.mime});
}
export function assertPanelReportPacket(packet:PanelReportPacket,viewId:string,revision:string){
 if(packet?.report?.version!==1||packet.report.appViewId!==viewId||packet.report.revision!==revision||!Number.isFinite(Date.parse(packet.report.cutUtc))||!packet.files?.length||new Set(packet.files.map(f=>f.format)).size!==packet.files.length)throw new Error("El informe no corresponde a esta consulta. Actualiza el PANEL.");
 for(const table of packet.report.tables){if(!table.columns.length||new Set(table.rows.map(r=>r.id)).size!==table.rows.length||table.rows.some(r=>r.cells.length!==table.columns.length))throw new Error("El detalle recibido está incompleto.");}
}

type Report = PanelReportPacket["report"];
const dateLabel = (value: string) => value.split("-").reverse().join("/");
export function panelReportPeriodLabel(period: Report["period"]) {
 return period.from===period.to?`Día ${dateLabel(period.from)}`:`Desde ${dateLabel(period.from)} · Hasta ${dateLabel(period.to)}`;
}
export function panelReportDateTimeLabel(value: string, zone: string) {
 const date=new Date(value),parts=new Intl.DateTimeFormat("en-GB",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(date);
 const part=(type:Intl.DateTimeFormatPartTypes)=>parts.find(p=>p.type===type)!.value;
 return `${part("day")}/${part("month")}/${part("year")} ${part("hour")}:${part("minute")}:${part("second")}.${String(date.getUTCMilliseconds()).padStart(3,"0")}`;
}
export function panelReportScopeLabel(value: string) {
 return value==="Período seleccionado · DATE almacenado"?"Período seleccionado":value==="Acumulado al corte · no filtrado por el período seleccionado"?"Acumulado al corte · independiente del período":value;
}
export function panelReportFilterLabels(report: Report, filters=report.filters) {
 const old=`${report.period.from} — ${report.period.to} (incluidos)`,readable=report.period.from===report.period.to?dateLabel(report.period.from):`Desde ${dateLabel(report.period.from)} · Hasta ${dateLabel(report.period.to)}`;
 return [...new Set(filters.map(value=>value.replace(old,readable)))];
}
export function panelReportCellLabel(cell:ReportCell, zone:string) {
 return cell.type==="DATETIME"&&cell.value!==null?panelReportDateTimeLabel(String(cell.value),cell.timeZone??zone):cell.text;
}
export function panelReportMetricGroups(report:Report) {
 const groups:{scope:string;metrics:Report["metrics"]}[]=[];
 for(const metric of report.metrics){const scope=panelReportFilterLabels(report,[panelReportScopeLabel(metric.scope)])[0],previous=groups.at(-1);if(previous?.scope===scope)previous.metrics.push(metric);else groups.push({scope,metrics:[metric]});}
 return groups;
}
