from pathlib import Path
import os,subprocess,socket,time,json
w=Path(os.environ['OPCO_LF_LAB_ROOT']);assert str(w).startswith('/tmp/opco-');w.mkdir(mode=0o700,parents=True,exist_ok=True);pg=os.environ.get('OPCO_LF_PG_BIN','/usr/lib/postgresql/16/bin/');data=w/'pg-utf8';os.umask(0o077)
with socket.socket()as s:
 assert s.connect_ex(('127.0.0.1',25442))!=0,'Port already used; never touch existing server'
assert not data.exists();subprocess.run([pg+'initdb','-D',str(data),'-U','lf_owner','--auth=trust','--no-locale','--encoding=UTF8'],stdout=subprocess.DEVNULL,check=True)
try:
 subprocess.run([pg+'pg_ctl','-D',str(data),'-l',str(w/'pg-utf8.log'),'-o','-h 127.0.0.1 -p 25442 -k '+str(w),'start','-w'],stdout=subprocess.DEVNULL,check=True)
 subprocess.run([pg+'createdb','-h','127.0.0.1','-p','25442','-U','lf_owner','lf_test'],check=True)
 env=dict(os.environ,DATABASE_URL='postgresql://lf_owner@127.0.0.1:25442/lf_test?schema=lf_seed')
 core=os.environ['OPCO_LF_CORE_ROOT']
 with(w/'pg-utf8-migrate.txt').open('w')as out:subprocess.run(['npm','run','db:migrate:deploy'],cwd=core,env=env,stdout=out,stderr=out,check=True)
 import secrets
 secret=secrets.token_hex(32)
 (w/'private-env.json').write_text(json.dumps({'DATABASE_URL':env['DATABASE_URL'],'API_AUTH_SECRET':secret,'AUTH_SECRET':secret,'API_ALLOWED_ORIGINS':'http://localhost:26450','AUTH_TRUST_HOST':'true','NODE_ENV':'production'}))
 (w/'private-env.json').chmod(0o600)
 (w/'pg-utf8-ready.json').write_text(json.dumps(dict(port=25442,database='lf_test',schema='lf_seed',role='lf_owner')));print('Local-first disposable PostgreSQL ready',flush=True)
 while not(w/'stop-pg-utf8').exists():time.sleep(1)
finally:
 if(data/'postmaster.pid').exists():subprocess.run([pg+'pg_ctl','-D',str(data),'-m','fast','stop','-w'],stdout=subprocess.DEVNULL)
