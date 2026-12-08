# Resolución remota de RECORDS y continuación P3 por lifecycle

Lote local aislado sobre el árbol de contenido P2/P3
`f8e693ad05f5e9fe5047f2c711a70097f309e610`. El HEAD `659b0e8b` no es esa base
lógica: los lotes anteriores están sin commit. No se modifican sus tres checkouts,
ramas, índices o evidencias. No cambia el motor, la cola, el esquema, Core,
Background Sync ni la política de una pestaña operativa por perfil/origen.

## Defecto de resolución remota reproducido

Una fila en conflicto conserva un UPDATE y otra operación vinculada por local_id.
El esquema admite esa combinación y la reapertura la conserva. La resolución con
versión remota anterior eliminaba UPDATE y marcaba la fila synced, dejando la otra
operación fuera de los lectores normales de envío. Se reproduce tras reabrir,
con FK OFF y ON. No se identifica un productor normal o un dispositivo histórico
que haya originado esa combinación: son estados persistentes admitidos que deben
tolerarse sin destruir trabajo.

También se reproduce la inserción de otra operación durante el GET remoto y una
edición local posterior mientras ese GET está retenido. La base permite finalizar
la resolución y pierde la representación local vigente; las regresiones fallan.
No se atribuye ninguno de estos casos sintéticos a un incidente productivo.

## Guarda mínima compartida

La guarda de descarte ahora se llama `assertRecordResolutionSelection`; conserva
sus comprobaciones y recibe el estado esperado (failed para descarte, conflict
para resolución). La resolución remota selecciona un UPDATE del ámbito y, dentro
de su transacción, exige:

- Fila del propietario/contrato/entidad/identidad seleccionados, en conflict.
- Misma operación, cuerpo, clave, intentos y demás estado; comparación canónica
  de las selecciones completas, sin alterar sus datos.
- Exactamente la operación seleccionada entre **todas** las enlazadas al local_id,
  sin excluir otros tipos ni ámbitos.

Sólo después elimina por ID la operación seleccionada y restaura la fila remota.
Si cambia la selección o hay operaciones adicionales, lanza un error explícito
antes de escribir y conserva fila/outbox. El GET continúa fuera de la transacción.
No se fusionan ni normalizan pendientes y no se añade un mecanismo universal para
reparar combinaciones arbitrarias. La resolución de un UPDATE único sin cambios
sigue funcionando. No cambia la política de aceptación/replay/idempotencia de Core.

## Incremento aislado: identidad de la respuesta remota

Sobre el árbol `a4a6e8674b8af31978a0f49cd93d3808623e3169`, una guarda de tres
líneas exige que `remote.record?.id` coincida exactamente con el serverId esperado,
inmediatamente después del GET y antes de la transacción que elimina UPDATE y
copia valores. No convierte el ID ni acepta ID ausente, vacío o null. El error es
local, sin HTTP 409 inventado; fila y todas las operaciones permanecen intactas.
La guarda transaccional existente sigue comparando la identidad local completa:
si el serverId local cambia mientras espera el GET correcto, también rechaza sin
escribir. No se altera esa guarda, el lifecycle, sus timers, o consultas auxiliares.

Las regresiones agregadas cubren ID diferente/ausente/vacío/null tras reapertura,
respuesta diferente con varias operaciones y cambio de serverId local durante el
GET. Se comparan filas SQL y outbox completas, reapertura y ausencia de elegibilidad
para reintento. Una evaluación explícita del motor no selecciona el conflicto ni
reenvía comandos. Se conserva el control de resolución válida ya existente.
Los resultados de la base se conservan como fallidos: los cuatro casos de una sola
operación aceptaban la respuesta incompatible; con varias operaciones la base ya
conservaba el trabajo por su otra guarda, pero no identificaba el ID incorrecto.
No son nuevos casos productivos ni pruebas de autenticación real/OPFS.

## P3: lifecycle existente, sin segunda llamada manual

