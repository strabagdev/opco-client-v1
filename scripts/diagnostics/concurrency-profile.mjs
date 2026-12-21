// Node-only diagnostic transport. Never imported by the application bundle.
import { spawn } from 'node:child_process';
import { performance, monitorEventLoopDelay } from 'node:perf_hooks';
import { appendFileSync } from 'node:fs';

let active;
const rawParse = JSON.parse, rawStringify = JSON.stringify;
let codecPhase = 'application';
const bucket = (name) => active ? (active.groups[name] ??= { count: 0, wallMs: 0, cpuMs: 0, bytes: 0, rows: 0 }) : null;
function timed(name, work) {
  const start = performance.now();
  try { return work(); } finally { const b = bucket(name); if (b) { b.count++; b.wallMs += performance.now() - start; } }
}
export function installCodecs() {
  JSON.parse = function (...args) { return timed(`${codecPhase}:parse`, () => Reflect.apply(rawParse, JSON, args)); };
  JSON.stringify = function (...args) { return timed(`${codecPhase}:stringify`, () => Reflect.apply(rawStringify, JSON, args)); };
}
export function fixtureWork(work) {
  const before = codecPhase; codecPhase = 'fixture';
  try { return timed('fixture:response', work); } finally { codecPhase = before; }
}
export function wrapExpect(expect) {
  const wrap = value => new Proxy(value, { get(target, key) {
    const member = Reflect.get(target, key);
    return typeof member === 'function' ? (...args) => timed('harness:assertions', () => Reflect.apply(member, target, args))
      : member && typeof member === 'object' ? wrap(member) : member;
  } });
  return (...args) => wrap(expect(...args));
}
export function startSample(caseName, backend) {
  active = { caseName, backend, groups: {}, queries: {}, rpc: [], coordinators: {}, workerPids: [], started: performance.now(), cpu: process.cpuUsage(), resources: process.resourceUsage(), startMemory: process.memoryUsage(), peakRss: process.memoryUsage().rss };
  active.delay = monitorEventLoopDelay({ resolution: 10 }); active.delay.enable();
  active.memoryTimer = setInterval(() => { if (active) active.peakRss = Math.max(active.peakRss, process.memoryUsage().rss); }, 20);
  globalThis.__opcoConcurrencyProfile = {
    coordinator(name, waitMs, executionMs) {
      if (!active) return;
      const b = active.coordinators[name] ??= { count: 0, waitMs: 0, maxWaitMs: 0, executionMs: 0 };
      b.count++; b.waitMs += waitMs; b.maxWaitMs = Math.max(b.maxWaitMs, waitMs); b.executionMs += executionMs;
    },
  };
}
export function markBody() {
  active.setupMs = performance.now() - active.started; active.setupGroups = active.groups;
  active.groups = {}; active.queries = {}; active.rpc = []; active.coordinators = {};
  active.bodyStarted = performance.now(); active.bodyCpu = process.cpuUsage();
}
export function finishBody() { active.bodyMs = performance.now() - active.bodyStarted; active.bodyCpuMs = Object.values(process.cpuUsage(active.bodyCpu)).reduce((a, b) => a + b, 0) / 1000; }
export function finishSample(output, failure) {
  const r = active; if (!r) return;
  clearInterval(r.memoryTimer); r.delay.disable();
  const intervals = r.rpc.sort((a, b) => a[0] - b[0]); let end = -Infinity, union = 0;
  for (const [a, b] of intervals) { union += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); }
  const result = { caseName: r.caseName, backend: r.backend, completed: !failure, failure: failure ? String(failure) : null,
    bodyMs: r.bodyMs, setupMs: r.setupMs, totalMs: performance.now() - r.started, bodyCpuMs: r.bodyCpuMs,
    processCpuMs: Object.values(process.cpuUsage(r.cpu)).reduce((a, b) => a + b, 0) / 1000,
    peakNodeRssBytes: r.peakRss, startHeapBytes: r.startMemory.heapUsed, endHeapBytes: process.memoryUsage().heapUsed,
    majorFaults: process.resourceUsage().majorPageFault - r.resources.majorPageFault,
    eventLoopP99Ms: r.delay.percentile(99) / 1e6, eventLoopMaxMs: r.delay.max / 1e6,
    rpcUnionMs: union, groups: r.groups, queries: r.queries, setupGroups: r.setupGroups, coordinators: r.coordinators, workerPids: r.workerPids,
    peakPythonRssBytes: r.peakPythonRssBytes ?? 0, sqliteVersion: r.sqliteVersion,
    actualNetworkRequests: 0, postgresConnections: 0,
  };
  active = undefined; globalThis.__opcoConcurrencyProfile = undefined;
  appendFileSync(output, rawStringify(result) + '\n');
}

