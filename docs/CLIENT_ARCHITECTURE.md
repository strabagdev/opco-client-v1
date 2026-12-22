## Local-first V2.1 — 22-12-2026

El coordinador de pending work distingue relevo de comandos nuevos tras un pase saludable, recuperación de operaciones fallidas y recuperación global. Sólo identidades elegibles todavía no observadas extienden inmediatamente el vuelo combinado; fallos reales y snapshots sin progreso mantienen recuperación. Retry-After explícito limita la admisión y el lote. No hay motor, Worker, migración o protocolo nuevos; OPFS, atomicidad/outbox, idempotencia y bases de edición no cambian. [Evidencia y límites](LOCAL_FIRST_V21_20261222.md).

# Opco Client Architecture

This is the canonical architecture map for the real Opco Client codebase. It documents the current implementation, not the intended future product. If a behavior is unclear or only partially implemented, it is marked `UNKNOWN`, `PARTIAL`, or `GAP`.

Read this together with:

- `AGENTS.md`
- `README.md`
- `docs/STATE_UPDATE.md`
- Operational Core `docs/ARCHITECTURE.md`
- Operational Core `docs/STATE_UPDATE.md`
- Operational Core `docs/EXTERNAL_API.md`

## Purpose

Opco Client is one generic Expo SDK 57 / React Native / Expo Web application for multiple organizations, contracts, and AppViews. It renders assigned AppViews, stores local cache and unresolved local intent in SQLite, synchronizes with Operational Core, and supports a PWA shell for web cold start.

Operational Core is the source of truth while online. SQLite is not a second authoritative database; it is a cache plus durable storage for unresolved local intent.

## Local-first V2 — transaction-local read window

Remote RECORDS values are copied/serialized before coordinator admission. Complete reconciliation reuses its existing scoped row read and one pending-reference batch in the same transaction; proofs are consumed once per remote ID. Repeated IDs reread current SQL state. Generation, versions, live scope, pending commands and full coverage are revalidated inside the indivisible transaction. No cross-transaction cache, new Worker, storage/protocol change or Core change. Network and SDK SQLite Worker parallelism pre-existed; application transforms remain on the main JS thread. [Bounded V2 results](LOCAL_FIRST_V2_20261221.md).

## Local-first scheduling — bounded 2026-12-21 iteration

`local-db.ts` uses `sqlite-work-queue.ts` inside the existing singleton. Explicit interactive RECORDS/STATE_UPDATE transactions may overtake reviewed pending background transactions; unknown SQL, receipts, lifecycle and migration work remain FIFO causal fences. Active transactions are never interrupted. Background work yields one event-loop turn before dispatch and receives service after at most three interactive overtakes. No new outbox, schema, API, business policy or offline authority is introduced. Durable commit still precedes UI release; network confirmation remains separate. Results are mixed and this is not publication approval. See [implementation, measurements and limits](LOCAL_FIRST_SHARED_ENGINE_20261221.md).

## System Boundaries

| Boundary | Responsibility | Not responsible for |
| --- | --- | --- |
| Opco Client | UI, navigation, local cache, outbox, sync orchestration, diagnostics, PWA shell. | Server authorization, final validation, audit persistence, canonical record mutation. |
| SQLite / OPFS | Local renderable snapshots, pending operations, metadata, telemetry. | Authoritative business truth or HTTP response cache. |
| Service worker | Offline app shell, static assets, navigation fallback. | API data, SQLite, OPFS writes, sync. |
| Operational Core `/api/v1` | Authenticated source of truth, AppViews, entity definitions/records, workflows, idempotency. | Client local queue, device storage recovery. |

## App Shell Status

The header status is one non-interactive icon-and-text indicator. On wide layouts, equal flexible left, center, and right zones center it against the complete header: back/logo on the left and Diagnostics/user on the right. Compact layouts place status in a centered full-width second row. No absolute positioning is used, and long labels can wrap. It has no press handler or button role. Its polite live-region announcement changes only when the resolved status changes, not for elapsed-time ticks. The same `resolveAppShellStatusIndicator()` result feeds the header and synchronization diagnostics.

| Priority | Header label | Source |
| --- | --- | --- |
| 1 | `Requiere atención` | Retained storage recovery, error, conflict, or visible-experience failure. |
| 2 | `Guardado localmente` / `Guardado en Opco` | Latest scoped write result, combined with active upload, offline state, and reliable pending count. |
| 3 | `Sin conexión` | Browser connectivity is not online; a reliable pending count is appended when present. |
| 4 | `Sincronizando cambios…` | A real pending-operation upload is active. |
| 5 | `Sincronización confirmada` | A sync run completed server-confirmed operations. |
| 6 | `Comprobando disponibilidad` | Operational Core readiness is active. |
| 7 | `Restaurando sesión` | Authentication restoration is active. |
| 8 | `Actualizando <experience>…` | One or more visible-experience reads/updates are active; reliable pending work is appended. |
| 9 | `N cambios pendientes` | Durable work exists without an active upload. |
| 10 | `Listo` | Online with no relevant activity, pending work, or known problem. |

`Listo` does not assert that every experience is preloaded or that unqueried data is fresh. Offline preparation remains separate and does not activate the global indicator by itself.

Durable pending work, retained errors, conflicts, and offline state remain explicit through their own static status/feedback and do not depend on animation alone. PANEL refreshes and AppView offline preparation are read/cache work, not pending-change sync, so they do not animate the global sync dot. Offline preparation remains observable in the existing PWA feedback and diagnostics, including its persisted status and current/last stage.

### Screen Read Loading Presentation

Screen read feedback is local to the renderer and is separate from header activity, offline preparation progress and write feedback. The shared `ReadLoadingIndicator` is indeterminate because these reads have no measurable item total. Initial load uses `Cargando…`; a same-scope refresh uses `Actualizando…` while compatible content remains mounted. Empty, offline-unavailable and error outcomes are terminal static states. Reduced-motion preference leaves the segment static, and accessible progress semantics expose the label without a fabricated percentage.

| Surface | Compatibility key retained during refresh |
| --- | --- |
| Home | owner + contract |
| RECORDS | owner + contract + entity + debounced search |
| Attendance | selected date |
| STATE_UPDATE | response date when the workflow is dated |
| PANEL | dataset + normalized filters + search + page + page size |
| REPORT | exact range/month or current-status search query |

A scope change hides incompatible content before its request settles. Existing request sequence, cancellation or mounted guards own late-response rejection. The presentation layer does not issue requests and does not alter cache-first RECORDS, exact PANEL/REPORT snapshots, retry/timeout policy, prewarm, outbox or synchronization. Contextual write and load-more indicators remain attached to their controls; a pending write is never presented as read loading.

A persisted offline-preparation `running` diagnostic may describe an interrupted prior runtime, so
it is diagnostic evidence rather than proof of a currently active operation. Only the in-memory
active-run set produces the loading message and spinner. Persisted `running` without an active run
is shown as `Preparacion anterior interrumpida.` without animation; persisted `failed` is shown as
the static `Preparacion sin conexion incompleta.` warning; `completed` produces no banner.

Before this separation, `offlinePreparationDiagnostics.status === "running"` entered the same `working` branch as auth restoration, readiness, and pending-work sync, producing the same amber pulse. This code-level ambiguity is confirmed and covered by regression tests. It does not establish which branch caused a historical device episode: attribution requires the affected device's PWA preparation timestamps plus STATE_UPDATE and RECORDS activity captured for that episode. The current diagnostics do not persist one atomic snapshot of every header input.

The global diagnostics modal has a `Sincronización` tab derived from the same `resolveAppShellStatusIndicator()` result and source values used by the header. It does not own sync state or trigger work. Its checklist maps evidence as follows:

Visible-experience activity is an in-memory observation layer, distinct from persisted performance history. The generic AppView route reports its bootstrap before a renderer exists; RECORDS, PANEL, REPORT, attendance, and state-update then report their existing active counts and safe outcomes without creating requests, polling, delays, or cache transitions. Runs are scoped by owner, contract, and AppView; concurrent work remains active until every reported operation finishes, and stale reports from an old route cannot overwrite the current scope. PANEL reports concurrent module/dataset work and retained partial failures. A failed refresh remains visible until a later successful refresh or scope exit; cancellation is never rewritten as success.

Write feedback is a separate transient input to the same resolver, not a second notification or synchronization engine. RECORDS reports `local-saved` only after its atomic SQLite snapshot/outbox transaction commits. Offline workflow adapters do the same after their shared STATE_UPDATE transaction; direct online workflow writes report `server-confirmed` only after a successful Opco response. The snapshot is scoped by owner, contract, and AppView and carries a monotonic presentation id, so a stale timeout or a callback from another route cannot clear a newer result. It remains visible for `3,500 ms`; that timeout controls presentation only and never infers completion, changes outbox state, or drives requests. A local save remains explicitly distinct from pending work, active sending, and server-confirmed sync, and it outranks concurrent read activity so a refresh cannot hide a write result.

The synchronization checklist includes visible-experience activity and the latest scoped write result, with safe result/error code, count, timestamp, and generated run references. The existing synchronization history captures their state transitions; there is no parallel write history. The synchronization copy includes the same information but never record values, payloads, searches, tokens, or personal data. Generic duplicate RECORDS cache wording and workflow local-save confirmations are suppressed only where the header provides an equivalent status. Initial loading, empty states, pending badges, offline/partial-coverage warnings, contextual field errors, conflicts, destructive confirmations, retries, and recovery actions remain local to their experiences. PANEL's `Datos guardados` text remains because it describes read provenance rather than write success.

The modal is a viewport-bounded three-region layout: a non-shrinking header, a non-shrinking horizontally scrollable tab bar, and one flexible vertical content viewport shared by `Sincronización`, PWA, STATE_UPDATE, and RECORDS. Compact widths expose horizontal tab scrolling; long values wrap inside the content width, and copy actions retain their own success/error feedback. Embedded STATE_UPDATE content does not create a second vertical scroll. The previous clipping came from allowing fixed navigation regions to shrink inside a max-height panel while the embedded STATE_UPDATE panel also imposed an independent `520px` scroll viewport.

| Check | Source | Important limitation |
| --- | --- | --- |
| Browser connectivity | Canonical NetInfo classification plus persisted connectivity `updatedAt`. | `online` does not prove Operational Core is ready or authenticated. |
| Session | SessionProvider status and active auth-restoration flag. | Runtime transition time is memory-only when no persisted request timestamp exists. |
| Service availability | Active readiness flag, reconnect preflight, and current readiness activity/run id. | No check is reported as successful without a known completion/confirmation timestamp. |
| Local pending changes | Scoped SQLite `pending_operations` count. | Pending is durable state, not evidence that an upload is currently running. |
| Sending changes | Pending-work runtime flag plus last STATE_UPDATE run metadata. | `noop` means no selected work and is not called a complete sync. |
| Receive/local update | Known completed activity and visible read-connectivity failure. | A completed refresh may be partial; the checklist says so and does not claim a complete snapshot. |
| Visible experience | In-memory scoped activity reported by the mounted RECORDS, PANEL, REPORT, attendance, or state-update renderer. | It describes current reads/updates, not performance history or cache completeness. |
| Write result | In-memory scoped confirmation emitted after an atomic local commit or successful direct server response. | Local commit does not mean server synchronization; expiration affects presentation only. |
| Errors/conflicts | Retained RECORDS and STATE_UPDATE summaries. | Counts remain visible without animation when no operation is active. |
| Offline preparation | Persisted prewarm telemetry plus a separate in-memory active-run set. Each run has a safe run id, real trigger and processed/failed/total counts. | Processed includes every terminal AppView result and is not a claim that each AppView is available offline. Persisted `running` without a run observed in this runtime is interrupted diagnostic evidence, not active sync or an upload. |

The synchronization history is intentionally memory-only. It records derived process transitions, not renders or timer ticks, and keeps the newest 50 events. Each event contains timestamp, process, previous/new readable state, sanitized reason, and an existing safe run id when available. It is isolated by the current owner/contract scope and cleared when that scope disappears or changes. It never stores tokens, request/response payloads, field values, names, emails, or raw business records. Diagnostic failures must not affect the sync engines.

To capture a future persistent amber pulse, open `Diagnóstico > Sincronización` while it is occurring and use `Copiar diagnóstico de sincronización`. The copy distinguishes current state from historical events and can be correlated with `PWA > Preparación offline`, `STATE_UPDATE`, and `RECORDS`. Because this history starts when the current app runtime mounts and is not persisted, it cannot confirm an earlier incident that was not captured.

## Web Security Boundary

Web auth currently keeps the short-lived API access token in `localStorage` so the app can restore an offline-capable session after reload. The API refresh token is not readable by JavaScript on Web; Operational Core stores it in an `HttpOnly; Secure` cookie scoped to `/api/v1/auth` and rotates it server-side. Native keeps both access and refresh tokens in `expo-secure-store`.

