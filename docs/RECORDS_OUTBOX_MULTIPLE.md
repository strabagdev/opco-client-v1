# Outbox RECORDS: operaciones múltiples y orden exitoso del ACK

Lote local separado sobre el árbol de contenido outbox-guards
`3d994e497a05b91ff54b7555ed51d2dfe6e46436`. El HEAD Git `659b0e8b` no contiene
los lotes sin commit. La copia conserva CREATE y guards como base, sin modificar
sus ramas, índices, checkouts o evidencias originales. No hay cambio de esquema,
contrato Core, namespace, cola, sincronizador ni soporte multipestaña.

## P2: invariante real y límite de la auditoría

`pending_operations.id` es PK. Los índices parciales `pending_operations_create_once`
y `pending_operations_update_once` hacen único `(owner_key, local_record_id,
operation)` para cada tipo. No existe unicidad de `local_record_id` sobre el
conjunto de operaciones ni CHECK que excluya otros tipos. La FK referencia sólo
`entity_records.local_id`, sin cascade ni restricción compuesta de ámbito.
Activar foreign_keys no impide CREATE + UPDATE ni RECORDS + STATE_UPDATE.

La revisión de todos los SQL de outbox en producción los localiza en
`src/lib/local-db.ts`. Los consumidores llaman esos métodos, no otra cola:

| Ruta | Tratamiento de operaciones |
| --- | --- |
| createLocalRecord / upsertPendingOperationInTransaction | Fila nueva y CREATE en una transacción; PK rechaza reutilizar la fila. IDs deterministas create_localId/update_localId. |
| updateLocalRecord | Relee en transacción; si hay CREATE del ámbito modifica su intención, preservando el comando despachado; de lo contrario upsert UPDATE. |
| getIntegerResolutionSnapshot / resolveIntegerReplacement | Selección y sustitución explícita del comando rechazado en la misma operación, con trazabilidad; no inserta otro pendiente. |
| preparePendingUpdateCommand / markPendingOperationSyncing | Guarda comando enviado, versión e intentos en la operación existente. |
| completePendingOperation | ACK revalidado; promoción CREATE → UPDATE en la misma operación. Si completa sin promoción, elimina sólo la operación confirmada y cuenta las restantes antes de marcar synced. |
| failPendingOperation / retryPendingOperation / markPendingOperationConflict / retryFailedRecord / setOperationError / clearPreparedRecordUpdateCommand / markSupersededRecordIntentPending | Actualizan cuerpo/estado/errores de la operación existente; no insertan otra. |
| resolveRecordConflictWithLocal / resolveRecordConflictWithRemote | Actualizan o eliminan UPDATE del registro seleccionado; no son una reparación de combinaciones arbitrarias. |
| discardFailedRecord | Antes eliminaba sólo la operación seleccionada y luego la fila CREATE o restauraba la fila UPDATE a synced. Aquí se añade la guarda de cardinalidad. |
| saveStateUpdateLocallyWithRecordId / upsertStateUpdatePendingOperation | Identidad de intención STATE_UPDATE separada y upsert state_update_localId; no convierte un CREATE/UPDATE RECORDS en otro tipo. |
| markStateUpdateOperationSyncing / completeStateUpdateOperation / persistStateUpdateReceipt / retryFailedStateUpdateOperations / retryStateUpdateOperation / failStateUpdateOperation / markStateUpdateOperationConflict / resolveStateUpdateConflictWithLocal / discardStateUpdateLocalChange / cancelNeverDispatchedStateUpdate / revisión de horario | Actualizan, confirman o eliminan la intención STATE_UPDATE seleccionada. No establecen unicidad global de una operación por fila. |
| migrateSchema / migrateEntityRecordsTable / sqlite-legacy-conversion / reapertura | Conservan outbox; las conversiones antiguas afectan app_views y sync_telemetry. No normalizan una combinación múltiple preexistente. Los lectores de recuperación vuelven a seleccionar los pendientes persistidos. |

El recorrido canónico RECORDS revisado produce/coalesce una operación y la
promueve en sitio. Esto no es una invariante global verificable del esquema.
No se acredita qué escritor/versiones históricas generaron combinaciones en
perfiles reales: no se inspeccionaron. Sí se demuestra que el esquema vigente las
acepta y que la apertura/migración/reapertura las conserva. Por ello deben tolerarse
sin destruirlas; no se atribuyen a un incidente productivo ni se inventa un
productor normal de CREATE + UPDATE.

## Reproducción y corrección mínima

Con dos operaciones en una fila failed:

- CREATE, foreign_keys OFF: el descarte anterior borra la fila y deja otra
  operación huérfana que el INNER JOIN del lector ya no selecciona.
- CREATE, foreign_keys ON: la FK aborta y hace rollback con error SQL, sin explicar
  la combinación de pendientes. No se acredita pérdida en este modo.
- UPDATE, ambos modos: el descarte anterior elimina una operación, restaura la
  fila a synced y deja la otra vinculada; synced la excluye del envío normal.

