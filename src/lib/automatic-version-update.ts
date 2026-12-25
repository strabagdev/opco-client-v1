import {sameRelease,type AppRelease,type VersionCheck,VERSION_RELOAD_KEY}from './app-version';
export const AUTOMATIC_RELOAD_KEY='opco.automaticVersionReloadTarget';
/** Policy/orchestration only: the existing C-15 verifier, worker and SQLite fence own installation. */
export function automaticScreenSafe(path:string,blocked:boolean,doc:Document|undefined=typeof document==='undefined'?undefined:document){
 if(blocked||path!=='/'||!doc||doc.visibilityState!=='visible'||doc.location.pathname!=='/')return false;
 const visible=(e:Element)=>e.getClientRects().length>0;
 if([...doc.querySelectorAll('[role="dialog"],[aria-modal="true"],[role="menu"],form,[contenteditable="true"]')].some(visible))return false;
 if(doc.activeElement&&/^(INPUT|TEXTAREA|SELECT)$/.test(doc.activeElement.tagName))return false;
 return ![...doc.querySelectorAll<HTMLInputElement|HTMLTextAreaElement>('input,textarea')].some(e=>visible(e)&&!['button','submit','hidden','checkbox','radio'].includes(e.type)&&e.value.length>0);
}
export type AutomaticUpdateDependencies={executed:AppRelease|null;check:()=>Promise<VersionCheck>;prepare:(r:AppRelease)=>Promise<void>;verify:(r:AppRelease)=>Promise<void>;close:(action:()=>void)=>Promise<void>;reload:()=>void;safe:()=>boolean;online:()=>boolean;visible:()=>boolean;acquire:()=>boolean;release:()=>void;storage:Pick<Storage,'getItem'|'setItem'|'removeItem'>;changed?:()=>void};
export function createAutomaticVersionUpdater(d:AutomaticUpdateDependencies){
 let alive=true,ready:AppRelease|null=null,running=false,timer:ReturnType<typeof setTimeout>|null=null,lastCheck=0,again=false;const now=()=>Date.now();
 const valid=()=>alive&&d.online()&&d.visible();
 const attempted=(r:AppRelease)=>{try{return d.storage.getItem(AUTOMATIC_RELOAD_KEY)===r.bundleSHA256}catch{return true}};
 async function activate(){if(!ready||running||!valid()||!d.safe()||attempted(ready)||!d.acquire())return;running=true;const target=ready;try{
   const current=await d.check();if(!valid()||!d.safe())return;if(current.result!=='verified'||!sameRelease(current.published,target)){ready=null;return}
   await d.verify(target);if(!valid()||!d.safe())return;
   await d.close(()=>{if(!valid()||!d.safe())throw Error('Activation deferred: interactive state changed');if(attempted(target))throw Error('Automatic reload already attempted');d.storage.setItem(AUTOMATIC_RELOAD_KEY,target.bundleSHA256);d.storage.setItem(VERSION_RELOAD_KEY,JSON.stringify(target));ready=null;d.reload()});
 }catch{/* Failed verification/download/reload keeps the current document; manual C-15 stays available. */}finally{running=false;d.release();d.changed?.()}}
 async function check(){if(!valid()||running)return;if(!d.acquire()){again=true;return}running=true;lastCheck=now();try{const result=await d.check();if(!valid()||result.result!=='verified'||!result.published)return;const target=result.published;
   if(sameRelease(d.executed,target)){try{d.storage.removeItem(AUTOMATIC_RELOAD_KEY)}catch{}ready=null;return}if(attempted(target))return;
   await d.prepare(target);if(!valid())return;const final=await d.check();if(final.result==='verified'&&sameRelease(final.published,target))ready=target;
 }catch{/* no business error, no sync retry/backoff, no outbox */}finally{running=false;d.release();d.changed?.();if(alive)void activate();if(again){again=false;request(false)}}}
 function request(force=false){if(!valid())return;if(timer)clearTimeout(timer);if(!force&&now()-lastCheck<60000){void activate();return}timer=setTimeout(()=>{timer=null;void check()},1000)}
 return {request,reevaluate:()=>{if(alive)void activate()},dispose:()=>{alive=false;if(timer)clearTimeout(timer);ready=null},pending:()=>ready};
}
