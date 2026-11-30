# Attendance person presentation: one read resolver

Search, grouped detail and exact-record edit share the persisted subject presentation
hydrator through LocalDatabase.getSubjectPresentations. Core supplies optional verified
projections for items/latest/dailyRecords. A valid incoming projection is retained;
missing projections may be recovered only through the existing exact owner, contract,
AppView, source entity, configuration and fingerprint scope. Missing/incompatible
metadata keeps the identifier. Attendance places the technical availability reason
and safe counts in the existing visible-experience Diagnostics/copy, rather than
repeating it for every person. Other consumers retain their default warning.
No projection is added to entity values, intention payloads or outbox. Record ID,
version, DATE, capture, context and clientRequestId do not depend on display data.

The existing Attendance presentation resolver delegates to this read-only facade and
batches duplicate people within a list read. Its earlier source-row fallback remains
for read-only adapters without the facade. The application singleton uses persisted
projection metadata and prepared source rows. This is display availability, never a
certificate of remote freshness, complete workflow coverage or additional permissions.

Exact-record editing resolves ID/alias/version before presentation. Every await and
error publication checks the original C-08 generation, scope and draft revision.
A later person/record/session retires the read. Group reads return null when retired
and carry their current guard through asynchronous row presentation. Existing list
subscriptions discard retired results/errors and may clear only their own loading
state. Search also scopes results/errors/finalization to its starting generation.
No silent fallback to another record, write retry or automatic save is introduced.

Core enrichment is additive; older Client works online with updated Core. Its old
offline edit limitation remains until Client is updated. New Client also works with
the published older Core, using already prepared compatible display data; if unavailable,
it keeps the identifier/warning. No migration, configuration change or policy activation
is required. Prefer Core first, then Client; either rollback preserves the storage format.

## Canonical comparison is not a display-data codec

List identity still compares complete values canonically. Its asynchronous reader
captures the original JSON snapshot after commit, before the passive read effect;
it must not reconstruct metadata from that canonical comparison key. Fingerprints
bind the exact existing descriptor representation. Sorting descriptor properties
and then validating the original fingerprint prevented compatible local projection
recovery. Verification, scope checks and the fingerprint protocol remain unchanged.
Enriched incoming subjects can mask that failure, regardless of viewport width.

The same batch hydrator serves both layouts. No per-row network lookup, automatic
preparation, new persisted cache or retry loop is added. Online/reconnect retains
the existing day read, definition/source refresh and hydration; offline recovery
requires actual compatible local data. Presentation diagnostics are scoped by
consultation, fingerprint and authentication generation and carry counts/reason
codes without personal values. They never become a save failure or proof of ACK.

## Independent retained PANEL read failures

The global header says “Datos sin actualizar” for a current read issue, independently
of Online/Offline or saved/pending work. It keeps a fixed-height slot and readable
type. Its existing action opens synchronization Diagnostics; PANEL retains its
existing explicit Actualizar action. A successful dataset does not clear another
failed dataset; a valid current retry clears its own error through the existing
renderer/activity path. Browser connectivity alone does not establish recovery.

PANEL diagnostics reuse the existing API diagnostic callback and readId to retain
HTTP status independently from later validation. Terminal failures keep safe cause
codes, never raw exception messages, bodies, SQL, credentials or personal values.
A null actualRevision is absence of a validated response revision, not evidence of
a revision mismatch. Generic historical failures cannot be decoded retroactively
when their original cause was not retained.


## Cierre local: semáforo y vigencia de lectura

El icono de conexión y texto semibold reutilizan evidencia y tokens existentes:
Online verde, Conectando ámbar sólo mientras hay comprobación real sin evidencia
vigente, Sin conexión rojo, estado desconocido neutro. El indicador de actividad
conserva su slot; no se registran nuevos observadores, solicitudes ni timers.

El aviso distingue carga inicial fallida de actualización fallida: «No se pudieron
cargar los datos» no presupone copias anteriores. PANEL proyecta sus estados por
la clave exacta de consulta y ámbito; conserva el error de la misma consulta durante
el reintento y lo retira al recibir un resultado válido. El éxito de otro dataset no
sustituye esa recuperación. Su proyección declara no retener otro error adicional
en el reporter común, que mantiene el comportamiento anterior para otros consumidores.
No cambia resultados, cálculos, filtros, orden ni configuración del PANEL.

El diagnóstico acotado añade categoría de excepción de una lista segura junto al
código/HTTP disponibles. Nunca serializa mensajes arbitrarios, cuerpos, SQL o
credenciales. Esto mejora evidencia futura, sin demostrar la causa del incidente
histórico PANEL_READ_FAILED.
