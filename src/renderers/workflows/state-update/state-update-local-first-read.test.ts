// @ts-expect-error Node types are intentionally absent from the Expo application config.
import {readFileSync} from "node:fs";
import ts from "typescript";
import {expect,it,vi} from "vitest";
import {hasCompatibleLocalWorkflow} from "../../../lib/app-view-definitions-cache";
import {stateUpdateLoadErrorMessage} from "./state-update-operation-feedback";
import {OpcoApiError} from "../../../lib/opco-api";
import {isStateUpdateVisualRequestCurrent} from "./state-update-workflow-logic";
const source=ts.createSourceFile("renderer.tsx",readFileSync("src/renderers/workflows/state-update/StateUpdateWorkflow.tsx","utf8"),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
let callback:ts.CallExpression;function visit(n:ts.Node){if(ts.isVariableDeclaration(n)&&n.name.getText(source)==="loadWorkflow")callback=n.initializer as ts.CallExpression;ts.forEachChild(n,visit);}visit(source);
function fixture(){
 const c:Record<string,any>=Object.fromEntries((callback!.arguments[1] as ts.ArrayLiteralExpression).elements.map(n=>[n.getText(source),vi.fn()]));
 const appView={id:"view",name:"Synthetic",config:{workflowKey:"state-update"}};
 Object.assign(c,{api:{getAuthSessionGeneration:()=>1,isAuthSessionCurrent:(g:number)=>g===1,getStateUpdateWorkflow:vi.fn()},appView,ownerKey:"owner",token:"synthetic",selectedContractId:"contract",isOnline:true,connectivityStatus:"online",hasDate:true,date:"2026-12-29",identity:undefined,identityKey:"",contextReady:true,compositeMode:false,
 definitionCache:{getAppViewDefinition:vi.fn(async()=>({status:"ready",ownerKey:"owner",contractId:"contract",appViewId:"view",definition:{kind:"state-update",appView}}))},loadOfflineWorkflow:vi.fn(async()=>true),hasCompatibleLocalWorkflow,isStateUpdateVisualRequestCurrent,stateUpdateLoadErrorMessage,
 setSelectedItem:vi.fn(),requestSequenceRef:{current:0},resolutionScope:"scope",resolutionScopeRef:{current:"scope"},resolutionMountedRef:{current:true},revokedLocalScopeRef:{current:null},contextDefinitionLoads:{current:new Map()},STATE_UPDATE_LATEST_PAGE_SIZE:20,OpcoApiError});
 const code=ts.transpileModule(`const load=${callback!.arguments[0].getText(source)};return load;`,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
 const load=new Function(...Object.keys(c),code)(...Object.values(c)) as (q?:unknown)=>Promise<void>;return{c,load};
}
it("publishes the existing local read and releases UI before a delayed remote refresh; retires old scope",async()=>{
 const{c,load}=fixture();let release!:(r:unknown)=>void;c.api.getStateUpdateWorkflow.mockReturnValue(new Promise(r=>{release=r;}));const reading=load({search:"Synthetic"});for(let i=0;i<16;i++)await Promise.resolve();
 expect(c.loadOfflineWorkflow).toHaveBeenCalledOnce();expect(c.api.getStateUpdateWorkflow).toHaveBeenCalledOnce();expect(c.setIsLoading).toHaveBeenLastCalledWith(false);expect(c.setIsSearching).toHaveBeenLastCalledWith(false);
 c.resolutionScopeRef.current="another";release({});await reading;expect(c.setResponse).not.toHaveBeenCalled();expect(c.setItems).not.toHaveBeenCalled();
});
it.each([401,403])("withdraws local interaction on explicit HTTP %s without treating it as offline",async status=>{
 const{c,load}=fixture();c.api.getStateUpdateWorkflow.mockRejectedValue(new OpcoApiError("Denied","DENIED",status));await load();expect(c.revokedLocalScopeRef.current).toBe(JSON.stringify(["scope",1]));expect(c.setSelectedItem).toHaveBeenCalledWith(null);expect(c.setResponse).toHaveBeenCalledWith(null);expect(c.loadOfflineWorkflow).toHaveBeenCalledOnce();
});