export function createPythonHarness(databasePath, scriptExecutor) {
  const program = `import sqlite3,json,sys,time,resource
c=sqlite3.connect(sys.argv[1],isolation_level=None)
c.row_factory=sqlite3.Row
${scriptExecutor}
for line in sys.stdin:
 try:
  begin=time.perf_counter();cpu=time.thread_time();q=json.loads(line);decode_ms=(time.perf_counter()-begin)*1000;decode_cpu=(time.thread_time()-cpu)*1000
  sql=q['sql'];args=q.get('args',[]);begin=time.perf_counter();cpu=time.thread_time()
  if q['kind']=='exec':
   if sql.strip() in ('BEGIN','COMMIT','ROLLBACK'):c.execute(sql)
   else:exec_sqlite_script(sql)
   result=None
  else:
   cur=c.execute(sql,args);result=[dict(r) for r in cur.fetchall()] if q['kind']=='read' else {'changes':cur.rowcount}
  sql_ms=(time.perf_counter()-begin)*1000;sql_cpu=(time.thread_time()-cpu)*1000;begin=time.perf_counter();cpu=time.thread_time();encoded=json.dumps({'result':result});encode_ms=(time.perf_counter()-begin)*1000;encode_cpu=(time.thread_time()-cpu)*1000
  diag={'sqlMs':sql_ms,'sqlCpuMs':sql_cpu,'decodeMs':decode_ms,'decodeCpuMs':decode_cpu,'encodeMs':encode_ms,'encodeCpuMs':encode_cpu,'bytes':len(encoded),'rows':len(result) if isinstance(result,list) else 0,'peakRssKB':resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,'version':sqlite3.sqlite_version}
  print(encoded[:-1]+',"diag":'+json.dumps(diag)+'}')
 except Exception as e:print(json.dumps({'error':str(e),'sqliteCode':getattr(e,'sqlite_errorcode',None)}))
c.close()
`;
  const worker = spawn('python3', ['-u', '-c', program, databasePath]);
  if (active) active.workerPids.push(worker.pid);
  let buffer = '', closing = false; const pending = [];
  const close = new Promise((resolve, reject) => { worker.once('error', reject); worker.once('close', (code, signal) => {
    closing = true;
    if (pending.length || (code !== 0 && signal !== 'SIGTERM')) { const e = Error('Diagnostic SQLite worker closed before completion'); for (const p of pending.splice(0)) p.reject(e); reject(e); } else resolve();
  }); });
  worker.stdout.on('data', chunk => {
    buffer += chunk;
    while (buffer.includes('\n')) {
      const at = buffer.indexOf('\n'), encoded = buffer.slice(0, at); buffer = buffer.slice(at + 1);
      const before = codecPhase; codecPhase = 'harness'; const reply = JSON.parse(encoded); codecPhase = before;
      const task = pending.shift(); if (!task) throw Error('Unmatched diagnostic reply');
      if (active) {
        active.rpc.push([task.started, performance.now()]);
        const b = bucket(task.category); const d = reply.diag;
        if (d) {
          active.sqliteVersion = d.version;
          const q = active.queries[task.queryKey] ??= {count:0,sqlWallMs:0,sqlCpuMs:0,rpcMs:0,maxRpcMs:0,bytes:0,rows:0};
          const rpcMs=performance.now()-task.started;q.count++;q.sqlWallMs+=d.sqlMs;q.sqlCpuMs+=d.sqlCpuMs;q.rpcMs+=rpcMs;q.maxRpcMs=Math.max(q.maxRpcMs,rpcMs);q.bytes+=d.bytes;q.rows+=d.rows;
          b.count++; b.wallMs += d.sqlMs; b.cpuMs += d.sqlCpuMs; b.bytes += d.bytes; b.rows += d.rows;
          for (const [name, wall, cpu] of [['harness:pythonDecode', d.decodeMs, d.decodeCpuMs], ['harness:pythonEncode', d.encodeMs, d.encodeCpuMs]]) { const v = bucket(name); v.count++; v.wallMs += wall; v.cpuMs += cpu; }
          active.peakPythonRssBytes = Math.max(active.peakPythonRssBytes ?? 0, d.peakRssKB * 1024);
        }
      }
      if (reply.error) task.reject(Object.assign(Error(reply.error), { sqliteCode: reply.sqliteCode })); else task.resolve(reply.result);
    }
  });
  function query(kind, sql, args = []) {
    if (closing) return Promise.reject(Error('Closed diagnostic SQLite worker'));
    const queryKey = sql.replace(/\s+/g, ' ').trim().slice(0, 400);
    const category = /^(BEGIN|COMMIT|ROLLBACK)\s*$/.test(sql) ? `sql:${sql}` : /SELECT key,value FROM app_metadata WHERE substr/.test(sql) ? 'sql:snapshotFullScan'
      : /SELECT key,value FROM app_metadata WHERE key IN/.test(sql) ? 'sql:snapshotExactKeys' : `sql:${kind}`;
    return new Promise((resolve, reject) => {
      const before = codecPhase; codecPhase = 'harness'; const encoded = JSON.stringify({ kind, sql, args }); codecPhase = before;
      pending.push({ resolve, reject, category, queryKey, started: performance.now() }); worker.stdin.write(encoded + '\n');
    });
  }
  let stopped;
  return { worker, db: { execAsync: sql => query('exec', sql), getAllAsync: (sql, ...args) => query('read', sql, args),
    getFirstAsync: async (sql, ...args) => (await query('read', sql, args))[0] ?? null,
    runAsync: (sql, ...args) => query('write', sql, args), withTransactionAsync: async task => {
      await query('exec', 'BEGIN'); try { await task(); await query('exec', 'COMMIT'); } catch (e) { await query('exec', 'ROLLBACK'); throw e; }
    } }, stop: () => { stopped ??= (async () => { worker.stdin.end(); await close; })(); return stopped; } };
}

