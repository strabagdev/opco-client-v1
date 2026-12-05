import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from '../test/sqlite-script';
// @ts-expect-error Node types are intentionally absent from the Expo config.
import {spawn} from 'node:child_process';
// @ts-expect-error Node types are intentionally absent from the Expo config.
import {mkdtempSync,rmSync} from 'node:fs';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {getLocalDatabase,__resetLocalDatabaseForTests} from './local-db';
import type {EntityDefinition} from './opco-api';
const sqlite=vi.hoisted(()=>({openDatabaseAsync:vi.fn()}));vi.mock('expo-sqlite',()=>sqlite);
function sqliteFile(path: string) {
  const worker = spawn("python3", ["-u", "-c", `
import sqlite3,json,sys
c=sqlite3.connect(sys.argv[1], isolation_level=None)
c.row_factory=sqlite3.Row
${PYTHON_SQLITE_SCRIPT_EXECUTOR}
for line in sys.stdin:
 try:
  q=json.loads(line); sql=q['sql']; args=q.get('args',[])
  if q['kind']=='exec':
   if sql.strip() in ('BEGIN','COMMIT','ROLLBACK'): c.execute(sql)
   else: exec_sqlite_script(sql)
   result=None
  else:
   cur=c.execute(sql,args)
   result=[dict(r) for r in cur.fetchall()] if q['kind']=='read' else {'changes':cur.rowcount}
  print(json.dumps({'result':result}))
 except Exception as e: print(json.dumps({'error':str(e)}))
c.close()
`, path]);
  const queue: { resolve(value: unknown): void; reject(error: Error): void }[] = [];
  let buffer = "";
  worker.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const end = buffer.indexOf("\n");
      const reply = JSON.parse(buffer.slice(0, end)) as { result: unknown; error?: string };
      buffer = buffer.slice(end + 1);
      const task = queue.shift()!;
      if (reply.error) task.reject(new Error(reply.error));
      else task.resolve(reply.result);
    }
  });
  let closing = false;
  let failure: Error | undefined;
  const onError = (error: Error) => { failure ??= error; };
  // exit alone does not guarantee that stdout has delivered its final replies.
  const closed = new Promise<void>(resolve => {
    worker.on("error", onError);
    worker.once("close", (code: number | null) => {
      worker.removeListener("error", onError);
      closing = true;
      if (code !== 0) failure ??= new Error(`sqlite test worker exit ${code}`);
      if (queue.length) failure ??= new Error("SQLite fixture closed before replying");
      for (const task of queue.splice(0)) task.reject(failure!);
      resolve();
    });
  });
  let stopping: Promise<void> | undefined;
  const query = (kind: string, sql: string, args: unknown[] = []) => new Promise<unknown>((resolve, reject) => {
    if (closing) { reject(failure ?? new Error("SQLite fixture is closing")); return; }
    queue.push({ resolve, reject });
    worker.stdin.write(JSON.stringify({ kind, sql, args }) + "\n");
  });
  return {
    withTransactionAsync: async (task:()=>Promise<void>) => { await query("exec","BEGIN");try{await task();await query("exec","COMMIT");}catch(error){await query("exec","ROLLBACK");throw error;} },
    execAsync: (sql: string) => query("exec", sql),
    getAllAsync: (sql: string, ...args: unknown[]) => query("read", sql, args),
    getFirstAsync: async (sql: string, ...args: unknown[]) => (await query("read", sql, args) as Record<string, unknown>[])[0] ?? null,
    runAsync: (sql: string, ...args: unknown[]) => query("write", sql, args),
    closeAsync: () => {
      stopping ??= closed.then(() => { if (failure) throw failure; });
      if (!closing) { closing = true; worker.stdin.end(); }
      return stopping;
    },
  };
}

const replacementDefinition:EntityDefinition={id:'entity',active:true,icon:null,name:'Inventory',slug:'inventory',fields:[{id:'quantity',key:'quantity',name:'Received',type:'INTEGER',required:true,active:true,config:{integerReplacement:{version:1,sourceFieldId:'previous',source:{id:'previous',key:'previous',name:'Prior received',type:'TEXT'}}}}]};