La regresión conserva cuatro fallos antes de corregir. Se comprueba explícitamente
CREATE + UPDATE permitido, CREATE duplicado del mismo propietario rechazado,
CREATE/UPDATE + STATE_UPDATE conservados con ambos modos de FK, y una operación
UPDATE añadida entre selección de CREATE y transacción de descarte.

`assertRecordResolutionSelection` mantiene todas las guardas de fila, ámbito,
identidad, estado y contenido. Dentro de la misma transacción lee **todas** las
operaciones enlazadas por local_id y exige exactamente la seleccionada. Ante otra
operación, de cualquier tipo o ámbito, lanza un mensaje explícito sin cambiar
filas, claves, cuerpos ni errores. No elimina, combina, oculta ni marca synced las
intenciones. No impone una migración UNIQUE incompatible con datos existentes.
La lectura remota del descarte UPDATE sigue ocurriendo antes de la transacción;
no es una escritura ni evita la posterior revalidación atómica.

La combinación arbitraria queda conservada para inspección: este lote no añade un
editor o un orden de resolución universal para estados inconsistentes. Los
recorridos de una operación siguen cubiertos. Otros mutadores no se certifican
como reparadores de cualquier estado manualmente alterado.

## P3: orden exitoso, sin error de red inducido

Un CREATE A ya aceptado conserva su comando congelado mientras el arnés retiene
su respuesta exitosa, antes de aplicarla localmente. El usuario guarda intención B;
la otra representación del mismo ID remoto tiene UPDATE C. Se ejecuta el motor:

1. UPDATE C se confirma primero. Su fila queda synced y sin outbox.
2. Reintento exacto de A: mismo cuerpo y clientRequestId. Core responde mediante
   su replay existente con el registro y versión actuales, que ya contienen C.
3. El ACK elimina únicamente la representación synced sin trabajo, conserva el
   localId original y promueve B a UPDATE en la misma transacción.
4. En la siguiente pasada normal del motor, B se confirma con la versión de C.

El lector ordena por local_record_id antes de priorizar CREATE dentro de cada fila.
En el ensayo la representación remota, con clave de ámbito JSON, se selecciona
antes del localId original. No se cambia ese orden. La continuación automática
requiere que la otra fila ya esté synced/sin outbox, un ACK válido y ninguna
escritura que invalide la versión antes de B. Si no se cumplen, rigen los conflictos,
fallos y reintentos existentes; no hay garantía temporal nueva ni un bucle.

Resultado real local: POST A → GET → PATCH C → POST replay A → GET → PATCH B.
Un ID remoto, un CREATE auditado, dos UPDATE auditados, tres claves de idempotencia,
SQLite final B/synced y cero operaciones. Versiones y expectedUpdatedAt encadenados;
reapertura sin cambios. Ningún error de red/HTTP inducido en ese recorrido. Hay un
control 401 separado sin credencial para comprobar que la ruta exige autenticación.

Esto **no arbitra cambios ya confirmados**: la última intención B se aplica según
el contrato vigente de replay/versiones. No implementa fusión ni conserva C como
valor final. Si A hubiera sido retenido por colisión mientras C seguía pendiente,
continúa siendo necesaria la recuperación explícita ya documentada. No se exige
intervención manual en el orden exitoso probado.

## Evidencia, resultados y límites

Las pruebas SQLite usan archivo real y binding Python, con API/auth simuladas.
La integración adicional usa Core sin cambios (árbol `2311af95...`), rutas HTTP
reales, validación JWT y autorización contra PostgreSQL local nuevo. El token se
emite con el helper Core para una cuenta sintética; no acredita login UI/cookie,
refresh, producción ni el servidor Next desplegado. Un adaptador enruta HTTP en
loopback a los handlers sin modificar sus resultados. La red exterior está aislada.
No se usa Expo OPFS, navegador, Safari, native ni dispositivo físico.

Se conservan los resultados fallidos. El primer control ampliado tiene 191 pases
y un fallo: el nuevo arnés de inserción concurrente retenía una lectura del
coordinador y esperaba un store.read encolado detrás de sí mismo; también venció
su limpieza. Se corrigió sólo ese arnés para inspeccionar mediante su handle
SQLite raw dentro de la barrera. No se aumentaron límites ni se eliminaron
aserciones. Esa explicación no se extiende a timeouts históricos.

No se repite la suite general que conservó un fallo. Los logs, comandos y
resultados de este lote se entregan por separado; no representan aprobación de
una suite general ni de escenarios físicos.

## Reversión

Retornar al árbol base outbox-guards retira sólo la guarda de descarte múltiple,
pruebas y precisiones documentales de este lote. Conserva CREATE, guards, formato,
namespace, registros y operaciones. Reintroduce el descarte inseguro descrito
para combinaciones múltiples; no ejecutar descartes de esas filas con la base.
No requiere migración, regeneración de comandos o borrado del almacenamiento.
