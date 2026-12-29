import {expect,it} from "vitest";
import {createHistoryQuery} from "./history-query";
it("starts closed; closing and a newer query retire visual results only",()=>{
 const q=createHistoryQuery("owner/contract/view/date/auth");expect(q.isOpen()).toBe(false);
 const first=q.begin();expect(q.isCurrent(first)).toBe(true);
 const second=q.begin();expect(q.isCurrent(first)).toBe(false);expect(q.isCurrent(second)).toBe(true);
 q.close();expect(q.isCurrent(second)).toBe(false);const third=q.begin();expect(q.isCurrent(third)).toBe(true);
 expect(createHistoryQuery("other-owner").isCurrent(third)).toBe(false);
});
