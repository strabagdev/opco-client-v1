from pathlib import Path
import os,json,statistics
w=Path(os.environ['OPCO_LF_LAB_ROOT']);baseline=Path(os.environ['OPCO_LF_V1_REPORT']);raw=json.loads((w/'benchmark-results.json').read_text());v1=json.loads(baseline.read_text());modes=['normal','offline','consecutive','sync','reconnect']
def stats(values):
 return {'n':len(values),'median':round(statistics.median(values),2),'maximum':round(max(values),2),'samples':[round(x,3)for x in values]}if values else None
groups=[];comparison=[]
for mode in modes:
 old=next(g for g in v1['groups']if g['variant']=='new'and g['scenario']==mode);rows=[x for x in raw['samples']if x['mode']==mode];g={'scenario':mode,'n':len(rows),'integrity':sum(x['integrity']for x in rows),'firstCharacter':stats([x['proof']['firstCharAt']-x['proof']['registrarAt']for x in rows]),'coordinatorWait':stats([x['proof']['transactionQueueWaitMs']for x in rows]),'localTransaction':stats([x['proof']['transactionExecutionMs']for x in rows]),'durableCommit':stats([x['proof']['commitAt']-x['proof']['registrarAt']for x in rows]),'preparationOutsideInCapture':stats([p['endAt']-p['startAt']for x in rows for p in x.get('preparationOutside',[])]),'snapshotWork':[{'sample':x['id'],'work':x['proof'].get('coordinatorWork',{})}for x in rows]}
 comparison.append({'scenario':mode,'v1Median':old['registrarToFirstCharacter']['median'],'v2Median':round(statistics.median(x['proof']['firstCharAt']-x['proof']['registrarAt']for x in rows),1),'improvementPercent':round((1-round(statistics.median(x['proof']['firstCharAt']-x['proof']['registrarAt']for x in rows),1)/old['registrarToFirstCharacter']['median'])*100,1),'v1Maximum':old['registrarToFirstCharacter']['maximum'],'v2Maximum':round(g['firstCharacter']['maximum'],1)})
 g['v1CoordinatorWait']=old['coordinatorWait'];g['v1LocalTransaction']=old['localTransaction'];groups.append(g)
def tasks(entries):
 names=sorted({name for x in entries for name in x['work']});out={}
 for name in names:
  a=[x['work'][name]for x in entries if name in x['work']];out[name]={'completedDuringCapture':sum(x['count']for x in a),'maximumFullTaskDurationMs':round(max(x['maxExecutionMs']for x in a),3),'singleTaskDurations':stats([x['executionMs']for x in a if x['count']==1]),'totalFullTaskDurationMs':round(sum(x['executionMs']for x in a),3)}
 return out
old_entries=[x for g in v1['groups']if g['variant']=='new'for x in g['snapshotWorkBeforeFirstCharacter']];new_entries=[x for g in groups for x in g['snapshotWork']]
http=raw['http'];backlog=[]
for mode in ['sync','reconnect']:
 device='local-first-new-'+mode;commands=[x for x in http if x.get('device')==device and x.get('request',{}).get('subjectRecordId','')in['closure_person_'+str(i)for i in range(300,320)]]
 backlog.append({'scenario':mode,'completedSetupPending':sum(x.get('status')==200 for x in commands),'serverUnacknowledgedAtRegistrar':[20-sum(x.get('finished',10**20)<=s['proof']['wallAtRegistrar']and x.get('status')==200 for x in commands)for s in raw['samples']if s['mode']==mode]})
result={'comparison':comparison,'groups':groups,'observedTaskDurations':{'interpretation':'Full task durations for tasks that completed between Registrar and first character; not full-campaign occupancy, not clipped wall time. Different observation counts are disclosed.','v1':tasks(old_entries),'v2':tasks(new_entries)},'backlog':backlog,'initialStates':[x for x in raw['summaries']if 'initialMetadata'in x],'resources':[x for x in raw['summaries']if 'resources'in x],'baselineReport':str(baseline),'metric':'Trusted Registrar pointerdown to accepted and retained trusted first character; n=10/scenario','newMeasuredCaptures':50,'v1Rerun':False}
(w/'v2-summary.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');print(json.dumps(comparison,indent=2))
