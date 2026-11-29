import{it,expect,vi}from"vitest";
import{deriveOfflineAvailability}from"./app-view-definitions-cache";
import{loadReportWithOfflineCache}from"./offline-reports";
it("a PANEL in the visual analysis category is online-only, never certified from metadata",()=>{const appView={id:"p",type:"PANEL",config:{}}as never;expect(deriveOfflineAvailability({appView,definition:{status:"ready",definition:{kind:"unsupported",appView}}as never})).toBe("online-only");});
it("rejects offline analysis even when an incompatible REPORT copy exists",async()=>{const config={entityTypeId:"data",presentationMode:"TABLE",visibleFieldIds:["old"]};const report={appView:{id:"r"},config,from:"2026-11-01",to:"2026-11-30",records:[],fields:[]};const input={api:{getReport:vi.fn()},appView:{id:"r",type:"REPORT",config:{...config,visibleFieldIds:["new"]}}as never,appViewId:"r",ownerKey:"org:A",contractId:"c",token:"synthetic",knownOffline:true,query:{from:report.from,to:report.to},store:{getReportSnapshot:vi.fn(async()=>({report,syncedAt:"old"})),upsertReportSnapshot:vi.fn()}};await expect(loadReportWithOfflineCache(input as never)).rejects.toMatchObject({code:"ANALYSIS_ONLINE_REQUIRED"});expect(input.store.upsertReportSnapshot).not.toHaveBeenCalled();expect(input.store.getReportSnapshot).not.toHaveBeenCalled();expect(input.api.getReport).not.toHaveBeenCalled();});

it("rejects an online REPORT response of another visible-field definition without caching it",async()=>{
 const config={entityTypeId:"data",presentationMode:"TABLE",visibleFieldIds:["old"]};
 const report={appView:{id:"r"},config,from:"2026-11-01",to:"2026-11-30",records:[],fields:[]};
 const input={api:{getReady:vi.fn(async()=>({status:"ready"})),getReport:vi.fn().mockResolvedValue(report)},appView:{id:"r",type:"REPORT",config:{...config,visibleFieldIds:["new"]}}as never,appViewId:"r",ownerKey:"org:A",contractId:"c",token:"synthetic",knownOffline:false,query:{from:report.from,to:report.to},store:{getReportSnapshot:vi.fn(async()=>({report,syncedAt:"old"})),upsertReportSnapshot:vi.fn()}};
 await expect(loadReportWithOfflineCache(input as never)).rejects.toMatchObject({code:"CONSULTATION_CONFIGURATION_INCOMPATIBLE"});
 expect(input.api.getReport).toHaveBeenCalledOnce();expect(input.store.getReportSnapshot).not.toHaveBeenCalled();expect(input.store.upsertReportSnapshot).not.toHaveBeenCalled();
});
