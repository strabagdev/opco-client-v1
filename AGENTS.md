# Opco Client

## Método de trabajo permanente

Lee [Método de trabajo en OPCO](docs/METODO_DE_TRABAJO.md) al iniciar una tarea. Prioriza que OPCO sea fácil de mantener y modificar en cada tarea, incluidas las pendientes. Reutiliza lo existente y reduce duplicaciones y complejidad dentro del alcance, sin perder funcionalidades productivas ni iniciar refactorizaciones ajenas. Reutiliza evidencia vigente, evita diagnósticos repetidos y resuelve el objetivo en la misma intervención cuando sea posible. Respeta el plazo y los controles obligatorios. No abras frentes adicionales.

## Project

- Opco Client is an Expo SDK 57 / React Native / Expo Web app.
- One generic client serves multiple organizations, contracts, and AppViews.
- Do not create a separate client or app path per entity.
- Opco is the source of truth when online.

## AppViews / Renderers

- `AppView.type` defines the renderer category: `RECORDS`, `WORKFLOW`, `REPORT`, `BOARD`, `DASHBOARD`.
- `WORKFLOW` selects concrete behavior with `config.workflowKey`.
- Do not add AppView types for specific workflows such as attendance or inspection.
- The renderer registry must resolve by `type` plus `workflowKey`.
- Unknown `workflowKey` values must fail with a controlled unsupported workflow UI.
- `REPORT` is supported as a read-only consultation/presentation AppView, with `TABLE` and `MATRIX` modes, `timeFilter` `RANGE`/`MONTH`, and `valueDisplay` `LABEL`/`INTERNAL_VALUE`.
- `BOARD` and `DASHBOARD` remain visible AppView types but currently resolve to controlled unsupported UI.

## RECORDS

- `RECORDS` is a generic renderer for dynamic entities.
- `RELATION` values show `displayName`, never technical IDs.
- `DATE` is date-only and timezone-safe. `TIME` is `HH:mm`.
- Respect backend display configuration such as `showInList`.

## Attendance

- Attendance is `WORKFLOW` with `workflowKey = "attendance"`.
- API/domain statuses are `PRESENTE` and `AUSENTE`.
- Attendance is an adapter/preset over the shared `STATE_UPDATE` runtime and uses configured `statusFieldId`, `personFieldId`, `dateFieldId`, optional `observationFieldId`, and optional `contextFieldIds`.
- UI/config identity for options is `optionId`; labels are display text and must not be used as identity.
- For SELECT context/state extra fields, the persistible value sent to Operational Core is `FieldOption.value`; do not send `optionId` where Core expects a field value.
- Attendance status semantics continue to resolve through configured field ids and option identity; do not hardcode visible labels such as "Estado".
- `observationFieldId` is optional. If it is absent, there is no implicit observation and the client must not infer one from arbitrary text `extraValues`.
- Conflicts come from the backend; existing status changes may require explicit overwrite.
- Offline workflow writes must reuse shared SQLite, `pending_operations`, sync, reconnect, recovery, and telemetry infrastructure.
- Do not create ad-hoc parallel offline queues for workflows.
- Offline state workflows must use the shared `STATE_UPDATE` outbox/runtime; workflow presets such as attendance may adapt labels and fields but must not create workflow-specific offline queues or sync engines.
- Workflow conflicts are explicit; never resolve remote/local status differences with silent overwrite.

## Offline / SQLite

- SQLite stores local cache plus unsynchronized work.
- `synced` records may be reconciled against a complete remote snapshot.
- Never delete `pending_create`, `pending_update`, `failed`, or `conflict` because they are absent remotely.
- Search, partial loads, and single pages must not trigger destructive cleanup.
- Destructive reconciliation only happens after a successful full refresh.
- Do not create ad-hoc parallel offline queues; reuse the existing sync engine.
- Open SQLite through the shared singleton only.
- Expo Web Fast Refresh must not open a second SQLite Access Handle.
- SQLite migrations must be single-flight.
- Never reset SQLite automatically; it may contain unsynchronized work.
- Assigned AppView definitions are precached online; records remain demand-cached unless explicitly designed otherwise.
- Do not assume multi-tab support with Expo Web / OPFS.

