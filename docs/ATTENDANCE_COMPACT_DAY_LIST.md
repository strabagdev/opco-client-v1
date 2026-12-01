# Attendance — compact day list (local, unpublished)

Base: published Client `cb69c45cfbd64edcf36ac0dc6c638963c9c6ba02` (2026.11.30.2).
This candidate changes presentation only. PANEL_READ_FAILED, PANEL configuration,
exports and the other audit work remain separate.

The day list retains the existing group identity, canonical input comparison,
original hydration snapshot, scope/generation guards and on-demand detail reader.
It is a linear list with soft separators. Configured person titles include their
actual distinct-row count; configured secondary presentation remains below. A
partial count explicitly says available and does not certify a singleton.

A confirmed singleton exposes the existing exact-record Edit handler as a small
text action with a 44px touch target. The action is a sibling of the group
disclosure and stops propagation; it does not open the disclosure, submit a form,
create an intent or choose a substitute record. Multiple records expose a chevron;
each expanded row retains its exact edit action. If no edit handler is supplied,
consultation stays available through the same name/chevron disclosure.

Expanded rows retain the existing configured fields, capture, technical identity,
copy actions and sync labels. Explicit adapted observation text is readable in
these grouped details; it is not inferred from arbitrary extra fields. The
person-history presenter retains its established action style. The latest-row
read adapter also forwards the explicitly configured observation via the same
existing readObservation helper: its former omission prevented a read-only day
row from showing that text. Calls without that optional field ID remain identical;
context, IDs, commands and persistence do not change. No entity/field
IDs, visible option labels, timezone or specific person fields identify behavior.

`SubjectIdentity.titleSuffix` is optional presentation text. Consumers that omit
it keep the same projection checks, fallback identity and rendering. The new list
uses it for an inline count, without another presentation resolver or data cache.

There is one list at every width. Group and record keys stay unchanged; no resize,
theme, menu or activity effect is introduced. Existing background updates preserve
compatible mounted groups and expansion. Real scope/authorization/definition or
record changes still retire incompatible rows. Disclosures continue using the
existing detail read only on explicit expansion; no per-row network reads are
added. Header, theme tokens, connection indicator, handlers, command construction,
permissions, confirmation policy, storage and synchronization are unchanged.

Validation evidence, exact inventory/tree, before/after regressions, compiled
Chromium/OPFS screenshots and control results are delivered separately. Synthetic
Core/authentication must not be described as real integration. Desktop/mobile
viewports and keyboard automation do not certify a physical device or Safari.
The implementation tree e935ae11 is preserved. Final review allocates release
2026.11.30.3 locally without publication. Paired full common-workload controls
pass with the unchanged limits; the original preparation timeout remains
unexplained. The final complete suite and evidence are reported separately.

Rollback is the complete published base `cb69c45c`, or reversal of this isolated
presentation patch before publication. It restores the previous large disclosure
and edit presentation, without schema/namespace/record/outbox changes.
