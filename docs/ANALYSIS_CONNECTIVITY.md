# Current decision: Client's visual Análisis category is online-only

Local change on published 62c3f5b9, 2026-11-29. This replaces the earlier
REPORT TABLE/MATRIX / explicit PANEL purpose decision. It does not add
`config.categoryId`, a Core selector, an AppView type or another classification.

## One existing category rule

`experience-category.ts` contains the previous Home rule: RECORDS belongs to
Registros, WORKFLOW to Flujos, and the other types to Análisis. Home reexports the
same resolver for existing navigation consumers. Names, slugs, contract IDs,
report mode and individual PANEL purpose do not decide category membership.
`isAnalysisExperience` uses that resolver and retains the earlier online
restrictions as an OR condition. A PANEL without purpose, or with OPERATIONAL
purpose, is now online-only because it is in the visual Análisis category.
Unknown types keep the existing visual grouping and controlled unsupported UI.
Configurable categories independent of type remain a separate future scope.

## Preparation, coverage and preserved storage

The existing preparer filters the entire category before work, progress and
receipt reuse; its complete assignment list stays cached for navigation. The
existing coverage evaluator returns online-only even for an older ready receipt.
The policy does not delete definitions, snapshots, catalog data, records or
outbox operations. Shared catalog dependencies still originate from the remaining
operational RECORDS/Attendance/STATE_UPDATE definitions and use their existing
preparer and coordinator.

PANEL/REPORT datasets already were not downloaded by global preparation. This
change removes residual work/count/availability for the additional experiences;
it does not claim savings from dataset downloads that were already zero.

## Entry, loss of connection and valid online results

Home retains identifiable cards. Offline analytical cards have no Link/href or
activation handler and are disabled for pointer, touch and keyboard. They show
“Requiere conexión a internet”, never query-scoped offline availability.
Operational cards retain their links and offline behavior.

Direct URLs, history and internal navigation resolve the same authorized AppView
and renderer policy. Offline readers reject before consulting snapshots, while
PANEL/REPORT return a controlled blocked body before displaying controls/results.
Their React state remains mounted, so selected filters survive reconnection. The
single existing communication sector shows “Disponible sólo con conexión a internet”.
Unsupported analysis types use the same controlled offline presentation.

On every analytical query the existing `api.getReady` validates Core readiness;
then the existing data or revision-negotiation request must provide valid online
proof. A browser online event, readiness alone, local copy or TTL cannot certify
results. A failed readiness/data request does not fall back to a saved result.
Existing online receipt reuse remains available only after valid Core proof of
scope, permission, configuration and exact query. This adds one readiness request
per analytical query, not a periodic poll, timer, queue or global coordinator.

Existing connection/query/session guards remove results during revalidation and
reject late completions. A failed Core check leaves the analysis unavailable; the
existing explicit refresh action or connection transition retries it. No execution
while the browser is suspended is promised. No change to pending-work recovery,
authentication, capture, operational day or write idempotency belongs to this lot.

## Inventory, transition and rollback

The read-only metadata cut of 2026-11-29 contains eleven active experiences in the
visual category: nine PANEL and two REPORT (MATRIX and CURRENT_STATUS). PANEL
Retiro Colaciones belongs by its type, not by its name; its purpose is absent.
The inactive tenth PANEL is not an active navigation option. This inventory is
validation evidence, not an ID allowlist in runtime; future experiences use the
same category rule. Per-user assignments remain the authority for visibility.

No production configuration, API schema, Core deployment, database format or
namespace changes are required. Old cached analytic copies remain stored but are
not an offline permission. Old open clients retain their previous policy until
normal voluntary update; this does not force reloads or change server permissions.
Rollback Client to 62c3f5b9 restores the previous offline behavior for PANEL without
ANALYSIS purpose and REPORT CURRENT_STATUS/LATEST_BY_RELATION. It preserves the
local format, snapshots, identity and pending commands. No storage reset is needed.
