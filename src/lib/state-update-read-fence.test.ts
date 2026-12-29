import {expect,it} from 'vitest';
import {beginStateUpdateRead,invalidateStateUpdateReads,bindStateUpdateRead,stateUpdateReadFence} from './state-update-read-fence';
it('fences the changed day and aggregate only, allowing unrelated background days/contracts to progress',()=>{
 const a=beginStateUpdateRead('fence-contract','view','2026-12-28'),b=beginStateUpdateRead('fence-contract','view','2026-12-27'),c=beginStateUpdateRead('other-contract','view','2026-12-28');
 invalidateStateUpdateReads('fence-contract','view','2026-12-28');
 expect(a.isCurrent()).toBe(false);expect(b.isCurrent()).toBe(true);expect(c.isCurrent()).toBe(true);
});
it('binds and carries only private in-memory proof, with no new wire or persisted members',()=>{
 const response=Object.freeze({items:[]}),f=beginStateUpdateRead('contract','view');
 expect(bindStateUpdateRead(response,f)).toBe(response);expect(Object.keys(response)).toEqual(['items']);expect(JSON.stringify(response)).toBe('{"items":[]}');
 expect(stateUpdateReadFence({...response})).toBeUndefined();
 const copy=bindStateUpdateRead({...response},stateUpdateReadFence(response));invalidateStateUpdateReads('contract','view');expect(stateUpdateReadFence(copy)?.isCurrent()).toBe(false);
});