This is a deliberate stage tradeoff, not equivalent security to native SecureStore. If attacker-controlled JavaScript executes in the page, it can read the Web access token until it expires. The client therefore relies on a restrictive Content Security Policy to reduce XSS/script injection risk, while keeping cookie-only/BFF access as future architecture work.

Current Web header intent:

- `Content-Security-Policy` is emitted by the static Web server.
- `script-src` is same-origin plus `wasm-unsafe-eval` for Expo SQLite/WebAssembly; it does not allow `unsafe-eval`.
- `style-src` still allows `unsafe-inline` because Expo/RN Web emits inline runtime styles and the exported HTML includes an inline reset style.
- `connect-src` is same-origin plus the configured Operational Core API origin, with `https://web.opco.cl` as the production API origin.
- `worker-src` is same-origin plus `blob:` for Web/runtime workers.
- Service worker cache remains shell/assets only and does not cache `/api/*` or `https://web.opco.cl/api/v1/*`.

Security status: CSP hardening is `IMPLEMENTED`; removing browser-readable access tokens is still a `P2` architectural improvement.

## Auth Reconnect Boundary

Readiness and auth are separate boundaries. `GET /api/v1/ready` is a public readiness probe used by reconnect gating; it does not send the bearer token, does not require the refresh cookie, and must not trigger refresh or logout. A successful ready check only means Operational Core is reachable enough to attempt the next authenticated request.

The first authenticated request after reconnect may discover an expired access token. The intended flow is:

```text
authenticated request -> 401 TOKEN_EXPIRED -> AUTH_REFRESH -> new access token -> retry original request
```

For automatic pending-work sync, the lifecycle performs auth readiness after `/ready` and before business POSTs when the local access token is expired or within the five minute refresh margin. `AUTH_REFRESH` uses a separate `30_000 ms` timeout because losing a refresh response after server-side rotation is materially different from a normal idempotent business retry. If refresh times out or fails with a temporary infrastructure error, no STATE_UPDATE/RECORDS POST is sent for that run; pending intent remains durable for a later trigger.

Only a confirmed invalid session can clear local credentials automatically: revoked/expired/reused/missing refresh token, inactive refresh user/app, or a backend-confirmed `TOKEN_INVALID` on an authenticated request. Network failures, client timeouts, `503`, and `DB_UNAVAILABLE` during refresh are recoverable connectivity/server failures; they must preserve the local session and leave pending work durable for a later retry.

STATE_UPDATE diagnostics persist sanitized auth evidence. `requestHistory` can include `AUTH_REFRESH` entries with method, path template, timing, HTTP status, timeout flag, error code, and local request id. `lastSessionTermination` records the last manual or automatic session termination with reason, source, timestamp, error code, and sanitized request id. It does not persist tokens, cookies, payloads, names, raw owner ids, or form values.

## Layers

| Layer | Real modules | Notes |
| --- | --- | --- |
| 1. UI / navigation | `app/**`, `src/state/session.tsx`, renderer screens. | Expo Router routes and visible app state. |
| 2. AppView runtime | `src/renderers/use-app-view.ts`, `src/lib/app-navigation-cache.ts`, `src/lib/app-view-definitions-cache.ts`. | Loads assigned AppViews and prepared definitions. |
| 3. Renderer registry | `src/renderers/registry.ts`. | Maps `AppView.type` and `workflowKey` to renderers. |
| 4. Workflow adapters | `AttendanceWorkflow`, `StateUpdateWorkflow`, `attendance-offline.ts`, workflow logic helpers. | Attendance is an adapter/preset over `STATE_UPDATE`. |
| 5. Domain/offline logic | `offline-records.ts`, `state-update-offline.ts`, `record-form.ts`, `entity-record-display.ts`. | Pure-ish rules for cache, forms, identity, conflicts, exact intent. |
| 6. Persistence/cache | `local-db.ts`, `local-db-recovery.ts`, `token-storage.ts`, `session-persistence.ts`. | SQLite singleton, schema migrations, local storage. |
| 7. Sync/orchestration | `pending-work-sync.ts`, `records-sync.ts`, `state-update-sync.ts`, `reconnect-sync.ts`, `state-update-refresh.ts`, `use-pending-work-lifecycle.ts`, `SessionProvider`. | Pending-work facade owns engine order; lifecycle trigger details live in a small hook; SessionProvider composes it; each engine is single-flight. |
| 8. Connectivity/lifecycle | `connectivity.ts`, `use-pending-work-lifecycle.ts`, `SessionProvider`, `AppState`, service worker helpers. | Connectivity is a signal, not proof of write success. |
| 9. API boundary | `opco-api.ts`, `config.ts`. | Envelope parsing, bearer auth, refresh, timeout, error taxonomy. |
| 10. Operational Core | External repo `/api/v1`. | Online authority, idempotency, audit, validation. |

## Dependency Graph

```mermaid
flowchart TD
  UI[UI and Expo Router] --> SessionProvider
  UI --> AppViews[AppView runtime]
  UI --> Registry[Renderer registry]
  SessionProvider --> TokenStorage[Token storage]
  SessionProvider --> Connectivity
  SessionProvider --> PendingLifecycle[Pending work lifecycle hook]
  PendingLifecycle --> Reconnect[Reconnect controller]
  SessionProvider --> RecordsSync[RECORDS sync]
  SessionProvider --> StateUpdateSync[STATE_UPDATE sync]
  SessionProvider --> SessionDiagnostics[Session diagnostics hook]
  SessionProvider --> LocalRecovery[Local database recovery hook]
  SessionDiagnostics --> Diagnostics
  AppViews --> AppViewCache[AppView caches]
  AppViews --> API[API client]
  Registry --> RecordsRuntime[RECORDS runtime]
  Registry --> StateUpdateRuntime[STATE_UPDATE runtime]
  Registry --> Attendance[Attendance adapter]
  RecordsRuntime --> RecordsOffline[RECORDS offline logic]
  StateUpdateRuntime --> StateUpdateOffline[STATE_UPDATE offline logic]
  Attendance --> StateUpdateOffline
  RecordsSync --> Outbox[pending_operations]
  StateUpdateSync --> Outbox
  RecordsOffline --> SQLite[(SQLite)]
  StateUpdateOffline --> SQLite
  AppViewCache --> SQLite
  Diagnostics --> SQLite
  API --> Core[Operational Core api v1]
  PWA[Service worker and PWA shell] --> UI
```

## Core Components

| Subsystem | Responsibility | Main files | Input | Output | Owned state | Dependencies | Source of truth | Errors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| App bootstrap | Mount Expo Router and session context. | `app/_layout.tsx`, `app/index.tsx`, `src/state/session.tsx`. | JS bundle, local token, SQLite state. | Authenticated/offline/anonymous route tree. | Session status. | Token storage, API, SQLite. | API when online, cached snapshot offline. | AUTH, NETWORK, SQLITE, STORAGE. |
| SessionProvider | Central session composition. | `src/state/session.tsx`. | Token, context, connectivity, selected contract, pending state. | Context value, refresh keys, recovery UI, diagnostics panel. | Token state, `me`, `context`, selected contract, sync summaries, refresh keys. | API, local DB, token storage, lifecycle/recovery/diagnostics hooks. | Mixed: API for auth/context, SQLite for cached context. | AUTH, NETWORK, SQLITE, CONNECTIVITY, UNKNOWN. |
| Auth/session | Login, refresh, restore, logout. | `opco-api.ts`, `session-logic.ts`, `token-storage.ts`. | Email/password, stored access token, refresh cookie/token. | Access token, offline session, anonymous state. | Web access token in localStorage; native tokens in SecureStore; ownerKey. | Operational Core auth endpoints. | Operational Core. | INVALID_CREDENTIALS, TOKEN_EXPIRED, refresh errors, NETWORK. |
| Organization/contract selection | Select current contract from `/context` and persist it. | `contract-selection.ts`, `session-persistence.ts`, `SessionProvider`. | Contracts, persisted contract id. | Active contract id. | `selected_contract_id` in `app_metadata`. | SQLite, context. | Operational Core context online. | missing contract, SQLITE. |
| AppView loading | Load assigned AppViews by contract with offline fallback. | `app-navigation-cache.ts`, `use-app-view.ts`, `app/(app)/index.tsx`. | `ownerKey`, `contractId`, token. | Sorted AppView list. | `app_views` snapshot. | API, SQLite. | Operational Core online. | NETWORK fallback, API auth/contract errors. |
| AppView definition cache | Prepare runtime metadata for AppViews. | `app-view-definitions-cache.ts`, `app-view-prewarm.ts`, `local-db.ts`. | Assigned AppViews, entity/workflow API responses. | Prepared definitions and offline availability. | `app_view_definitions`, `entity_definitions`; STATE_UPDATE target coverage in `app_metadata`. | API, SQLite. | Operational Core online. | NETWORK, CONTRACT, SQLITE, partial preparation. |
| Renderer registry | Choose renderer for an AppView. | `src/renderers/registry.ts`. | `AppView.type`, `config.workflowKey`. | React renderer component. | None. | Renderer modules, compatibility helper. | Code registry. | Unsupported renderer/workflow. |
| RECORDS runtime | Generic list/detail/new/edit/conflict UI for dynamic records. | `src/renderers/records/**`, `offline-records.ts`. | Entity definition, records query, local pending rows. | Records UI, local writes, conflict UI. | Component state; `entity_records`; `pending_operations`. | API, SQLite, records sync. | Operational Core online; SQLite offline/pending. | NETWORK, API, CONFLICT, SQLITE, validation. |
| STATE_UPDATE runtime | Generic workflow for operational state changes. | `StateUpdateWorkflow.tsx`, `state-update-offline.ts`, `state-update-sync.ts`. | Prepared AppView definition, subject/date/state/extras. | Remote or local state-update intent. | `entity_records`, `pending_operations`, diagnostics telemetry. | API, SQLite, sync. | Operational Core online; local intent until resolved. | CONFLICT, IDEMPOTENCY, NETWORK, TIMEOUT, SQLITE. |
| Attendance adapter | Attendance UX mapped to `STATE_UPDATE`. | `AttendanceWorkflow.tsx`, `attendance-offline.ts`, `attendance-workflow-logic.ts`. | Person, date, status option, optional observation, configured `contextFieldIds`. | State-update intent and Attendance-shaped UI. | Component state; last context option per owner/contract/AppView/fieldId in `app_metadata`; shared state-update storage. | State-update runtime, source Personas cache. | Operational Core online. | CONFLICT, NETWORK, SQLITE, missing prewarm, invalid remembered option. |
| SQLite lifecycle | Open, migrate, recover, reset local DB. | `local-db.ts`, `local-db-recovery.ts`. | Expo SQLite / OPFS availability. | Singleton `LocalDatabase`. | Global singleton state, schema version. | expo-sqlite. | Local device storage. | SQLITE_UNAVAILABLE, OPEN_FAILED, MIGRATION_FAILED, STORAGE_UNAVAILABLE, CORRUPTION_SUSPECTED, ACCESS_HANDLE_BUSY, UNKNOWN. |
| Outbox | Durable queue for unresolved writes. | `pending_operations` via `local-db.ts`, `offline-records.ts`, `state-update-offline.ts`. | Local create/update/state-update saves. | Syncable operation rows. | Payload, attempts, last error, clientRequestId. | SQLite, sync engines. | Local intent until server outcome. | retry/fail/conflict states. |
| RECORDS sync | Push local record CREATE/UPDATE. | `src/sync/records-sync.ts`. | Pending `CREATE`/`UPDATE`. | Synced rows, conflicts, failed/retryable rows. | Single-flight promise; telemetry. | API, SQLite. | Operational Core. | NETWORK, 5xx retry, CONFLICT, 4xx failed, SQLITE. |
| STATE_UPDATE sync | Push `STATE_UPDATE` operations. | `src/sync/state-update-sync.ts`. | Pending state-update operations. | Completed/conflict/failed/retryable rows. | Single-flight promise; telemetry. | API, SQLite, exact reconcile. | Operational Core. | NETWORK, TIMEOUT, IDEMPOTENCY, CONFLICT, SQLITE. |
| Connectivity | Online/offline/unknown signal. | `connectivity.ts`, `reconnect-sync.ts`, `use-pending-work-lifecycle.ts`. | NetInfo fetch/listener. | Connectivity state, reconnect triggers. | Controller previous status, timer, isSyncing. | NetInfo, SessionProvider. | Runtime signal only. | CONNECTIVITY unknown, false online assumptions. |
| Prewarm | Prepare offline AppView metadata and selected source data. | `app-view-prewarm.ts`. | Assigned AppViews. | Prepared definitions; source records cache for workflows. | Active prewarm map. | API, SQLite. | Operational Core online. | NETWORK preserves ready cache; partial/error status. |
| Diagnostics | Passive observation plus explicit operator commands. | `state-update-route-logic.ts`, `records/sync-diagnostics.ts`, `use-session-diagnostics.ts`, diagnostics route, `SessionProvider`. | SQLite rows, request wrapper timings, button presses. | Fingerprinted UI diagnostics and manual recovery/sync actions. | `app_metadata` state-update telemetry; UI state inside diagnostics hook. | API wrappers, SQLite. | Passive derived data unless an operator command is pressed. | diagnostics unavailable. |
| PWA/service worker | Offline shell and static asset cache. | `pwa.ts`, `generate-service-worker.mjs`, `start-web.mjs`, `public/manifest.json`. | Built `dist`, browser service worker APIs. | Precached shell, navigation fallback, readiness status. | Cache Storage shell cache. | Browser SW, Cache Storage. | Build artifacts. | shell-missing, preparing, unsupported. |
| Operational Core boundary | External API and authoritative mutation. | `opco-api.ts`, backend docs. | Bearer token, contract/appView/entity ids, payloads. | Envelope data/errors. | None in client. | Network. | Operational Core DB. | HTTP, CONTRACT, AUTH, DB_UNAVAILABLE, envelope errors. |

