import { Buffer } from 'node:buffer';
import { describe,it,expect } from 'vitest';import { createContext, runInContext } from 'node:vm';import { webcrypto } from 'node:crypto';import { serviceWorkerSource } from './generate-service-worker.mjs';
describe('C15 executable integrity before worker activation',()=>{
 it('rejects corrupt HTTP200 bytes before skipWaiting or cleanup of the usable old shell',async()=>{
  const events={},calls=[],cache={addAll:async()=>calls.push('download'),match:async()=>new Response('wrong HTTP200 body')};
  const context=createContext({crypto:webcrypto,caches:{open:async()=>cache},self:{addEventListener:(n,f)=>events[n]=f,skipWaiting:()=>calls.push('skip'),clients:{}},URL,Request,Response});
  runInContext(serviceWorkerSource({buildHash:'new',precacheUrls:['/entry.js'],release:{bundle:'/entry.js',bundleSHA256:'a'.repeat(64)}}),context);let install;events.install({waitUntil:p=>install=p});await expect(install).rejects.toThrow('executable mismatch');expect(calls).toEqual(['download']);
 });
 it('activates only after exact cached bytes were verified',async()=>{
  const bytes=new TextEncoder().encode('exact synthetic executable'),digest=Buffer.from(await webcrypto.subtle.digest('SHA-256',bytes)).toString('hex'),events={},calls=[],cache={addAll:async()=>calls.push('download'),match:async()=>new Response(bytes)};
  const context=createContext({crypto:webcrypto,caches:{open:async()=>cache},self:{addEventListener:(n,f)=>events[n]=f,skipWaiting:()=>calls.push('skip'),clients:{}},URL,Request,Response});runInContext(serviceWorkerSource({buildHash:'new',precacheUrls:['/entry.js'],release:{bundle:'/entry.js',bundleSHA256:digest}}),context);let install;events.install({waitUntil:p=>install=p});await install;expect(calls).toEqual(['download','skip']);
 });
});
