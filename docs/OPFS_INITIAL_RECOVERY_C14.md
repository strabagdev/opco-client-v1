# C-14 — initial OPFS contention, Web

Audit on published Client dc4ce02e / 2026.11.30.4, 2026-12-01. No runtime,
namespace, schema, command, permission or dependency changes were necessary.
The separate consolidated candidate b9e4cbdc is not included.

## Supported behavior

Expo SQLite 57.0.1 uses an AccessHandlePoolVFS in its web worker. In the same
profile and origin, a second document cannot take that exclusive pool while
another document owns it. This is ACCESS_HANDLE_BUSY, not evidence of database
corruption. Do not reset storage, delete pending work or sign out to recover it.

The blocked initial document has no operational form. The existing recovery
worker checks availability without opening SQLite or reading/writing pool files.
It backs off after busy replies, has at most twelve checks, and permits at most
one automatic initial recovery reload per document chain. Unknown layout/error,
probe timeout, a lost race after reload or an unavailable durable budget leaves
manual recovery. CLOSE_FAILED uses its separate explicit confirmation; it does
not enter this automatic initial-opening probe.

Reintentar reloads only the blocked document. If the owner is still active,
the second remains blocked; it does not acquire a second operational connection
or close/reload the owner's form. SQLite closeAsync closes SQL connections but
is not disposal of the worker's entire OPFS pool. Do not treat it as proof that
another tab may take ownership.

After the user finishes/cancels their own draft and voluntarily closes the owner
tab, the blocked document can recover the same database. The existing automatic
flow may reload that initially unusable document; it never reloads an operating
form in another tab. An explicit retry after release also works. The recovered
UI can land on Inicio rather than restore the original direct URL; select the
assigned experience through the existing navigation. URL restoration is not
certified by this recovery flow and is not added in this audit.

## Evidence and limitations

The archived, unmodified .4 publication was rehosted locally. Chromium153,
SQLite/WASM/OPFS and two tabs of the same isolated profile were real. Core and
authentication were simulated; no productive sessions or business writes were
used and no granular read-only role is claimed.

- Real Attendance draft, selected person/context, node, text selection and scroll
  when available remain unchanged while a second tab starts and retries.
- Second tab reports ACCESS_HANDLE_BUSY and does not offer destructive reset.
- SQL-only close does not release the SDK pool. Voluntary owner-tab close permits
  automatic database recovery (2439ms observed, not an SLA).
- Explicit retry after release uses one reload. Entering the assigned Attendance
  link mounts the actual form offline, without login, reset or command delivery.
- Four pre-existing synthetic commands, RECORDS CREATE and STATE_UPDATE for two
  owners, and their four local rows compare exactly after recovery/reopen.
  Opening/canceling forms adds no intentions. This preservation fixture is not
  proof of a new real-Core write/ACK integration.
- Closing an additional blocked tab leaves the current owner's connection and
  pending commands unchanged. No simultaneous operational forms are supported.

38 relevant unit/hook cases and their recovery modules are identical to the C-15
composition that passed 2823/0/100. They are reused, not rerun or described as
real-OPFS browser cases. The new browser controls provide the actual OPFS evidence.
A control expecting Attendance to mount automatically after recovery failed
because the document had returned to Inicio. Its instrumented failure and the
subsequent supported-navigation result are both retained. Earlier harness CORS,
script-boundary and diagnostic-call errors are also preserved as failed controls.
No timeouts or assertions were increased/removed; no general suite was repeated.

Reports, original outcomes, plans, source identity, screenshots and preservation
proof are in the C-14 backup. Historical preparation timeouts and the original
PANEL incident keep their independent cause-indeterminate status. Productive
Excel/PDF downloads remain deferred. Safari physical, native and physical-device
behavior are not accredited by Chromium or the earlier WebKitGTK capability probe.
