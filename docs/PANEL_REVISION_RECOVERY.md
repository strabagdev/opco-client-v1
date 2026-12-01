# PANEL revision recovery (local, unpublished)

Base: published Client f618ad83 (2026.11.30.3), retaining compact Attendance. The historical PANEL_READ_FAILED incident
remains uncorrelated: this patch addresses the independently reproduced race,
not its unknown original cause. The recovery runtime and tests match reviewed tree 857be852; only release/handoff
composition and this base/rollback documentation change. Compact Attendance is
preserved from the published base, not reimplemented in this lot.

A successful versioned HTTP response can carry a newer revision than its preceding
manifest. The existing validator rejects it with REVISION_REMOTE_CHANGED. Before
this change the read stopped there, retaining a dataset error until a new query
or explicit retry. During assignment preflight the same mismatch could instead
degrade to an unversioned read. Neither path recovered a coherent versioned read.

The PANEL loader now permits two attempts in one logical read: the initial attempt
and one fresh manifest/assignment negotiation, only after that exact revision error.
Both use the existing consultation generation coordinator and the same diagnostic
readId, filters, page, search, owner, contract and caller session/connectivity guard.
A newer same-query read retires an older attempt; the old call cannot initiate
another recovery or persist its delayed response. No new coordinator, timer,
preparation, polling or persistent state is added. Only the affected dataset read
repeats. Existing explicit retry/reconnect behavior remains separate.

No rejected response is published, reconciled or persisted. The recovery requires
versioned negotiation: it cannot downgrade after a known mismatch if metadata
retrieval fails. The initial legacy/unsupported negotiation policy outside this
case remains unchanged. REPORT does not gain automatic retries. Authentication,
network, schema/hash/configuration errors and server pagination-continuation 409s
are not retried. In particular the guard against mixing already-open pages is
unchanged; recovery does not clear or fabricate page-continuation receipts.

If the second attempt also changes, the loader records the original safe cause
REVISION_REMOTE_CHANGED and the available HTTP status in the existing diagnostic
history, then shows “Los datos cambiaron mientras se cargaba el panel. Vuelve a
intentarlo.” The existing action can start a new explicit read. The request/started
event with that cause and the same readId identifies the single automatic retry.
No raw exception text, SQL, credentials or record values are added to diagnostics.

The renderer keeps its filters, dataset states and result visibility policy. A
scoped error/action remains visible outside the analytical grid when that grid
is withheld; repeated messages are deduplicated, and the existing retry is disabled
while a read is active. This fixes a separately observed blank-error presentation,
without exposing old results. The online policy, formulas, configuration, exports and navigation are unchanged. The form/experience is not remounted by
recovery. Another dataset's success does not clear this dataset's failure, nor is
a failed result represented as a zero metric. A valid recovery of the current
query/scope clears the corresponding existing error state.

A response verified at its own consistent Core snapshot can still become older
than a later write while finalizing its optional receipt. The existing final
manifest validation then refuses to certify that receipt. This does not mix
representations or silently refresh the accepted snapshot; finalization does not
start another read. Exact-cut export packages keep their separate contract.

Evidence, precise request counts and limitations are in the external delivery.
Unit tests use synthetic API envelopes; real integration evidence must distinguish
Core/login/PostgreSQL from the test snapshot store, browser and physical devices.
No productive data/session/configuration access or publication is performed.

Rollback to f618ad83 preserves compact Attendance and restores the previous unrecovered revision race and preflight
fallback. Storage format 10, namespace, snapshots, receipts and pending commands
remain compatible; no schema, reset, queue migration or business write is required.
