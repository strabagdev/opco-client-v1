# C-15 — document version and explicit web updates

The menu identifies the executing document, separately from the active/waiting
service worker and the last verified publication. A worker taking control does
not replace JavaScript already executed in an open document. Archived bundles
without document metadata are `Versión anterior`; their exact entry filename
remains in the existing diagnostic. No identity is inferred from a worker.

`generate-service-worker.mjs` binds a publication once to its actual commit,
entry filename and SHA-256, in the document, `/version.json` and worker status.
`release-version.json` reserves the human identity once for a publication,
using `scripts/prepare-release-version.mjs --date YYYY-MM-DD --previous verified.json`
(or explicit `--first` after proving the predecessor is unversioned). This action
belongs before the final commit/tree approval, never to every build/startup. The
local proposed first identity is2026.11.28.1; it is not a published release. If
publication is deferred to another date, prepare/review that file before approval.
Railway's provided `RAILWAY_GIT_COMMIT_SHA` binds the trigger commit at build time,
without assuming a Git executable or history survives the build context. An
explicit local `OPCO_RELEASE_COMMIT` is for isolated build verification only.
Production without a valid trigger SHA/allocation fails instead of inventing a
release. Rebuilds reuse the source allocation, and rollback reuses the old artifact.
The official publication procedure verifies the commit/tree, uniqueness of the
reserved version versus the verified predecessor, and manifest/entry SHA after
deployment. The new source allocation cannot assign a version to old bundles.
Same label with a different commit/bundle is `different`, never `updated`.
Local builds without a publication commit omit release metadata rather than
inventing an identity. Isolated tests inject explicitly synthetic release IDs.

Opening the existing menu/diagnostic or pressing Check performs a network-only,
no-store, uniquely queried public metadata request plus a matching index check.
No stored publication fallback or periodic polling. Failure/offline means unable
to check; an older publication is distinguished from a newer one (rollback).
Worker readiness alone does not certify the executing document or publication.
Version diagnostics contain public code identities, timestamps and worker state,
not accounts, contracts, credentials or operation data.

Diagnostics presents the executing human version, the existing verified update
status and the last check in its common header, independently of the selected
Problems/Sync/Performance/PWA/STATE_UPDATE/RECORDS tab. The last check uses the
Client device's presentation zone, explicitly labelled with its IANA name; the
external context does not expose Core's contract presentation zone. No experience
calendar or capture zone is borrowed, and the technical JSON keeps its original
UTC timestamp. Missing checks remain missing; a formatting fallback is labelled UTC.
The complete existing version JSON is initially collapsed behind “Ver detalles
técnicos”; “Copiar información técnica” invokes the same C-15 copy action. PWA has
no second version block. Changing tabs neither recreates the root version hook nor
checks publication or registers another observer. The header and account menu share
the existing check/update confirmation controls, including draft loss warning and
explicit cancellation. Offline or invalidated connection checks never show updated.
This is presentation only: protocol, worker, synchronization and storage are unchanged.

Update is explicit. Its existing menu confirmation always warns that reload
loses unsaved in-memory changes; Cancel neither navigates nor touches the form.
The install verifies the cached executable SHA-256 before skipWaiting/activation,
so a 200 response containing wrong bytes cannot replace the usable shell.
The verified release must download completely, become active via the existing
worker registration/skipWaiting flow and match the executable SHA-256. A waiting
worker can be activated only for the verified bundle. The publication is checked
again before navigation, including rollback races. The exact experience route
must also serve matching document metadata before closing SQLite; a fresh root
index does not prove a stale deep route safe. Multiple tabs block explicit
update until the others close; this does not implement multi-tab OPFS writes.
No other tab is reloaded. Active sends block update. The existing SQLite close
fence drains admitted work and retains the fence through the reload callback.
It neither resets the base nor replays uncertain writes. Session/scope changes
invalidate asynchronous UI/action results. The new document checks its own
identity against a fresh publication before reporting updated/success; failure
never causes an automatic reload loop. Its sessionStorage target is only a
non-sensitive, best-effort one-reload check, not a data or draft backup.

The initial-install automatic reload fallback is removed: claim/controllerchange
refresh readiness without discarding a working form. Failed installation keeps
the usable active shell/document. Normal worker activation retains existing
shell-cache cleanup; SQLite, session and outbox are not erased.

Old clients cannot acquire this UI inside an already executing old document.
Until they explicitly navigate/reload online, they retain their old behavior.
Before a normal reload, finish/cancel the unsaved draft and confirm any ongoing
save has completed. Never clear storage or reinstall to update. Pending work
survives the normal opener/namespace; reconnection may synchronize it normally.
There is no claim that the affected user's old screenshot proves an update bug
or an operational-date regression in the current build. Correlate actual bundle,
time/zone, operational DATE and action if the notice recurs after updating.

Rollback is code-only to Client10c3f92c. Schema10, namespace and commands are
unchanged. That old code ignores the new version UI/metadata; active old documents
and a new worker may coexist until a user navigation. Rollback artifacts without
metadata cannot be certified as a versioned publication and show check failure.
No forced reload, storage deletion or automatic operation retry is part of C-15.

The pre-existing initial SQLite-contention recovery screen (before any usable
form mounts) is not replaced by C-15. Its behavior remains for the C-14 audit;
this change does not certify multi-tab operational use. The version action itself
never forces another tab to close or reload and requires a single remaining tab.


## A01 — activación automática conservadora

El hook raíz comprueba inicio, reconexión y primer plano; comparte verificación, preparación, barrera SQLite y exclusión con el flujo manual C-15. Prepara en segundo plano y activa únicamente en Inicio verificablemente seguro, sin exigir cero pendientes. Nunca recarga una experiencia entre capturas. Ante duda o fallo difiere y conserva el documento operativo. V2.1 abierto no recibe esta lógica retroactivamente. [Contrato, límites y rollback](A01_S07_20261223.md).


## A01.1 — reevaluación al liberarse SQLite

Una actualización preparada que se difirió por actividad SQLite recibe ahora la señal `subscribeSQLiteCoordinatorIdle`. La notificación ocurre una vez por drenaje terminado, después de liberar el coordinador, y no confirma operaciones ni modifica SQLite. El hook raíz mantiene una suscripción por scope, cancelada en cleanup. El controlador conserva exclusión, protección contra recargas repetidas y todas las comprobaciones originales de seguridad y publicación; una notificación durante su propio cierre no inicia otra activación. Sin polling. [Evidencia RED/GREEN y límites](A011_SQLITE_IDLE_20261225.md).
