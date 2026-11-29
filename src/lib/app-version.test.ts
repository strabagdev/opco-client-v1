import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkPublishedRelease, executingRelease, parseRelease, releaseFromHTML, sameRelease, versionDiagnostic, versionStatus, verifyReloadDocument, type AppRelease } from './app-version';
const a:AppRelease={schema:1,version:'2026.11.28.1',commit:'a'.repeat(40),bundle:'/_expo/static/js/web/entry-'+ 'a'.repeat(32)+'.js',bundleSHA256:'a'.repeat(64)};
const b={...a,version:'2026.11.28.2',commit:'b'.repeat(40)};
const html=(r:AppRelease)=>`<html><head><meta name="opco-release" content="${JSON.stringify(r).replaceAll('"','&quot;')}"/></head></html>`;
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
describe('C-15 exact document and publication identity',()=>{
 it('identifies an old document as unknown instead of borrowing worker/publication metadata',()=>{
  vi.stubGlobal('document',{scripts:[{src:'https://synthetic'+a.bundle}],querySelector:()=>null});expect(executingRelease()).toBeNull();
 });
 it('accepts only metadata tied to this executing entry and strips unknown fields',()=>{
  vi.stubGlobal('document',{scripts:[{src:'https://synthetic'+a.bundle}],querySelector:()=>({getAttribute:()=>JSON.stringify({...a,token:'not exported'})})});expect(executingRelease()).toEqual(a);
  vi.stubGlobal('document',{scripts:[{src:'https://synthetic'+a.bundle.replaceAll('a','b')}],querySelector:()=>({getAttribute:()=>JSON.stringify(a)})});expect(executingRelease()).toBeNull();expect(parseRelease({...a,token:'private'})).toEqual(a);
 });
 it('distinguishes exact, newer, older rollback and same label with different content',()=>{
  const c=(published:AppRelease)=>({at:'now',result:'verified' as const,published});expect(versionStatus(a,c(a),true)).toBe('Versión actualizada');expect(versionStatus(a,c(b),true)).toBe('Actualización disponible');expect(versionStatus(b,c(a),true)).toContain('anterior');expect(versionStatus(a,c({...a,commit:b.commit}),true)).toBe('Versión diferente disponible');expect(versionStatus(null,c(a),true)).toBe('Versión diferente disponible');expect(versionStatus(a,c(a),false)).toContain('No se pudo');expect(versionStatus(a,{...c(a),invalidated:true},true)).toContain('No se pudo');
 });
 it('rejects malformed dates and identities',()=>{expect(parseRelease({...a,version:'2026.02.30.1'})).toBeNull();expect(parseRelease({...a,bundle:'/evil.js'})).toBeNull();expect(parseRelease({...a,commit:'main'})).toBeNull();expect(releaseFromHTML(html(a))).toEqual(a);});
 it('checks fresh metadata plus matching fresh index; never uses a saved snapshot on failure',async()=>{
  const fetcher=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(b),{headers:{'content-type':'application/json'}})).mockResolvedValueOnce(new Response(html(b)));
  expect((await checkPublishedRelease(fetcher)).published).toEqual(b);expect(fetcher).toHaveBeenCalledTimes(2);expect(fetcher.mock.calls[0][0]).toMatch(/version.json\?check=/);expect(fetcher.mock.calls[0][1]).toMatchObject({cache:'no-store',credentials:'omit',redirect:'error'});
  const mismatch=vi.fn().mockResolvedValueOnce(new Response(JSON.stringify(b),{headers:{'content-type':'application/json'}})).mockResolvedValueOnce(new Response(html(a)));expect((await checkPublishedRelease(mismatch)).result).toBe('unavailable');
  expect((await checkPublishedRelease(vi.fn().mockRejectedValue(Error('network')))).published).toBeNull();
 });
 it('makes offline/absent metadata unavailable without inventing a release',async()=>{
  vi.stubGlobal('navigator',{onLine:false});const fetcher=vi.fn();expect((await checkPublishedRelease(fetcher)).result).toBe('unavailable');expect(fetcher).not.toHaveBeenCalled();vi.stubGlobal('navigator',{onLine:true});expect((await checkPublishedRelease(vi.fn().mockResolvedValue(new Response('<html/>')))).result).toBe('unavailable');
 });
 it('copies only technical public version information',()=>{const copy=versionDiagnostic(a,'entry-a.js',{at:'now',result:'verified',published:b},{active:null,waiting:null,installing:null});expect(copy).toContain(a.version);expect(copy).toContain(b.commit);for(const word of ['token','owner','contract','password'])expect(copy).not.toContain(word);expect(sameRelease(a,{...a,bundleSHA256:b.commit})).toBe(false);});
});

it('verifies the actual reload route and refuses an old or mismatched HTML before closing SQLite',async()=>{
 const wrong=vi.fn().mockResolvedValue(new Response(html(a)));await expect(verifyReloadDocument(b,'/view/synthetic',wrong)).rejects.toThrow('No se recargó');
 const exact=vi.fn().mockResolvedValue(new Response(html(b)));await verifyReloadDocument(b,'/view/synthetic',exact);expect(exact.mock.calls[0][0]).toMatch(/^\/view\/synthetic\?release-route-check=/);expect(exact.mock.calls[0][1].cache).toBe('no-store');
});