## App Bootstrap And Lifecycle

### Online Cold Start

```mermaid
sequenceDiagram
  participant Browser as Browser or native runtime
  participant JS as JS bundle
  participant Session as SessionProvider
  participant Store as token storage
  participant DB as SQLite
  participant API as API client
  participant Core as Operational Core
  Browser->>JS: launch bundle
  JS->>Session: mount
  Session->>DB: open and migrate
  Session->>Store: read access token
  Session->>API: GET /me
  API->>Core: bearer request
  Core-->>API: me
  Session->>API: GET /context
  Core-->>API: context
  Session->>DB: cache context and selected contract
  Session->>API: GET /views
  Core-->>API: assigned AppViews
  Session->>DB: cache AppViews
  Session-->>JS: authenticated UI
  Session-->>DB: prewarm definitions in background
```

Blocking: JS bundle, SessionProvider mount, token restore, SQLite open enough to recover local state, auth/context decision for protected routes. Background: AppView prewarm and best-effort sync after sign-in.

### Offline Cold Start

```mermaid
sequenceDiagram
  participant PWA as PWA shell
  participant JS as JS bundle
  participant Session as SessionProvider
  participant Store as token storage
  participant DB as SQLite
  participant UI as AppViews
  PWA->>JS: load cached shell
  JS->>Session: mount
  Session->>DB: open and migrate
  Session->>Store: read token and ownerKey
  Session->>DB: read context snapshot
  Session-->>UI: offline session
  UI->>DB: read cached AppViews and definitions
  UI->>DB: read cached records or workflow state
```

Blocking: service worker shell availability on web, SQLite open, session ownerKey and context snapshot. If SQLite is unavailable, the recovery screen replaces the app UI. If no context snapshot exists, the app cannot present authorized offline data.

### Return From Background

```mermaid
sequenceDiagram
  participant OS as AppState
  participant Session as SessionProvider
  participant Reconnect as Reconnect refs
  participant Records as RECORDS sync
  participant State as STATE_UPDATE sync
  OS->>Session: inactive to active
  Session->>Reconnect: shouldSync pending work
  alt online and pending exists
    Reconnect->>Records: syncPendingRecordsOnce
    Reconnect->>State: syncPendingStateUpdatesWithTelemetry
    State-->>Session: refresh key if meaningful
  else no work or offline
    Reconnect-->>Session: no-op
  end
```

### PWA Reload

The browser serves `index.html` from network when available. If navigation fails, the service worker returns cached `index.html`. API calls are not served from the service worker cache. The app then follows online or offline cold-start rules depending on API/connectivity and SQLite state.

## SessionProvider Responsibility Audit

| Responsibility | Classification | Evidence |
| --- | --- | --- |
| Auth state and token refresh callbacks | CORE_SESSION | Owns `token`, `me`, `status`, `signIn`, `signOut`. |
| Contract context and selected contract | CORE_SESSION | Owns `context`, `selectedContractId`, persisted selection. |
| SQLite recovery controller | EXTRACTED_ORCHESTRATION | `use-local-database-recovery.ts` watches `localDatabaseStorageState`, exposes retry/reset, and keeps reset explicit. |
| SQLite recovery screen | UI_COMPOSITION | `SessionProvider` still renders the recovery UI when local storage is unavailable. |
| AppView prewarm kick-off | ORCHESTRATION | Calls `prewarmAssignedAppViewsOnce` after contract/view load. |
| RECORDS sync trigger | EXTRACTED_ORCHESTRATION | `use-pending-work-lifecycle.ts` calls `syncPendingWork`, which runs RECORDS first. |
| STATE_UPDATE sync trigger and telemetry wrapper | EXTRACTED_DIAGNOSTICS | `use-session-diagnostics.ts` owns `syncPendingStateUpdatesWithTelemetry` and telemetry persistence. |
| Reconnect and foreground/resume orchestration | EXTRACTED_ORCHESTRATION | `use-pending-work-lifecycle.ts` owns reconnect controller refs, AppState effect, pending checks, and stale-run guards. |
| Refresh keys for mounted renderers | ORCHESTRATION | Owns `recordsReconnectRefreshKey` and `stateUpdateReconnectRefreshKey`. |
| State-update diagnostics UI overlay | DIAGNOSTICS | Renders diagnostics panel when query flag is set. |
| Diagnostic API/store wrapping | EXTRACTED_DIAGNOSTICS | `use-session-diagnostics.ts` wires diagnostic store/API and separates observation from commands. |
| Combined responsibilities in one provider | TECHNICAL_DEBT | The file still owns auth/session, context, selected contract, recovery UI, prewarm kick-off, refresh keys, and public context composition. |

Assessment: `SessionProvider` is partially reduced, not fully resolved. The lifecycle sync details, local database recovery controller, and state-update diagnostics wiring are extracted into small hooks with pure guard helpers. `SessionProvider` remains the public composition point and still concentrates auth, context, contract selection, recovery UI, prewarm kick-off, and refresh keys. This no longer carries the same sync/diagnostics/recovery implementation weight, but it remains a P2 concentration point.

## AppViews

Flow:

```text
contract -> GET /views -> app_views cache -> AppView definition prewarm -> registry -> renderer
```

On an online route opening, the owner-scoped `app_views` read and `GET /views` start together.
A useful cached assignment may render first, but a busy SQLite queue cannot prevent a successful
remote assignment from mounting its renderer. Persisting that remote navigation snapshot remains
asynchronous and does not hold the online response, but now returns an explicit persistence result.
Preparation cannot complete until this owner+contract assignment list has been saved successfully.
The receipt must match the exact scope and assigned AppView IDs. Read results distinguish a valid
list (including zero assignments), absence and read/decoding failure. On a network failure, the same
authorized cache promise remains the offline fallback; a timeout does not clear a valid displayed list.
Without that list, Home explains absence or failure to read; definitions alone cannot reconstruct
assignments or permissions. Old or departed Home loads cannot publish callbacks or start preparation
for the new scope, and a late cache read cannot replace a completed remote response.

Home navigation diagnostics retain at most 30 events in memory: cache read/write and the correlated
`/views` transport, count, timestamps, safe code and owner/contract fingerprints. Exact scope matching
is internal; fingerprints never authorize access. Existing Diagnostics → Sincronización displays and
copies these events. Preparation also persists its `homeList` prerequisite through existing run
telemetry; historical runs without it remain unverified for this new requirement. PWA navigation
readiness now requires a valid read or successful write, rather than merely a selected contract.
No schema/namespace change, assignment reconstruction, extra remote request or automatic retry loop.

Known `AppView.type` values:

| Type | Client implementation |
| --- | --- |
| `RECORDS` | Implemented by `RecordsRenderer`. |
| `WORKFLOW` | Implemented for `workflowKey = state-update` and `workflowKey = attendance`; unsupported UI for unknown workflows. |
| `REPORT` | Implemented by `ReportRenderer` with `TABLE` and `MATRIX` presentation modes. |
| `BOARD` | Unsupported UI only. |
| `DASHBOARD` | Unsupported UI only. |

`AppView.type` selects the renderer category. `config.workflowKey` selects behavior inside the `WORKFLOW` category. Attendance is not an AppView type; it is a workflow key and adapter.

## Renderer Registry

`src/renderers/registry.ts` is a thin boundary:

- `RECORDS` -> `RecordsRenderer`
- `WORKFLOW + attendance` -> `AttendanceWorkflow`
- `WORKFLOW + state-update` -> `StateUpdateWorkflow`
- `REPORT` -> `ReportRenderer`
- unsupported workflows -> `UnsupportedWorkflow`
- `BOARD` / `DASHBOARD` -> `UnsupportedRenderer`

The registry depends on `isStateUpdateCompatibleWorkflow()` but does not own domain rules, sync, persistence, or conflict behavior.

The Home screen groups assigned experiences directly from `AppView.type`: RECORDS under Registros, WORKFLOW under Flujos, and REPORT, DASHBOARD, and BOARD under Análisis. Unknown future types remain visible under Análisis with generic metadata instead of crashing or disappearing. Home derives per-experience offline availability from local cache/metadata and subscribes to SQLite cache-change notifications so transitions such as data-not-cached -> partial -> ready are reflected without F5, remount, or focus. Focus refresh remains a fallback.

`REPORT` is a configurable consultation renderer, separate from RECORDS, BOARD, DASHBOARD, PANEL, and workflows. It calls `/api/v1/contracts/:contractId/reports/:appViewId` and never creates, updates, or syncs records. `TABLE` and `MATRIX` use one shared `from/to` period: `timeFilter.mode = RANGE` shows Desde/Hasta inputs; `MONTH` shows a compact month navigator and converts the selected month to first/last day. Missing `timeFilter` falls back to editable current-month RANGE. `TABLE` renders one record per row using configured columns. `MATRIX` groups rows by `rowFieldId`, generates columns from `columnFieldId`, renders cells from `valueFieldId`, and optionally counts `summaryFieldId` values per row. `LATEST_BY_RELATION` renders a derived latest-row list from the report payload: one row per related record, with dynamic columns ordered by `latestByRelation.displayFieldIds`; the compatible `CURRENT_STATUS` alias still reads legacy `currentStatus`. The renderer uses the configured field names as headings, never infers singulars by removing suffixes, has search by name, does not show period navigation, and does not substitute missing order/date fields with `createdAt`, `updatedAt`, or audit metadata. Successful report responses are cached as read-only snapshots for offline fallback. For SELECT and MULTISELECT report fields, `config.valueDisplay[fieldId]` chooses visible labels or internal values; missing entries default to labels, and internal mode uppercases the internal value for presentation while falling back to the label when no internal value exists. For monthly date matrices, the renderer generates the real days in the selected month. For a monthly Attendance view this can be configured as Persona x Fecha with Estado as both value and summary, but the renderer does not hardcode Attendance statuses or field names.

`PANEL` is the modular future surface for composed experiences. The Client consumes `/api/v1/contracts/:contractId/panels/:appViewId` and treats Core as the execution boundary: datasets, filters, search, pagination, latest-by-relation reduction, and future calculations run server-side. The renderer supports `TABLE` and `KPI` modules, loads each required `datasetId` once per query state even when multiple modules share it, keeps pagination state per dataset, and isolates dataset errors so one failed module does not crash modules backed by other datasets. TABLE columns come exactly from `visualization.config.columns`; the Client does not prepend relation fields, infer columns from dataset `fieldIds`, reorder, or duplicate columns. Field ids remain semantic identity; names are display metadata. Unsupported module visualization types render a controlled generic state.

