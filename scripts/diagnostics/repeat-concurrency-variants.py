import itertools
from pathlib import Path
import subprocess,time,json,threading,os,hashlib,sys
import argparse
parser=argparse.ArgumentParser(description='Repeat unchanged original A/B cases with their original deadline and alternate variants.')
parser.add_argument('--variant',action='append',required=True,help='LABEL=/absolute/source')
parser.add_argument('--require-all-pass',action='store_true');parser.add_argument('--out',required=True);parser.add_argument('--iterations',type=int,default=30)
parser.add_argument('--conditions',default='isolated,concurrent');parser.add_argument('--load-root')
args=parser.parse_args();sources={k:Path(v).resolve() for k,v in (x.split('=',1)for x in args.variant)}
out=Path(args.out).resolve();assert str(out).startswith('/tmp/opco-') and not out.exists() and args.iterations>=1
out.mkdir(parents=True);load_root=Path(args.load_root).resolve() if args.load_root else next(iter(sources.values()))
test='src/lib/state-update-prewarm-current-investigation.test.ts';expected='c1b86274ec888d2255337d7880e0e687be0386ca25a1b4ffeeed6b8ef7e92b03';loads=[];stop=threading.Event();processes={};lock=threading.Lock();results=[]
for s in sources.values():assert hashlib.sha256((s/test).read_bytes()).hexdigest()==expected

def load(kind,args):
 n=0
 while not stop.is_set():
  n+=1
  with (out/f'load-{kind}-{n}.txt').open('w') as log:
   p=subprocess.Popen(args,cwd=load_root,stdout=log,stderr=log,start_new_session=True)
   with lock:processes[kind]=p
   row={'kind':kind,'pid':p.pid,'start':time.monotonic()};loads.append(row);row['exit']=p.wait();row['end']=time.monotonic()

def active_loads():
 with lock:return [{'kind':k,'pid':p.pid} for k,p in processes.items() if p.poll() is None]

def run(mode,n,v):
 target=out/f'{mode}-{n:03d}-{v}';start=time.monotonic();active=active_loads();cmd=['/usr/bin/time','-v','-o',str(target)+'.resource','node','node_modules/vitest/vitest.mjs','run',test,'--testNamePattern','bounds requests|repeated partial','--maxWorkers=1','--reporter=default','--reporter=json','--outputFile='+str(target)+'.json']
 with Path(str(target)+'.txt').open('w') as log:r=subprocess.run(cmd,cwd=sources[v],stdout=log,stderr=log)
 d=json.loads(Path(str(target)+'.json').read_text());text=Path(str(target)+'.txt').read_text();tests=[{'title':a['title'],'status':a['status'],'ms':a.get('duration'),'failureMessages':a.get('failureMessages',[])}for f in d['testResults']for a in f['assertionResults']if a['status'] in ['passed','failed']];assert len(tests)==2
 for x in tests:x['timeout']=x['status']=='failed' and ('timed out' in text.lower() or 'timeout' in ' '.join(x['failureMessages']).lower());x['censored']=x['timeout']
 row={'variant':v,'mode':mode,'iteration':n,'exit':r.returncode,'wallMs':(time.monotonic()-start)*1000,'tests':tests,'activeLoadsAtStart':active};results.append(row);(out/'results.json').write_text(json.dumps(results,indent=2));print(mode,n,v,[(x['status'],round(x['ms']),x['timeout']) for x in tests],flush=True)
threads=[]
try:
 for mode in args.conditions.split(','):
  assert mode in ['isolated','concurrent']
  if mode=='concurrent':
   threads=[threading.Thread(target=load,args=('typecheck',['node','node_modules/typescript/bin/tsc','--noEmit'])),threading.Thread(target=load,args=('lint',['node','node_modules/eslint/bin/eslint.js','.']))]
   for t in threads:t.start()
   while len(active_loads())<2:time.sleep(.01)
  for n in range(1,args.iterations+1):
   for v in list(itertools.permutations(sources))[(n-1)%len(list(itertools.permutations(sources)))]:run(mode,n,v)
finally:
 stop.set()
 with lock:
  for p in processes.values():
   if p.poll() is None:os.killpg(p.pid,15)
 for t in threads:t.join()
 (out/'workloads.json').write_text(json.dumps(loads,indent=2))
for s in sources.values():assert hashlib.sha256((s/test).read_bytes()).hexdigest()==expected
(out/'complete.json').write_text(json.dumps({'rounds':len(results),'originalHash':expected,'deadlineMs':5000,'sourceUnchanged':True}));print('ORIGINAL_REPETITIONS_COMPLETE',flush=True)

if args.require_all_pass and any(t['status']!='passed' for row in results for t in row['tests']):raise SystemExit(1)
