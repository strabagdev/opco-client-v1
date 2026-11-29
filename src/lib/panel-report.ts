/** One authorized Core snapshot; never stored in SQLite or used as offline analysis. */
export type ReportCell={type:string;value:string|number|boolean|null;text:string;timeZone?:string};
export type PanelReportPacket={report:{version:1;id:string;appViewId:string;revision:string;title:string;contract:string;cutUtc:string;timeZone:string;period:{from:string;to:string};filters:string[];notice:string;metrics:{id:string;label:string;value:number|string|null;text:string;scope:string}[];tables:{id:string;title:string;scope:string;filters:string[];order:string[];columns:{id:string;label:string;type:string;timeZone?:string}[];rows:{id:string;cells:ReportCell[]}[]}[]};files:{format:"XLSX"|"PDF";name:string;mime:string;base64:string;sha256:string}[]};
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