## Connectivity / Sync

- Reconnect means a real `offline -> online` transition.
- Automatic reconnect sync must be single-flight.
- Network failures must not delete pending work.
- Push pending operations before remote refresh/reconciliation.
- `RECORDS` sync telemetry is scoped by `ownerKey + contractId + entityTypeId`.
- Preserve `clientRequestId` and idempotency semantics.
- Conflicts must not create automatic retry loops.

## Auth

- Web refresh uses an HttpOnly cookie.
- Native refresh token storage uses SecureStore.
- Do not duplicate auth logic per renderer.

## UX

- Design mobile-first with compact layouts and adequate touch targets.
- Avoid vertical waste and rigid horizontal tables on mobile.
- Do not show icon keys as user-facing text.
- Keep `DATE` and `TIME` inputs timezone-safe.

## Expo

- Before changes that depend on Expo APIs, read the exact SDK 57 docs: https://docs.expo.dev/versions/v57.0.0/
- For `expo-sqlite`, read the SDK 57 SQLite docs.
- Do not assume APIs from newer Expo versions.

## Development

- Start with `docs/STATUS.md` for the current handoff, then read only the documentation and code relevant to the task; documentation never replaces verifying the current implementation and Git diff.
- Read `docs/STATE_UPDATE.md` before changing the `STATE_UPDATE` runtime, offline persistence, synchronization, reconciliation, conflicts, workflow adapters, or diagnostics.
- Do not use Playwright unless explicitly requested.
- Do not commit or push unless explicitly requested.
- Do not force push, rebase, or squash unless explicitly requested.
- Do not invent offline support unless it is truly persisted.
- Every behavior, contract, architecture, or operational-flow change must update documentation in the same commit. The delivery must identify the updated documents. If documentation does not apply, say so explicitly. A change is not done while documentation is pending.
- Prefer unit/integration tests and manual verification when possible.

## Security

Never include:

- `.env`
- secrets
- tokens
- local DB files
- logs
- `dist`
- `.expo`
- `node_modules`
- real data exports
- temporary files

## Required Checks

Before finishing relevant changes, run:

```bash
npm run typecheck
npm test
npm run lint
npm run build
git diff --check
```

## Local main synchronization — permanent development rule

- Before starting each development task, inspect all worktrees, local branches, staged/unstaged changes and untracked files. Back up valuable work before moving references or changing a checkout.
- Run `git fetch origin`; compare production (when relevant), `origin/main`, local `main` and the intended task base using exact SHAs and ancestry. A branch named main is not evidence that it is current.
- Synchronize local `main` only when safe: it must not be checked out in another worktree and no pending work may be overwritten. Normal updates must be fast-forward only. If main diverges, stop automatic synchronization, preserve the divergent branch and analyze its work before any explicitly authorized alignment. Never use `reset --hard` or `git clean` to synchronize.
- Keep main tracking `origin/main` and repository-local `pull.ff=only`. Before creating a task branch/worktree, verify identical main/origin-main SHAs and `git rev-list --left-right --count main...origin/main` = `0 0`.
- Start the task in an isolated branch/worktree based on the verified main. Preserve existing worktrees, branches, local pending changes and offline databases. Fetching alone does not update local main or a working tree.


## Cross-version compatibility — permanent architecture requirement

