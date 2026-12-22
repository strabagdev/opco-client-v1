from pathlib import Path
import os,subprocess,json
w=Path(os.environ['OPCO_LF_LAB_ROOT']);c=Path(os.environ['OPCO_LF_CLIENT_ROOT']);k=Path(os.environ['OPCO_LF_CORE_ROOT']);assert str(w).startswith('/tmp/opco-')
for label in os.environ.get('OPCO_LF_VARIANTS','v3,new').split(','):
 for mode in ['normal','offline','consecutive','sync','reconnect']:
  schema='lf_'+label+'_'+mode;d=w/'fixtures'/label/mode;d.mkdir(parents=True);env={**os.environ,'DATABASE_URL':'postgresql://lf_owner@127.0.0.1:25442/lf_test?schema='+schema,'OPCO_CORE_ROOT':str(k),'OPCO_CONCURRENCY_LAB_ROOT':str(d),'OPCO_SYNTHETIC_SCHEMA':schema}
  for name,cmd in [('migrate',['npm','run','db:migrate:deploy']),('seed',['node',str(c/'scripts/diagnostics/local-first-benchmark/seed.cjs')])]:
   with(d/(name+'.txt')).open('w')as log:subprocess.run(cmd,cwd=k,env=env,stdout=log,stderr=log,check=True)
  print(schema,'500 people / 150 facts / 30 days',flush=True)
(w/'fixtures-ready').write_text('complete')
