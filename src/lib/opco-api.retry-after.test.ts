import {afterEach,expect,it,vi} from "vitest";
import {createOpcoApi} from "./opco-api";
afterEach(()=>vi.useRealTimers());
it.each(["60","Tue, 22 Dec 2026 14:01:00 GMT"])("retains a session-scoped Retry-After %s",async header=>{
 vi.useFakeTimers();vi.setSystemTime(new Date("2026-12-22T14:00:00Z"));
 const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({ok:false,error:{code:"RATE_LIMITED",message:"limited"}}),{status:429,headers:{"Retry-After":header}})).mockResolvedValueOnce(new Response(JSON.stringify({ok:true,data:{accessToken:"synthetic-new-session"}}),{status:200}));
 const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher});await expect(api.getMe("synthetic-session")).rejects.toThrow();expect(api.getPendingWorkRetryAfterMs()).toBe(60000);await vi.advanceTimersByTimeAsync(1000);expect(api.getPendingWorkRetryAfterMs()).toBe(59000);await api.login("synthetic@example.invalid","synthetic-password");expect(api.getPendingWorkRetryAfterMs()).toBe(0);
});
it("ignores an invalid Retry-After",async()=>{const api=createOpcoApi({apiUrl:"https://synthetic.invalid",fetcher:async()=>new Response(JSON.stringify({ok:false,error:{code:"DB_UNAVAILABLE",message:"unavailable"}}),{status:503,headers:{"Retry-After":"invalid"}})});await expect(api.getMe("synthetic-session")).rejects.toThrow();expect(api.getPendingWorkRetryAfterMs()).toBe(0);});
