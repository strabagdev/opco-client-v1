// @ts-expect-error Node types are intentionally absent from the Expo config.
import { readFileSync } from "node:fs";
// @ts-expect-error Node types are intentionally absent from the Expo config.
import { EventEmitter } from "node:events";
import ts from "typescript";
import { describe, expect, it, vi } from "vitest";

// Execute the real private fixtures, without importing their suite-level hooks.
function fixture(kind: "batch" | "prewarm") {
  const path = kind === "batch"
    ? "src/lib/state-update-current-batch.sqlite.test.ts"
    : "src/lib/state-update-prewarm-current-investigation.test.ts";
  const ast = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true);
  const names = kind === "batch" ? ["sqliteFile"] : ["stopAfterWorkerClose", "sqliteHarness"];
  const declarations = ast.statements.filter((node): node is ts.FunctionDeclaration =>
    ts.isFunctionDeclaration(node) && names.includes(node.name?.text ?? ""));
  expect(declarations).toHaveLength(names.length);
  const worker = Object.assign(new EventEmitter(), {
    stdout: new EventEmitter(),
    stdin: { write: vi.fn(), end: vi.fn() },
    kill: vi.fn(() => true),
  });
  const js = ts.transpileModule(declarations.map(node => node.getText(ast)).join("\n"), {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const make = new Function("spawn", "PYTHON_SQLITE_SCRIPT_EXECUTOR", "vi", `${js}; return ${names.at(-1)};`)(() => worker, "", vi);
  const result = make("unused-synthetic-path");
  return { worker, db: kind === "batch" ? result : result.db, stop: kind === "batch" ? result.closeAsync : result.stop };
}

for (const kind of ["batch", "prewarm"] as const) describe(`${kind} SQLite fixture terminal state`, () => {
  it("settles outstanding RPCs at stdio close, without waiting for an impossible reply", async () => {
    const f = fixture(kind);
    const primary = new Error("controlled worker failure");
    let error: unknown;
    const pending = f.db.execAsync("SELECT 1").catch((value: unknown) => { error = value; });
    const stopped = f.stop().catch(() => undefined);
    f.worker.emit("error", primary);
    f.worker.emit("exit", 1, null);
    f.worker.emit("close", 1, null);
    await stopped;
    expect(error).toBe(primary);
    await pending;
  });

  it("rejects new work after shutdown begins without writing to ended stdin", async () => {
    const f = fixture(kind);
    const stopped = f.stop();
    let error: unknown;
    const rejected = f.db.execAsync("SELECT 1").catch((value: unknown) => { error = value; });
    f.worker.emit("exit", 0, null);
    f.worker.emit("close", 0, null);
    await stopped;
    expect(f.worker.stdin.write).not.toHaveBeenCalled();
    expect(error).toBeInstanceOf(Error);
    await rejected;
  });

  it("does not complete shutdown at exit before stdio close, and drains valid replies", async () => {
    const f = fixture(kind);
    const pending = f.db.execAsync("SELECT 1");
    let completed = false;
    const stopped = f.stop().then(() => { completed = true; });
    f.worker.emit("exit", 0, null);
    await Promise.resolve(); // process the exit event, without elapsed-time assumptions
    await Promise.resolve();
    expect(completed).toBe(false);
    f.worker.stdout.emit("data", '{"result":null}\n');
    f.worker.emit("close", 0, null);
    await stopped;
    await expect(pending).resolves.toBeNull();
  });

  it("is single-flight and rejects work after an unexpected close", async () => {
    const f = fixture(kind);
    f.worker.emit("exit", 0, null);
    f.worker.emit("close", 0, null);
    const first = f.stop();
    expect(f.stop()).toBe(first);
    await first;
    let error: unknown;
    const rejected = f.db.execAsync("SELECT 1").catch((value: unknown) => { error = value; });
    await Promise.resolve();
    expect(error).toBeInstanceOf(Error);
    await rejected;
    expect(f.worker.stdin.write).not.toHaveBeenCalled();
    expect(f.worker.stdin.end.mock.calls.length + f.worker.kill.mock.calls.length).toBeLessThanOrEqual(1);
  });
});