On desktop, PANEL rendering is coordinate-based: every module uses the persisted `layout.x`, `layout.y`, `layout.w`, and `layout.h` against `layout.columns` and `layout.rowHeight`. Empty grid cells remain empty, module widths/heights are not recalculated from array order, and the Client does not compact or rerun the editor's automatic organization while rendering. `layout.distribution = AUTO`, `MANUAL`, and legacy configs without `distribution` all render the coordinates received from Core or cache; AUTO is an editor behavior, not a Client renderer instruction. Compact `rowHeight` values from Core are logical grid units, not a direct instruction to shrink KPI/table content to a few pixels; the renderer resolves an effective visual row height that preserves the previous readable KPI/table presentation before placing the next logical row. A TABLE's 300 px visual minimum is calibrated against the editor's default six-unit TABLE height, so the effective Client unit is at least 50 px: shorter TABLEs still receive the 300 px floor, while increasing `h` beyond six increases usable row space instead of re-solving every TABLE to exactly 300 px. KPI modules use a 120 px visual floor so `h=1` remains compact without changing saved coordinates. The shell keeps the title at the top and centers the value in the remaining space, without a second bordered card or repeated calculated-at text. The shared effective row calculation still applies the largest required unit to both `top` and `height`, so an `h=1` KPI can establish a 120 px unit and following rows move down instead of overlapping; taller KPI and TABLE modules continue to scale from persisted `h`. KPI values remain one line and preserve the formatter output exactly. Web uses a 22-38 px container-relative font clamp derived from the value glyphs; native uses the equivalent bounded measured-width calculation. Values that still exceed their configured width at 22 px remain readable through an internal horizontal viewport, never by widening the module or overflowing a neighbor. Calculated-at metadata remains in the runtime model and snapshots, while offline provenance, loading, errors and retry stay visible. This does not change module distribution or the independent TABLE minimum/scroll rules. On mobile, modules stack in stable spatial order (`y`, then `x`, then id) at full width so the screen does not introduce global horizontal overflow, and this stacked presentation never mutates the stored `PanelConfig`. The verified Client-side cause of OPCL-PANEL-010 was the previous use of sorted modules plus flex wrapping: `x` only influenced order, so a module persisted at `x=9,y=2` could wrap to the start of the next visual row. The follow-up OPCL-PANEL-010C fixed the regression introduced by treating `rowHeight = 6` as six rendered pixels, which made modules overlap even though their saved coordinates were correct. OPCL-KPI-013 confirmed that `lineHeight: 42` was active but only addressed glyph clipping; the tablet disappearance was vertical flex compression inside two-row KPI modules. Core editor summary cards are a separate configuration UI surface and must not be mirrored into this runtime PANEL renderer.

Successful PANEL dataset responses are cached as read-only `panel_snapshots` keyed by owner, contract, AppView, dataset, normalized filters, search, page, pageSize, and `configRevision`. On a network failure the Client may show a compatible snapshot with an offline notice. Snapshots from another contract, AppView, dataset, filter set, page, page size, search, or known different config revision are not used. A composed KPI consumes its `moduleResults` value from one PANEL response, including when offline; Client never combines metrics from separate snapshots. The assigned PANEL AppView supplies `configRevision` before the first dataset request, and composed KPIs require that revision for offline fallback. It shows Core's unavailable reason, and formats `PERCENT` ratios once (`0.75` becomes `75%`). Old KPI modules continue to use `metricId`. A changed filter query hides the previous KPI value while its new response is pending; late responses do not replace the current query. PANEL never creates `pending_operations`, never reuses `STATE_UPDATE`, and does not reuse REPORT snapshots as a parallel source. The Client performs no formulas, metrics, SQL, JavaScript, aggregations, or business calculations for PANEL.

PANEL filter controls read the bound field's existing entity definition, including cached definitions offline. Option labels are presentation only and their internal values are sent; relation selectors use record ids and a searchable existing record catalog. Boolean filters distinguish an omitted selection from `false`. A missing required filter blocks only datasets that bind it and tells the user what to select; independent datasets continue. Clearing an optional control removes its key from the normalized query and snapshot scope. Fixed metric conditions remain configured in Core and are not interactive Client controls.

For a PANEL dataset with `relatedFields`, Client resolves filter metadata by the selected source RELATION field and its target entity definition (one hop; multiple direct relations are independent). Core supplies virtual `related:<relationFieldId>:<fieldId>` schema and row values for TABLE; a MANY relation is shown as a list inside one source row, with SELECT options rendered by label. Client does not join or multiply rows. The existing `configRevision` and normalized filter key make snapshots for different related-field selections or filter values incompatible. Target definition caching follows the existing entity-definition cache; no separate related-record snapshot is assembled into a PANEL result.

## RECORDS Engine

```mermaid
flowchart LR
  View[RECORDS AppView] --> Definition[Entity definition]
  Definition --> Renderer[RecordsRenderer]
  Renderer --> Load{search?}
  Load -->|yes| Partial[loadRecordsWithOfflineCache]
  Load -->|no| Full[refreshEntityRecordsCache]
  Partial --> Cache[(entity_records)]
  Full --> Pages[remote pagination]
  Pages --> Reconcile[reconcileRemoteRecordsSnapshot]
  Reconcile --> Cache
  Renderer --> Write[create or edit local record]
  Write --> Outbox[(pending_operations)]
  Outbox --> Sync[records-sync]
  Sync --> Core[Operational Core]
```

Rules:

- Remote pagination for full refresh uses page size 100 and max 1000 pages.
- Normal list page renders page size 25.
- Search uses `loadRecordsWithOfflineCache()` and is not authoritative.
- Full refresh uses all remote pages, then reconciles stale `synced` rows.
- `partial/search response != authoritative snapshot`; it cannot delete cache by absence.
- Scope is `ownerKey + contractId + entityTypeId`.
- Remote records are upserted under a scoped local identity to prevent cross-owner/contract/entity collisions.
- Local statuses are `synced`, `pending_create`, `pending_update`, `syncing`, `failed`, and `conflict`.
- `pending_create`, `pending_update`, `syncing`, `failed`, and `conflict` are not deleted because a remote partial response does not include them.
- Local RECORDS create/update writes are atomic: the `entity_records` snapshot and matching `pending_operations` row are written in the same SQLite transaction. The UI must not report local save success before that transaction commits.
- Remote RECORDS completion is atomic: `server_id`, backend `remote_updated_at`, `sync_status`, duplicate remote-row cleanup, and pending operation cleanup commit together or roll back together.
- RECORDS conflict and definitive failure markers update the record and outbox coherently in one SQLite transaction.

Conflict model:

- UPDATE sync performs preflight `GET record`.
- If remote `updatedAt` differs from local `remote_updated_at`, it marks conflict before a fresh PATCH.
- A non-authoritative read does not apply that version conflict while the scoped UPDATE outbox contains a
  valid unresolved `sentCommand`: the exact command must remain replayable before its old base is judged.
  Once Core confirms conflict or definitive failure and the matching descriptor is removed, the durable
  blocked state remains visible and is not re-enabled by reads.
- Old operations without `sentCommand`, and old cache without `remote_updated_at`, retain conservative
  conflict behavior rather than patching blindly.

Recovery model:

- `syncing` is not irreversible. If a `CREATE` or `UPDATE` outbox row exists, a later sync trigger may select it again according to the normal retry policy.
- Active local intent with no outbox is `ORPHANED_LOCAL_INTENT`. The client must not invent the missing payload or silently mark it synced.
- A `CREATE` or `UPDATE` outbox row with no matching `entity_records` row is `ORPHANED_OUTBOX`. The client must not invent a record snapshot or silently delete the operation.
- A `synced` record with an active `CREATE` or `UPDATE` outbox row is `INCONSISTENT_COMPLETION`. The client must not perform a hidden mutation to reconcile it.
- `getRecordOutboxConsistency()` reports these states with fingerprinted owner/contract/entity/local/operation identifiers for diagnostics and operator support.

Retained RECORDS error recovery is local-intent recovery, not a new sync engine. Failed records are loaded directly from SQLite for the active `ownerKey + contractId + entityTypeId`, and problem actions are isolated to that context. Legacy `INVALID_RELATION` failures remain visible as relation problems. `UNIQUE_FIELD_CONFLICT` and legacy `UNIQUE_CONSTRAINT` are classified as unique failures; structured HTTP response details are preserved when Core sends them, while older envelopes fall back to a generic field/message without inventing a domain-specific explanation.

Correction reuses the existing pending operation. For a failed `CREATE`, editing the local record updates the same local snapshot and pending operation payload, preserving `local_id` and `clientRequestId`. For a failed `UPDATE`, editing updates the existing pending update payload rather than creating a second operation. These updates are transactional with the visible local snapshot; partial failures must leave the previous pending state recoverable. Destructive discard is narrower: a failed `CREATE` can be discarded only while it has no remote identity, and a failed `UPDATE` must restore the remote snapshot before the pending local change is removed. Web and Native actions require explicit confirmation and guard against double execution while an action is in flight.

A retained notice can close only when the scoped failed/conflict row and its pending operation are actually gone, or when a successful sync/recovery action has made that local intent no longer unresolved. Merely hiding a banner does not resolve the outbox. `translate="no"` is scoped to technical values such as ids, backend codes, and raw diagnostics; it is not a blanket marker for the whole RECORDS UI.

### RECORDS PATCH Idempotent Recovery

RECORDS UPDATE integrates the optional idempotent PATCH contract exposed by Operational Core. This is
implemented without changing SQLite schema v10:

1. **Command identity.** Every new UPDATE save rotates `payload.intentId`. The outbound PATCH
   `clientRequestId` is that intent id, so retries of A keep one key while a later B has another. The
   stable `pending_operations.client_request_id` remains a local compatibility identity and is not used
   as the key for new intents.
2. **Durable command.** Before the first PATCH, Client atomically writes `sentCommand` into the existing
   `payload_json`. It contains the exact API key, intent id, values, and `expectedUpdatedAt`. The API body
   sends only `clientRequestId`, `expectedUpdatedAt`, and `values`; internal `intentId` is not leaked.
3. **A and B in one v10 row.** If B is saved while A is unresolved, the top-level `intentId` and `values`
   describe visible B, while immutable `sentCommand` retains A. Local snapshot, replacement payload, and
   descriptor preservation use the existing SQLite transaction and owner/contract/entity scope.
4. **Send, read, and recovery order.** A fresh command keeps the advisory GET preflight and sends the same
   `expectedUpdatedAt` to Core for atomic enforcement. If `sentCommand` already exists, Client skips GET
   and resends that exact PATCH so Core can replay A before considering the now-old local base. Shared remote
   upserts used by detail, list, and full refresh inspect the same scoped outbox transactionally and leave
   local values, command, base version, and retry eligibility untouched until that replay resolves. There is
   no automatic fallback to unprotected PATCH.
5. **Resolution.** A successful replay removes only A. When B is behind it, Client keeps B visible and
   pending and advances `remote_updated_at` from A's immutable response; B then receives its own command
   and preflight. `REMOTE_VERSION_CHANGED` returned by Core is mapped to the existing durable RECORDS
   conflict. Network/5xx failures retain the command and perform at most one PATCH per sync run.
6. **Compatibility.** Pending UPDATE rows without `intentId` or `sentCommand` first use their existing
   `client_request_id` as the new protected key, but still perform GET preflight. If an earlier legacy
   unkeyed PATCH may have succeeded and the remote version advanced, Client reports conflict rather than
   claiming replay or comparing values. CREATE and legacy Core PATCH compatibility remain unchanged.

Completed, conflicted, or definitively failed commands remove their matching descriptor. A result for A
never applies A's error state to later B; B returns to `pending_update`. Historical malformed descriptors
are not interpreted as proof that Core applied an operation. Core must support the optional pair before
this Client version is published; older Client PATCH requests continue through Core's legacy path.

No SQLite migration, new table, lease, dependency, or parallel outbox is required. The stronger
STATE_UPDATE replay pattern remains the architectural reference, while PATCH replay stores the complete
historical record response because B may already have changed current remote state.

## STATE_UPDATE Engine

This document does not repeat the full state-update audit. The canonical details are in `docs/STATE_UPDATE.md`.

Global fit:

```text
Workflow adapter -> intent -> SQLite entity_records + pending_operations -> SessionProvider orchestrator -> state-update-sync -> API -> Operational Core -> exact reconcile -> refresh signal -> mounted UI
```

Attendance is only an adapter/preset over this path. It does not own a separate outbox, sync loop, conflict engine, or storage engine. It uses configured `statusFieldId`, `personFieldId`, `dateFieldId`, optional `observationFieldId`, and optional `contextFieldIds`. UI/config option identity is `optionId`; SELECT context selections are remembered locally by `optionId`, but the persistible `extraValues` sent to Operational Core use `FieldOption.value`. Labels are never used as identity. If `observationFieldId` is absent, Attendance has no implicit observation and must not infer one from arbitrary text extras.

STATE_UPDATE conflicts preserve `stateValues` and `extraValues` when Operational Core returns them. Extra diffs can carry `fieldId`, `fieldLabel`, `fieldType`, `localValue`, and `remoteValue`. The generic workflow UI resolves SELECT/MULTISELECT extras to labels when a prepared definition is available and shows unknown fields with a technical fallback instead of hiding them. Resolution semantics remain unchanged: explicit whole-intent overwrite or remote discard only.

## SQLite

Local database: `opco-client.db`. Current schema version in code: `10`.