const scope={ownerKey:'org:user',contractId:'contract',entityTypeId:'entity'};
let directory:string,db:ReturnType<typeof sqliteFile>,store:ReturnType<typeof getLocalDatabase>;
async function open(){__resetLocalDatabaseForTests();db=sqliteFile(directory+'/db.sqlite');sqlite.openDatabaseAsync.mockResolvedValue(db);store=getLocalDatabase();await store.getSelectedContractId();}
beforeEach(async()=>{directory=mkdtempSync('/tmp/opco-integer-resolution-');await open();});
afterEach(async()=>{await db.closeAsync();__resetLocalDatabaseForTests();rmSync(directory,{recursive:true,force:true});});
const state=async()=>({operations:await db.getAllAsync('SELECT * FROM pending_operations ORDER BY id'),records:await db.getAllAsync('SELECT * FROM entity_records ORDER BY local_id'),trace:await db.getAllAsync("SELECT * FROM app_metadata WHERE key LIKE '%integer-replacement-resolution%'")});
async function rejected(){
 await store.upsertEntityDefinition(scope.contractId,scope.entityTypeId,replacementDefinition,new Date().toISOString());
 const record=await store.createLocalRecord({...scope,values:{previous:'500',quantity:60,unrelatedHidden:'keep'}});
 const op=(await store.listPendingOperations(scope.ownerKey))[0];await store.markPendingOperationSyncing(op.id,op);await store.failPendingOperation(op,'FIELD_REPLACEMENT_CONFLICT','Conflict',undefined,409);
 return (await store.getIntegerResolutionSnapshot!({...scope,recordId:record.localId}))!;
}
it('replaces one definitively rejected command atomically, preserves unrelated fields and durable original trace',async()=>{
 const snapshot=await rejected(),old=snapshot.operation;
 const record=await store.resolveIntegerReplacement!({...scope,recordId:snapshot.record.localId,snapshot,definition:replacementDefinition,choices:{quantity:'61'},isActive:()=>true});
 const pending=(await store.listPendingOperations(scope.ownerKey))[0];expect(pending.clientRequestId).not.toBe(old.clientRequestId);expect(pending.localRecordId).toBe(old.localRecordId);expect(pending.payload).toMatchObject({replacementOf:old.clientRequestId,values:{quantity:61,unrelatedHidden:'keep'}});expect(pending.payload.values).not.toHaveProperty('previous');expect(record.values).not.toHaveProperty('previous');
 expect(await store.markPendingOperationSyncing(old.id,old)).toBe(false);expect((await store.listPendingOperations(scope.ownerKey))[0].attempts).toBe(0);
 const trace=(await state()).trace as {value:string}[];expect(trace).toHaveLength(1);expect(JSON.parse(trace[0].value).originalOperation).toEqual(old);
 await store.completePendingOperation(pending,{id:'accepted',displayName:'Synthetic',updatedAt:'2026-12-04T12:00:00.000Z',values:{quantity:61}});
 expect((await state()).operations).toHaveLength(0);expect((await state()).trace).toEqual(trace);
});
it('opening/cancelling and offline reopen leave the original pending byte-for-byte unchanged',async()=>{
 const snapshot=await rejected(),before=await state();await store.getIntegerResolutionSnapshot!({...scope,recordId:snapshot.record.localId});expect(await state()).toEqual(before);
 await db.closeAsync();await open();expect(await state()).toEqual(before);expect((await store.getIntegerResolutionSnapshot!({...scope,recordId:snapshot.record.localId}))!.operation).toEqual(snapshot.operation);
});
it.each(['','1.5','abc','2147483648'])('invalid explicit choice %s never changes the pending',async choice=>{const snapshot=await rejected(),before=await state();await expect(store.resolveIntegerReplacement!({...scope,recordId:snapshot.record.localId,snapshot,definition:replacementDefinition,choices:{quantity:choice},isActive:()=>true})).rejects.toThrow();expect(await state()).toEqual(before);});
it('session retirement and another contract or owner cannot replace a command',async()=>{
 const snapshot=await rejected(),before=await state();
 for(const input of[{...scope,isActive:()=>false},{...scope,ownerKey:'other',isActive:()=>true},{...scope,contractId:'other',isActive:()=>true}])await expect(store.resolveIntegerReplacement!({...input,recordId:snapshot.record.localId,snapshot,definition:replacementDefinition,choices:{quantity:'61'}})).rejects.toThrow();
 expect(await state()).toEqual(before);
});
it('a manual retry after review invalidates the decision rather than racing it',async()=>{
 const snapshot=await rejected();await store.retryFailedRecord({...scope,recordId:snapshot.record.localId});const before=await state();await expect(store.resolveIntegerReplacement!({...scope,recordId:snapshot.record.localId,snapshot,definition:replacementDefinition,choices:{quantity:'61'},isActive:()=>true})).rejects.toThrow('cambió');expect(await state()).toEqual(before);
});
it('uncertain delivery forbids replacing or editing the original CREATE',async()=>{
 const snapshot=await rejected();await store.retryFailedRecord({...scope,recordId:snapshot.record.localId});const op=(await store.listPendingOperations(scope.ownerKey))[0];await store.markPendingOperationSyncing(op.id,op);await store.retryPendingOperation(op,'NETWORK','ACK missing');const uncertain=(await store.getIntegerResolutionSnapshot!({...scope,recordId:snapshot.record.localId}))!,before=await state();
 await expect(store.resolveIntegerReplacement!({...scope,recordId:snapshot.record.localId,snapshot:uncertain,definition:replacementDefinition,choices:{quantity:'61'},isActive:()=>true})).rejects.toThrow('original');
 await expect(store.updateLocalRecord({...scope,recordId:snapshot.record.localId,fields:replacementDefinition.fields,values:{quantity:61}})).rejects.toThrow('original');expect(await state()).toEqual(before);
});
it('replacement UPDATE conflicts get a new immutable key and the current remote version',async()=>{
 await store.upsertRemoteRecords({...scope,records:[{id:'remote',displayName:'Synthetic',updatedAt:'2026-12-04T10:00:00.000Z',values:{previous:'500',quantity:60}}]});
 const record=await store.updateLocalRecord({...scope,recordId:'remote',values:{quantity:61}});const op=(await store.listPendingOperations(scope.ownerKey))[0];await store.markPendingOperationSyncing(op.id,op);
 const originalSent=await store.preparePendingUpdateCommand(op);await store.markPendingOperationConflict(originalSent.operation,{id:'remote',displayName:'Synthetic',updatedAt:'2026-12-04T11:00:00.000Z',values:{quantity:60}},'FIELD_REPLACEMENT_CONFLICT','Review',true);
 const snapshot=(await store.getIntegerResolutionSnapshot!({...scope,recordId:record.localId}))!;expect(snapshot.operation.payload.sentCommand).toEqual(originalSent.command);await store.resolveIntegerReplacement!({...scope,recordId:record.localId,snapshot,definition:replacementDefinition,choices:{quantity:'61'},isActive:()=>true});
 const next=(await store.listPendingOperations(scope.ownerKey))[0];expect(next.clientRequestId).not.toBe(op.clientRequestId);const prepared=await store.preparePendingUpdateCommand(next);expect(prepared.command?.clientRequestId).toBe(next.clientRequestId);expect(prepared.command?.expectedUpdatedAt).toBe('2026-12-04T11:00:00.000Z');expect(prepared.command?.values).toEqual({quantity:61});
});