- Design and validate the four combinations of the current and immediately previous published Core and Client. Independent rollout, either rollback, stale PWAs and persisted offline work are mandatory design cases.
- Prefer additive API changes and explicit capability negotiation. A release number, network failure, 401/403 or server error is never evidence of an older protocol. Revalidate capabilities per synchronization run; validate actual response evidence because Core can change during a request.
- Keep migrations readable by the previous version: expand before contract, preserve existing SQLite/OPFS namespaces, outbox formats, identities, frozen commands, receipts and sessions. Never reset storage, discard pending work or regenerate idempotency keys to cross a version boundary.
- Capability fallback must retain integrity. An identity-only CREATE acknowledgement cannot become the original base of a later local edit. Unknown original bases and genuinely ambiguous commands require explicit conflict/recovery; independent verifiable writes must remain usable.
- Before publication execute a real N/N-1 matrix and Core/Client upgrade, rollback, lost-response, pending/offline, restore, mixed-device and concurrency transitions with PostgreSQL and SQLite; use browser OPFS when available and disclose its absence. Preserve raw failures and name all untested limits.
- Document every technically unavoidable incompatibility and a controlled rollback plan. Never silently reduce concurrency protection, receipt evidence or reconciliation coverage. Older binaries cannot be assumed to implement guarantees introduced later.
- Extended compatibility is capability-based. Retain older pending formats and idempotency identity/hash evidence without an automatic age-based purge; do not expire or erase offline intentions. A supported older client/API profile needs evidence from its real binary. Announce removal at least two releases and 90 days in advance, preserve export/recovery paths, and never extend revoked authentication or authorization.
- See docs/VERSION_COMPATIBILITY.md for the supported profiles, evidence levels, rollout/rollback gates and unavoidable limitations. Do not include S04–S06 or independent performance work in this compatibility scope.

## Shared Local-first scheduling

- Preserve durable commit before interaction release; never treat local persistence as Core acceptance.
- Reorder only explicitly reviewed independent SQLite jobs. Unknown operations remain causal fences; never interrupt an active transaction or publish a partial snapshot.
- Bound interactive overtakes and verify background progress; never improve a benchmark by disabling sync, simulating offline or dropping authorization/conflict/coverage checks.
- Use the standardized synthetic bank and real first-character acceptance for performance comparisons. Preserve unfavorable samples and disclose incomplete coverage; bounded measurements do not authorize publication.

## Independent operational intentions — permanent integrity rule

- Equal content never proves the identity of independent intentions. Operational facts retain their original command, author, capture time and own receipt.
- Distinguish configurable STATE convergence from FACT recording; old configurations default to STATE. Never hardcode business labels or entity IDs in the engine.
- Conflict decisions must be explicit, durable, idempotent and auditable. An exception is linked to an owned, centrally received conflict and never overwrites the original business record.
- Reuse shared SQLite, outbox, sync, recovery and conflict surfaces. Do not introduce parallel queues or incident inboxes.
- New guarantees must preserve local interaction after durable commit; no extra remote checks on the normal capture critical path without demonstrated necessity.
- Capability loss retains intentions and decisions. Never retry FACT through a legacy endpoint, regenerate an idempotency key or confirm from another intention's equal snapshot.

## Limpieza y consolidación permanente del entorno

