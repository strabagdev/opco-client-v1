# Published test contracts — local repair, 2026-11-28

Base: Client 10c3f92cf345a2ce6f5e1406d8d2f853e9ef049a. This lot changes tests and
handoff documentation only. Production renderers, storage, synchronization, API,
schema10, namespace and C-13 scope keys are unchanged. No production data/configuration.

## PANEL fixture, lifecycle and provenance

The fixture extracts the current dataset effect into new Function. It must supply
its lexical analysis flag, C-08 auth generation/current-session check, exact read-scope
ref and the connection version used by the component. Missing analysis threw before
API entry. Three tests then awaited their transport-entry promise while the effect's
captured task was rejected without observation. Those unhandled rejections and the
17 original failures remain preserved as failed historical results.

The repaired fixture derives purpose from configuration, updates the current scope
for each run and simulates the component's existing connection-version state. It does
not bypass the guard or replace it with an always-true auth predicate. Tests retain
late success/error, retired same-query persistence, owner/contract changes and SQLite
reopen assertions. Additional checks exercise the analysis branch and a late result
after generation changes. No empty catch or timeout/retry/skip change is used.

The static selection-guard test checks the implemented readIsCurrent equality predicate,
including session and scope fences, instead of a retired negative-expression spelling.
The runtime race tests remain independent of that static check.

Data origin and connectivity remain separate: a revision-verified SQLite reuse online
has fromCache=true and offline=false. A permitted operational offline read is distinct
from a browser merely being online. Existing provenance assertions remain in place.

## REPORT requirements already approved

REPORT TABLE/MATRIX are analysis and require online verification. An offline attempt
must reject before reading its stored copy, whether that copy is compatible or not.
CURRENT_STATUS/LATEST_BY_RELATION retain their existing scoped offline behavior.

Compatibility checks remain covered: the pure validator accepts the compatible copy
and rejects changed fields, and an online incompatible Core response is rejected without
caching it. No test gains authority to treat a stored analysis copy as available offline.
API outage/no silent fallback and valid online results also retain existing tests.

## Observation: fixture response date, not an application edit

The exact-edit fixture queried the selected DATE 2026-11-26 but used a response factory
that derived the returned date from the current clock. After that date it supplied an
incompatible response. The actual handler correctly rejected it with the existing
definition-change error, so the expected chosen observation was never applied.

A bounded external probe ran the unchanged handler/fixture at 26/11 and 28/11 12:00UTC:
matching query/response loaded the chosen record; differing dates rejected it without
business save. Core source returns the parsed requested date, not today's capture date.
The repaired test fixes the clock explicitly to a different operational day and returns
the DATE actually queried for exact editing. It retains all chosen-ID/version/observation
and retired-read assertions, and adds a negative mismatched-DATE case that must preserve
the draft and avoid cache/business writes. No functional defect or product-code fix is
inferred from this fixture failure.

## Evidence and limits

Directed checks and one final complete suite are recorded in the separate backup report.
Previous failed results are not re-labelled as passing. Source-based handler tests and
mock transport are not real Core/authentication integration or physical-device validation.
PANEL storage fixtures use real Python SQLite; C-13's accredited Chromium/OPFS/Core tests
remain reusable because their runtime code is unchanged. Other audit findings, seven
historical timeouts, repeated preparation/6-of-7 correlation, PANEL classification,
Safari/native, C-14 and C-15 remain separate.
