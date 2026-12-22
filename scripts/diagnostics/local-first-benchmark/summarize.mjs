import fs from'node:fs';
const root=process.env.OPCO_LF_LAB_ROOT;if(!root?.startsWith('/tmp/opco-'))throw Error('Private laboratory required');
const data=JSON.parse(fs.readFileSync(root+'/benchmark-results.json','utf8'));
const stats=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),n=s.length;return{n,median:+((n%2?s[(n-1)/2]:(s[n/2-1]+s[n/2])/2).toFixed(1)),maximum:+s.at(-1).toFixed(1),samples:a.map(x=>+x.toFixed(1))};};
const groups=[];
for(const mode of ['normal','offline','consecutive','sync','reconnect'])for(const label of ['v3','new']){
 const rows=data.samples.filter(x=>x.label===label&&x.mode===mode),s={variant:label,scenario:mode,n:rows.length};
 const relative=(name,key)=>s[name]=stats(rows.filter(x=>typeof x.proof[key]==='number').map(x=>x.proof[key]-x.proof.registrarAt));
 relative('registrarToFirstCharacter','firstCharAt');relative('registrarToDurableCommit','commitAt');relative('registrarToCoordinatorAdmission','transactionEnqueuedAt');
 s.coordinatorWait=stats(rows.map(x=>x.proof.transactionQueueWaitMs));s.localTransaction=stats(rows.map(x=>x.proof.transactionExecutionMs));
 s.commitToField=stats(rows.map(x=>x.proof.readyAt-x.proof.commitAt));s.fieldToCharacter=stats(rows.map(x=>x.proof.firstCharAt-x.proof.readyAt));
 s.selectionToNextRegistrar=stats(rows.filter(x=>typeof x.proof.nextSelectionAt==='number'&&typeof x.proof.nextRegistrarAt==='number').map(x=>x.proof.nextRegistrarAt-x.proof.nextSelectionAt));
 s.registrarToAck=mode==='offline'?null:stats(rows.filter(x=>x.timing?.ackAt).map(x=>x.timing.ackAt-x.timing.registrarAt));
 s.offlineAckNote=mode==='offline'?'Not applicable; post-reconnect timing includes deliberate offline dwell.':undefined;
 s.snapshotWorkBeforeFirstCharacter=rows.map(x=>({sample:x.id,work:x.proof.coordinatorWork??{}}));
 const device='local-first-'+label+'-'+mode,http=data.http??[],backlog=http.filter(x=>x.device===device&&/^closure_person_3(0[0-9]|1[0-9])$/.test(x.request?.subjectRecordId??''));
 s.serverUnacknowledgedBacklogAtRegistrar=['sync','reconnect'].includes(mode)?rows.map(x=>({sample:x.id,pending:20-backlog.filter(r=>r.finished<=x.proof.wallAtRegistrar&&r.status===200).length})):[];
 s.backlogCompleted=backlog.filter(x=>x.status===200).length;s.integrity=rows.filter(x=>x.integrity).length;s.focusAndFirstCharacterFailures=rows.reduce((n,x)=>n+(x.proof.failures?.length??0),0);groups.push(s);
}
fs.writeFileSync(root+'/benchmark-summary.json',JSON.stringify({groups,resources:data.summaries.filter(x=>x.resources),initialStates:data.summaries.filter(x=>x.initialPeople),comparison:['normal','offline','consecutive','sync','reconnect'].map(mode=>{const old=groups.find(x=>x.variant==='v3'&&x.scenario===mode),now=groups.find(x=>x.variant==='new'&&x.scenario===mode);return{scenario:mode,v3Median:old.registrarToFirstCharacter?.median,newMedian:now.registrarToFirstCharacter?.median,v3Max:old.registrarToFirstCharacter?.maximum,newMax:now.registrarToFirstCharacter?.maximum,improvementPercent:old.registrarToFirstCharacter&&now.registrarToFirstCharacter?+((1-now.registrarToFirstCharacter.median/old.registrarToFirstCharacter.median)*100).toFixed(1):null};})},null,2));
console.log('Summary preserved; n=10 is descriptive, not publication approval.');