- Mantener únicamente los repositorios oficiales `~/dev2026/opco-client` y `~/dev2026/operational-core`; no crear clones completos por defecto ni carpetas auxiliares permanentes de desarrollo fuera de ellos.
- Antes de desarrollar, aplicar la regla de sincronización segura de main: revisar pendientes y worktrees, actualizar origin/main y partir de su SHA verificado sin sobrescribir trabajo.
- Usar worktrees solo cuando aporten aislamiento necesario y ubicarlos dentro del repositorio correspondiente. Al cerrar la tarea, verificar HEAD, índice, archivos tracked, untracked e ignorados antes de retirarlos mediante Git.
- Preservar desarrollos inconclusos en ramas locales descriptivas `pending/*` o `preserve/*`, manteniendo su base y, cuando sea relevante, las capas staged y unstaged. Verificar recuperación por contenido antes de retirar originales; no publicarlos automáticamente.
- Mantener los directorios principales en main y sin trabajo funcional inconcluso mezclado. Los cambios documentales autorizados pendientes de commit deben declararse expresamente; nunca ocultar pendientes con ignore, skip-worktree o cambios de permisos.
- Reutilizar respaldos existentes. Guardar fuera de los repositorios únicamente material necesario de recuperación en `~/.local/share/opco/backups/` y evidencia útil en `~/.local/share/opco/evidence/`; no crear ZIP, informes o copias completas por rutina.
- Antes de mover o eliminar dependencias, revisar procesos, enlaces directos e indirectos y consumidores externos. Conservar las dependencias necesarias para desarrollar; una compilación regenerable no equivale a un artefacto de rollback protegido.
- Conservar secretos y configuraciones fuera de Git. No borrar ni trasladar automáticamente sesiones, perfiles, SQLite/OPFS, outbox, bases PostgreSQL, respaldos cifrados, claves, trabajos exclusivos ni artefactos de retorno.
- Al cerrar cada intervención, retirar recursos temporales prescindibles, comprobar referencias y enlaces, e informar cualquier excepción conservada y el motivo. La limpieza no autoriza push, despliegues ni cambios productivos.
- Las instalaciones heredadas de dependencias compartidas que impidan retirar un worktree pueden conservarse en `~/.local/share/opco/dependencies/`, con identidad, consumidores y enlaces verificados; retirarlas cuando dejen de tener consumidores. No convertirlas en clones ni crear instalaciones nuevas por rutina.

## Línea Base Operativa 1.0 — evolución sin regresiones

- **Más capacidades, nunca menos.** Preservar la Línea Base Operativa 1.0 y toda capacidad aprobada posteriormente: constituyen un mínimo permanente, no un máximo. Toda reducción, eliminación o incompatibilidad de una capacidad productiva exige autorización expresa y específica del propietario; una simplificación no la autoriza.
- Definir antes de actuar objetivo, alcance cerrado, aceptación, plazo total y condiciones de término. No ampliar el alcance ni reiniciar el contador por hallazgos o instrucciones de ajuste; reservar tiempo de verificación y cierre.
- Reutilizar evidencia vigente aplicable al código, configuración y condiciones exactos; distinguir ejecución nueva, evidencia reutilizada e inspección. Priorizar controles dirigidos y ampliar suites/matrices según riesgo o dependencia técnica. No repetir builds, benchmarks o auditorías por rutina ni debilitar pruebas o aumentar timeouts para obtener aprobación. Los cambios exclusivamente documentales no requieren repetir checks funcionales acreditados.
- Cerrar cuando se cumpla el objetivo, se preserven las capacidades, pasen las validaciones proporcionales, no queden P0/P1 aplicables, se documenten limitaciones aceptadas, se complete la limpieza segura y se verifique la publicación autorizada. No exigir perfección ni iniciar otra iteración automáticamente.
- Clasificar hallazgos independientes en el backlog único de Core: P0 crítica (integridad, seguridad, indisponibilidad general), P1 alta (operación esencial, regresión significativa o sync sin recuperación), P2 media (alternativa segura; diferible sólo con aceptación explícita), P3 mejora; EVOLUCIÓN para capacidades futuras. P0/P1 bloquean la publicación afectada. No rebajar prioridades ni asumir aceptable algo por ser preexistente; proteger datos e informar ante un crítico.
- Antes de programar: comprobar configuración existente → componente reutilizable → simplificación compatible → capacidad genérica. Menos complejidad, duplicación, dependencias y decisiones técnicas para el administrador; ninguna infraestructura adicional sin necesidad operacional concreta.
- Priorizar valor de negocio mediante Entidades + Campos + Relaciones + Reglas + Experiencias + Presentación; preservar offline-first y conectividad limitada. No iniciar espontáneamente perfeccionamientos del motor, diagnósticos preventivos extensos ni refactorizaciones generales.
- Mantener todas las reglas previas de sincronización segura de main, compatibilidad y limpieza. No borrar sesiones, bases, outbox, recibos o conflictos para cerrar una tarea. Las referencias Git no sustituyen respaldos de datos ni habilitan un rollback incompatible.
