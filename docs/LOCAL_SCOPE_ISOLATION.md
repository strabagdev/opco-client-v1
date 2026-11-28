# C-13: exact local scope identity

The logical identity of cached data is the full owner/contract/entity/server-record tuple.
Short fingerprints are diagnostic labels only, never identity, ownership proof or selection.
`localScopeKey` uses a versioned JSON array with typed parts for new physical remote IDs,
scoped metadata, private action handles and memory diagnostic history. It does not normalize
IDs or concatenate unescaped separators. Invalid parts fail without printing their values.

Remote hydration first resolves the existing tuple through the current index. It preserves
that row's local ID, including older hashed IDs. A previously unseen tuple receives an exact
scoped ID. Both remote and STATE_UPDATE INSERT/UPSERT statements require the conflicting row
to have the same owner, contract and entity; a rejected update throws LOCAL_RECORD_SCOPE_CONFLICT
inside the existing transaction. No foreign row or follow-up outbox write is committed.
Existing exact-record edit guards still reject a target from another owner before writing.

Pending local IDs, operation IDs, owner, command payload and clientRequestId are not migrated,
regenerated, resent or reset. The database name remains opco-client-v10-epoch2.db, schema10.
There is no new engine, queue, database, migration or synchronization policy.

## Metadata compatibility

Existing entity_records, outbox, context snapshots, navigation, AppView definitions, receipts
and projections that already bind the full scope remain readable in their existing format.
Lookup by the row's exact scope recovers the correct existing physical ID without renaming it.

Previously fingerprint-only context selections, opening history, sync/preparation diagnostics,
day hydration and coverage markers contain insufficient exact ownership proof. Their keys and
values remain physically intact; they are not imported, assigned to the first visitor, merged
or deleted. The client reads/writes a distinct exact-key namespace. A cached row or matching
fingerprint is not proof that an old metadata value belongs to that user. A user may need to
select a required context again; existing preparation can revalidate derived coverage online.
Missing metadata does not delete local rows or pending commands or certify a partial catalog.
No generic recovery of already overwritten cache values is attempted.

Coverage invalidation reads only the canonical owner/contract/AppView prefix and validates
the exact parts. It still invalidates the affected subject after a real change and leaves
other scopes and ambiguous legacy keys untouched. History generation/clearing also use exact
owner identity and do not treat SQL wildcard characters in an ID as a pattern.

## Diagnostics

Private storage keys never become log/copy text. Fingerprints remain safe display references.
RECORDS diagnostic rows/copy redact the new full-scope physical ID while action callbacks keep
the original exact ID. STATE_UPDATE retry selection uses an exact action handle rather than
a 32-bit digest; the handle is non-enumerable on the diagnostic DTO, available to buttons but
absent from JSON diagnostic exports. No tokens, SQL values or full owners are added to errors.
The internal history scope is exact; its existing copy formatter exports events, not that key.

## Rollback

Rollback Client code to 78a55430b5f0ee7fb73d415a276fbb2921df3d70 keeps schema10, the same
namespace, records and outbox. The previous code can read existing physical IDs through full
scope lookup and treats the new private metadata keys as unknown; it does not consume or
erase them. Old fingerprint-only metadata remains available to that older, vulnerable code.
New exact-key context/diagnostic/coverage writes may appear absent or an old hashed value may
appear instead. Later return to the candidate can read its exact keys again.

That rollback reintroduces collisions for new old-format cache IDs, context/history/diagnostic
keys and retry hints. It is code-format compatible, not preservation of the C-13 isolation
guarantee. Never rename pending IDs or restore/clear a local database to roll back this patch.
Ambiguous or historically overwritten data requires verified reconciliation, not blind copying.

Web Chromium/OPFS, synthetic storage setup and real isolated Core/authentication evidence are
reported separately. Safari/native, physical storage/ciphering and the other open audit items
are not certified by C-13.
