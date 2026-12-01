# Attendance — search within the consulted day

The day list has its own compact read-only search. It never changes the registration
search, selected person/context, observation, editing target or command. A query is
local component state, retired on date, owner, contract, experience, presentation
configuration or authentication-generation changes. Returning to a prior date does
not restore its query. Compatible background reads keep it and keep visible group
keys. Clearing restores the unfiltered list; it never requests preparation.

The existing day reader reads all locally available rows (not a recent page). Normal
opening and explicit day reload now also invoke the existing completeAttendanceDay
verifier before caching the snapshot; they no longer depend on preparation finishing
to move beyond the remote ten-row seed. Search/person responses remain partial.
When Core advertises daySnapshotCapabilities, completeAttendanceDay verifies all
versioned pages before the existing snapshot transaction and hydration marker. Legacy
or incomplete responses remain explicitly partial. The search does not introduce a
remote endpoint, query per keystroke/person, observer, timer, outbox or coverage state.
Only a full-day read adds the already configured snapshot pages (ceil(total/100)
when total>10), never typing or filtering. It reuses the existing in-memory presented rows and the search-comparison metadata
already received/prepared by the day reader. A cold opening uses the same pure
definition projection as preparation to establish a missing scoped definition before
reading its verified snapshot. It does not start preparation or grant coverage merely
because the definition is ready. Existing definitions retain their normal validation.

Matching ignores case/combining accents, reuses normalizeSearchComparison for primary
identification, and searches the readable configured presentation cells. Only a
compatible definition/projection can contribute presentation values. Placeholders,
technical record IDs, observations, inaccessible fields and incompatible revisions
are not indexed. No identifier-specific fields, punctuation rules or check digits
are hardcoded. Missing comparison metadata permits plain identification matching;
it does not invent identifier normalization. The displayed identification is the
subject's existing displayName, independently from its configured presentation.

Filtering operates on groups by subject identity, retaining every distinct event of
a matching person and existing record order. Alias deduplication is unchanged. The
day header retains its unfiltered record total; the search separately labels people
and matching records. A partial day explains that absence locally is not proof of
absence remotely. Unavailable presentation is also disclosed. No empty result is
shown while the list's initial presentation is unresolved.

One field/clear action serves desktop/tablet/mobile, with a search icon, screen-reader
label, keyboard access, visible focus and 44px touch targets. The registration field
retains its required-context gate and scanner. The earlier reported manual-entry
block has been clarified by the user: required Lote had not been selected; it is not
an ongoing regression investigation.

Rollback is code-only to fbbfb770 / 2026.12.01.1: it removes this day-list search.
No schema, namespace, records, pending identities, payloads, clientRequestId, calendar,
permissions, synchronization, Core configuration or PANEL behavior changes. Web
Chromium viewport evidence does not certify a physical phone, Safari or native.
