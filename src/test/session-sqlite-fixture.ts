// Test-only SQLite adapter, reused verbatim from the reviewed CREATE recovery fixture.
// @ts-expect-error Node types are intentionally absent from Expo tsconfig.
import { spawn } from "node:child_process";
import { PYTHON_SQLITE_SCRIPT_EXECUTOR } from "./sqlite-script";
export function fileDatabase(path: string) {
  const worker = spawn("python3", ["-u", "-c", `
import sqlite3,json,sys
c=sqlite3.connect(sys.argv[1],isolation_level=None)
c.row_factory=sqlite3.Row
${PYTHON_SQLITE_SCRIPT_EXECUTOR}
for line in sys.stdin:
 try:
  q=json.loads(line);sql=q['sql'];args=q.get('args',[])
  if q['kind']=='exec':
   if sql.strip() in ('BEGIN','COMMIT','ROLLBACK'):c.execute(sql)
   else:exec_sqlite_script(sql)
   result=None
  else:
   cur=c.execute(sql,args)
   result=[dict(r) for r in cur.fetchall()] if q['kind']=='read' else {'changes':cur.rowcount}
  print(json.dumps({'result':result}))
 except Exception as e:print(json.dumps({'error':str(e)}))
c.close()
`, path]);
  const queue: { resolve(value: unknown): void; reject(error: Error): void }[] = [];
  let buffer = "", closing = false, failure: Error | undefined;
  worker.stdout.on("data", (chunk: string) => {
    buffer += chunk;
    while (buffer.includes("\n")) {
      const end = buffer.indexOf("\n"), reply = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
      const task = queue.shift();
      if (!task) { failure ??= new Error("Unexpected SQLite fixture response"); continue; }
      if (reply.error) task.reject(new Error(reply.error)); else task.resolve(reply.result);
    }
  });
  worker.on("error", (error: Error) => { failure ??= error; });
  const stopped = new Promise<void>(resolve => worker.once("close", (code: number | null) => {
    closing = true;
    if (code !== 0 || queue.length) failure ??= new Error("SQLite worker closed with unfinished work");
    for (const task of queue.splice(0)) task.reject(failure!);
    resolve();
  }));
  const query = (kind: string, sql: string, args: unknown[] = []) => new Promise<unknown>((resolve, reject) => {
    if (closing) { reject(failure ?? new Error("SQLite fixture is closing")); return; }
    queue.push({ resolve, reject }); worker.stdin.write(JSON.stringify({ kind, sql, args }) + "\n");
  });
  const control = { afterWrite: async (_sql: string) => {}, afterRead: async (_sql: string) => {}, afterCommit: async () => {} };
  return {
    control,
    execAsync: (sql: string) => query("exec", sql),
    getAllAsync: async <T>(sql: string, ...args: unknown[]) => await query("read", sql, args) as T[],
    getFirstAsync: async <T>(sql: string, ...args: unknown[]) => {
      const result = (await query("read", sql, args) as T[])[0] ?? null;
      await control.afterRead(sql);
      return result;
    },
    runAsync: async (sql: string, ...args: unknown[]) => { const result = await query("write", sql, args); await control.afterWrite(sql); return result; },
    withTransactionAsync: async (task: () => Promise<void>) => {
      await query("exec", "BEGIN");
      try { await task(); await query("exec", "COMMIT"); await control.afterCommit(); }
      catch (error) { await query("exec", "ROLLBACK"); throw error; }
    },
    closeAsync: async () => { if (!closing) { closing = true; worker.stdin.end(); } await stopped; if (failure) throw failure; },
  };
}

