import {expect,it} from "vitest";
import {stateUpdateRecordToItem,type CachedStateUpdateRecord} from "./state-update-offline";
it.each([null,"2026-12-01T00:00:00.000Z"])("C2 plain pending STATE exposes its durable original base %s, never its display timestamp",base=>{
 const record:CachedStateUpdateRecord={localRecordId:"local",subject:{id:"subject",displayName:"Synthetic"},stateValues:[],syncStatus:"pending",updatedAt:"2026-12-29T01:02:03.000Z",expectedUpdatedAt:base};
 const item=stateUpdateRecordToItem(record);expect(item.current?.localExpectedUpdatedAt).toBe(base);
 const submittedBase=item.current?.localExpectedUpdatedAt!==undefined?item.current.localExpectedUpdatedAt:item.current?.updatedAt;
 expect(submittedBase).toBe(base);
});
it("C2 a synced item continues using its actual remote version",()=>{
 const item=stateUpdateRecordToItem({localRecordId:"local",subject:{id:"subject",displayName:"Synthetic"},stateValues:[],syncStatus:"synced",updatedAt:"remote-version"});expect(item.current?.localExpectedUpdatedAt).toBeUndefined();expect(item.current?.updatedAt).toBe("remote-version");
});
