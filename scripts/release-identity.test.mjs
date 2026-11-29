import { describe,it,expect } from 'vitest';
import { mkdtemp, mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';import { join } from 'node:path';import { createHash } from 'node:crypto';
import { writePublicationMetadata } from './release-identity.mjs';
import { serviceWorkerSource } from './generate-service-worker.mjs';
describe('C15 immutable build publication',()=>{
 it('binds one metadata identity to exact executable bytes, preserves it on a repeated build',async()=>{
  const root=await mkdtemp(join(tmpdir(),'c15-release-')),entry='/_expo/static/js/web/entry-'+ 'a'.repeat(32)+'.js';await mkdir(join(root,'dist/_expo/static/js/web'),{recursive:true});await writeFile(join(root,'dist',entry),'synthetic exact bytes');await writeFile(join(root,'dist/index.html'),`<head></head><script src="${entry}"></script>`);
  const id={schema:1,version:'2026.11.28.1',commit:'a'.repeat(40)},first=await writePublicationMetadata(root,id),second=await writePublicationMetadata(root,id);expect(second).toEqual(first);expect(first.bundleSHA256).toBe(createHash('sha256').update('synthetic exact bytes').digest('hex'));expect(JSON.parse(await readFile(join(root,'dist/version.json'),'utf8'))).toEqual(first);expect((await readFile(join(root,'dist/index.html'),'utf8')).match(/name="opco-release"/g)).toHaveLength(1);
 });
 it('keeps version lookup network-only and exposes worker identity without navigating clients',()=>{
  const source=serviceWorkerSource({buildHash:'x',precacheUrls:['/','/index.html'],release:{version:'synthetic'}});expect(source).toContain('url.pathname === "/version.json"');expect(source).toContain('cache: "no-store"');expect(source).toContain('release: RELEASE');expect(source).not.toContain('client.navigate');expect(source).toContain('OPCO_ACTIVATE_RELEASE');expect(source).toContain('self.skipWaiting()');
 });
});
