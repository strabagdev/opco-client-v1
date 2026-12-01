# SQLite test fixture termination — consolidated close, 2026-12-01

This change affects two Python/SQLite test fixtures only. It does not change the
application database, migrations, runtime coordinator, outbox or synchronization.

`state-update-current-batch.sqlite.test.ts` now observes child `close`, after
stdio closes, instead of treating `exit` as a complete shutdown. Both it and
`state-update-prewarm-current-investigation.test.ts` reject outstanding FIFO RPCs
at close, retain an emitted worker error, and reject new requests once shutdown
has started. Successful replies received before close still drain normally.
Shutdown is single-flight. The existing prewarm kill is unchanged; outstanding
work now rejects visibly instead of being concealed behind unresolved promises.
The prewarm fixture's previously published close barrier remains in place.

The regression executes the actual private fixture declarations with controlled
child events: terminal promises, no writes after shutdown, exit versus stdio close,
valid final replies and repeated shutdown. The same final eight cases produce
1 passed / 7 failed on unchanged published fixtures and 8 passed on the correction.
The two original SQLite files plus this regression produce 45 passed / 0 failed,
with their original timeouts and assertions. A preliminary regression result is
also retained as failed; its two waits for deliberately stranded promises are
not historical preparation timeouts.

This demonstrates a secondary fixture shutdown defect. It does **not** explain
any historical 5000ms preparation timeout: the captured reproductions still had
an active worker and SQLite progress before cleanup. Those occurrences remain
cause-indeterminate. Existing instrumented full comparisons and independent
atomicity/pending-conservation checks remain valid within their original scope.
No general suite was repeated for this close.

Rollback removes this test-only correction and restores the old cleanup limitation;
no format, namespace, metadata, pending command or user storage is touched.
