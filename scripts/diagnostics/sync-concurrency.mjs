// Independent, uncensored benchmark. Original *.test.ts files and deadlines are never edited.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const options = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => v.startsWith('--') ? [...a, [v.slice(2), all[i + 1]]] : a, []));
const source = path.resolve(options.source ?? root), out = path.resolve(options.out ?? '/tmp/opco-concurrency-diagnostic');
const iterations = Number(options.iterations ?? 30), backend = options.backend ?? 'python';
if (!out.startsWith('/tmp/opco-') || fs.existsSync(out) || !Number.isInteger(iterations) || iterations < 1 || !['python', 'native'].includes(backend)) throw Error('Fresh /tmp/opco-* output, positive iterations and python/native backend required');
fs.mkdirSync(out, { recursive: true });
const runtime = path.join(out, 'runtime'); fs.mkdirSync(runtime);
for (const entry of ['src', 'app', 'scripts', 'assets', 'package.json', 'package-lock.json', 'tsconfig.json', 'vitest.config.mjs', 'metro.config.js', 'app.json', 'babel.config.js', 'expo-env.d.ts', 'release-version.json']) {
  if (fs.existsSync(path.join(source, entry))) fs.cpSync(path.join(source, entry), path.join(runtime, entry), { recursive: true });
}
fs.symlinkSync(fs.realpathSync(path.join(source, 'node_modules')), path.join(runtime, 'node_modules'), 'dir');
const original = fs.readFileSync(path.join(source, 'src/lib/state-update-prewarm-current-investigation.test.ts'), 'utf8');
const parsed = ts.createSourceFile('canonical.ts', original, ts.ScriptTarget.Latest, true);
const titles = ['bounds requests, preserves all events without duplicates and keeps partial latest separate', 'repeated partial preparation preserves append intentions, conflicts and outbox byte for byte'];
const bodies = new Map();
function find(node) { if (ts.isCallExpression(node) && node.arguments[0] && ts.isStringLiteral(node.arguments[0]) && titles.includes(node.arguments[0].text)) bodies.set(node.arguments[0].text, node.arguments[1].getText(parsed)); ts.forEachChild(node, find); }
find(parsed); if (bodies.size !== 2) throw Error('Both original A/B scenario bodies required');
const boundary = original.indexOf('describe("characterization:'); if (boundary < 0) throw Error('Canonical fixture boundary changed');
let prefix = original.slice(0, boundary); const edits = [];
for (const statement of parsed.statements) {
  if (statement.getStart(parsed) >= boundary) break;
  if (ts.isFunctionDeclaration(statement) && statement.name?.text === 'sqliteHarness') edits.push([statement.getStart(parsed), statement.end, 'function sqliteHarness(databasePath=":memory:"){return backend==="native"?createNativeHarness(NativeDatabase,databasePath):createPythonHarness(databasePath,PYTHON_SQLITE_SCRIPT_EXECUTOR);}']);
  if (ts.isExpressionStatement(statement) && ts.isCallExpression(statement.expression) && ['beforeEach', 'afterEach'].includes(statement.expression.expression.getText(parsed))) edits.push([statement.getStart(parsed), statement.end, '']);
}
// Attribute the synchronous fake server separately; A/B never open TCP or PostgreSQL.
function markFixture(node) {
  if (node.end < boundary && ts.isPropertyAssignment(node) && node.name.getText(parsed) === 'fetcher' && ts.isArrowFunction(node.initializer)) {
    const body = node.initializer.body;
    if (ts.isBlock(body)) { edits.push([body.getStart(parsed) + 1, body.getStart(parsed) + 1, 'return fixtureWork(()=>{']); edits.push([body.end - 1, body.end - 1, '});']); }
  }
  ts.forEachChild(node, markFixture);
}
markFixture(parsed);
for (const [a, b, replacement] of edits.sort((a, b) => b[0] - a[0])) prefix = prefix.slice(0, a) + replacement + prefix.slice(b);
prefix = prefix.replace('import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";', 'import { bench, expect as originalExpect, vi } from "vitest";');
const helper = path.join(runtime, 'concurrency-profile.mjs');
fs.copyFileSync(path.join(root, 'scripts/diagnostics/concurrency-profile.mjs'), helper);
const samples = path.join(out, 'completed-samples.jsonl');
const bench = `// @ts-nocheck -- generated diagnostic copy; not an original test or approval result.
import {createPythonHarness,createNativeHarness,startSample,markBody,finishBody,finishSample,installCodecs,fixtureWork,wrapExpect} from ${JSON.stringify(helper)};
const backend=${JSON.stringify(backend)};
const NativeDatabase=backend==='native'?(await import(${JSON.stringify(options['native-module'] ?? '/tmp/opco-concurrency-20261219/native-tools/node_modules/better-sqlite3/lib/index.js')})).default:null;
${prefix}
const expect=wrapExpect(originalExpect);
installCodecs();
const prewarmAssignedAppViewsOnce:typeof verified_prewarmAssignedAppViewsOnce=input=>verified_prewarmAssignedAppViewsOnce({...input,api:revisionCapableRecordsFixture(input.api)});
const cases=[['A',${bodies.get(titles[0])}],['B',${bodies.get(titles[1])}]];
for(const [name,operation]of cases)bench(name+' diagnostic only',async()=>{
 startSample(name,backend);let error;
 try {vi.clearAllMocks();__resetLocalDatabaseForTests();directory=mkdtempSync('/tmp/opco-concurrency-case-');harness=sqliteHarness(directory+'/cache.sqlite');sqlite.openDatabaseAsync.mockResolvedValue(harness.db);store=getLocalDatabase();await store.getSelectedContractId();markBody();await operation();finishBody();}
 catch(e){error=e;throw e;}
 finally {try{if(harness)await harness.stop();__resetLocalDatabaseForTests();if(directory)rmSync(directory,{recursive:true,force:true});}finally{finishSample(${JSON.stringify(samples)},error);}}
},{iterations:${iterations},time:0,warmupIterations:0,warmupTime:0});
`;
fs.writeFileSync(path.join(runtime, 'src/lib/opco-concurrency-diagnostic.bench.ts'), bench);
// Instrument ONLY this disposable source copy, never the application coordinator.
const coordinator = path.join(runtime, 'src/lib/local-db.ts');
let code = fs.readFileSync(coordinator, 'utf8');
code = code.replace('const queuedAtMs = Date.now();', 'const queuedAtMs = Date.now(); const __diagQueued=performance.now();');
code = code.replace('const startedAtMs = Date.now();', 'const startedAtMs = Date.now();const __diagStarted=performance.now();');
code = code.replace('completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs, "completed");', '(globalThis as any).__opcoConcurrencyProfile?.coordinator(name,__diagStarted-__diagQueued,performance.now()-__diagStarted);completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs, "completed");');
code = code.replace('completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs, "error");', '(globalThis as any).__opcoConcurrencyProfile?.coordinator(name,__diagStarted-__diagQueued,performance.now()-__diagStarted);completeSQLiteCoordinatorOperation(state, diagnostic, startedAtMs, "error");');
fs.writeFileSync(coordinator, code);
fs.writeFileSync(path.join(runtime, 'diagnostic.config.mjs'), `export default {test:{maxWorkers:1,benchmark:{include:['src/lib/opco-concurrency-diagnostic.bench.ts'],includeSamples:false,outputJson:${JSON.stringify(path.join(out, 'tinybench.json'))}}}};`);

