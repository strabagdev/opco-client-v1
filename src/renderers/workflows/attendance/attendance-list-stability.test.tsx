import { readAttendancePresentationBatch } from "./attendance-presentation-work";
import { filterAttendanceDayGroups } from "./attendance-day-search";
// @ts-expect-error Node types are intentionally absent from the Expo application config.
import { readFileSync } from "node:fs";
import React from "react";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";
import { revisionCanonical } from "../../../lib/revision-receipts";
import { distinctAttendancePresentations, groupAttendancePresentations, readAttendancePresentedSubjects } from "./attendance-record-presentation";
import { presentationFingerprint, projectSubject, verifyPresentationDefinition, type SubjectPresentationDefinition } from "../../../lib/subject-presentation";
import { subjectPresentationDiagnostic, subjectPresentationView } from "../../../lib/subject-presentation-display";

const AttendanceDaySearchControl = () => null;

// The deterministic hook cells follow the existing use-app-view renewal fixture.
// Real mounts, focus and expansion are measured separately in Chromium/OPFS.
function mount() {
  const path="src/renderers/workflows/attendance/attendance-record-list.tsx",src=ts.createSourceFile(path,readFileSync(path,"utf8"),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const node=src.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==="AttendanceRecordList")!;
  const cells:any[]=[];let cursor=0,dirty=true,effects:(()=>void)[]=[],value:any,gate:Promise<unknown>=Promise.resolve();
  const same=(a:any[],b:any[])=>a?.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
  const useState=(initial:any)=>{const n=cursor++;cells[n]??={value:typeof initial==="function"?initial():initial};return[cells[n].value,(next:any)=>{cells[n].value=typeof next==="function"?next(cells[n].value):next;dirty=true}];};
  const useRef=(initial:any)=>{const n=cursor++;return cells[n]??=( {current:initial} )};
  const useEffect=(fn:()=>any,deps:any[])=>{const n=cursor++;if(!cells[n]||!same(cells[n].deps,deps)){const previous=cells[n];cells[n]={deps,cleanup:previous?.cleanup};effects.push(()=>{cells[n].cleanup?.();cells[n].cleanup=fn()})}};
  const Group=()=>null,Row=()=>null;
  const props:any={records:[record("one")],fields:[],statuses:[],scope:{ownerKey:"owner",contractId:"contract",appViewId:"view",targetEntityTypeId:"events",date:"2026-11-26"},store:{getCachedRecord:vi.fn(),getAttendanceDailyRecords:vi.fn()},grouped:true,isCurrent:()=>true};
  const dep={readAttendancePresentationBatch,filterAttendanceDayGroups,AttendanceDaySearchControl,React,revisionCanonical,subjectPresentationDiagnostic,useState,useRef,useEffect,useLayoutEffect:useEffect,View:"View",Text:"Text",s:{},AttendanceRecordGroup:Group,AttendanceRecordRow:Row,recordAttendanceLocalRead:vi.fn(),distinctAttendancePresentations,groupAttendancePresentations,
    readAttendancePresentedSubjects:vi.fn(async(...args:Parameters<typeof readAttendancePresentedSubjects>)=>{await gate;return args[2]}),loadAttendanceRecordPresentation:vi.fn(async(_s:any,_q:any,r:any)=>({record:r,reference:r.recordId,referenceKind:"local",serverId:r.serverId,fields:[],timestamps:[]}))};
  const fn=new Function(...Object.keys(dep),ts.transpileModule(node.getText(src).replace(/^export /,"" )+";return AttendanceRecordList;",{compilerOptions:{target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText)(...Object.values(dep));
  function render(){dirty=false;cursor=0;effects=[];value=fn(props);effects.forEach(f=>f())}
  const visit=(v:any):any[]=>v&&typeof v==="object"&&"props"in v?[v,...React.Children.toArray(v.props.children).flatMap(visit)]:[];
  render();return{props,dep,update(patch:any){Object.assign(props,patch);render()},hold(){let release!:()=>void;gate=new Promise<void>(r=>release=r);return release},groups(){if(dirty)render();return visit(value).filter(v=>v.type===Group)},loader(){if(dirty)render();return visit(value).some(v=>v.props.children==="Leyendo registros…")},async settle(){for(let n=0;n<60;n++){await Promise.resolve();if(dirty)render()}},search(){if(dirty)render();return visit(value).find(v=>v.type===AttendanceDaySearchControl)?.props},unmount(){cells.forEach(c=>c.cleanup?.())}};
}
const record=(id:string,status="A")=>({recordId:id,person:{id:"person",displayName:"Synthetic"},statusLabel:status,statusOptionId:status,updatedAt:"version"});

describe("compatible Attendance list presentation",()=>{
 it("retains the same group during a pending background presentation instead of returning a loader",async()=>{
  const h=mount();expect(h.loader()).toBe(true);await h.settle();const key=h.groups()[0].key,release=h.hold();h.update({records:[record("one","B")]});
  expect(h.loader()).toBe(false);expect(h.groups()).toHaveLength(1);expect(h.groups()[0].key).toBe(key);
  release();await h.settle();expect(h.groups()[0].props.group.rows[0].record.statusLabel).toBe("B");h.unmount();
 });
 it("removes an actually absent row without retaining it as a visual placeholder",async()=>{
  const h=mount();h.update({records:[record("one"),{...record("two"),person:{id:"other",displayName:"Other"}}]});await h.settle();const release=h.hold();h.update({records:[record("one","B")]});expect(h.groups().map(g=>g.props.group.subject.id)).toEqual(["person"]);release();await h.settle();h.unmount();
 });
 it.each(["ownerKey","contractId","appViewId","date"])("retires retained rows immediately when %s changes",async field=>{
  const h=mount();await h.settle();const release=h.hold();h.update({scope:{...h.props.scope,[field]:"different"}});expect(h.groups()).toHaveLength(0);expect(h.loader()).toBe(true);release();await h.settle();h.unmount();
 });
 it("does not retain rows or accept a delayed result from a retired authentication generation",async()=>{
  const h=mount();let generation=1;h.update({isCurrent:()=>generation===1});await h.settle();const release=h.hold();h.update({records:[record("one","B")]});generation++;h.update({isCurrent:()=>generation===2});expect(h.groups()).toHaveLength(0);release();await h.settle();expect(h.groups()).toHaveLength(1);h.unmount();
 });
 it("retires incompatible field/definition presentations instead of displaying them through refresh",async()=>{
  const h=mount();await h.settle();const release=h.hold();h.update({fields:[{id:"changed",name:"Other definition",type:"TEXT"}]});expect(h.groups()).toHaveLength(0);release();await h.settle();h.unmount();
 });
});

it("keeps the same day list available during an explicit edit instead of removing its group",()=>{
 const path="src/renderers/workflows/attendance/AttendanceWorkflow.tsx",src=ts.createSourceFile(path,readFileSync(path,"utf8"),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let expr:ts.ConditionalExpression|undefined;
 function visit(n:ts.Node){if(ts.isJsxSelfClosingElement(n)&&n.tagName.getText(src)==="LatestAttendanceList"){let p:ts.Node|undefined=n.parent;while(p&&!ts.isConditionalExpression(p))p=p.parent;if(p&&ts.isConditionalExpression(p))expr=p;}ts.forEachChild(n,visit)}visit(src);if(!expr)throw Error("Missing actual day-list conditional");
 const Latest=()=>null,dep={React,View:"View",LatestAttendanceList:Latest,normalizedSearch:"",selectedItem:{person:{id:"selected"}},hasCompatibleDay:true,latest:[],contextFields:[],statuses:[],definitionCache:{},daySnapshotHydrated:true,totalRegistered:0,readRecordGroup:vi.fn(),appView:{id:"view",config:{sourceEntityTypeId:"people",targetEntityTypeId:"events"}},presentationDefinition:undefined,daySearchComparison:undefined,reportPresentationDiagnostic:vi.fn(),setError:vi.fn(),isPresentationReadCurrent:()=>true,ownerKey:"owner",selectedContractId:"contract",date:"2026-11-26",calendar:undefined,editRepeatedRecord:vi.fn()};
 const value=new Function(...Object.keys(dep),ts.transpileModule('return '+expr.getText(src),{compilerOptions:{target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText)(...Object.values(dep));
 expect(value).not.toBeNull();expect(value.props.style).toBeUndefined();expect(value.props.accessibilityElementsHidden).not.toBe(true);expect(React.Children.toArray(value.props.children).some((v:any)=>v.type===Latest)).toBe(true);
});

it("keeps compatible groups through online/local metadata with reordered object properties", async () => {
 const h=mount();
 h.update({statuses:[{optionId:"present",label:"A",isDefaultCheckIn:true}],fields:[{id:"lot",key:"lot",type:"RELATION",config:{targetEntityTypeId:"lots",relationKind:"ONE"}}]});
 await h.settle();const key=h.groups()[0].key;
 h.dep.readAttendancePresentedSubjects.mockClear();
 h.update({scope:Object.fromEntries(Object.entries(h.props.scope).reverse()),statuses:[{isDefaultCheckIn:true,label:"A",optionId:"present"}],fields:[{config:{relationKind:"ONE",targetEntityTypeId:"lots"},type:"RELATION",key:"lot",id:"lot"}]});
 expect(h.loader()).toBe(false);expect(h.groups()).toHaveLength(1);expect(h.groups()[0].key).toBe(key);
 expect(h.dep.readAttendancePresentedSubjects).not.toHaveBeenCalled();h.unmount();
});

it("still retires presentation after an actual option definition change", async () => {
 const h=mount();h.update({statuses:[{optionId:"present",label:"A",isDefaultCheckIn:true}]});await h.settle();
 const release=h.hold();h.update({statuses:[{optionId:"different",label:"A",isDefaultCheckIn:true}]});
 expect(h.loader()).toBe(true);expect(h.groups()).toHaveLength(0);release();await h.settle();expect(h.groups()).toHaveLength(1);h.unmount();
});

it("retires a removed or replaced record instead of substituting its detail", async () => {
 const h=mount();await h.settle();
 const release=h.hold();h.update({records:[record("replacement")]});
 expect(h.groups()).toHaveLength(0);
 release();await h.settle();expect(h.groups()[0].props.group.rows[0].record.recordId).toBe("replacement");
 h.update({records:[]});expect(h.groups()).toHaveLength(0);await h.settle();expect(h.groups()).toHaveLength(0);h.unmount();
});

it("cannot restore removed records when their pending presentation finishes late", async () => {
 const h=mount();await h.settle();const release=h.hold();h.update({records:[record("one","B")]});
 h.update({records:[]});expect(h.groups()).toHaveLength(0);
 release();await h.settle();expect(h.groups()).toHaveLength(0);h.unmount();
});

it("retires visible rows on lost authorization and ignores their delayed read", async () => {
 const h=mount();let authorized=true;const isCurrent=()=>authorized;
 h.update({isCurrent});await h.settle();const release=h.hold();h.update({records:[record("one","B")]});
 authorized=false;h.update({isCurrent:()=>authorized});expect(h.groups()).toHaveLength(0);
 release();await h.settle();expect(h.groups()).toHaveLength(0);h.unmount();
});

function configuredPresentation() {
 const config={version:1 as const,titleFieldIds:["name"],secondaryFieldIds:["role"]};
 const fields=[{id:"name",key:"name",name:"Nombre",type:"TEXT",multiple:false},
   {id:"role",key:"role",name:"Cargo",type:"RELATION",multiple:false,targetEntityTypeId:"roles",relationReadable:true}];
 const definition:SubjectPresentationDefinition={version:1,sourceEntityTypeId:"people",config,fields,fingerprint:presentationFingerprint("people",config,fields)};
 const raw={id:"person",displayName:"IDENTIFICADOR"};
 const rich={...raw,presentation:projectSubject(definition,raw.id,{name:"Nombre preparado",role:{id:"role-1",entityTypeId:"roles",displayName:"Cargo preparado"}})};
 return{config,definition,raw,rich};
}

it("hydrates a bare day-list identity with the original verified metadata, not the canonical comparison serialization",async()=>{
 const h=mount(),{config,definition,raw,rich}=configuredPresentation();
 expect(verifyPresentationDefinition(definition)).toBe(definition);
 const getSubjectPresentations=vi.fn(async()=>[rich]);
 h.dep.readAttendancePresentedSubjects.mockImplementation(readAttendancePresentedSubjects);
 h.update({subjectConfig:config,subjectDefinition:definition,scope:{...h.props.scope,sourceEntityTypeId:"people"},records:[{...record("one"),person:raw}],store:{...h.props.store,getSubjectPresentations}});
 await h.settle();const subject=h.groups()[0].props.group.subject;
 expect(getSubjectPresentations).toHaveBeenCalledOnce();
 expect(subjectPresentationView(subject,config,definition)).toMatchObject({title:"Nombre preparado",complete:true,issue:null});
 h.unmount();
});

it("can display an already enriched incoming person even when local hydration is not needed",async()=>{
 const h=mount(),{config,definition,rich}=configuredPresentation();
 h.dep.readAttendancePresentedSubjects.mockImplementation(readAttendancePresentedSubjects);
 h.update({subjectConfig:config,subjectDefinition:definition,scope:{...h.props.scope,sourceEntityTypeId:"people"},records:[{...record("one"),person:rich}]});
 await h.settle();expect(subjectPresentationView(h.groups()[0].props.group.subject,config,definition)).toMatchObject({title:"Nombre preparado",complete:true});h.unmount();
});

it("publishes a recovered presentation diagnostic without replacing group identity and never publishes a retired hydration",async()=>{
 const h=mount(),{config,definition,raw,rich}=configuredPresentation(),report=vi.fn();
 h.dep.readAttendancePresentedSubjects.mockImplementation(readAttendancePresentedSubjects);
 h.update({subjectConfig:config,subjectDefinition:definition,scope:{...h.props.scope,sourceEntityTypeId:"people"},records:[{...record("one"),person:raw}],store:{...h.props.store,getSubjectPresentations:vi.fn(async()=>[rich])},onPresentationDiagnostic:report});
 await h.settle();const key=h.groups()[0].key;expect(report).toHaveBeenLastCalledWith(expect.stringContaining("1 completas"));
 let done!:(value:typeof rich[])=>void;const held=new Promise<typeof rich[]>(resolve=>{done=resolve});
 h.update({records:[{...record("one","B"),person:raw}],store:{...h.props.store,getSubjectPresentations:vi.fn(()=>held)}});
 expect(h.groups()[0].key).toBe(key);report.mockClear();
 h.update({scope:{...h.props.scope,contractId:"other-contract"},onPresentationDiagnostic:vi.fn()});done([rich]);await h.settle();expect(report).not.toHaveBeenCalled();h.unmount();
});


describe("day search UI state is separate from the operational form",()=>{
 it("filters complete groups without another presentation read and clearing restores the list",async()=>{
  const h=mount();h.update({daySearch:true,totalCount:3,records:[record("one"),record("two"),{...record("three"),person:{id:"other",displayName:"Another person"}}]});await h.settle();
  const readCount=h.dep.readAttendancePresentedSubjects.mock.calls.length,key=h.groups()[0].key;
  h.search().onChange("synthetic");expect(h.groups()).toHaveLength(1);expect(h.groups()[0].key).toBe(key);expect(h.search()).toMatchObject({people:1,records:2,complete:true});
  h.search().onChange("no match");expect(h.groups()).toHaveLength(0);expect(h.search()).toMatchObject({people:0,records:0});
  h.search().onChange("");expect(h.groups()).toHaveLength(2);expect(h.dep.readAttendancePresentedSubjects).toHaveBeenCalledTimes(readCount);h.unmount();
 });
 it.each(["date","ownerKey","contractId","appViewId"])("clears the query on %s change, including returning to the original scope",async field=>{
  const h=mount();h.update({daySearch:true});await h.settle();h.search().onChange("Synthetic");expect(h.search().value).toBe("Synthetic");const scope=h.props.scope;
  h.update({scope:{...scope,[field]:"new"}});await h.settle();expect(h.search().value).toBe("");h.update({scope});await h.settle();expect(h.search().value).toBe("");h.unmount();
 });
 it("clears across a new generation of the same session without retaining prior rows",async()=>{
  const h=mount();h.update({daySearch:true});await h.settle();h.search().onChange("old query");let generation=1;
  h.update({isCurrent:()=>generation===1});await h.settle();expect(h.search().value).toBe("");generation++;h.update({isCurrent:()=>generation===2});await h.settle();expect(h.search().value).toBe("");h.unmount();
 });
 it("retains query and matching group key through a background read but retires removed rows",async()=>{
  const h=mount();h.update({daySearch:true,totalCount:1});await h.settle();h.search().onChange("Synthetic");const key=h.groups()[0].key,release=h.hold();
  h.update({records:[record("one","B")]});expect(h.search().value).toBe("Synthetic");expect(h.groups()[0].key).toBe(key);release();await h.settle();expect(h.groups()[0].props.group.rows[0].record.statusLabel).toBe("B");
  h.update({records:[],totalCount:0});await h.settle();expect(h.groups()).toHaveLength(0);expect(h.search()).toMatchObject({value:"Synthetic",people:0,records:0,ready:true,complete:true});h.unmount();
 });
 it("never certifies a partial local list as a complete empty day",async()=>{
  const h=mount();h.update({daySearch:true,records:[],totalCount:undefined});await h.settle();h.search().onChange("missing");expect(h.search()).toMatchObject({complete:false,people:0,records:0});h.unmount();
 });
});