export function createNativeHarness(Database, databasePath) {
  const db = new Database(databasePath); let closed = false;
  if (active) active.sqliteVersion = db.prepare('SELECT sqlite_version() AS version').get().version;
  const call = (kind, sql, args = []) => {
    const start = performance.now(); const cpu = process.cpuUsage(); let value;
    try { value = kind === 'exec' ? db.exec(sql) && undefined : kind === 'read' ? db.prepare(sql).all(...args) : db.prepare(sql).run(...args); return Promise.resolve(value); }
    catch (e) { return Promise.reject(e); }
    finally { const b = bucket(`native:${kind}`); if (b) { b.count++; b.wallMs += performance.now() - start; b.cpuMs += Object.values(process.cpuUsage(cpu)).reduce((a, b) => a + b, 0) / 1000; b.rows += Array.isArray(value) ? value.length : 0; } }
  };
  return { db: { execAsync: sql => call('exec', sql), getAllAsync: (sql, ...args) => call('read', sql, args),
    getFirstAsync: async (sql, ...args) => (await call('read', sql, args))[0] ?? null, runAsync: (sql, ...args) => call('write', sql, args),
    withTransactionAsync: async task => { await call('exec', 'BEGIN'); try { await task(); await call('exec', 'COMMIT'); } catch (e) { await call('exec', 'ROLLBACK'); throw e; } },
  }, stop: async () => { if (!closed) { closed = true; db.close(); } } };
}