it('session retirement during the transaction rolls back trace and replacement together',async()=>{const snapshot=await rejected(),before=await state();let checks=0;await expect(store.resolveIntegerReplacement!({...scope,recordId:snapshot.record.localId,snapshot,definition:replacementDefinition,choices:{quantity:'61'},isActive:()=>++checks===1})).rejects.toThrow('contexto');expect(await state()).toEqual(before);});

it('an invalid retired text can be explicitly replaced after a definitive400',async()=>{const record=await store.createLocalRecord({...scope,values:{previous:'invalid',quantity:60}});const op=(await store.listPendingOperations(scope.ownerKey))[0];await store.markPendingOperationSyncing(op.id,op);await store.failPendingOperation(op,'INVALID_FIELD_VALUE','Invalid',undefined,400);const snapshot=(await store.getIntegerResolutionSnapshot!({...scope,recordId:record.localId}))!;await store.resolveIntegerReplacement!({...scope,recordId:record.localId,snapshot,definition:replacementDefinition,choices:{quantity:'61'},isActive:()=>true});expect((await store.listPendingOperations(scope.ownerKey))[0].payload.values).toEqual({quantity:61});});
it('ordinary canonical validation failures remain editable, without removing hidden unrelated values',async()=>{const record=await store.createLocalRecord({...scope,values:{quantity:60,other:'keep'}});const op=(await store.listPendingOperations(scope.ownerKey))[0];await store.markPendingOperationSyncing(op.id,op);await store.failPendingOperation(op,'INVALID_FIELD_VALUE','Invalid',undefined,400);const edited=await store.updateLocalRecord({...scope,recordId:record.localId,fields:replacementDefinition.fields,values:{quantity:61}});expect(edited.values).toEqual({quantity:61,other:'keep'});});

it('a substituted CREATE stays immutable during uncertain delivery even if older metadata omits the bridge',async()=>{const snapshot=await rejected();await store.resolveIntegerReplacement!({...scope,recordId:snapshot.record.localId,snapshot,definition:replacementDefinition,choices:{quantity:'61'},isActive:()=>true});const op=(await store.listPendingOperations(scope.ownerKey))[0];await store.markPendingOperationSyncing(op.id,op);await store.retryPendingOperation(op,'NETWORK','Unknown ACK');const before=await state();await expect(store.updateLocalRecord({...scope,recordId:snapshot.record.localId,fields:[],values:{quantity:62}})).rejects.toThrow('original');expect(await state()).toEqual(before);});
