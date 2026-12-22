import fs from'node:fs';import{spawnSync}from'node:child_process';
const w=process.env.OPCO_LF_LAB_ROOT,candidate=process.env.OPCO_LF_CLIENT_ROOT,baseline=process.env.OPCO_LF_BASELINE_ROOT;
if(!w?.startsWith('/tmp/opco-')||!candidate||!baseline)throw Error('Explicit laboratory/candidate/baseline roots required');
for(const[label,source]of[['v3',baseline],['new',candidate]].filter(([label])=>(process.env.OPCO_LF_VARIANTS??'v3,new').split(',').includes(label))){
 const d=w+'/apps/'+label;fs.mkdirSync(d,{recursive:true});for(const name of ['src','app','scripts','assets','public','package.json','package-lock.json','tsconfig.json','metro.config.js','app.json','babel.config.js','expo-env.d.ts','release-version.json'])if(fs.existsSync(source+'/'+name))fs.cpSync(source+'/'+name,d+'/'+name,{recursive:true});fs.symlinkSync(fs.realpathSync(candidate+'/node_modules'),d+'/node_modules','dir');
 const{installBrowserLab}=await import(candidate+'/scripts/diagnostics/browser-lab-source.mjs');const{operatorTimingSource}=await import(candidate+'/scripts/diagnostics/operator-timing-source.mjs');installBrowserLab(d,d);
 fs.writeFileSync(d+'/src/test/operator-timing.ts',operatorTimingSource.replace('sample.ackAt=at;','sample.ackHeadersAt=at;sample.ackAt=now();'));
 const lab=d+'/src/test/concurrency-browser-lab.ts';fs.writeFileSync(lab,fs.readFileSync(lab,'utf8').replace('coordinator(name,waitMs,executionMs){','coordinator(name,waitMs,executionMs,status){globalThis.__opcoR1Timing?.markCoordinator(name,status);'));
 const db=d+'/src/lib/local-db.ts';let dbCode=fs.readFileSync(db,'utf8');for(const status of ['completed','error'])dbCode=dbCode.replace(`?.coordinator(name,__diagStarted-__diagQueued,performance.now()-__diagStarted);completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs,"${status}");`,`?.coordinator(name,__diagStarted-__diagQueued,performance.now()-__diagStarted,"${status}");completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs,"${status}");`);if(label==='new'&&dbCode.includes('prepareRemoteRecordsForUpsert')){
  const prep='const prepared = prepareRemoteRecordsForUpsert(input.records);';
  if(dbCode.split(prep).length!==3)throw Error('Expected both immutable preparation call sites');
  dbCode=dbCode.replaceAll(prep,'const __lfPrepStart=performance.now();'+prep+'((globalThis as any).__lfRecordPreparations??=[]).push({startAt:__lfPrepStart,endAt:performance.now(),records:input.records.length});');
 }
 fs.writeFileSync(db,dbCode);
 const session=d+'/src/state/session.tsx',anchor='  const authGeneration = api.getAuthSessionGeneration();';fs.writeFileSync(session,fs.readFileSync(session,'utf8').replace(anchor,anchor+'\n  if(typeof window!=="undefined") (globalThis as any).__opcoR1Session={api,token,ownerKey,store:definitionCache,contractId:selectedContractIdState};'));
 fs.writeFileSync(d+'/src/test/local-first-bridge.ts',`// @ts-nocheck -- diagnostic copy only
const session=()=>globalThis.__opcoR1Session;
const raw=()=>globalThis.__opcoClientLocalDatabaseState.coordinatedDatabase;
const scope=()=>{const f=globalThis.__lfFixture;return{ownerKey:f.org+':'+f.user,contractId:f.contract,appViewId:f.attendance,targetEntityTypeId:'closure_att_events',date:f.day};};
globalThis.__deliveryAudit={sql:async(q,args=[])=>raw().getAllAsync(q,...args),store:()=>session().store,read:async()=>({outbox:await raw().getAllAsync('SELECT * FROM pending_operations'),rows:await raw().getAllAsync("SELECT * FROM entity_records WHERE entity_type_id='closure_att_events'"),integrity:await raw().getFirstAsync('PRAGMA integrity_check')}),capture:input=>session().store.saveStateUpdateLocally({...scope(),historyMode:'update-current',uniqueness:'subject-date',stateFields:[{fieldId:'att_status',required:true,options:[{optionId:'att_present',label:'Presente',order:0}]}],stateValues:[{fieldId:'att_status',optionId:'att_present'}],subjectDisplayName:'Persona sintética',subjectRecordId:input.person,extraValues:{att_lot:'closure_service',att_shift:'A',att_note:'Unmeasured pending fixture'},...input})};
`);
 const entry=d+'/app/_layout.tsx';fs.writeFileSync(entry,'import "../src/test/local-first-bridge";\nimport "../src/test/operator-timing";\n'+fs.readFileSync(entry,'utf8'));fs.writeFileSync(d+'/release-version.json',JSON.stringify({schema:1,version:'2026.12.21.'+(label==='v3'?'4001':'4003')}));
 const log=fs.openSync(w+'/'+label+'-build.txt','w'),r=spawnSync('npm',['run','build'],{cwd:d,env:{...process.env,EXPO_PUBLIC_OPCO_API_URL:'http://localhost:26450',EXPO_PUBLIC_OPCO_CLIENT_ID:'closure_app',EXPO_NO_TELEMETRY:'1',OPCO_RELEASE_COMMIT:'a5f2c97dc27786de67955e603967cc694bbd9669'},stdio:['ignore',log,log]});fs.closeSync(log);if(r.status)throw Error(label+' diagnostic build failed');console.log(label+' equivalent diagnostic build ready');
}