All normal runtime consumers share the one `openDatabaseAsync("opco-client.db")` singleton: session
and navigation caches, RECORDS, attendance/STATE_UPDATE, prewarm, synchronization, telemetry, and
diagnostics. A per-connection coordinator serializes every SQLite statement and treats each
`withTransactionAsync()` callback as one indivisible queue operation. Transaction callbacks receive
the physical connection explicitly; nested helpers must use that context instead of reopening or
re-entering the coordinated facade. This prevents a second `BEGIN` and prevents unrelated direct
writes or reads from entering an active transaction and sharing its commit/rollback. Network calls
occur before or after these database operations and are not queued.

Schema creation/migration is single-flight and finishes before the coordinated facade is published.
The recovery summary uses the same coordinator when the singleton is open. Only recovery from an
unavailable singleton may open a temporary read connection, which is closed immediately and is not
used concurrently with a healthy runtime connection. The concurrency tests use a deterministic
SQLite API mock to model one connection, transaction rejection, rollback, and ordering; they do not
execute Expo's browser OPFS/WASM engine, so manual browser validation remains required.

Coordinator diagnostics are in-memory and do not subscribe to or access SQLite. They expose one
active operation, totals grouped by safe operation name, at most ten waiting samples, at most twenty
recent completions, and an omitted-waiter count. Reconnect telemetry persistence keeps a stable
callback identity and reads its latest React state through a ref, preventing its own metadata write
from retriggering connectivity effects.

| Table | Category | Purpose | Ownership | Authority | Scope | Lifecycle |
| --- | --- | --- | --- | --- | --- | --- |
| `app_metadata` | METADATA / TELEMETRY | Schema version, selected contract, Attendance day hydration metadata, remembered Attendance context selections, state-update diagnostics telemetry. | Local DB. | Local metadata only. | Global, owner-keyed, or owner/contract/AppView/date scoped metadata keys. | Created/migrated locally; reset only after explicit local reset. |
| `context_snapshot` | CACHE DATA | Cached `/me` and `/context` for offline startup. | SessionProvider/local DB. | Cache of Operational Core context. | `owner_key`. | Upserted after successful auth/context; read on offline restore. |
| `app_views` | CACHE DATA | Assigned AppViews for a contract. | AppView navigation cache. | Cache of `/views`. | `owner_key + contract_id`. | Upserted online; read offline; cleared on logout navigation cache clear. |
| `app_view_definitions` | CACHE DATA / METADATA | Prepared renderer/workflow metadata and readiness status. | Prewarm and renderers. | Cache of API definitions/workflow metadata. | `owner_key + contract_id + app_view_id`. | Reconciled against assigned AppViews; ready cache preserved on network prewarm failure. |
| `entity_definitions` | METADATA | Contract-wide entity field definitions. | Definition cache/prewarm. | Cache of Operational Core entity definition. | `contract_id + entity_type_id`. | Upserted online; used offline; not owner-keyed while backend definitions are contract-wide metadata. |
| `entity_records` | CACHE DATA / UNSYNCED INTENT | Renderable record snapshots, local workflow snapshots, conflict snapshots, remote version. | RECORDS and STATE_UPDATE runtimes. | Cache plus local intent until resolved. | `owner_key + contract_id + entity_type_id`; state-update values also include appView/date/subject. | Remote upsert, local create/update, sync completion, conflict/failure, scoped reconcile. |
| `pending_operations` | UNSYNCED INTENT | Shared outbox for `CREATE`, `UPDATE`, `STATE_UPDATE`. | Offline record/state-update logic. | Local unresolved command. | `owner_key`, operation row references contract/entity/local record. | Created by local writes, selected by sync, deleted on completion, retained/marked for failure/conflict. |
| `sync_telemetry` | TELEMETRY | Sync phases and timestamps. | Sync engines and renderers. | Passive local telemetry. | `owner_key + contract_id + entity_type_id`; state-update uses `workflow:<appViewId>`. | Updated during sync/refresh/reconcile; failure should not change business behavior. |

Categories:

- CACHE DATA: remote-derived snapshots used for offline rendering.
- UNSYNCED INTENT: user action not yet durably resolved by Operational Core.
- METADATA: local runtime settings and prepared definitions.
- TELEMETRY: passive sync/recovery observations.

## Local Identity

| Identifier | Meaning |
| --- | --- |
| `local_id` | Stable local row identity used by UI and SQLite foreign keys. |
| `server_id` | Operational Core `EntityRecord.id`, nullable until remote confirmation. |
| `ownerKey` | Local user/tenant cache scope: `organization.id:user.id`. |
| `contractId` | Operational context selected from `/context`. |
| `entityTypeId` | Dynamic record entity scope. For state-update telemetry, `workflow:<appViewId>` is used as a telemetry key. |
| `appViewId` | Experience scope and workflow config identity. |

Remote entity record identity is `ownerKey + contractId + entityTypeId + serverId` in the local cache. Operational Core record IDs are stable remote record IDs; the client still scopes them by owner, contract, and entity type so shared devices, contract switching, or future non-global IDs cannot collide locally. `AppViewId` and date are not part of remote record identity: the same remote record may be visible through two AppViews, two dates, or two workflow snapshots without requiring two `entity_records` rows.

Workflow intent identity is separate. State-update `update-current` local rows are scoped by workflow semantics such as `appViewId`, `subjectRecordId`, date, uniqueness, and history mode. Those rows represent unresolved or cached workflow intent, not the generic remote record identity used by `RECORDS`.

Historical incident, architecture-only: earlier local identity assumptions allowed Attendance-derived rows to be interpreted in the wrong local workflow scope. The current invariant is that remote record identity and workflow intent identity are not mixed.

## Entity Definitions Scope

Operational Core exposes entity definitions through `GET /api/v1/contracts/:contractId/entities/:entityTypeId` after contract membership authorization. The response is an active contract entity schema: entity metadata, active fields, active options, relation config, display config, and validation config. It does not include records or related record values.

Current backend semantics make definitions contract-wide metadata:

- ADMIN and MEMBER users in the same contract receive the same definition after contract access is accepted.
- Field definitions, options, relation config, and display config are not user-specific.
- AppView assignment controls which renderer/experience a user sees; it does not change the entity definition payload.
- A user can only reuse a cached definition after the app has an owner-scoped session/context and an assigned AppView or workflow definition that points to that contract/entity.

Therefore `entity_definitions` intentionally uses `contract_id + entity_type_id`, while `app_views`, `app_view_definitions`, `entity_records`, and pending work remain owner-scoped. If Operational Core later adds per-user field visibility or per-AppView definition shaping, this becomes an isolation bug and requires an owner- or AppView-scoped cache migration before enabling that backend behavior.

## Outbox

Real operation types:

- `CREATE`: RECORDS create.
- `UPDATE`: RECORDS update.
- `STATE_UPDATE`: generic workflow state update, including Attendance.

| Step | Owner |
| --- | --- |
| Create operation | `createLocalRecord`, `updateLocalRecord`, `saveStateUpdateLocally`. |
| Select operation | `listPendingOperations` or `listPendingStateUpdateOperations`. |
| Mark syncing | `records-sync` or `state-update-sync`. |
| Complete | `completePendingOperation` or `completeStateUpdateOperation`. |
| Retry | `retryPendingOperation` or `retryStateUpdateOperation`. |
| Conflict | `markPendingOperationConflict` or `markStateUpdateOperationConflict`. |
| Fail | `failPendingOperation` or `failStateUpdateOperation`. |

Automatic retry:

- Network-like errors and 5xx generally remain retryable.
- SQLite unavailable is retryable if storage later recovers.
- `syncing` rows are eligible under current reconnect/retry policy.

Manual intervention:

- RECORDS conflicts.
- STATE_UPDATE conflicts.
- Definitive API/validation failures.
- `IDEMPOTENCY_KEY_REUSED`.
- `IDEMPOTENCY_RESULT_UNAVAILABLE` when exact remote reconcile cannot safely prove success.

RECORDS outbox integrity:

- `CREATE` and `UPDATE` local saves commit their renderable `entity_records` snapshot and durable outbox row in one SQLite transaction.
- Completion commits remote identity/version updates and outbox cleanup in one SQLite transaction.
- Conflict, retryable failure, and definitive failure state transitions commit the outbox error metadata and record status together.
- Crash leftovers are observable through `getRecordOutboxConsistency()` and RECORDS diagnostics. Detection is read-only and sanitized; recovery requires normal sync retry or explicit operator/product handling.

STATE_UPDATE outbox integrity:

- Offline saves commit the local workflow snapshot and `pending_operations` row in one SQLite transaction.
- Remote completion clears the outbox row and marks the local state-update record synced in one SQLite transaction.
- Conflict persistence writes pending-operation error metadata and the associated local record conflict snapshot in one SQLite transaction.
- Conflict resolution semantics remain explicit: no silent overwrite, no automatic retry loop, and no change to overwrite/version policy.

## Global Sync Orchestration

Triggers:

| Trigger | Path | Engines |
| --- | --- | --- |
| Sign-in/startup with token | `SessionProvider.signIn` through `syncPendingWork`. | RECORDS then STATE_UPDATE best effort. |
| Reconnect | `use-pending-work-lifecycle` plus `createReconnectSyncController`. | RECORDS then STATE_UPDATE. |
| Unknown to online | same lifecycle hook and reconnect controller. | RECORDS then STATE_UPDATE. |
| Foreground/resume | `use-pending-work-lifecycle` AppState effect. | RECORDS then STATE_UPDATE if pending work exists. |
| Manual retry/sync | Session context method returned by `use-pending-work-lifecycle`; diagnostics UI uses explicit commands. | RECORDS then STATE_UPDATE. |
| AppView refresh | Renderer-level load/refresh. | RECORDS full refresh or workflow GET/cache hydration; not necessarily outbox push. |

Ordering is centralized by `syncPendingWork()`: RECORDS sync first, then STATE_UPDATE sync. `SessionProvider` still decides whether session/context exists, but `use-pending-work-lifecycle.ts` owns reconnect, unknown-to-online, foreground/resume, pending checks, manual pending-work callback wiring, and stale-run guards. `SessionProvider` still owns auth/session, context refresh, selected contract, recovery UI, prewarm kick-off, pending-count state, and renderer refresh keys.

Reconnect-like automatic triggers do not treat NetInfo `online` as proof that Operational Core is ready. For reconnect, unknown-to-online, startup-with-pending, and foreground/resume, the lifecycle hook first confirms owner/token/contract scope, checks durable pending work, then runs a short `GET /api/v1/ready` gate before POST sync. The ready probe uses its own `2_500 ms` timeout, at most three attempts, bounded backoff, and one shared local `syncRunId` with `attemptNumber` on each request-history entry. If the scope becomes ready after NetInfo already moved to online, the hook performs a one-time catch-up for that scope by re-checking durable pending work; this avoids waiting for a later remount or foreground event. A ready gate run cannot remain semantically active forever: stale persisted `reconnecting` telemetry without a `READY_CHECK` request is marked `interrupted` on hydration, scope changes are marked `cancelled_scope_changed`, and active run guards are cleared in `finally`.

Reconnect diagnostics persist a sanitized preflight timeline for the latest reconnect/recovery run: reconnect detection, debounce completion, `shouldSync` start/end, individual local pending-query durations, `runSync` start, readiness start/end, and readiness attempt count. This timeline is diagnostic only; SQLite/outbox remains the authority for selecting real work. If readiness is exhausted, auth refresh fails transiently, or a completed business pass returns retryable RECORDS/STATE_UPDATE work, the lifecycle reuses its single recovery wait for the same owner/token/contract/auth-generation scope, with existing 5/15/30/60-second backoffs. A manual pass consumes the wait and owns the next recovery decision. Offline, background/inactive state and scope changes cancel the wait; pending=0 is rechecked before running and stops further scheduling. No polling continues without eligible work. Browser suspension can delay timers; foreground/startup re-evaluate durable work rather than promising background execution. Login and manual diagnostic results feed this same lifecycle; they do not create another engine. Details: [SYNC_RECOVERY.md](SYNC_RECOVERY.md).

After readiness succeeds and before pending business writes, the hook checks the access-token `exp` claim. Tokens that are expired or within the five minute margin are refreshed once through `AUTH_REFRESH` with the same local `syncRunId`; opaque/unparseable tokens are not proactively refreshed and instead rely on the normal authenticated-request `401 TOKEN_EXPIRED` path. Recoverable refresh failures (`timeout`, network, `503`, `DB_UNAVAILABLE`) block that run without clearing credentials or consuming business retry semantics. Backend-confirmed invalid refresh/session responses still allow automatic logout.

Mounted workflow renderers must use the `SessionProvider` connectivity value, not independent NetInfo listeners. `SessionProvider` is the canonical runtime connectivity source for UI, lifecycle, and diagnostics. Workflow pending indicators come from durable SQLite/outbox state for the same owner/contract/AppView/date/entity scope. `online + pending` is only `PENDING`; `SYNCING` requires the pending-work engine to be actively running, `RECONNECTING` requires the readiness gate to be active in runtime, and `CONFIRMING` means a write or timeout reconciliation is still being confirmed.

