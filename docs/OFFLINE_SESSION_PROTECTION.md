# Offline session identity and persistence

Local candidate based on Client `50d0b1470d2cfd63cd4a7f1b87c64619cf394bbe`
(Web 2026.12.08.1). No Core protocol, schema, database name, storage-key format,
outbox, permission or synchronization-engine change.

## Product boundary

Sign in while connected and prepare the required contract/experiences before
disconnecting. A compatible saved token, owner and SQLite context permit reopening
offline. An expired access token alone does not prevent this local work. Pending
commands retain their original owner, contract, body and clientRequestId. Connection
recovery uses the existing foreground lifecycle; no Background Sync is provided.
One operational tab per origin/profile remains the supported OPFS model.

Explicit logout removes credentials and retires the C-08 runtime generation. A new
online login is then needed. It preserves the owner-scoped prepared snapshots and
outbox; the old global `clearNavigationCache()` call is no longer part of logout.
Another account cannot adopt these snapshots merely by sharing a browser profile.

## Credentials at rest and Core

Web/PWA keeps the access token in plain `localStorage` (`opco.accessToken`). It is
not encrypted. The saved owner (`opco.sessionOwnerKey`) and organization preference
are not secrets or authorization proofs. Native token storage still uses SecureStore.
No refresh token is persisted by Web; legacy Web refresh-token storage is removed.

The inspected Core reference is `7d457546665567432c77b3c9f4a0c095a50bb146`.
Its API refresh cookie is `opco_api_refresh_token`, HttpOnly, Secure, SameSite=None,
host-only (no Domain attribute), Path=/api/v1/auth, Max-Age=30 days. API access JWTs
have a one-hour lifetime. This is separate from Core web/Auth.js session cookies.
Refresh/logout validate the configured Origin; refresh rotates server-side tokens.
These attributes are code evidence, not a new inspection of production cookies or
of the production allowed-origin configuration. Core is unchanged by this candidate.

HttpOnly prevents reading the refresh cookie through ordinary page JavaScript; it
does not encrypt SQLite or prevent same-origin code from using an authenticated API.
Changing localStorage to an encoded/encrypted value while keeping its decryption
key in the same origin would not solve that threat. This candidate adds no such
measure and does not move credentials to memory, which would break offline reopen.

## Consistency guards

Core already issues access JWTs with `type=access`, `sub`, `appId` and `clientId`.
`session-identity.ts` reads those identity fields for consistency only. It does not
verify the signature, grant remote permissions or use `exp` as an offline lock.
The online trust boundary remains Core authentication and its `/me` and `/context`.

Before replacing a token with a different identity, token storage invalidates the
old offline owner. If that invalidation fails, the new token is not written. If a
later owner or SQLite write fails, reopening cannot combine B's credential with A's
prepared scope. Same-user/application renewal preserves its prepared offline owner.
The existing C-08 credential-write serialization and generation checks remain.

There is no atomic transaction spanning localStorage/SecureStore and SQLite. A
failure can leave an incomplete preparation. The guarantee is rejecting incompatible
combinations, not pretending that every failed login was durably committed. No old
snapshot or command is erased to repair an incomplete preparation.

Offline restore and the network-error fallback for context require agreement among
the token identity, snapshot `me` (user/application/client), stored owner and snapshot
organization. A saved contract preference is resolved against the cached authorized
contract list. Missing, malformed, mismatched or unreadable context is not exposed
as another account's data. Opaque/malformed credentials cannot establish this offline
binding; the existing Core access JWT format is accepted without a data migration.

Refresh also checks that its new credential belongs to the established identity
before storage, callbacks or replay. A cookie for another user/application retires
the current runtime session and reports local `AUTH_SESSION_CHANGED`; no command is
replayed with that credential. The existing sync engines retain this as recoverable
work for its original owner. No synthetic HTTP conflict or retry loop is added.

Credential clearing attempts all identity-key removals and observes their errors.
If storage refuses every removal, software cannot guarantee a durable logout across
a process restart; the error is propagated, not represented as successful clearing.
Storage denial/eviction, absent preparation or missing PWA shell remain availability
limits, never reasons to clear business data automatically.

## Security limits

SQLite/OPFS snapshots and outbox are not protected by application encryption. Someone
with access to the unlocked profile, developer tools, malicious same-origin code or
a compromised device can inspect/alter local data. The guards address accidental
partial persistence and identity mixups, not a malicious holder of that profile.
Device locking, browser isolation and OS disk protection remain operational controls.

Remote revocation, membership changes and permission removal cannot be discovered
without connectivity. Offline access reflects the previously prepared scope; Core
revalidates requests and refresh when connectivity returns. Prepared operational
experiences may work offline; the Análisis online-only policy and partial/unprepared
coverage distinctions are unchanged. No claim of whole-application offline support.

## Validation and compatibility

New regressions use synthetic credentials and fault injection; SQLite tests use real
files with a Python SQLite adapter. Their API transport is simulated and is not Core
authentication. Existing C-08 tests continue covering late auth responses and original
owner ACKs. No assertion, timeout or omission was removed to obtain a pass.

The external Chromium lab mounts the real compiled SessionProvider with real OPFS.
Its Core routing adapter uses unchanged login/refresh/logout/record handlers and a
fresh local PostgreSQL database. It is not the full Next middleware stack or the full
Client router/login UI. Execution outcomes and retained failed attempts are recorded
in the external report; code notes alone do not certify a successful run. Safari,
native, physical devices and hostile profile access are not established by Chromium.

All prior keys, JWT strings, database formats and pending-command formats remain
readable. Reverting to the base needs no database reversal but restores the identity
mixup risks and global logout navigation-cache clearing. This is not a reason to
revert the previously published CREATE/outbox protections or purge pending work.

No new release identity is allocated here. The local build uses explicit loopback
configuration and a synthetic SHA; it must not be published as a production build.
