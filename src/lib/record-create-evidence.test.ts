import {describe,it,expect} from "vitest";
import {classifyCreateAcknowledgement} from "./record-create-evidence";
const record={id:"r",displayName:"Synthetic",updatedAt:"2026-12-19T00:00:00.000Z",values:{note:"C"}};
describe("CREATE evidence negotiation",()=>{
 it.each([200,201])("accepts legacy HTTP %i only as identity, never as an original base",status=>{
  expect(classifyCreateAcknowledgement({record},status,"key")).toEqual({version:1,kind:"identity-only",clientRequestId:"key",recordId:"r"});
 });
 it("uses the modern original receipt",()=>expect(classifyCreateAcknowledgement({record,createReceiptVersion:1},201,"key").kind).toBe("original"));
 it("accepts explicitly negotiated legacy identity from new Core",()=>expect(classifyCreateAcknowledgement({record,createEvidence:{version:1,kind:"identity-only",clientRequestId:"key",recordId:"r"}},200,"key").kind).toBe("identity-only"));
 it.each([202,204,400,401,403,404,409,500,503])("never treats HTTP %i as a legacy confirmation",status=>expect(()=>classifyCreateAcknowledgement({record},status,"key")).toThrow());
 it.each([{record:{...record,updatedAt:"invalid"}},{record:{...record,id:""}},{record:{...record,values:[]}},
  {record,createReceiptVersion:2},{record,createEvidence:{version:1,kind:"identity-only",clientRequestId:"other",recordId:"r"}},
  {record,createEvidence:{version:1,kind:"identity-only",clientRequestId:"key",recordId:"other"}},
  {record,createReceiptVersion:1,createEvidence:{version:1,kind:"identity-only",clientRequestId:"key",recordId:"r"}}])("rejects malformed or contradictory evidence %j",response=>expect(()=>classifyCreateAcknowledgement(response as never,200,"key")).toThrow());
});