Each engine has its own module-level single-flight promise. The reconnect controller also debounces and avoids overlapping reconnect runs. The pending-work facade does not add another queue or retry policy; it preserves the current behavior where a thrown RECORDS engine failure aborts the combined orchestration and a later trigger retries. Per-operation RECORDS failures are normally captured inside the RECORDS engine, so STATE_UPDATE still runs after ordinary retryable/failed/conflict record results. Lifecycle runs compare their starting token/owner/contract scope with the current scope before applying refresh side effects, so logout or contract switch does not apply stale refresh results.

Failure isolation:

- A telemetry write failure should not drop pending work.
- Sync engine failure is persisted on the affected operation when possible.
- A later reconnect/foreground/manual retry can run again.

## Connectivity

Connectivity status:

- `offline`: `isInternetReachable === false` or `isConnected === false`.
- `online`: `isConnected === true`.
- `unknown`: neither value is known.

Connectivity is a runtime signal only. It is not proof that a backend write succeeded or failed. A timeout after a POST may still correspond to a committed Operational Core write; state-update sync attempts exact remote reconciliation where safe.

`Last STATE_UPDATE sync` is written only by a real sync engine run and is presented as the last completed sync. Readiness checks and reconnect detection may update current activity and request history, but they do not fabricate a sync run. A shared local `syncRunId` correlates reconnect/catch-up lifecycle, ready probe diagnostics, pending-work orchestration, STATE_UPDATE sync telemetry, and visible UI diagnostics without being sent to the backend.

## Prewarm

Definition prewarm:

- First persist the exact assigned list needed to open Home offline. Normal callers reuse the
  navigation load's write receipt; a direct prewarm writes that prerequisite itself. A failed save
  ends the run incomplete before definition reconciliation, preserving prior content. An explicit
  later retry can complete; empty assignments are still a valid list that must be persisted.
- AppView definitions for assigned AppViews.
- RECORDS entity definitions.
- Workflow metadata for `state-update` and `attendance`.
- Attendance statuses mapped from active backend options.
- Unsupported AppViews get a prepared unsupported definition.
- PANEL does not execute its datasets in global prewarm; it follows the unsupported/skipped definition path here and remains remote-first in its renderer.
- The owner+contract run waits until every assigned AppView has a terminal result. A failed attempt to persist an AppView error marker is itself contained, so sibling AppViews finish and a usable prior ready definition is preserved.
- Run telemetry correlates a safe run id, real trigger, AppView fingerprint, current stage, duration and result. The header uses completed AppView results as processed progress; completed failures count as processed but not as available offline.
- A terminal incomplete run is not automatically looped. A later normal Home, contract-selection, reconnect or foreground trigger may retry it through the existing single-flight path.

Data cache:

- RECORDS data is demand-cached on AppView load/refresh, not globally prewarmed.
- State-update target data is hydrated from workflow GET responses.
- Attendance prewarm additionally refreshes the source Personas entity because offline search needs local people, and hydrates complete remote snapshots for each date in the current month.
- Generic state-update prewarm refreshes the source entity records for offline subject search, persists
  the initial `items/latest` target snapshot and preserves source/target display names. Snapshot rows are
  persisted before target coverage is accredited.
- Attendance monthly snapshot prewarm is explicitly concurrency-limited to 3 date requests and does not refetch source records per date.
- Dates outside the current Attendance month are hydrated only when the user opens that date online; there is no automatic massive historical download.

Definition readiness and data readiness are separate:

- `DEFINITION_READY`: renderer/workflow metadata exists locally and can build the screen.
- `DATA_READY`: the local data required by that renderer has been successfully hydrated at least once.
- `OFFLINE_READY`: both definition and required data are ready.
- `PARTIAL_OFFLINE`: definition exists, and some required data is hydrated, but the renderer-specific data requirement is not complete.

The global app shell communicates normal offline availability. Home omits per-experience `Disponible sin conexion` labels for `OFFLINE_READY`; it only shows per-experience exception labels such as `Configuracion disponible; datos aun no descargados` or `Requiere conexion para preparar datos`.

Readiness uses existing `sync_telemetry.last_full_refresh_completed_at` as the durable hydration marker for entity datasets. A full successful refresh with zero remote records is data-ready because the empty snapshot is known. Search-only loads, partial pages, and failed/network refreshes do not create readiness. A later network prewarm failure does not clear previous data readiness. Attendance day snapshots additionally use `app_metadata` hydration keys with `lastSuccessfulRefreshAt` per owner/contract/AppView/target entity/date. Generic STATE_UPDATE uses `app_metadata` target-coverage entries scoped by fingerprinted owner, contract, AppView, target entity and logical date. Only an exhaustive first page (`hasMore = false`) is `complete`; paginated data is `partial`, and no marker is `absent`. Metadata is written only after its snapshot succeeds.

Readiness scope:

- RECORDS: `ownerKey + contractId + entityTypeId` through sync telemetry; Home resolves it per AppView.
- STATE_UPDATE source: `ownerKey + contractId + sourceEntityTypeId` for subject selection data.
- Generic STATE_UPDATE target: `ownerKey + contractId + appViewId + targetEntityTypeId + YYYY-MM-DD|all`; complete, partial and absent remain distinct from source readiness.
- Attendance: STATE_UPDATE source hydration plus current-month snapshot status. `attendanceMonthStatus = complete` means every current-month date has a complete snapshot; `partial` means at least one date is hydrated and one or more are missing; `none` means no current-month date is hydrated. Home treats `complete` as offline-ready, `partial` as partial offline data, and `none` as data not yet available offline. The selected workflow date still uses its own daily hydration telemetry.

An AppView can be available offline as a prepared definition while its data is still missing, but it must not be advertised as fully offline-ready until its renderer data requirement is satisfied.

## Offline Lifecycle

Offline cold start:

```text
PWA/native launch -> app shell -> JS -> SQLite open/migrate -> token/ownerKey read -> context snapshot -> AppViews cache -> prepared definition -> local records/workflow state
```

Potential blockers:

- Service worker unsupported or shell missing on web.
- SQLite/OPFS unavailable.
- ACCESS_HANDLE_BUSY from another tab/runtime.
- No stored token/ownerKey.
- No cached context/AppViews/definition/data for the selected path.

## PWA And Service Worker

`npm run build:web` exports the Expo Web bundle and runs `scripts/generate-service-worker.mjs`.

Service worker responsibilities:

- Precache `index.html`, JS bundles, assets, manifest, icons, fonts/WASM.
- Version shell cache by build hash.
- Delete older shell caches during activate.
- Serve navigation fallback to `index.html` when network navigation fails.
- Respond to `OPCO_SHELL_STATUS` for readiness diagnostics.

Exclusions:

- Non-GET requests.
- `/api/*`.
- `https://web.opco.cl/api/v1/*`.

The service worker does not read or write SQLite. Application offline data lives in SQLite/OPFS and token/storage APIs, not Cache Storage.

## SQLite / OPFS Recovery

Error causes:

| Cause | Meaning | User behavior |
| --- | --- | --- |
| `SQLITE_UNAVAILABLE` | Global visible storage error code. | Recovery screen. |
| `OPEN_FAILED` | SQLite open failed. | Retry or reset if available. |
| `MIGRATION_FAILED` | Local migration failed. | Retry; schema version is not advanced. |
| `STORAGE_UNAVAILABLE` | Browser/device storage, OPFS, quota, SharedArrayBuffer, or isolation issue. | Retry or reset. |
| `CORRUPTION_SUSPECTED` | SQLite reported corruption/malformed DB. | Retry or explicit reset. |
| `ACCESS_HANDLE_BUSY` | Another web runtime owns the OPFS access handle. | Close other tab/window, retry; no reset prompt. |
| `UNKNOWN` | Unclassified storage failure. | Retry or reset if available. |

Reset protections:

- Never automatic.
- Requires explicit confirmation.
- Attempts to count pending/failed/conflict rows first.
- Warns about unsynchronized local changes.
- Clears only local SQLite/cache state, not Operational Core data.

## API Client

`src/lib/opco-api.ts` owns:

- Base URL from `EXPO_PUBLIC_OPCO_API_URL`.
- Neutral login from email/password, followed by server-revalidated organization selection when needed.
- Bearer auth headers.
- Web refresh through HttpOnly cookie.
- Native refresh token transport through SecureStore.
- 12 second `AbortController` timeout.
- 30 second `AUTH_REFRESH` timeout for refresh-token rotation requests.
- JSON envelope parsing.
- Contract shape assertions for records, workflows, updatedAt, and idempotency results.
- Request timing diagnostics for network failures.
- Preventive unique validation through `/api/v1/contracts/:contractId/entities/:entityTypeId/records/validate-unique`.

Preventive unique validation is advisory. It is run before local save when fields marked `unique` are present, first against scoped local cache/pending operations and, when online with auth, against Core. Supported fields are writable scalar values; `RELATION`, `FILE`, and `IMAGE` are excluded. Empty values are ignored, while `0` and `false` are real values. Network failures, timeouts, and 5xx responses do not prove a value is available or duplicated; the user can continue and the authoritative write path still validates. 400/401/403/404 are treated according to the real API error code. Late validation responses are ignored if the form value or request generation has changed. Offline devices can still collide with each other; those conflicts surface later through write/sync recovery.

Error groups:

| Group | Examples | Retryability | User behavior |
| --- | --- | --- | --- |
| AUTH | `TOKEN_MISSING`, `TOKEN_INVALID`, `TOKEN_EXPIRED`, refresh errors. | Refresh can retry once; invalid refresh logs out. | Login/offline restore/anonymous. |
| NETWORK | fetch failure, no response. | Retryable. | Offline fallback or pending retry. |
| TIMEOUT | aborted request after 12s. | Retryable; state-update may reconcile remotely. | Keep intent until confirmed. |
| API | 4xx/5xx envelope errors. | 5xx retryable, most 4xx failed. | Visible error/failure. |
| CONFLICT | `REMOTE_VERSION_CHANGED`, workflow `CONFLICT`. | Manual. | Conflict UI. |
| IDEMPOTENCY | `IDEMPOTENCY_KEY_REUSED`, `IDEMPOTENCY_RESULT_UNAVAILABLE`. | Manual unless exact update-current reconcile proves success. | Failed/manual recovery. |
| SQLITE | `SQLITE_UNAVAILABLE`. | Retryable after storage recovery. | Recovery screen or retry later. |
| STORAGE | OPFS/quota/corruption/access handle causes. | Depends cause; explicit reset only. | Recovery UI. |
| CONNECTIVITY | `online`, `offline`, `unknown`. | Signal only. | Controls online/offline path and reconnect trigger. |
| CONTRACT | invalid envelope, missing required `updatedAt`, unsupported shape. | Not auto-retry as success. | Controlled error. |
| UNKNOWN | unexpected JS error. | Usually retry unless classified otherwise. | Generic controlled error. |

## Source Of Truth Matrix

| Domain | Online source of truth | Offline source | Pending source | Overwrite/reconcile rule |
| --- | --- | --- | --- | --- |
| Session auth | Operational Core auth endpoints. | Stored access token plus context snapshot if network-like failure. | None. | 401 clears session; network can restore offline. |
| Session context | `/me` and `/context`. | `context_snapshot`. | None. | Online response refreshes snapshot. |
| Contract selection | User selection over `/context` contracts. | `selected_contract_id`. | None. | Persisted selection is advisory; invalid selection falls back by selection logic. |
| AppViews | `/contracts/:contractId/views`. | `app_views`. | None. | Online response replaces cache; network fallback reads cache. |
| AppView definitions | Entity/workflow API responses. | `app_view_definitions` and `entity_definitions`. | None. | Ready definition may be preserved across network prewarm failure. |
| Entity records | Operational Core records API. | `entity_records` with `synced`. | `pending_operations` plus non-synced `entity_records`. | Full refresh may delete stale `synced`; unresolved rows are preserved. |
| RECORDS writes | Operational Core mutation result. | Local optimistic row. | `CREATE`/`UPDATE`. | Completion stores remote id/version; conflict requires user. |
| STATE_UPDATE writes | Operational Core state-update engine. | Local state-update snapshot. | `STATE_UPDATE`. | Exact remote confirmation can complete; conflicts/idempotency errors stay explicit. |
| Attendance | Operational Core Attendance/state-update backend. | Shared state-update cache plus source Personas cache. | `STATE_UPDATE`. | Attendance adapter maps to generic state-update semantics. |
| Sync telemetry | Local observation. | `sync_telemetry`, `app_metadata`. | None. | Passive; must not affect business result. |
| Diagnostics observation | Derived from local rows and request wrappers. | Local telemetry/diagnostic query. | None. | Passive and fingerprinted. |
| Diagnostic operator actions | Existing retry/sync/reset commands after explicit user action. | Local state plus Operational Core for sync. | Existing outbox/recovery command. | May mutate local state or call mutation APIs only after the button/confirmation. |
| PWA assets | Current deployed build. | Service worker shell cache. | None. | New build cache replaces old shell cache; never deletes SQLite. |

