// Isolated test process: real production store/engine, real SQLite, synthetic HTTP API.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const Module = require('node:module');
const { spawn } = require('node:child_process');
const ts = require('typescript');

const [databasePath, apiUrl, cachePath] = process.argv.slice(2);
let database;
function sqliteFile() {
  const { PYTHON_SQLITE_SCRIPT_EXECUTOR } = require('./sqlite-script.ts');
  const worker = spawn('python3', ['-u', '-c', [
    'import sqlite3,json,sys',
    'c=sqlite3.connect(sys.argv[1], isolation_level=None)',
    'c.row_factory=sqlite3.Row',
    PYTHON_SQLITE_SCRIPT_EXECUTOR,
    'for line in sys.stdin:',
    ' try:',
    '  q=json.loads(line); sql=q["sql"]; args=q.get("args",[])',
    '  if q["kind"]=="exec":',
    '   if sql.strip() in ("BEGIN","COMMIT","ROLLBACK"): c.execute(sql)',
    '   else: exec_sqlite_script(sql)',
    '   result=None',
    '  else:',
    '   cur=c.execute(sql,args)',
    '   result=[dict(r) for r in cur.fetchall()] if q["kind"]=="read" else {"changes":cur.rowcount}',
    '  print(json.dumps({"result":result}))',
    ' except Exception as e: print(json.dumps({"error":str(e)}))',
    'c.close()',
  ].join('\n'), databasePath]);
  let buffer = '';
  const queue = [];
  worker.stdout.on('data', chunk => {
    buffer += chunk;
    while (buffer.includes('\n')) {
      const end = buffer.indexOf('\n');
      const reply = JSON.parse(buffer.slice(0, end));
      buffer = buffer.slice(end + 1);
      const task = queue.shift();
      if (reply.error) task.reject(new Error(reply.error));
      else task.resolve(reply.result);
    }
  });
  worker.stderr.pipe(process.stderr);
  const query = (kind, sql, args = []) => new Promise((resolve, reject) => {
    queue.push({ resolve, reject });
    worker.stdin.write(JSON.stringify({ kind, sql, args }) + '\n');
  });
  return {
    execAsync: sql => query('exec', sql),
    getAllAsync: (sql, ...args) => query('read', sql, args),
    getFirstAsync: async (sql, ...args) => (await query('read', sql, args))[0] ?? null,
    runAsync: async (sql, ...args) => {
      const result = await query('write', sql, args);
      return result;
    },
    withTransactionAsync: async task => {
      await query('exec', 'BEGIN');
      try { await task(); await query('exec', 'COMMIT'); }
      catch (error) { await query('exec', 'ROLLBACK'); throw error; }
    },
    closeAsync: () => new Promise(resolve => { worker.once('exit', resolve); worker.stdin.end(); }),
  };
}

// Only the platform binding is adapted; SQL, migrations, commands and sync are unchanged.
const originalLoad = Module._load;
Module._load = function(request, parent, isMain) {
  if (request === 'expo-sqlite') return { openDatabaseAsync: async () => (database ??= sqliteFile()) };
  return originalLoad.call(this, request, parent, isMain);
};
require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const hash = crypto.createHash('sha256').update(source).digest('hex');
  const cached = path.join(cachePath, hash + '.cjs');
  let output;
  if (fs.existsSync(cached)) output = fs.readFileSync(cached, 'utf8');
  else {
    output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true } }).outputText;
    fs.writeFileSync(cached, output);
  }
  module._compile(output, filename);
};

const runtimeRoot=process.env.OPCO_COMPAT_RUNTIME_ROOT || path.resolve(path.dirname(require.resolve('./version-compatibility-process.cjs')),'..');
const runtimeRequire=relative=>require(require('node:path').join(runtimeRoot,relative));
const { closeLocalDatabase, getLocalDatabase } = runtimeRequire('lib/local-db.ts');
const { createOpcoApi } = runtimeRequire('lib/opco-api.ts');
const { syncPendingRecordsOnce } = runtimeRequire('sync/records-sync.ts');
const store = getLocalDatabase();
const scope = { ownerKey: 'c01:owner_a', contractId: 'c01_contract', entityTypeId: 'c01_entity' };
const base=new URL(apiUrl);if(base.hostname!=='127.0.0.1'||!['25433','25434'].includes(base.port))throw Error('ISOLATED_COMPATIBILITY_HTTP_REQUIRED');
const api = createOpcoApi({ apiUrl, platformOS: 'web' });
const {syncPendingStateUpdatesOnce}=runtimeRequire('sync/state-update-sync.ts');

