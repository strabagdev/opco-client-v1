import { preparePublishedShell, type AppRelease } from './app-version';
import { afterEach, describe, expect, it, vi } from 'vitest';
const deps=vi.hoisted(()=>({register:vi.fn(),status:vi.fn()}));
vi.mock('./pwa',()=>({registerOfflineAppShell:deps.register,requestShellStatus:deps.status,getExecutingWebBundleName:()=>null}));
const target:AppRelease={schema:1,version:'2026.11.28.1',commit:'a'.repeat(40),bundle:'/_expo/static/js/web/entry-'+ 'a'.repeat(32)+'.js',bundleSHA256:'a'.repeat(64)};
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();deps.register.mockReset();deps.status.mockReset();});
function fixture(){
 const service=new EventTarget(),old=new EventTarget(),r=Object.assign(new EventTarget(),{active:old as any,installing:null as any,waiting:null as any,update:vi.fn(async()=>{})});
 vi.stubGlobal('navigator',{serviceWorker:service});deps.register.mockResolvedValue(r);deps.status.mockImplementation(async(w)=>w===old?{release:null,shellReady:true}:{release:target,shellReady:true,clientCount:1});return{r,service,old};
}
describe('C15 bounded explicit update',()=>{
 it('keeps current document usable after a failed download, without any reload',async()=>{const{r}=fixture();r.update.mockRejectedValue(Error('download'));await expect(preparePublishedShell(target)).rejects.toThrow('página actual se conserva');});
 it('does not reload or certify a different shell and cleans listeners at its bounded deadline',async()=>{vi.useFakeTimers();const{r,service}=fixture();const remove=vi.spyOn(service,'removeEventListener');const p=preparePublishedShell(target);const assertion=expect(p).rejects.toThrow('No se completó');await vi.advanceTimersByTimeAsync(20000);await assertion;expect(remove).toHaveBeenCalledWith('controllerchange',expect.any(Function));expect(r.update).toHaveBeenCalledOnce();});
 it('activates only the verified waiting release and verifies its exact executable bytes',async()=>{
  const{r,service}=fixture(),bytes=new TextEncoder().encode('exact fixture code'),digest=await crypto.subtle.digest('SHA-256',bytes);target.bundleSHA256=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
  const waiting=Object.assign(new EventTarget(),{postMessage:vi.fn(()=>{r.active=waiting;r.waiting=null;service.dispatchEvent(new Event('controllerchange'));})});r.waiting=waiting;
  vi.stubGlobal('fetch',vi.fn(async()=>new Response(bytes)));await preparePublishedShell(target);expect(waiting.postMessage).toHaveBeenCalledWith({type:'OPCO_ACTIVATE_RELEASE',bundleSHA256:target.bundleSHA256});
 });
 it('refuses reload with several tabs rather than inventing multi-tab SQLite support',async()=>{const{r}=fixture();r.active=new EventTarget();deps.status.mockResolvedValue({release:target,shellReady:true,clientCount:2});await expect(preparePublishedShell(target)).rejects.toThrow('otras pestañas');});
 it('rejects downloaded content inconsistent with the publication',async()=>{const{r}=fixture();r.active=new EventTarget();vi.stubGlobal('fetch',vi.fn(async()=>new Response('wrong bytes')));await expect(preparePublishedShell(target)).rejects.toThrow('no coincide');});
});