## Refresh And Invalidation

| Event | Cache refresh | UI update |
| --- | --- | --- |
| Contract selected | Load `/views`, cache AppViews, start prewarm. | Home/routes receive selected contract state. |
| RECORDS AppView load without search | Scoped AppView/definition plus complete local snapshot first; full refresh and reconcile continue concurrently. | Local rows remain visible during refresh, then the authoritative reconciled page replaces them. |
| RECORDS search | Scoped complete local snapshot is filtered first; partial remote load/cache upsert follows. | Search result UI; no destructive cleanup. |
| RECORDS sync completion | Pending count and telemetry refresh. | `recordsReconnectRefreshKey` can reload mounted records. |
| STATE_UPDATE sync completion | Operation completion/conflict/failure. | `stateUpdateReconnectRefreshKey` tells mounted workflows to reload. |
| Local cache/metadata readiness change | AppView definition, sync telemetry, or Attendance day hydration metadata changes in SQLite. | Home subscribes to cache-change notifications and recalculates availability without polling. |
| Reconnect | Session refresh, context/views reload, readiness gate, pending push only when ready. | Refresh keys and context state. |
| Foreground/resume | Runs readiness gate and sync only if pending work exists and online. | Same as reconnect if work ran. |
| Manual refresh/retry | Renderer or diagnostics invokes load/sync. | Local component state refresh. |

Parallel mechanisms exist: renderer-level manual refresh and SessionProvider reconnect refresh both reload data. The current architecture uses refresh keys to avoid requiring remounts.

Experience opening performance uses one shared route session and one measurement id per opening. It covers RECORDS, PANEL, REPORT, attendance, generic state update, and controlled unsupported renderers. Direct entry and reload begin at route entry; the current navigation cards do not expose a durable pre-route event, so the measurement explicitly says `route` and must not be interpreted as time since click. Legacy RECORDS entries remain readable and identify their renderer-start limitation. Renderers publish concrete milestones: RECORDS preserves cache-first rows and remote completion; workflows become ready only when their controls and required response are available; REPORT treats a valid empty result as useful; PANEL records first content plus settled loaded/empty/failed module counts. Unsupported views terminate as controlled errors rather than successful content.

Local read, remote refresh, module requests, and preparation may run concurrently, so durations are reported independently and are never added as a synthetic total. One measurement id is updated at useful-presentation and terminal milestones; unmount produces `cancelled`, a storage reload converts unfinished persisted entries to `interrupted`, and safe error classification stores only codes. Refreshes and searches update renderer state without creating another opening. History writes are best-effort and serialized per fingerprinted owner/contract scope, so diagnostics cannot delay content or overwrite logout cleanup.

Repeated diagnostic records use one compact disclosure row each. Rows start collapsed, retain independent expansion while their stable id is updated, and remount when owner/contract scope changes. Their details wrap inside the modal's single vertical scroll; internal retry/copy actions are separate from the expansion control. Copy formatters consume the underlying diagnostic model, never the visual expansion state, so collapsed rows do not omit details.

## Diagnostics

| Diagnostic | Source | Persistence | Scope | UI | Observation passive |
| --- | --- | --- | --- | --- | --- |
| RECORDS sync diagnostics | `sync_telemetry`, refresh diagnostics. | SQLite `sync_telemetry`. | `ownerKey + contractId + entityTypeId`. | RECORDS renderer with diagnostics flag. | Yes. |
| Experience opening diagnostics | Monotonic stage timings from route entry (legacy RECORDS: renderer mount); wall clock only identifies the opening. | `app_metadata`, newest 20 total across types; unfinished reload entries become interrupted. | Fingerprinted owner + contract; cleared for the owner at logout. | Global `Diagnostico > Rendimiento`, compact details and safe full copy. | Yes. |
| RECORDS outbox consistency | `pending_operations`, `entity_records`. | Query-derived. | `ownerKey + contractId + entityTypeId`. | RECORDS renderer with diagnostics flag. | Yes. |
| STATE_UPDATE outbox diagnostics | `pending_operations`, `entity_records`, definitions. | Mostly query-derived; reconnect/activity/visible-error/request-history telemetry in `app_metadata`. | Fingerprinted `ownerKey`, workflow scopes. | Overlay and `/diagnostics/state-update`. | Yes. |
| SQLite recovery diagnostics | Recovery summary over local statuses. | Query-derived. | Local DB. | Recovery screen with diagnostics flag/dev. | Yes. |
| Connectivity diagnostics | NetInfo and persisted state-update reconnect telemetry. | `app_metadata` for state-update telemetry. | ownerKey where available. | State-update diagnostics panel. | Yes. |
| API request timing | `OpcoNetworkError.diagnostics`, passive API request observer, `X-Opco-Request-Id`, and backend `Server-Timing` when exposed by Operational Core. | Manual diagnostic run state; sanitized last meaningful STATE_UPDATE sync/activity timing, last visible UI error event, and bounded request history in `app_metadata` when available. | Request/run and local `syncRunId`; owner persisted only as fingerprinted metadata key. | State-update diagnostics and flagged workflow visible-error diagnostics. | Yes. |
| PWA shell diagnostics | Service worker message and cache status. | Browser Cache Storage; UI snapshot derived. | Browser/PWA context. | Home diagnostics/readiness helpers. | Yes. |

Observation means opening, mounting, or refreshing a diagnostics view. Observation may read SQLite, local telemetry, connectivity state, service-worker readiness, and non-sensitive request timing already produced by prior runs. It must not start sync, change pending rows, reset SQLite, alter business cache, or create mutation requests. `/diagnostics/state-update` presents health cards, last activity timeline, last request interpretation, request history, and details; health/ready and Attendance GET are explicit read-only buttons, not automatic mount effects.

Operator actions are separate from observation. Buttons such as manual retry, sync now, and confirmed SQLite reset may mutate local state or call existing sync/recovery commands, but only after explicit user action. Attendance GET diagnostics is also an explicit read action from the diagnostics route; it is not fired automatically on mount.

Operational Core can return structured validation details for `STATE_UPDATE` failures. Opco Client preserves those details in pending operation payload metadata as `lastErrorDetails`, renders a concise global message such as `Un cambio no pudo sincronizarse.`, and exposes `Ver detalle` for field label, type, rejected value, expected type/values, code, retryability, and technical detail when present. Resolving or successfully syncing the operation removes the global pending-error notice; technical telemetry/history may remain as passive evidence.

## Error Taxonomy

| Code/group | Owner subsystem | Retryability | User-facing behavior |
| --- | --- | --- | --- |
| `INVALID_CREDENTIALS`, `INVALID_CLIENT`, `CLIENT_INACTIVE` | Auth/API. | No automatic retry. | Login/auth error. |
| `TOKEN_EXPIRED` | API client. | Refresh once. | Usually invisible; if refresh invalid, logout. |
| `REFRESH_TOKEN_*`, `REFRESH_USER_*`, `REFRESH_APP_*` | API client/auth. | No, except normal fresh login. | Session invalidated or login required. |
| `NETWORK` / `OpcoNetworkError` | API client/connectivity. | Yes. | Offline fallback or pending retry. |
| timeout message / abort diagnostics | API client. | Yes; state-update may reconcile. | Pending stays unresolved until proven. |
| `DB_UNAVAILABLE` | Operational Core API. | Yes for client sync later. | Temporary service error. |
| `INVALID_API_ENVELOPE` | API client contract parser. | No as success. | Controlled unexpected response error. |
| Missing/invalid `updatedAt` | API client contract parser. | No as success. | Controlled contract error; no invented version. |
| `REMOTE_VERSION_CHANGED` | RECORDS sync. | Manual. | Conflict screen. |
| workflow `CONFLICT` | STATE_UPDATE / Attendance. | Manual. | Conflict UI; overwrite requires explicit confirmation. |
| workflow `ERROR` / `INVALID_FIELD_VALUE` | STATE_UPDATE backend validation. | No automatic retry when definitive. | Failed row, global banner, and `Ver detalle` when structured `lastErrorDetails` exists. |
| `IDEMPOTENCY_KEY_REUSED` | STATE_UPDATE sync/API. | No automatic retry. | Manual recovery. |
| `IDEMPOTENCY_RESULT_UNAVAILABLE` | STATE_UPDATE sync/API. | Exact reconcile only for safe update-current; otherwise manual. | Manual recovery/failure. |
| `SQLITE_UNAVAILABLE` | Local DB. | Yes if storage recovers. | Recovery screen or queued retry. |
| `OPEN_FAILED`, `MIGRATION_FAILED`, `STORAGE_UNAVAILABLE`, `CORRUPTION_SUSPECTED`, `ACCESS_HANDLE_BUSY`, `UNKNOWN` | Local DB recovery. | Retry; reset only explicit and not for busy handle. | Recovery guidance. |

## Worktree Consolidation Note

As of OPCO-DOCS-001, `/home/dannysilver/dev2026/opco-client` is the only active Client worktree and current Client work continues there. It is reconciled with `origin/main` through the published recovery, panel positioning, diagnostics, preventive uniqueness, and PANEL height repair work; the current consolidation baseline includes `7be60a0` (`fix: prevent panel modules from overlapping vertically`). The temporary recovery worktree `opco-client-sync-recovery` was removed after confirming its branch was fully contained in `origin/main` and had no exclusive tracked or untracked work. Local temporary branches `feat/offline-unique-validation` and `fix/records-sync-recovery` were deleted after integration. The branch `agent-icon-visual-stability` remains outside this consolidation scope.

A local backup of both former worktrees was preserved outside the repositories and verified with SHA-256. Because that backup includes `.env` files, its exact filesystem path is operational/local evidence and must not be committed or uploaded. The historical existence of `opco-client-sync-recovery` should be referenced only as context; do not recreate or use that folder.

The PANEL position/height repair was visually confirmed by the user in production after OPCL-PANEL-010D. That confirmation is distinct from automated visual testing: Chromium/Playwright was not used for this validation, and HTTP availability alone must not be described as proof of visual geometry.

## Sequence Diagrams

### A. Online RECORDS Load

```mermaid
sequenceDiagram
  participant UI as RecordsRenderer
  participant Cache as Definition and local DB
  participant API as API client
  participant Core as Operational Core
  UI->>Cache: get entity definition with cache
  Cache->>API: GET entity definition
  API->>Core: request
  Core-->>API: definition
  API-->>Cache: parsed definition
  UI->>API: GET records page 1..N
  API->>Core: paginated records
  Core-->>API: records
  UI->>Cache: reconcile full remote snapshot
  Cache-->>UI: cached page plus pending rows
```

### B. Offline RECORDS Load

```mermaid
sequenceDiagram
  participant UI as RecordsRenderer
  participant API as API client
  participant Cache as SQLite
  UI->>API: GET definition or records
  API-->>UI: network-like error
  UI->>Cache: read cached definition and records
  Cache-->>UI: cached rows with sync statuses
```

### C. Online State Update

```mermaid
sequenceDiagram
  participant UI as StateUpdateWorkflow
  participant API as API client
  participant Core as Operational Core
  participant DB as SQLite
  UI->>API: POST workflow/state-update with new clientRequestId
  API->>Core: bearer request
  Core-->>API: CREATED or UPDATED or UNCHANGED or CONFLICT or ERROR
  API-->>UI: parsed result with remote updatedAt when successful
  alt success
    UI->>API: GET workflow snapshot
    UI->>DB: hydrate local snapshot
  else conflict
    UI-->>UI: show explicit conflict
  end
```

### D. Offline State Update And Reconnect

```mermaid
sequenceDiagram
  participant UI as Workflow adapter
  participant DB as SQLite
  participant Session as SessionProvider
  participant Sync as STATE_UPDATE sync
  participant API as API client
  participant Core as Operational Core
  UI->>DB: saveStateUpdateLocally in transaction
  DB-->>UI: pending visible
  Session->>Sync: reconnect trigger
  Sync->>API: GET /ready gate
  API-->>Sync: ready
  Sync->>DB: select pending STATE_UPDATE
  Sync->>Core: POST workflow/state-update
  Core-->>Sync: result
  Sync->>DB: complete or conflict or fail or retry
  Sync-->>Session: result
  Session-->>UI: refresh key
```

### E. Timeout And Remote Reconcile

