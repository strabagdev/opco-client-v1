// @ts-expect-error Node types are intentionally absent from the Expo application config.
import {mkdtempSync,rmSync} from "node:fs";
import {afterEach,expect,it} from "vitest";
import {fileDatabase} from "../test/session-sqlite-fixture";
import {createSQLiteWorkQueue} from "./sqlite-work-queue";
const opened:{db:ReturnType<typeof fileDatabase>;directory:string}[]=[];
const deferred=()=>{let resolve!:()=>void;const promise=new Promise<void>(yes=>{resolve=yes;});return{promise,resolve};};
afterEach(async()=>{for(const {db,directory}of opened.splice(0)){await db.closeAsync();rmSync(directory,{recursive:true,force:true});}});
it("real SQLite keeps active snapshot atomic while a queued capture overtakes a secondary read",async()=>{
 const directory=mkdtempSync('/tmp/opco-lf-queue-'),db=fileDatabase(directory+'/cache.sqlite');opened.push({db,directory});const q=createSQLiteWorkQueue(async()=>{}),active=deferred(),release=deferred();
 await db.execAsync('CREATE TABLE snapshots(id TEXT PRIMARY KEY,value TEXT);CREATE TABLE intentions(id TEXT PRIMARY KEY);CREATE TABLE pending_operations(id TEXT PRIMARY KEY);');
 const snapshot=q.schedule(()=>db.withTransactionAsync(async()=>{await db.runAsync('INSERT INTO snapshots VALUES (?,?)','one','revision1');active.resolve();await release.promise;await db.runAsync('INSERT INTO snapshots VALUES (?,?)','two','revision1');}),'background');await active.promise;
 const observer=q.schedule(async()=>({snapshots:await db.getAllAsync('SELECT * FROM snapshots ORDER BY id'),intentions:await db.getAllAsync('SELECT * FROM intentions'),outbox:await db.getAllAsync('SELECT * FROM pending_operations')}),'background');
 const capture=q.schedule(()=>db.withTransactionAsync(async()=>{await db.runAsync('INSERT INTO intentions VALUES (?)','own-command');await db.runAsync('INSERT INTO pending_operations VALUES (?)','own-command');}),'interactive');release.resolve();await Promise.all([snapshot.result,capture.result]);const visible=await observer.result;
 expect(visible.snapshots).toEqual([{id:'one',value:'revision1'},{id:'two',value:'revision1'}]);expect(visible.intentions).toEqual([{id:'own-command'}]);expect(visible.outbox).toEqual([{id:'own-command'}]);expect(await db.getFirstAsync('PRAGMA integrity_check')).toEqual({integrity_check:'ok'});
});
it("real SQLite rolls back an entire failed capture and continues background progress",async()=>{
 const directory=mkdtempSync('/tmp/opco-lf-rollback-'),db=fileDatabase(directory+'/cache.sqlite');opened.push({db,directory});const q=createSQLiteWorkQueue(async()=>{});await db.execAsync('CREATE TABLE intentions(id TEXT PRIMARY KEY);CREATE TABLE pending_operations(id TEXT PRIMARY KEY);');
 const capture=q.schedule(()=>db.withTransactionAsync(async()=>{await db.runAsync('INSERT INTO intentions VALUES (?)','own-command');throw Error('synthetic outbox failure');}),'interactive');const failure=expect(capture.result).rejects.toThrow('synthetic outbox failure');const secondary=q.schedule(async()=>({rows:await db.getAllAsync('SELECT * FROM intentions'),pending:await db.getAllAsync('SELECT * FROM pending_operations')}),'background');await failure;expect(await secondary.result).toEqual({rows:[],pending:[]});
});
