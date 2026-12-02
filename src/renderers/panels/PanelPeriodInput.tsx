import {FormControl, FormRow} from "../../components/form-layout";
import {FieldFrame} from "../../components/field-frame";
import {useFieldAccessibility} from "../../components/field-accessibility";
import type {EntityField,PanelFilterConfig} from "../../lib/opco-api";
import {CompactSelect} from "../../components/compact-select";
import {RecordFieldInput} from "../records/RecordFieldInput";
export function panelPeriodSelection(value:string){try{const r=JSON.parse(value);if(typeof r.from==="string"&&typeof r.to==="string")return {mode:"PERIOD" as const,from:r.from,to:r.to};}catch{}return {mode:"DAY" as const,from:value,to:value};}
export function PanelPeriodInput({filter,field,value,onChange}:{filter:PanelFilterConfig;field:EntityField;value:string;onChange(value:string):void}){
 const modeLabel=useFieldAccessibility("Consulta");
 const parsed=panelPeriodSelection(value),current=!value&&filter.temporal?.initialMode==="PERIOD"?{...parsed,mode:"PERIOD" as const}:parsed,modes=filter.temporal?.modes??["DAY"];
 const change=(from:string,to:string,mode=current.mode)=>onChange(mode==="DAY"?from:JSON.stringify({from,to}));
 return <FormRow><FormControl size="compact"><FieldFrame label="Consulta" labelId={modeLabel.labelId} errorId={modeLabel.errorId}>
  <CompactSelect {...modeLabel.accessibility} label="Consulta" value={current.mode} options={modes.map(value=>({value,label:value==="DAY"?"Día":"Período"}))} onChange={mode=>change(current.from,current.to,mode as "DAY"|"PERIOD")}/>
 </FieldFrame></FormControl>
  <FormControl size="date"><RecordFieldInput presentation="form" showRequiredLabel={false} field={{...field,name:current.mode==="DAY"?filter.label??field.name:"Desde (incluido)",required:true}} value={current.from} onChange={v=>change(typeof v==="string"?v:"",current.to)}/></FormControl>
  {current.mode==="PERIOD"?<FormControl size="date"><RecordFieldInput presentation="form" showRequiredLabel={false} field={{...field,name:"Hasta (incluido)",required:true}} value={current.to} onChange={v=>change(current.from,typeof v==="string"?v:"")}/></FormControl>:null}
 </FormRow>;
}