```mermaid
sequenceDiagram
  participant Sync as STATE_UPDATE sync
  participant API as API client
  participant Core as Operational Core
  participant DB as SQLite
  Sync->>API: POST state-update
  API-->>Sync: timeout
  Sync->>Core: GET workflow by subject/date
  Core-->>Sync: remote item
  alt remote matches exact intent
    Sync->>DB: complete as reconciled success
  else no proof
    Sync->>DB: keep retryable or failed per classification
  end
```

### F. Remote Delete To Online Reconcile To Offline

```mermaid
sequenceDiagram
  participant Core as Operational Core
  participant UI as Attendance or RECORDS UI
  participant DB as SQLite
  Core-->>UI: complete authoritative snapshot
  UI->>DB: upsert present remote rows
  UI->>DB: delete stale synced rows in scope
  UI->>DB: preserve unresolved intent
  UI-->>UI: render authoritative online result
  UI->>DB: later offline read
  DB-->>UI: deleted remote rows do not revive
```

### G. Offline Cold Start

```mermaid
sequenceDiagram
  participant Browser as Browser or PWA
  participant SW as Service worker
  participant App as Opco Client
  participant DB as SQLite
  participant Store as Token storage
  Browser->>SW: navigate offline
  SW-->>Browser: cached index shell
  Browser->>App: run bundle
  App->>DB: open and migrate
  App->>Store: read token and ownerKey
  App->>DB: read context snapshot
  App->>DB: read AppViews and definitions
  App-->>Browser: offline UI or recovery state
```

## Architecture Invariants

| # | Invariant | Status |
| --- | --- | --- |
| 1 | Operational Core is source of truth online. | IMPLEMENTED |
| 2 | SQLite is cache plus unresolved local intent, not another authority. | IMPLEMENTED |
| 3 | Pending local intent is not deleted by remote absence. | IMPLEMENTED |
| 4 | Partial/search response is not an authoritative snapshot. | IMPLEMENTED |
| 5 | Destructive reconcile can only use a complete successful remote snapshot. | IMPLEMENTED |
| 6 | Local scope includes owner and contract for cached operational data and unresolved intent. | IMPLEMENTED |
| 7 | Remote EntityRecord identity is `ownerKey + contractId + entityTypeId + serverId`; AppView/date belong to workflow intent, not remote record identity. | IMPLEMENTED |
| 8 | Service worker does not manage business data. | IMPLEMENTED |
| 9 | Connectivity does not prove backend write success or failure. | IMPLEMENTED |
| 10 | RECORDS and STATE_UPDATE sync engines are single-flight. | IMPLEMENTED |
| 11 | Sync orchestration is coordinated before refresh where pending work exists. | IMPLEMENTED |
| 12 | AppView definition prewarm and data cache are separate concepts. | IMPLEMENTED |
| 13 | Diagnostic observation is passive; explicit operator commands may invoke existing recovery/sync commands. | IMPLEMENTED |
| 14 | `remote_updated_at` comes from the backend for confirmed remote versions. | IMPLEMENTED |
| 15 | State-update `clientRequestId` represents immutable intent. | IMPLEMENTED |
| 16 | Attendance is a workflow adapter, not a separate engine. | IMPLEMENTED |
| 17 | SQLite reset is explicit and warns about pending work. | IMPLEMENTED |
| 18 | RECORDS local create/update intent, remote completion, conflict, and failure transitions are atomic between `entity_records` and `pending_operations`. | IMPLEMENTED |
| 19 | RECORDS outbox consistency issues are detectable without exposing raw identifiers or silently repairing data. | IMPLEMENTED |
| 20 | Session lifecycle sync details are extracted from SessionProvider while preserving pending-work order and single-flight engines. | IMPLEMENTED |
| 21 | Local database recovery controller is extracted; reset remains explicit and local-only. | IMPLEMENTED |
| 22 | Session diagnostics wiring is extracted; observation remains passive and commands remain explicit. | IMPLEMENTED |
| 23 | Web shell emits restrictive security headers including CSP, COOP, COEP, Referrer-Policy, and MIME-sniffing protection. | IMPLEMENTED |
| 24 | An AppView is advertised as offline-ready only when both its renderer definition and required local data have been successfully hydrated. | IMPLEMENTED |
| 25 | Generic conflict UI covers RECORDS field diffs and STATE_UPDATE state/extra diffs when Core provides them. | IMPLEMENTED |
| 26 | `SessionProvider` still concentrates auth/context/contract/prewarm/recovery UI/refresh-key composition. | PARTIAL |
| 27 | README architecture matches the current workflow and REPORT implementation. | IMPLEMENTED |
| 28 | Home reacts to local cache/metadata readiness changes without requiring F5, remount, or focus. | IMPLEMENTED |
| 29 | Attendance observation exists only when `observationFieldId` is configured. | IMPLEMENTED |

## Known Complexity And Technical Debt

| Area | Issue | Concrete risk | Priority | Recommended action | Blocks production |
| --- | --- | --- | --- | --- | --- |
| SessionProvider | Owns auth, context, selected contract, recovery UI, refresh keys, prewarm kick-off, and public context composition. Lifecycle/recovery/diagnostics controllers are extracted. | Auth/context/prewarm changes can still affect visible app composition. | P2 | Extract contract/prewarm composition only if concrete duplication or regressions reappear. | No |
| Global sync orchestration | Pending engine order lives in `syncPendingWork`; lifecycle details live in `use-pending-work-lifecycle`; refresh keys remain in `SessionProvider`. | Refresh-key API still couples renderers to provider state. | P3 | Keep facade thin; only extract refresh signals if consumers grow. | No |
| State-update conflict resolution | UI presents state/extra diffs when Core provides them, but resolution actions are still whole-intent choices. | Users cannot merge individual extra fields inside the conflict modal. | P3 | Add field-level merge only if product requires it. | No |
| Error detail modal breadth | Global sync error detail focuses the first structured field while technical details remain available. | Multi-field validation failures may require reading technical detail for the full set. | P3 | Expand modal rows if multi-field errors become common. | No |
| Web token storage | Web access token is in localStorage; refresh token is HttpOnly cookie. CSP now limits executable origins and blocks `unsafe-eval`, but `style-src 'unsafe-inline'` remains required by Expo/RN Web. | XSS exposure of access token if attacker-controlled JavaScript executes in the page. | P2 | Evaluate BFF/cookie-only access strategy for web; remove inline style requirement if Expo/RN Web supports nonced styles later. | No |
| Multi-tab OPFS | Expo SQLite Web may hit `ACCESS_HANDLE_BUSY`. | Second tab can show recovery/busy state. | P2 | Keep UX guidance; consider explicit single-tab lock messaging. | No |
| AppView data prewarm semantics | Workflow source records are prewarmed, RECORDS data is demand-cached, and Home now distinguishes definition readiness from data readiness. | Readiness still means usable known local data, not freshness to the second. | P3 | Keep readiness labels precise as new renderers are added. | No |
| Diagnostics spread | State-update diagnostics wiring is centralized in `use-session-diagnostics`, but the panel is still rendered from provider and route. | UI drift risk. | P3 | Keep shared logic; avoid duplicating panel behavior. | No |
| Unsupported BOARD/DASHBOARD | AppView types exist but render unsupported. | Assigned views may not be usable. | P3 | Implement only when product requires. | No |
| Contract/entity permissions | Backend stage uses contract membership, not granular entity permissions. | AppView visibility is not full data authorization. | P3 | Track backend permission model separately. | No |

## Diagram Entities

### Executive Nodes

| Node | Layer | Role | Connections | Importance |
| --- | --- | --- | --- | --- |
| User UI | UI | Visible app routes and renderers. | SessionProvider, AppViews. | High |
| SessionProvider | Lifecycle | Auth/context/sync coordination. | API, SQLite, Connectivity, Sync. | High |
| AppViews | Runtime | Assigned experiences. | Registry, caches, Operational Core. | High |
| Renderer Registry | Runtime | Chooses renderer. | RECORDS, STATE_UPDATE, Attendance. | Medium |
| RECORDS Runtime | Runtime | Dynamic entity CRUD. | SQLite, API, RECORDS sync. | High |
| STATE_UPDATE Runtime | Runtime | Generic operational state changes. | SQLite, outbox, sync, API. | High |
| Attendance Adapter | Workflow adapter | Attendance UX over STATE_UPDATE. | STATE_UPDATE, Personas cache. | High |
| SQLite | Persistence | Cache and unresolved intent. | Entity records, outbox, metadata. | High |
| Outbox | Persistence | Pending writes. | Sync engines, SQLite. | High |
| Sync Engines | Sync | Push/reconcile pending work. | API, SQLite. | High |
| API Client | Boundary | Authenticated `/api/v1` requests. | Operational Core. | High |
| Operational Core | Backend | Online source of truth. | API Client. | High |
| PWA Shell | Runtime | Offline static shell. | Browser, UI. | Medium |
| Diagnostics | Observability and explicit operator actions. | Passive state/timing visibility; buttons can invoke existing sync/recovery commands. | SessionProvider, SQLite, API wrappers. | Medium |

### Technical Nodes

| Node | Layer | Role | Connections | Importance |
| --- | --- | --- | --- | --- |
| Expo Router | UI | Route tree. | SessionProvider, renderers. | High |
| Login route | UI | Credential login. | SessionProvider, API. | Medium |
| Home route | UI | Contract/AppView menu. | AppView cache, PWA readiness. | High |
| View route | UI | Generic AppView route. | `useAppView`, registry. | High |
| `useAppView` | AppView runtime | Loads assigned view list. | API/cache. | High |
| `app_views` | SQLite cache | Assigned AppViews snapshot. | Home/view route. | High |
| `app_view_definitions` | SQLite cache | Prepared renderer definitions. | Prewarm, offline workflows. | High |
| `entity_definitions` | SQLite cache | Dynamic field definitions. | RECORDS/forms/workflows. | High |
| RecordsRenderer | Runtime | RECORDS list/search/refresh. | offline-records, API, SQLite. | High |
| Record forms | UI/domain | Dynamic create/edit. | record-form, offline-records. | High |
| Record conflict screen | UI/domain | Resolve RECORDS conflicts. | API, SQLite. | Medium |
| StateUpdateWorkflow | Runtime | Generic state-update UI. | state-update offline/sync. | High |
| AttendanceWorkflow | Adapter | Attendance-specific UX. | state-update offline/sync, Personas cache. | High |
| `entity_records` | SQLite | Renderable rows and local intent state. | RECORDS, STATE_UPDATE. | High |
| `pending_operations` | SQLite | Shared outbox. | Sync engines. | High |
| `sync_telemetry` | SQLite | Sync phase timestamps. | RECORDS/STATE_UPDATE diagnostics. | Medium |
| `app_metadata` | SQLite | Schema, selected contract, diagnostics telemetry. | SessionProvider/local DB. | Medium |
| Local DB singleton | Persistence | Open/migrate/recover SQLite. | expo-sqlite. | High |
| Local DB recovery controller | Recovery | Storage-state subscription, retry/reset callbacks, reset guidance. | SessionProvider, Local DB recovery helpers. | Medium |
| Recovery screen | UI/recovery | Retry/reset local storage. | Local DB recovery summary. | Medium |
| Token storage | Persistence/auth | Access/refresh token storage. | API auth. | High |
| API client | Boundary | Fetch, timeout, refresh, parsing. | Operational Core. | High |
| Records sync | Sync | CREATE/UPDATE outbox engine. | API, SQLite. | High |
| State-update sync | Sync | STATE_UPDATE outbox engine. | API, SQLite. | High |
| Pending-work lifecycle hook | Lifecycle | Reconnect, unknown-to-online, foreground/resume, manual pending-work callback, stale-run guards. | Reconnect controller, syncPendingWork, SessionProvider. | Medium |
| Reconnect controller | Lifecycle | Debounced offline/unknown to online sync. | Connectivity, SessionProvider. | Medium |
| PWA service worker | Runtime | Shell cache and navigation fallback. | Browser Cache Storage. | Medium |
| Session diagnostics hook | Observability | State-update diagnostics state, passive refresh, explicit sync/retry commands, reconnect telemetry. | SessionProvider, diagnostics route logic, SQLite. | Medium |
| State-update diagnostics | Observability | Outbox/reconnect/request inspection. | SQLite, API wrappers. | Medium |
| Operational Core API | Backend | Source of truth and idempotency. | PostgreSQL/Prisma backend. | High |


C-10 — cierre local de revisión: recuperación vinculada a evaluación/pasada y
scope/generación, publicaciones lifecycle protegidas según C-08 y Diagnóstico
manual STATE_UPDATE por el coordinador existente. No implica mutex HTTP global ni
cierre completo de C-11. Contrato y límites: [SYNC_RECOVERY.md](SYNC_RECOVERY.md).
Sin cambio de comandos, clientRequestId, almacenamiento o políticas de negocio.
