const fs=require('node:fs'),{randomUUID}=require('node:crypto');
const root=process.env.OPCO_CORE_ROOT;if(!root)throw Error('OPCO_CORE_ROOT required');const base=process.env.OPCO_CONCURRENCY_LAB_ROOT??'/tmp/opco-concurrency-20261219';if(!base.startsWith('/tmp/opco-'))throw Error('Synthetic /tmp/opco-* laboratory required');
const{PrismaClient}=require(root+'/node_modules/@prisma/client'),bcrypt=require(root+'/node_modules/bcrypt');
const expectedSchema=process.env.OPCO_SYNTHETIC_SCHEMA??'lf_seed';if(!/^lf_(v3|new)_(normal|offline|consecutive|sync|reconnect)$/.test(expectedSchema))throw Error('SYNTHETIC_SCHEMA_REQUIRED');const u=new URL(process.env.DATABASE_URL||'');if(u.hostname!=='127.0.0.1'||u.port!=='25442'||u.username!=='lf_owner'||u.pathname!=='/lf_test'||u.searchParams.get('schema')!==expectedSchema)throw Error('SYNTHETIC_BROWSER_DATABASE_REQUIRED');
const p=new PrismaClient();
(async()=>{
 const [target]=await p.$queryRaw`SELECT current_database() db,current_user AS role,current_schema() AS schema,inet_server_port() AS port`;if(target.db!=='lf_test'||target.role!=='lf_owner'||target.schema!==expectedSchema||target.port!==25442)throw Error('WRONG_CONNECTED_TARGET');
 if(await p.organization.count())throw Error('EMPTY_SYNTHETIC_SCHEMA_REQUIRED');
 const f={org:'closure_org',user:'closure_user',contract:'closure_contract',app:'closure_app',entity:'closure_records',view:'closure_records_view',people:'closure_people',person:'closure_person_one',person2:'closure_person_two',person3:'closure_person_three',lotEntity:'closure_services',lot:'closure_service',attendance:'closure_attendance',state:'closure_state',day:process.env.OPCO_BENCHMARK_DAY??'2026-12-21',credentials:{email:randomUUID()+'@example.invalid',password:randomUUID()}};
 await p.organization.create({data:{id:f.org,name:'OPCO validación sintética',slug:f.org}});await p.user.create({data:{id:f.user,email:f.credentials.email,passwordHash:await bcrypt.hash(f.credentials.password,10)}});await p.membership.create({data:{userId:f.user,organizationId:f.org,role:'ADMIN'}});
 await p.contract.create({data:{id:f.contract,organizationId:f.org,name:'Contrato de validación',slug:f.contract,code:'SYNTHETIC-ONLY'}});await p.externalApp.create({data:{id:f.app,organizationId:f.org,name:'Validación navegador',slug:f.app,clientId:f.app}});
 for(const [id,name]of[[f.entity,'Registros sintéticos'],[f.people,'Personas sintéticas'],[f.lotEntity,'Servicios sintéticos'],['closure_att_events','Retiros sintéticos'],['closure_state_events','Estados sintéticos']])await p.entityType.create({data:{id,contractId:f.contract,name,slug:id,nature:id.endsWith('events')?'TRANSACTION':'MASTER'}});
 await p.entityField.createMany({data:[{id:'closure_codigo',entityTypeId:f.entity,key:'codigo',name:'Código sintético',type:'TEXT',required:true,config:{display:{primary:true}}},{id:'closure_ubicacion',entityTypeId:f.entity,key:'ubicacion',name:'Ubicación sintética',type:'TEXT',required:true},{id:'closure_person_name',entityTypeId:f.people,key:'name',name:'Nombre',type:'TEXT',config:{display:{primary:true}}}]});
 for(const[id,name]of[[f.person,'Persona Uno'],[f.person2,'Persona Dos'],[f.person3,'Persona Tres']]){await p.entityRecord.create({data:{id,entityTypeId:f.people,displayName:name}});await p.entityValue.create({data:{entityRecordId:id,entityFieldId:'closure_person_name',textValue:name}});}
 for(let i=3;i<500;i++){const id='closure_person_'+i,name='Persona sintética '+i;await p.entityRecord.create({data:{id,entityTypeId:f.people,displayName:name}});await p.entityValue.create({data:{entityRecordId:id,entityFieldId:'closure_person_name',textValue:name}});}
 await p.entityField.create({data:{id:'closure_service_name',entityTypeId:f.lotEntity,key:'name',name:'Nombre servicio',type:'TEXT',required:true}});await p.entityRecord.create({data:{id:f.lot,entityTypeId:f.lotEntity,displayName:'Colación sintética'}});await p.entityValue.create({data:{entityRecordId:f.lot,entityFieldId:'closure_service_name',textValue:'Colación sintética'}});
 const defs=[[f.view,'Registros de validación','RECORDS',{entityTypeId:f.entity}]];
 for(const k of['att','state']){
  const target='closure_'+k+'_events';
  await p.entityField.createMany({data:[{id:k+'_person',entityTypeId:target,key:'person',name:'Persona',type:'RELATION',required:true,config:{targetEntityTypeId:f.people,relationKind:'ONE'}},{id:k+'_date',entityTypeId:target,key:'day',name:'Fecha',type:'DATE',required:true},{id:k+'_status',entityTypeId:target,key:'status',name:'Estado',type:'SELECT',required:true},{id:k+'_note',entityTypeId:target,key:'note',name:'Observación',type:'TEXTAREA'},{id:k+'_lot',entityTypeId:target,key:'service',name:'Servicio',type:'RELATION',required:true,config:{targetEntityTypeId:f.lotEntity,relationKind:'ONE'}}]});
  await p.fieldOption.createMany({data:[{id:k+'_present',entityFieldId:k+'_status',value:'PRESENTE',label:'Presente'},{id:k+'_absent',entityFieldId:k+'_status',value:'AUSENTE',label:'Ausente'}]});
  const common={sourceEntityTypeId:f.people,targetEntityTypeId:target,dateFieldId:k+'_date',subjectPresentation:{version:1,titleFieldIds:['closure_person_name'],secondaryFieldIds:[]}};
  const config=k==='att'?{...common,workflowKey:'attendance',personFieldId:k+'_person',statusFieldId:k+'_status',defaultCheckInOptionId:k+'_present',observationFieldId:k+'_note',contextFieldIds:[k+'_lot'],repetitionPolicy:'ONE_PER_DAY'}:{...common,workflowKey:'state-update',subjectFieldId:k+'_person',stateFields:[{fieldId:k+'_status',required:true,defaultOptionId:k+'_present'},{fieldId:k+'_date',required:true}],extraFieldIds:[k+'_lot',k+'_note'],uniqueness:{mode:'subject'},historyMode:'append'};
  defs.push([k==='att'?f.attendance:f.state,k==='att'?'Retiro de Colaciones':'Control de estados','WORKFLOW',config]);
 }
 for(const[id,name,type,config]of defs){await p.appView.create({data:{id,contractId:f.contract,name,slug:id,type,config}});await p.userAppViewAccess.create({data:{contractId:f.contract,userId:f.user,appViewId:id}});}

 await p.entityField.create({data:{id:'person_rut',entityTypeId:f.people,key:'rut',name:'RUT sintético',type:'TEXT',searchable:true}});
 for(let i=0;i<500;i++){const id=i===0?f.person:i===1?f.person2:i===2?f.person3:'closure_person_'+i;await p.entityValue.create({data:{entityRecordId:id,entityFieldId:'person_rut',textValue:'SYNTHETIC-RUT-'+i}});}
 await p.entityField.create({data:{id:'att_shift',entityTypeId:'closure_att_events',key:'shift',name:'Turno',type:'SELECT',required:true}});
 await p.fieldOption.createMany({data:[{id:'shift_a',entityFieldId:'att_shift',value:'A',label:'Turno A'},{id:'shift_b',entityFieldId:'att_shift',value:'B',label:'Turno B'}]});
 await p.entityRecord.create({data:{id:'lot_two',entityTypeId:f.lotEntity,displayName:'Colación lote dos',values:{create:{entityFieldId:'closure_service_name',textValue:'Colación lote dos'}}}});
 const v=await p.appView.findUniqueOrThrow({where:{id:f.attendance}});await p.appView.update({where:{id:f.attendance},data:{config:{...v.config,contextFieldIds:['att_lot','att_shift']}}});
 const second={...f,user:'operator_b',credentials:{email:randomUUID()+'@example.invalid',password:randomUUID()}};
 await p.user.create({data:{id:second.user,email:second.credentials.email,passwordHash:await bcrypt.hash(second.credentials.password,10)}});await p.membership.create({data:{userId:second.user,organizationId:f.org,role:'ADMIN'}});
 for(const view of await p.appView.findMany())await p.userAppViewAccess.create({data:{userId:second.user,contractId:f.contract,appViewId:view.id}});
 for(let i=0;i<150;i++){
  const day=new Date(f.day+'T00:00:00Z');day.setUTCDate(day.getUTCDate()-Math.floor(i/5));
  const person=i===0?f.person:i===1?f.person2:i===2?f.person3:'closure_person_'+i;
  await p.entityRecord.create({data:{id:'lf_history_'+i,entityTypeId:'closure_att_events',displayName:'Historical synthetic delivery '+i,createdAt:new Date('2026-12-21T12:00:00Z'),updatedAt:new Date('2026-12-21T12:00:00Z'),values:{create:[{entityFieldId:'att_date',dateValue:day},{entityFieldId:'att_status',textValue:'PRESENTE'},{entityFieldId:'att_shift',textValue:'A'},{entityFieldId:'att_note',textValue:'Historical synthetic note'}]},outgoingRelations:{create:[{sourceFieldId:'att_person',targetRecordId:person},{sourceFieldId:'att_lot',targetRecordId:f.lot}]}}});
 }
 if(await p.entityRecord.count({where:{entityTypeId:f.people}})!==500||await p.entityRecord.count({where:{entityTypeId:'closure_att_events'}})!==150)throw Error('STANDARD_FIXTURE_VOLUME_MISMATCH');
 fs.writeFileSync(base+'/operator-a.json',JSON.stringify(f),{mode:0o600});fs.writeFileSync(base+'/operator-b.json',JSON.stringify(second),{mode:0o600});
 console.log('Synthetic browser fixture created; credentials not printed.');
})().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>p.$disconnect());
