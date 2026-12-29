import {describe,expect,it} from 'vitest';
import {hasCompatibleLocalWorkflow,type CachedAppViewDefinition} from './app-view-definitions-cache';
import type {AppView} from './opco-api';
const view={id:'v',type:'WORKFLOW',config:{workflowKey:'attendance',targetEntityTypeId:'target',sourceEntityTypeId:'people',repetitionPolicy:'MULTIPLE_WITH_WARNING'}} as AppView;
const cached={ownerKey:'owner',contractId:'contract',appViewId:'v',status:'ready',definition:{kind:'state-update',appView:view}} as CachedAppViewDefinition;
const input={cached,ownerKey:'owner',contractId:'contract',appView:view};
describe('compatible local interaction preparation',()=>{
 it('accepts prepared compatible scope without inferring remote freshness',()=>expect(hasCompatibleLocalWorkflow(input)).toBe(true));
 it.each(['ownerKey','contractId','appViewId'] as const)('rejects foreign %s',field=>expect(hasCompatibleLocalWorkflow({...input,cached:{...cached,[field]:'other'}})).toBe(false));
 it('rejects missing/partial content and changed policies or target fields',()=>{
  expect(hasCompatibleLocalWorkflow({...input,cached:null})).toBe(false);
  expect(hasCompatibleLocalWorkflow({...input,cached:{...cached,status:'partial'}})).toBe(false);
  expect(hasCompatibleLocalWorkflow({...input,appView:{...view,config:{...view.config,repetitionPolicy:'MULTIPLE'}} as AppView})).toBe(false);
 });
});
