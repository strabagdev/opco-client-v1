## V2 bounded continuation

V2 reuses the validated V1 timing data and runs only the candidate: set `OPCO_LF_VARIANTS=new` for prepare/build/run, and use a fresh private lab with five schemas/profiles. The standard seed, 500/150/30-day volumes, network conditions, probe and warmup stay unchanged. `OPCO_LF_CORE_ROOT` points to a **temporary copy** of the already built published Core, so no other worktree/build is modified. The launcher uses its own `process.execPath` so a minimal private environment cannot accidentally select system Node18 instead of Node20. Additional diagnostic-only preparation timestamps observe the new work outside the coordinator; their overhead is not subtracted. No V1/V3/S07 matrix is repeated.

The original V1 procedure below remains available for future explicitly authorized comparisons.

# OPCO bounded Local-first benchmark

This is diagnostic infrastructure, never imported by the application. It compares the published V3 source and a candidate using the same instrumented production-export process and the actual UI API/session/store (no second login). Chromium, Playwright, PostgreSQL and private synthetic fixtures are external prerequisites; they are not added to the application dependencies.

The database target is strictly localhost:25442, role `lf_owner`, database `lf_test`. Each of ten schemas starts independently with **500 people, 150 historical withdrawals, five withdrawals total per day over 30 days**, one contract and one Attendance view. Auxiliary RECORDS/STATE_UPDATE fixtures support preparation and directed functional checks; they are identical between variants. No FACT/S07 is activated. `seed.cjs` rejects other targets and nonempty schemas. Business data/IDs are deterministic; synthetic login secrets are random and written only to the private lab, never Git.

Set these explicit paths:

```
OPCO_LF_LAB_ROOT=/tmp/opco-local-first-<unique-run>
OPCO_LF_CLIENT_ROOT=<candidate worktree>
OPCO_LF_BASELINE_ROOT=<read-only published V3 worktree>
OPCO_LF_CORE_ROOT=<clean published Core worktree, dependencies already available>
OPCO_LF_BROWSER_TOOLS=<directory containing package.json and installed playwright>
OPCO_LF_CHROMIUM=<actual Chromium executable>
```

Export the variables. Use a new private directory per run, preserve old runs, and verify the baseline SHAs/diffs before using them. Never point this harness at production. Keep the Core source at the same published SHA for both variants. PostgreSQL 16 was used in this iteration; no migration changes are introduced.

1. Start `python3 postgres.py` in a separate foreground process. It creates a fresh UTF8 cluster, applies existing migrations to a synthetic starter schema, and writes private synthetic API configuration. It stops on `<lab>/stop-pg-utf8` or interruption, preserving its files.
2. Run `python3 prepare.py`. It applies existing migrations and seeds each independent schema. It never clones active schemas or copies revision-trigger tables.
3. Build Core with `npm run build:webpack` and the lab's synthetic configuration, without regenerating shared dependencies. Run `node build.mjs` for two disposable diagnostic Client exports. Source worktrees are read only during this step. Diagnostic release versions differ; runtime instrumentation is identical.
4. Run `node run.mjs`. It starts **one** published Core process and **one** Chromium profile at a time; restarts Core on the selected schema between series; enforces one tab/profile. The browser proxy is localhost:26450 and Core localhost:26451. External browser URLs are blocked. The actual service worker and OPFS run in the profile.
5. Run `node summarize.mjs`. Optionally run `node functional.mjs` after the benchmark for the directed RECORDS lost-response/reopen/stale-edit check. It reuses the new/reconnect profile, writes only synthetic local data, and deliberately leaves the final conflict pending; do not run it twice without inspecting that preserved work. Preserve sample JSON, resources, assertions and failed attempts privately. Do not copy profiles, databases, credentials, logs, generated exports or private configuration into Git.

Each variant has exactly ten measured captures in normal online, offline, consecutive online, sync with pending work, and reconnect with pending work. No automatic retries or expansion of cohorts. The last two start with twenty additional unmeasured synthetic pending operations and a declared **250 ms workflow POST proxy delay**, identical for both variants; it models an active backlog, not a failure timeout. Sync is never disabled while online. Initial history is still150. Backlog is additional work, reported separately. Each scenario has a fresh schema/profile and preparation/cache state. Warmup means login, complete preparation, opening Attendance and selection without saving; no unreported warmup captures.

The primary metric is trusted Registrar pointerdown → trusted first character accepted in the automatically focused clean input **and retained** through completion of the next RUT/selection and later responses. Readiness/COMMIT/ACK are separate metrics, not substitutes. DOM observation triggers CDP input without Playwright's actionability wait as the clock. CDP transport latency remains included in the main metric for both variants. There is no human typing/search/selection duration in that metric. Offline ACK is not applicable; later reconciliation is reported separately.

Every measured intention is checked against local row/outbox, original request key, completed Core receipt, remote record/version/values and PRAGMA integrity_check. Full current-day history is checked too. The report must disclose any missing resource, sample, capability or incomplete series. With n=10, medians/maxima/individual samples are primary; p95 would be only descriptive. Never declare publication GO from this bounded benchmark.