const running = new Set(), loadRecords = []; let stopping = false;
function launch(args, cwd, label) {
  const log = fs.openSync(path.join(out, label + '.txt'), 'a');
  const child = spawn(process.execPath, args, { cwd, detached: true, env: process.env, stdio: ['ignore', log, log] });
  fs.closeSync(log); running.add(child); child.once('exit', () => running.delete(child)); return child;
}
function load(args, label) {
  if (stopping) return;
  const child = launch(args, root, label), row = { label, pid: child.pid, started: Date.now() }; loadRecords.push(row);
  child.once('exit', (exit, signal) => { Object.assign(row, { exit, signal, ended: Date.now() }); if (!stopping) load(args, label); });
}
if (options.condition === 'concurrent') {
  load(['node_modules/typescript/bin/tsc', '--noEmit'], 'load-typecheck');
  load(['node_modules/eslint/bin/eslint.js', '.'], 'load-lint');
}
const processSamples = [];
function sampleProcesses() {
  const processes = [];
  for (const id of fs.readdirSync('/proc').filter(x => /^\d+$/.test(x))) {
    try { const raw = fs.readFileSync(`/proc/${id}/stat`, 'utf8'), fields = raw.slice(raw.lastIndexOf(')') + 2).split(/\s+/); processes.push({ pid: Number(id), parent: Number(fields[1]), cpuTicks: Number(fields[11]) + Number(fields[12]), rss: Number(fields[21]) * 4096 }); } catch { /* Exited between samples. */ }
  }
  const owned = new Set([...running].map(p => p.pid)); let changed = true;
  while (changed) { changed = false; for (const p of processes) if (owned.has(p.parent) && !owned.has(p.pid)) { owned.add(p.pid); changed = true; } }
  processSamples.push({ at: Date.now(), processes: processes.filter(p => owned.has(p.pid)) });
}
const timer = setInterval(sampleProcesses, 200);
const child = launch([path.join(root, 'node_modules/vitest/vitest.mjs'), 'bench', '--run', '--config', 'diagnostic.config.mjs'], runtime, 'benchmark');
let exit;
try { exit = await new Promise((resolve, reject) => { child.once('exit', resolve); child.once('error', reject); }); }
finally {
  stopping = true; clearInterval(timer); sampleProcesses();
  for (const p of running) { try { process.kill(-p.pid, 'SIGTERM'); } catch { /* Own child already exited. */ } }
  fs.writeFileSync(path.join(out, 'resources.json'), JSON.stringify({ loadRecords, processSamples, condition: options.condition ?? 'isolated', source, backend, iterations, originalTimeoutsUnchanged: true }, null, 2));
}
const completed = fs.existsSync(samples) ? fs.readFileSync(samples, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse) : [];
const summary = ['A', 'B'].map(caseName => {
  const rows = completed.filter(x => x.caseName === caseName), times = rows.map(x => x.bodyMs).filter(Number.isFinite).sort((a, b) => a - b);
  const percentile = p => times[Math.ceil(p * times.length) - 1];
  return { caseName, n: rows.length, completed: rows.filter(r => r.completed).length, overOriginalDeadline: times.filter(t => t > 5000).length, p50: percentile(.5), p95: percentile(.95), p99: percentile(.99), max: times.at(-1) };
});
fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify({ exit, summary, notOriginalTestApproval: true }, null, 2));
console.log(JSON.stringify({ exit, summary, notOriginalTestApproval: true }));
process.exitCode = exit || (summary.some(s => s.n !== iterations || s.completed !== iterations) ? 1 : 0);