async function snapshot(ownerKey = scope.ownerKey) {
  await store.getSelectedContractId();
  const integrity=await database.getFirstAsync("PRAGMA integrity_check");if(integrity.integrity_check!=="ok")throw Error("SQLITE_INTEGRITY_FAILURE");
  return {
    count: await store.countPendingOperations(ownerKey),
    selected: await store.listPendingOperations(ownerKey),
    stateSelected: await store.listPendingStateUpdateOperations(ownerKey),
    operations: await database.getAllAsync('SELECT * FROM pending_operations WHERE owner_key = ? ORDER BY id', ownerKey),
    records: await database.getAllAsync('SELECT * FROM entity_records WHERE owner_key = ? ORDER BY local_id', ownerKey),
  };
}

process.on('message',async({id,method,input={}})=>{
 try{
  let value;
  if(method==='close'){await closeLocalDatabase();process.send({id,value:true},()=>process.disconnect());return;}
  if(method==='login')value=await api.login(input.email,input.password);
  else if(method==='create')value=await store.createLocalRecord({...scope,localId:input.id,clientRequestId:input.id,values:{codigo:input.id,ubicacion:input.value??'A'}});
  else if(method==='edit')value=await store.updateLocalRecord({...scope,recordId:input.id,values:{ubicacion:input.value}});
  else if(method==='sync'){
   const transport=input.lose?{...api,createEntityRecord:async(...args)=>{await api.createEntityRecord(...args);throw new (runtimeRequire('lib/opco-api.ts').OpcoNetworkError)('Synthetic response lost after commit');}}:api;
   value=await syncPendingRecordsOnce({api:transport,store,ownerKey:scope.ownerKey,token:input.token});
  }
  else if(method==='resolve')value=await store.resolveRecordConflictWithLocal({...scope,recordId:input.id,api,token:input.token});
  else if(method==='age'){
   await store.getSelectedContractId();const date='2026-12-12T00:00:00.000Z';
   await database.runAsync('UPDATE pending_operations SET created_at=?,updated_at=? WHERE owner_key=?',date,date,scope.ownerKey);
   await database.runAsync('UPDATE entity_records SET cached_at=? WHERE owner_key=?',date,scope.ownerKey);value=await snapshot();
  }
  else if(method==='read')value=await snapshot();
  else if(method==='cache')value=await store.upsertRemoteRecords({...scope,records:[input.record]});
  else if(method==='refresh')value=await runtimeRequire('lib/offline-records.ts').refreshEntityRecordsCache({...scope,api,store,token:input.token,pageSize:2});
  else if(method==='prepare'){
   const {views}=await api.getAppViews(input.token,scope.contractId);
   value=await runtimeRequire('lib/app-view-prewarm.ts').prewarmAssignedAppViews({api,store,token:input.token,ownerKey:scope.ownerKey,contractId:scope.contractId,appViews:views,prepareAppViewIds:[input.view]});
  }
  else if(method==='workflowSave')value=await store.saveStateUpdateLocally({...input,ownerKey:scope.ownerKey,contractId:scope.contractId});
  else if(method==='workflowSync'){
   const transport=input.lose?{...api,saveStateUpdateWorkflow:async(...args)=>{await api.saveStateUpdateWorkflow(...args);throw new (runtimeRequire('lib/opco-api.ts').OpcoNetworkError)('Synthetic workflow response lost after commit');}}:api;
   value=await syncPendingStateUpdatesOnce({api:transport,store,ownerKey:scope.ownerKey,token:input.token});
  }
  else throw Error('Unknown compatibility command');
  process.send({id,value});
 }catch(error){process.send({id,error:error.stack??String(error)});}
});
process.send({ready:true});