El nuevo ensayo usa el hook `usePendingWorkLifecycle`, `syncPendingWork`, el motor
RECORDS y el store reales, con SQLite en archivo a través del binding Python. React,
AppState, autenticación, ready/context/assignments y transporte son simulados.
No es montaje React DOM ni Expo OPFS, y no sustituye la integración Core/PostgreSQL
real previamente acreditada. Esa integración no se repite.

Precondición sintética: CREATE A congelado y aceptado, cuya respuesta exitosa aún
no fue consumida localmente; edición B y otra representación con UPDATE C. Sin
error de red inducido. Montar el lifecycle con sesión/contrato activos inicia por
sí mismo startup-with-pending. La primera pasada confirma C y reconcilia A,
promoviendo B en la transacción existente. El propio lifecycle detecta B pendiente
y programa su recuperación existente de 5.000 ms. Se avanza el reloj simulado y
esa recuperación inicia la segunda pasada: GET de versión actual y PATCH B.
La prueba no llama a syncPendingRecords ni a syncPendingRecordsOnce.

Se comprueban dos ejecuciones combinadas, dos verificaciones ready, cuerpo/clave
CREATE idénticos, tres claves distintas para CREATE/PATCH C/PATCH B, versiones
encadenadas, mismo ID remoto/local original, B final, outbox SQL realmente vacía,
una fila, ausencia de más solicitudes durante 120s simulados y reapertura idéntica.
Las solicitudes de negocio simuladas son POST A → GET → PATCH C → POST replay A
→ GET → PATCH B; ready y lectura de contexto pertenecen al lifecycle existente.

Condiciones de la recuperación: conexión online, sesión/generación/token vigentes,
ámbito actual con propietario y contrato seleccionados, aplicación activa, sin otro
run del mismo ámbito ni timer duplicado y pendientes aún elegibles. Con una fila
failed/conflict no se promete recuperación automática; rigen las políticas vigentes.
Los casos offline, background, logout y contrato sin selección cancelan/invalidan
la recuperación antigua y conservan exactamente el comando B sin enviarlo.
Un cambio a otro contrato autorizado puede iniciar su propia evaluación de la cola
por propietario: no se promete que toda operación del contrato anterior quede
pausada globalmente. No se añade soporte de sincronización con pestaña suspendida
o cerrada; al volver/reabrir rigen los disparadores existentes.

No es arbitraje entre B/C confirmados: el replay de Core entrega versión vigente
y B continúa como UPDATE conforme a las guardas existentes. Si la otra intención
sigue pendiente al aplicar ACK A, continúa la protección de colisión previa.

## Validación y límites

Regresión de la resolución: cuatro fallos esperados y un control válido sobre la
base; las cinco pruebas pasan después. Se conservan los fallos originales, sin
cambiar límites, quitar aserciones o añadir omisiones. El archivo compartido sigue
cubriendo los descartes de P2, CREATE, ACK y edición concurrente. Las pruebas del
lifecycle existente se ejecutan como controles dirigidos, sin cambios funcionales.

SQLite usa archivo real; los servicios y la ejecución de hooks son simulados en
estos ensayos. No acreditan producción, navegador/OPFS, Safari, native, dispositivo
físico ni la UI real de login. No se repite suite general o PostgreSQL. Los logs,
comandos, resultados y el diff incremental del lote se entregan en evidencia aparte.
Los fallos históricos y la espera circular del arnés anterior conservan su estado;
ningún pase de este lote explica o reclasifica otro vencimiento.

## Reversión local

Retornar al contenido P2/P3 conserva formato, namespace, datos, comandos y todas
sus protecciones previas. Retira sólo esta protección de resolución remota y las
pruebas/documentación nuevas; reintroduce la posibilidad de marcar synced una fila
con otra operación vinculada o sobrescribir una edición mientras espera el GET.
Sin migración, regeneración de identidades ni borrado de almacenamiento. El
lifecycle no se modificó y su comportamiento no cambia al revertir este lote.
