// Synthetic, opt-in integration. Never accepts a production database or HTTP origin.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { fork } = require('node:child_process');
const { randomUUID, createHash } = require('node:crypto');
const core = process.env.OPCO_COMPAT_CORE;
const oldClient = process.env.OPCO_COMPAT_PREVIOUS_CLIENT;
const database = new URL(process.env.DATABASE_URL || '');
if (!core || !oldClient || database.hostname !== '127.0.0.1' || database.port !== '25432' || database.username !== 'repetition_owner' || database.pathname !== '/repetition_test' || database.searchParams.get('schema') !== 'compatibility_matrix') throw Error('ISOLATED_COMPATIBILITY_DATABASE_REQUIRED');
const { PrismaClient } = require(path.join(core, 'node_modules/@prisma/client'));
const bcrypt = require(path.join(core, 'node_modules/bcrypt'));
const p = new PrismaClient();
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'opco-version-matrix-'));
const currentClient = path.dirname(path.dirname(require.resolve('./verify-version-compatibility.cjs')));
const credentials = { email: randomUUID() + '@example.invalid', password: randomUUID() };
const results = [], workers = new Set();
let sequence = 0, seeded = false;
const contractId = 'c01_contract', entityTypeId = 'c01_entity';
async function boot(client, coreVersion, file) {
  const cache = path.join(directory, 'compiled'); fs.mkdirSync(cache, { recursive: true });
  const processChild = fork(path.join(currentClient, 'src/test/version-compatibility-process.cjs'), [file, 'http://127.0.0.1:' + (coreVersion === 'new' ? 25433 : 25434), cache], { env: { ...process.env, OPCO_COMPAT_RUNTIME_ROOT: path.join(client === 'new' ? currentClient : oldClient, 'src') }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
  workers.add(processChild);
  await new Promise((resolve, reject) => { processChild.on('message', m => { if (m.ready) resolve(); }); processChild.once('error', reject); processChild.once('exit', code => reject(Error('Compatibility worker exited ' + code))); });
  return {
    async call(method, input = {}) { const id = ++sequence; return new Promise((resolve, reject) => { const onExit = () => { cleanup(); reject(Error('Worker exited during ' + method)); }; const onMessage = m => { if (m.id === id) { cleanup(); if(m.error)reject(Error(m.error));else resolve(m.value); } }; const cleanup = () => { processChild.off('exit', onExit); processChild.off('message', onMessage); }; processChild.on('message', onMessage); processChild.once('exit', onExit); processChild.send({ id, method, input }); }); },
    async close() { const closed = new Promise(resolve => processChild.once('exit', resolve)); await this.call('close'); await closed; workers.delete(processChild); },
  };
}
async function remote(id) { return p.entityRecord.findFirstOrThrow({ where: { entityTypeId, values: { some: { entityFieldId: 'release_codigo', textValue: id } } }, include: { values: true } }); }
async function mutate(id, value) {
  const r = await remote(id);
  await p.entityRecord.update({ where: { id: r.id }, data: { displayName: r.displayName + ' changed', values: { update: { where: { entityRecordId_entityFieldId: { entityRecordId: r.id, entityFieldId: 'release_ubicacion' } }, data: { textValue: value } } } } });
}
function local(snapshot, id) { return snapshot.records.find(r => r.local_id === id); }
function hash(value) { return createHash('sha256').update(JSON.stringify(value)).digest('hex'); }
async function check(id, worker, status, value, remoteValue) {
  const s = await worker.call('read'), row = local(s, id); assert.equal(row.sync_status, status); assert.equal(JSON.parse(row.values_json).ubicacion, value);
  const rows = await p.entityRecord.findMany({ where: { entityTypeId, values: { some: { entityFieldId: 'release_codigo', textValue: id } } }, include: { values: true } }); assert.equal(rows.length, 1, 'Exactly one CREATE'); assert.equal(rows[0].values.find(v => v.entityFieldId === 'release_ubicacion').textValue, remoteValue);
  if (status === 'conflict') { assert.equal(s.operations.filter(o => o.local_record_id === id).length, 1); if(row.sync_error_code==='CREATE_BASE_UNAVAILABLE')assert.equal(row.remote_updated_at, null);else assert.ok(row.remote_updated_at); }
  results.push({ id, status, local: value, remote: remoteValue, rows: rows.length });
}
async function recordCase(client, server, mode) {
  const id = 'matrix-' + client + '-' + server + '-' + mode, file = path.join(directory, id + '.sqlite'); let w = await boot(client, server, file);
  const { accessToken: token } = await w.call('login', credentials); assert.ok(token);
  await w.call('create', { id });
  if (mode === 'offline-edit') await w.call('edit', { id, value: 'B' });
  await w.call('sync', { token, lose: ['lost','lost-no-edit','concurrent'].includes(mode) });
  if (mode === 'lost' || mode === 'concurrent') await w.call('edit', { id, value: 'B' });
  if (mode === 'concurrent') await mutate(id, 'C');
  await w.close(); w = await boot(client, server, file); // same SQLite, cold open
  await w.call('sync', { token }); await w.call('sync', { token });
  const ambiguous = server === 'old' && client === 'new' && ['lost', 'concurrent'].includes(mode);
  const modernConflict=server==='new'&&mode==='concurrent';
  await check(id, w, ambiguous||modernConflict ? 'conflict' : 'synced', ['lost', 'concurrent', 'offline-edit'].includes(mode) ? 'B' : 'A', modernConflict?'C':ambiguous ? mode === 'concurrent' ? 'C' : 'A' : ['lost', 'concurrent', 'offline-edit'].includes(mode) ? 'B' : 'A');
  // Old/old concurrent success is a known unsafe overwrite, not an S01 guarantee.
  if (client === 'old' && server === 'old' && mode === 'concurrent') results.at(-1).baselineUnsafeOverwrite = true;
  if (ambiguous||modernConflict) { await w.call('resolve', { id, token }); await w.call('sync', { token }); await check(id, w, 'synced', 'B', 'B'); }
  await w.close();
}
async function transition(label, fromClient, fromCore, toClient, toCore, edit, loss, concurrent = false, longOffline = false) {
  const id = 'transition-' + label, file = path.join(directory, id + '.sqlite'); let w = await boot(fromClient, fromCore, file); const { accessToken: token } = await w.call('login', credentials);
  await w.call('create', { id });
  if (loss) await w.call('sync', { token, lose: true });
  const originalVersion=loss?(await remote(id)).updatedAt.toISOString():null;
  if (edit) await w.call('edit', { id, value: 'B' });
  if (concurrent) await mutate(id, 'C');
  if(longOffline){await w.call('age');await p.apiIdempotencyKey.updateMany({where:{contractId,clientRequestId:id},data:{createdAt:new Date('2026-12-12T00:00:00.000Z')}});}
  const before = await w.call('read'); await w.close();
  // No wall clock/SQL timestamp rewriting: days offline are represented by persisted unopened work.
  w = await boot(toClient, toCore, file); const after = await w.call('read'); assert.equal(hash(before.operations), hash(after.operations)); assert.equal(hash(before.records), hash(after.records));
  await w.call('sync', { token }); await w.call('sync', { token });
  const ambiguous = toClient === 'new' && edit && loss && (fromCore === 'old' || toCore === 'old');
  const modernConflict = toCore === 'new' && fromCore === 'new' && concurrent;
  if (modernConflict) {
    const row = local(await w.call('read'), id); assert.equal(row.sync_status, 'conflict');assert.equal(row.remote_updated_at,originalVersion); assert.equal(JSON.parse(row.values_json).ubicacion, 'B'); assert.equal((await remote(id)).values.find(v => v.entityFieldId === 'release_ubicacion').textValue, 'C'); results.push({ id, status: 'conflict', originalBaseRetained: true });
  } else await check(id, w, ambiguous ? 'conflict' : 'synced', edit ? 'B' : 'A', ambiguous ? concurrent ? 'C' : 'A' : edit ? 'B' : 'A');
  if (longOffline) results.at(-1).offlineSimulation = '7-day synthetic storage age and cold reopen; not elapsed wall-clock days';
  await w.close();
  if (ambiguous) { w = await boot('old', 'new', file); const row = local(await w.call('read'), id); assert.equal(row.sync_status, 'conflict'); assert.equal(row.remote_updated_at, null); const beforeCount = await p.entityRecord.count({ where: { entityTypeId } }); await w.call('sync', { token }); assert.equal(await p.entityRecord.count({ where: { entityTypeId } }), beforeCount); await w.close(); results.push({ id: id + '-client-rollback', status: 'conflict', preserved: true }); w = await boot('new', 'new', file); await w.call('resolve', { id, token }); await w.call('sync', { token }); await check(id, w, 'synced', 'B', 'B'); await w.close(); }
}
async function seed() {
  const [target]=await p.$queryRaw`SELECT current_database() db,current_user AS role,current_schema() AS schema,inet_server_port() AS port,host(inet_server_addr()) AS address`;assert.deepEqual(target,{db:'repetition_test',role:'repetition_owner',schema:'compatibility_matrix',port:25432,address:'127.0.0.1'});
  assert.equal(await p.organization.count(), 0, 'Dedicated empty compatibility schema required');
  await p.organization.create({ data: { id: 'c01', name: 'Synthetic version compatibility', slug: 'synthetic-version-compatibility' } });seeded=true;
  await p.user.create({ data: { id: 'owner_a', email: credentials.email, passwordHash: await bcrypt.hash(credentials.password, 10) } });
  await p.membership.create({ data: { organizationId: 'c01', userId: 'owner_a', role: 'ADMIN' } });
  await p.contract.create({ data: { id: contractId, organizationId: 'c01', code: 'synthetic', name: 'Synthetic', slug: 'synthetic' } });
  await p.externalApp.create({ data: { id: 'compat_app', organizationId: 'c01', clientId: 'synthetic-version-compatibility', name: 'Synthetic', slug: 'synthetic-version-compatibility' } });
  await p.entityType.create({ data: { id: entityTypeId, contractId, name: 'Synthetic records', slug: 'synthetic-records' } });
  await p.entityField.createMany({ data: ['codigo', 'ubicacion'].map(key => ({ id: 'release_' + key, entityTypeId, key, name: key, type: 'TEXT', config: { display: { primary: key === 'codigo' } } })) });
  const v = await p.appView.create({ data: { contractId, name: 'Synthetic records', slug: 'synthetic-records', type: 'RECORDS', config: { entityTypeId } } }); await p.userAppViewAccess.create({ data: { contractId, userId: 'owner_a', appViewId: v.id } });
}
async function seedWorkflows() {
  for(const id of ['people','lots','att_events','state_events'])await p.entityType.create({data:{id:'compat_'+id,contractId,name:'Synthetic '+id,slug:'compat_'+id,nature:id.endsWith('events')?'TRANSACTION':'MASTER'}});
  await p.entityField.create({data:{id:'compat_people_name',entityTypeId:'compat_people',key:'name',name:'Synthetic person',type:'TEXT',config:{display:{primary:true}}}});
  await p.entityRecord.createMany({data:[{id:'compat_person',entityTypeId:'compat_people',displayName:'Synthetic person'},{id:'compat_lot',entityTypeId:'compat_lots',displayName:'Synthetic meal service'}]});
  await p.entityValue.create({data:{entityRecordId:'compat_person',entityFieldId:'compat_people_name',textValue:'Synthetic person'}});
  for(const kind of ['att','state']){
    const target='compat_'+kind+'_events';
    await p.entityField.createMany({data:[{id:kind+'_person',entityTypeId:target,key:'person',name:'Person',type:'RELATION',required:true,config:{targetEntityTypeId:'compat_people',relationKind:'ONE'}},{id:kind+'_date',entityTypeId:target,key:'date',name:'Day',type:'DATE',required:true},{id:kind+'_status',entityTypeId:target,key:'status',name:'State',type:'SELECT',required:true},{id:kind+'_note',entityTypeId:target,key:'note',name:'Observation',type:'TEXTAREA'},{id:kind+'_lot',entityTypeId:target,key:'lot',name:'Meal',type:'RELATION',config:{targetEntityTypeId:'compat_lots',relationKind:'ONE'}}]});
    await p.fieldOption.createMany({data:[{id:kind+'_a',entityFieldId:kind+'_status',label:'Synthetic present',value:'PRESENTE'},{id:kind+'_b',entityFieldId:kind+'_status',label:'Synthetic absent',value:'AUSENTE'}]});
    const common={sourceEntityTypeId:'compat_people',targetEntityTypeId:target,dateFieldId:kind+'_date'};
    const config=kind==='att'?{...common,workflowKey:'attendance',personFieldId:kind+'_person',statusFieldId:kind+'_status',defaultCheckInOptionId:kind+'_a',observationFieldId:kind+'_note',contextFieldIds:[kind+'_lot'],repetitionPolicy:'MULTIPLE'}:{...common,workflowKey:'state-update',subjectFieldId:kind+'_person',stateFields:[{fieldId:kind+'_status',required:true,defaultOptionId:kind+'_a'}],extraFieldIds:[kind+'_lot',kind+'_note'],uniqueness:{mode:'subject-date'},historyMode:'update-current'};
    await p.appView.create({data:{id:'compat_'+kind+'_view',contractId,name:kind==='att'?'Synthetic Retiro de Colaciones':'Synthetic STATE_UPDATE',slug:'compat_'+kind+'_view',type:'WORKFLOW',config}});
    await p.userAppViewAccess.create({data:{contractId,userId:'owner_a',appViewId:'compat_'+kind+'_view'}});
  }
}
async function workflowCase(client,server,kind,toClient=client,toCore=server){
  const id='workflow-'+kind+'-'+client+'-'+server+'-'+toClient+'-'+toCore,file=path.join(directory,id+'.sqlite');let w=await boot(client,server,file);const {accessToken:token}=await w.call('login',credentials);
  await w.call('prepare',{token,view:'compat_'+kind+'_view'});
  const date='2026-12-'+String(1+results.filter(r=>r.workflow===kind).length).padStart(2,'0');
  const input={appViewId:'compat_'+kind+'_view',targetEntityTypeId:'compat_'+kind+'_events',date,dateFieldId:kind+'_date',subjectRecordId:'compat_person',subjectDisplayName:'Synthetic person',historyMode:kind==='att'?'append':'update-current',uniqueness:'subject-date',stateFields:[{fieldId:kind+'_status',label:'State',required:true,options:[{optionId:kind+'_a',label:'Synthetic present',value:'PRESENTE'},{optionId:kind+'_b',label:'Synthetic absent',value:'AUSENTE'}]}],stateValues:[{fieldId:kind+'_status',optionId:kind+'_a'}],extraValues:{[kind+'_lot']:'compat_lot',[kind+'_note']:'Synthetic offline intent'},...(kind==='att'?{repetitionPolicy:'MULTIPLE',eventOccurredAt:date+'T10:00:00.000Z'}:{})};
  const saved=await w.call('workflowSave',input);if(kind==='att'){const next=await w.call('workflowSave',{...input,eventOccurredAt:date+'T10:00:01.000Z'});assert.notEqual(saved.clientRequestId,next.clientRequestId);}
  await w.call('workflowSync',{token,lose:true});const before=await w.call('read');await w.close();w=await boot(toClient,toCore,file);const reopened=await w.call('read');assert.equal(hash(before.operations),hash(reopened.operations));
  await w.call('workflowSync',{token});await w.call('workflowSync',{token});const after=await w.call('read');assert.equal(after.operations.filter(o=>o.operation==='STATE_UPDATE').length,0,'All workflow commands acknowledged');
  const count=await p.entityRecord.count({where:{entityTypeId:input.targetEntityTypeId,values:{some:{entityFieldId:kind+'_date',dateValue:new Date(date+'T00:00:00.000Z')}}}});assert.equal(count,kind==='att'?2:1,'No duplicate workflow captures');
  results.push({id,workflow:kind,rows:count,outbox:0,persistentRollback:true});await w.close();
}
async function main() {
  await seed();
  await seedWorkflows();
  for (const client of ['old', 'new']) for (const server of ['old', 'new']) for (const mode of ['basic', 'lost-no-edit', 'lost', 'concurrent', 'offline-edit']) await recordCase(client, server, mode);
  await transition('A-core-upgrade', 'new', 'old', 'new', 'new', false, true);
  await transition('B-client-upgrade', 'old', 'old', 'new', 'old', false, true);
  await transition('C-core-rollback', 'new', 'new', 'new', 'old', false, true);
  await transition('D-client-rollback', 'new', 'new', 'old', 'new', true, false);
  await transition('E-rollback-pending-edit', 'new', 'new', 'new', 'old', true, true);
  await transition('F-rollback-lost-response', 'new', 'new', 'new', 'old', false, true);
  await transition('G-offline-rollback', 'new', 'old', 'new', 'old', true, true, false, true);
  await transition('H-restore-new-core', 'new', 'old', 'new', 'new', true, true);
  await transition('J-concurrent-core-upgrade', 'new', 'old', 'new', 'new', true, true, true);
  await transition('J-concurrent-modern-receipt', 'new', 'new', 'new', 'new', true, true, true);
  // Two physical SQLite files using different Client binaries and the same remote record.
  const id = 'two-devices-I', f1 = path.join(directory, 'device1.sqlite'), f2 = path.join(directory, 'device2.sqlite'); const a = await boot('old', 'old', f1), b = await boot('new', 'new', f2); const { accessToken: token } = await a.call('login', credentials); await a.call('create', { id }); await a.call('sync', { token }); const r = await remote(id); const dto = { id: r.id, displayName: r.displayName, updatedAt: r.updatedAt.toISOString(), values: { codigo: id, ubicacion: 'A' } }; await b.call('cache', { record: dto }); await b.call('edit', { id: r.id, value: 'B' }); await a.call('edit', { id, value: 'C' }); await a.call('sync', { token }); await b.call('sync', { token }); const localB = (await b.call('read')).records.find(row => row.server_id === r.id); assert.equal(localB.sync_status, 'conflict'); assert.equal(JSON.parse(localB.values_json).ubicacion, 'B'); assert.equal((await remote(id)).values.find(v => v.entityFieldId === 'release_ubicacion').textValue, 'C'); results.push({ id, status: 'conflict', twoSqliteFiles: true, mixedCoreBinaries:true }); await a.close(); await b.close();
  // Verify complete-snapshot cleanup independently from CREATE capabilities.
  const cacheFile=path.join(directory,'cache-transition.sqlite');let cacheWorker=await boot('new','old',cacheFile);
  const {accessToken:cacheToken}=await cacheWorker.call('login',credentials);
  await cacheWorker.call('create',{id:'protected-offline-cache-intent'});
  await cacheWorker.call('cache',{record:{id:'unseen-cache-only',displayName:'Synthetic stale cache',updatedAt:'2026-12-01T00:00:00.000Z',values:{codigo:'unseen-cache-only',ubicacion:'old'}}});
  await cacheWorker.call('refresh',{token:cacheToken});let cached=await cacheWorker.call('read');
  assert.ok(local(cached,'protected-offline-cache-intent'));assert.equal(cached.records.some(r=>r.server_id==='unseen-cache-only'),false);
  const pendingHash=hash(cached.operations);await cacheWorker.close();cacheWorker=await boot('old','new',cacheFile);assert.equal(hash((await cacheWorker.call('read')).operations),pendingHash);await cacheWorker.close();
  cacheWorker=await boot('new','new',cacheFile);await cacheWorker.call('refresh',{token:cacheToken});cached=await cacheWorker.call('read');assert.equal(hash(cached.operations),pendingHash);assert.equal(local(cached,'protected-offline-cache-intent').sync_status,'pending_create');await cacheWorker.close();results.push({id:'cache-Core-and-Client-transitions',verifiedCleanup:true,pendingBytesPreserved:true});
  for(const client of ['old','new'])for(const server of ['old','new'])for(const kind of ['att','state'])await workflowCase(client,server,kind);
  await workflowCase('new','new','att','old','old');
  await workflowCase('old','old','state','new','new');
  console.log(JSON.stringify({ cases: results.length, results }));
}
main().catch(error => { console.error(error.stack); process.exitCode = 1; }).finally(async () => { for (const worker of workers) {if(worker.exitCode!==null||worker.signalCode!==null)continue;const closed=new Promise(resolve=>worker.once('exit',resolve));worker.kill();await closed;} if(seeded){await p.entityRelation.deleteMany({where:{sourceRecord:{entityType:{contractId}}}});await p.apiIdempotencyKey.deleteMany({where:{contractId}});await p.auditEvent.deleteMany({where:{contractId}});await p.organization.delete({where:{id:'c01'}});await p.user.delete({where:{id:'owner_a'}});} await p.$disconnect(); fs.rmSync(directory, { recursive: true, force: true }); });
