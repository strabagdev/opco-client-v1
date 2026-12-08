# RECORDS: CREATE incierto y ediciones posteriores

Corrección local sobre Client 659b0e8b, 2026-12-06; sin publicación ni cambio Core.
Usa la tabla/outbox, coordinador SQLite y motores existentes. Formato10 y namespace
`opco-client-v10-epoch2.db` intactos; no migración, cola, timer ni Background Sync.

## Comando enviado e intención actual

Antes de que un CREATE pueda salir, `transaction:records-mark-syncing` conserva
`payload.sentCreateCommand = {clientRequestId, intentId, values}` en el JSON existente,
en la misma transacción que incrementa intentos y marca syncing. La selección debe
seguir correspondiendo a la misma operación/propietario/contrato/entidad/fila/clave
e intención. Una selección sustituida no se despacha. Un snapshot presente pero
inválido falla explícitamente; no se reemplaza por los valores actuales.

Un CREATE no reclamado todavía admite consolidar su edición como antes. Después de
reclamarA, el cuerpo/clave enviados quedan fijos. EditarB/C cambia únicamente valores
e intentId de la intención actual y conserva el comandoA. La edición decide contra
fila y operación releídas dentro de su transacción: no sobrescribe un comando recién
congelado ni un CREATE que un ACK ya convirtió en UPDATE.

El motor construye POST y la identidad del intento desdeA. Un reintento conserva su
cuerpo y clientRequestId exactos; no mandaB como otro CREATE. Un ACK válido reutiliza
la transacción de finalización: conservaB/C y transforma la operación en UPDATE con
el serverId y updatedAt recibidos, retirando el snapshot CREATE. El PATCH se prepara
por el recorrido existente con una clave basada en la intención posterior y esa base
remota. No hay un intervalo confirmado entre consumirA y conservarB: rollback/cierre
antes del commit conserva el estado anterior recuperable.

Rechazos o errores tardíos de otra operación, ámbito o clave no consumen el trabajo
actual. Un error transitorio conservaA y la última intención; uno terminal retiene
el error visible y ambas partes, sin adelantarB ni crear un bucle. Reintentar un
CREATE fallido no descarta su snapshot. Sólo errores de entrada concretos emitidos
antes de la mutación/después de rollback permiten retirarA al corregir/reintentar:
INVALID_FIELD_VALUE, INVALID_RELATION, UNKNOWN_FIELD, INACTIVE_FIELD y UNIQUE_CONSTRAINT
con HTTP400, o UNIQUE_FIELD_CONFLICT409. Al retirar ese comando rechazado se
reinicia el contador de la intención no enviada, permitiendo más ediciones offline
antes de reclamarla. No se reinicia un resultado incierto. Un 4xx genérico, autenticación, error de
readback o IDEMPOTENCY_CONFLICT no prueba queA no se aplicó.

La resolución explícita integerReplacement conserva sus guardas y su protocolo de
sustitución. Su traza del comando CREATE recibido usa el snapshot enviado cuando
existe. No se limpian campos ocultos de forma general ni se modifican otros pendientes.

## Compatibilidad y límites

Los JSON anteriores siguen leyéndose sin migración. Si tienen intentos pero ningún
snapshot, no se puede reconstruir un cuerpo original que otra versión ya reemplazó.
Se conserva la clave/cuerpo disponible para el reintento existente; no se certifica
que ese cuerpo sea el histórico. La edición de ese estado ambiguo se bloquea antes
de escribir, hasta revisar/reconciliarlo. No se inventaA ni se rota la clave para
forzar una segunda alta. Un rechazo de entrada acreditado conserva su corrección
permitida. Los comandos no intentados mantienen la edición local normal.

Core CREATE almacena hash+recordId y su replay consulta el registro actual, no un
snapshot histórico inmutable deA. Esta corrección no cambia ese contrato ni añade
merge entre escritores: la continuación UPDATE usa la versión entregada por Core
y sus comprobaciones vigentes. No promete detectar como conflicto un cambio remoto
que ya esté incluido en ese ACK. Un cambio posterior se contrasta por el preflight y
la versión del PATCH existentes.

Volver al Client anterior conserva formato/filas, pero puede volver a reemplazar el
JSON y perder el comandoA: retira esta protección. No es una solución para pendientes
ya afectados. No cambia la restricción de una pestaña operativa por perfil/origen.

## Evidencia y alcance

La regresión nueva de respuesta perdida→editarB→reabrir→replayA→UPDATEB falla sobre
la base y pasa corregida. `records-sync.create-recovery.sqlite.test.ts` usa SQLite
real en archivo mediante el binding Python existente y API/auth simuladas; cubre
edición no enviada, B/C, concurrencia, rollback de promoción, reintento/error,
conflictos de versión, estados históricos ambiguos, snapshot inválido y ámbito.
`records-sync.recovery.sqlite.test.ts` añade SIGKILL antes del primer envío y dentro
de la transacción de promoción tras recibir ACK; reabre el mismo archivo y preserva
la última edición. Los ocho casos originales permanecen.

El fixture de cierre distingue ahora lecturas dentro de la transacción de las
lecturas externas que deben esperar; conserva las aserciones de fence/close. La
prueba de normalización de CREATE fallido separa rechazo de entrada acreditado de
entrega incierta, conservando identidad y valores en ambos casos. No se aumentan
timeouts ni se eliminan aserciones. La prueba de cardinalidad conserva su igualdad
exacta de valores/clave y exige además el snapshot original añadido al JSON; la
primera suite general falló por esa expectativa de estructura anterior y se conserva
como fallida. No se repite la suite general: se comprueba el archivo afectado y se
reutiliza la cobertura del runtime, cuyo código permanece idéntico.
Logs/comandos y resultados, incluidos los fallidos,
se conservan fuera del repositorio. No se afirma una ejecución de navegador/Expo
OPFS, Safari físico, native ni una escritura productiva. Los incidentes históricos
permanecen separados.
