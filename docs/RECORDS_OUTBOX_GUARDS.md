# RECORDS: colisión local al aplicar ACK y descarte concurrente

Lote local separado del CREATE revisado, base de contenido
`70e4eb2afe5f0a7f8bd715d9b82761df1be82ec7` (sin commit). El HEAD de la copia
sigue siendo `659b0e8b`; no representa esa base de contenido. No se modifica la
rama, índice, archivos ni evidencia del candidato CREATE original.

## Colisión de dos representaciones locales

Reproducida con SQLite real en archivo: un CREATE aceptado A, con respuesta
perdida y edición local B, convive con otra fila del mismo ámbito/ID remoto que
tiene su propio UPDATE pendiente. Antes, el ACK eliminaba esa otra fila. Con
`foreign_keys=OFF` quedaba una operación sin fila, excluida por el JOIN del lector
de pendientes; con `foreign_keys=ON` la restricción abortaba la finalización. Los
ensayos seleccionan ambos modos; no acreditan el modo de un dispositivo real.

Ahora la transacción del ACK comprueba si la otra fila tiene outbox o un estado
distinto de synced. En ese caso aborta antes de escribir con
`LOCAL_RECORD_IDENTITY_CONFLICT`. El motor existente retiene el error visible y
lo clasifica como fallo local, sin inventar un HTTP 409 de Core ni reintentar en bucle.
La outbox conserva el CREATE original, clave, snapshot y última intención local.
También se conservan la otra fila y su operación. El DELETE sólo admite filas synced sin outbox.
Las comprobaciones y la escritura comparten el coordinador y la transacción.

La guarda no arbitra ni fusiona ediciones ya confirmadas. Si el ACK encuentra
otra intención todavía pendiente, conserva ambas y retiene el fallo local. Tras
resolver ese otro pendiente mediante su envío/ACK, resolución de conflicto o
descarte voluntario, puede reintentarse explícitamente el CREATE retenido con el
mismo cuerpo y clave. En cambio, si el otro UPDATE ya confirmó antes del ACK de A,
la guarda no bloquea: el replay exacto de A y la promoción a UPDATE continúan por
el motor existente, sin intervención manual obligatoria. El ensayo P3 comprueba
este orden exitoso sin errores de red inyectados; ver
[RECORDS_OUTBOX_MULTIPLE.md](RECORDS_OUTBOX_MULTIPLE.md). No hay un reintento nuevo
para la colisión que sí quedó retenida. Si la otra fila figura synced pero conserva una operación,
la inconsistencia permanece conservada e identificable mediante el diagnóstico
existente INCONSISTENT_COMPLETION; no se inventa una reparación del almacenamiento.

## Descarte basado en una selección vigente

Reproducida la carrera: se selecciona un CREATE failed y, antes de su descarte,
un ACK válido lo promociona a UPDATE. El código anterior eliminaba la fila local
usando esa selección obsoleta. También podía borrar una edición nueva mientras
el descarte de un UPDATE esperaba su lectura remota.

El descarte relee dentro de su transacción la fila del ámbito seleccionado y la
operación. Exige failed e igualdad canónica con ambas selecciones completas,
incluyendo identidad, clave, cuerpo, versión, intentos y estado. Cualquier cambio
aborta sin escribir y pide volver a revisar. La lectura remota de UPDATE continúa
fuera de la transacción; después se revalida antes de restaurar datos. Un failed
sin cambios conserva el descarte previo. No cambian permisos ni contratos API.

## Evidencia y límites

Las regresiones usan el store/motor reales con el binding SQLite/Python y API/auth
simuladas. La entrega del ACK concurrente se controla invocando la finalización
existente entre selección y transacción; no es una sesión HTTP productiva.
Se comprueban aislamiento, reapertura, errores visibles y recuperación explícita.

Una prueba adicional retiene la transacción del ACK, encola una edición detrás y
verifica COMMIT antes de releer la fila: la edición C se conserva y envía como
UPDATE. Ese recorrido ya pasa sobre la base CREATE; aquí se añade evidencia,
sin otra corrección del flujo. No se ensayan todos los cortes por cierre eléctrico.

No se repite la suite general anterior ni se reclasifica su fallo. Sin navegador
Expo OPFS, Safari, native ni dispositivo físico en este lote. No cambia formato,
namespace, esquema, cola, motor, autenticación o sincronización de fondo. Volver
al árbol base conserva CREATE y los datos, pero retira estas guardas y reintroduce
ambos riesgos. No hay migración o reconstrucción de comandos para revertir código.
