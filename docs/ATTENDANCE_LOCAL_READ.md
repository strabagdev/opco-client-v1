## Captura siguiente tras commit durable — local, 2026-12-17

Attendance libera la captura tras persistir intención/outbox. Un observador por
comando usa el canal sync existente y sólo anuncia Core tras leer su recibo durable.
No modifica borradores posteriores; sesión/ámbito desmontan todos los observadores
sin cancelar HTTP. MULTIPLE conserva intenciones independientes; WITH_WARNING
conserva comprobación/aviso antes del commit. ONE_PER_DAY nuevo usa la transacción
y unicidad existentes; un envío directo incierto no se migra a la outbox. Las
ediciones directas existentes esperan su ACK porque no tienen comando durable
previo. Resolver conflictos libera tras persistir resolución/descarte y refresca
en fondo. No cambia Core, cuerpo, idempotencia, recibos ni motor. Validación y
límites en el informe de la evidencia next-capture-20261217.

## P2: una presentación por comando — laboratorio local

La lectura de grupo combinaba la intención local sin `serverId` con el registro ya creado en Core mientras su respuesta HTTP seguía retenida. Se añadió procedencia opcional `creationCommand` al GET del Core local, derivada por lote de idempotencia CREATED completada de la misma aplicación/contrato/AppView/entidad. Client compara la clave exacta, ID remoto, persona y fecha; conserva la representación pendiente hasta su ACK durable. La procedencia de lectura no es recibo ni modifica outbox, cuerpo o claves. El overlay SQLite sigue la misma regla y conserva los snapshots subyacentes. No se agrupa por persona/fecha; dos comandos distintos permanecen distintos. Requiere Core compatible; sin procedencia no se adivina identidad. Validación y límites en el informe nuevo, sin publicación.

# Revisar un pendiente Attendance sin modificarlo

En la cabecera, abre Diagnóstico → Problemas → **Revisar cambio**. El detalle consulta la
referencia local exacta; muestra DATE operativa, estado, contextos configurados, captura y estado
de sincronización. «Detalle técnico» permite consultar la referencia, segundos, zona, UTC y
procedencia. No usa la fecha de sincronización como captura. Para una operación antigua sin
captura acreditada muestra «Hora de captura no disponible».

La pantalla no contiene acciones Editar, Registrar, Confirmar, Sincronizar, Reintentar o Descartar.
«Refrescar lectura local» vuelve a leer el registro. El motor ordinario mantiene su comportamiento:
si hay conexión, podría enviar operaciones por sus disparadores existentes; esta pantalla no lo
invoca ni lo pausa. Sin conexión, sólo consulta el almacenamiento existente.

## Diagnosticar una fila que falta en el grupo

Después de instalar una versión que incluya este parche (no está publicada):

1. Conserva el estado de conexión de la reproducción y el pendiente. Abre Attendance en la fecha
   afectada, consulta el grupo y, si corresponde, busca/selecciona la persona sin registrar nada.
2. Abre Diagnóstico → Problemas → Revisar cambio de esa operación.
3. Pulsa **Comprobar consultas locales** y luego **Copiar diagnóstico local**. Abrir el detalle
   técnico es opcional. No se ejecutan peticiones HTTP, preparación ni escritura por estas acciones.
4. Adjunta el diagnóstico junto con «Bundle de esta página» y lo observado en el grupo. No exportes
   la base SQLite completa, tokens ni credenciales. El texto contiene IDs técnicos y los contextos
   del cambio seleccionado; revísalo antes de compartirlo fuera del equipo autorizado.

Interpretación:

- `stored` muestra captura/eventOccurredAt, DATE, estado e IDs de contextos guardados; `outbox`
  permite contrastar su payload activo. Su enumeración sólo incluye pending_create/pending_update/
  syncing: cero no implica que se haya perdido una operación fallida o en conflicto.
- `daily` reproduce la consulta del grupo; `personSelection` reproduce la selección por persona;
  `recent` corresponde a la primera página de 20. Una exclusión de `recent` con hasMore no demuestra
  pérdida: el registro puede estar en una página posterior.
- `previousScreenReads` observa lo recibido/publicado por la pantalla desde que se inició este
  runtime. No reconstruye lecturas anteriores al cierre. `selectedIncluded=null` significa que
  la lista de IDs se truncó: no se puede afirmar ausencia.
- En lecturas por persona, `subjectMatches=false` identifica una consulta de otra persona;
  no atribuirle la omisión del pendiente. `null` corresponde a una consulta global del día.
- `consistency.atomic=false` es explícito. Si `selectedRecordStableAcrossReads=false`, hubo un
  cambio durante el diagnóstico: no concluir una exclusión a partir de esos resultados. No hay
  reintento automático; se puede comprobar de nuevo manualmente.
- El texto no contiene nombres de personas, observaciones, secretos, datos de otros contratos
  ni referencias de otras personas. Las comparaciones de scope se hacen por valores exactos,
  nunca por las huellas usadas sólo para anonimizar el informe.

Errores y resultados de copia se presentan en el sector único de comunicaciones existente.
No se declara frescura remota, cobertura completa o recuperación del grupo por consultar la fila.
La omisión observada en el dispositivo real sigue sin causa demostrada hasta recoger esta evidencia.
Misceláneos no se modifica. Safari/native requieren validación real separada.


## Visibilidad y diagnóstico ampliado — 20-11-2026

El grupo diario pasa a usar toda la colección local disponible. `dayListing` reproduce esa
lectura; `recent` conserva la primera página de 20 para reconocer cortes de paginación. Una
exclusión en recent no demuestra exclusión del grupo. La traza añade `group/presented-detail`
para contrastar el resultado al expandir, después de deduplicar aliases.

Si falla la metadata se siguen consultando los registros ya guardados, sin conceder permiso
para confirmar ni suponer preparado el día. El motivo y los errores de lectura se mantienen
en el sector único de comunicaciones. Las capturas/DATE/IDs/contextos no se reescriben.

El respaldo del perfil Chrome está cancelado. Conservar original y copias parciales y no
reanudar ese procedimiento. Para instalar este parche hará falta reconectar: el lifecycle
puede enviar automáticamente la operación antes de leerla con el bundle nuevo. Si llega ACK,
registrar el cambio de evidencia; no recrear el pendiente ni presentar su estado nuevo como
reproducción del anterior. La omisión real sigue abierta hasta obtener su diagnóstico.

La prueba de metadata incompleta con pendientes mostró un motivo oculto por el feedback de
readiness. Los errores visibles de Attendance se entregan ahora al notice del sector único,
conservando su texto y el aviso temporal; no se repite ese mismo error en el feedback inline.
No se cambia la clasificación de sync ni se presupone pérdida de la operación.

El motivo llegaba al snapshot de actividad pero la proyección de la cabecera no consumía
notice. Se conecta ese campo existente, sin crear canales ni alterar conexión/sync. Se conserva
la prioridad de atención de almacenamiento; el ensayo y una regresión específica acreditan
la propagación del aviso. Este punto no explica por sí mismo la omisión del grupo real.

El aviso de actualización fallida y el alcance offline sin cobertura se presentan también en
el mismo notice, en lugar de repetirlos bajo el resumen del día. Se prioriza el motivo preciso
y se conserva el alcance local disponible; las acciones y los estados de sync no cambian.

## Actualización independiente del registro

En este cambio local, el catálogo se prepara en segundo plano después de guardar el snapshot del día. La confirmación online directa libera el formulario tras la respuesta exitosa de Core y refresca el día y el resumen sin esperarlos. Con un día local compatible, su refresco no activa el aviso global de lectura. La primera carga, los errores explícitos y las comprobaciones necesarias para confirmar una persona conservan sus controles. La sincronización durable mantiene sus garantías existentes.

La ruta durable sigue persistiendo la intención antes del envío. El adaptador observa
el canal existente de cambios de sincronización y consulta el resultado durable de
la misma intención (fecha, localRecordId y clientRequestId). Una notificación por sí
sola no confirma nada. Un resultado terminal permite terminar el guardado sin
esperar los diagnósticos del proveedor; la sincronización continúa con manejo de
rechazos. Offline sólo se informa guardado local después del commit. Recarga de
lista y resumen quedan fuera de ambas confirmaciones; sus fallos no revierten un
ACK. La presentación tardía conserva guardas de sesión, ámbito y borrador. No se
cambian el proveedor, motor, comandos, esquema ni política de reintentos.

Validación local: callbacks reales del adaptador con promesas retenidas, callback
real del proveedor con diagnósticos bloqueados y motor compartido contra SQLite
archivo; regresiones existentes del catálogo full/unchanged/delta y reapertura.
Estas pruebas no acreditan pintura ni interacción de navegador ni una mejora de
latencia productiva. No se realizaron operaciones productivas.


## P2: recibo individual y retirada del observador — local 2026-12-15

La notificación de fin de lote no bastaba: A podía tener recibo durable mientras B
seguía esperando HTTP, sin liberar el formulario de A. completeStateUpdateOperation
ahora invalida el canal sync existente después de terminar su transacción individual;
rollback no notifica. El observador sigue consultando el resultado de su misma
intención y nunca interpreta un aviso como ACK. No se modifica el contenido del
recibo, outbox, clientRequestId, comando, conflictos ni reintentos.

Cambio de generación/ámbito o desmontaje aborta sólo el observador y libera su
suscripción inmediatamente, incluso si una lectura está en curso. No aborta ni
reescribe el HTTP del proveedor; se conserva su manejo de errores tardíos. Offline
sigue anunciando sólo guardado local después del commit. Prueba determinista con
handler real, motor compartido y SQLite archivo: A confirma/libera mientras B está
retenida; otra barrera comprueba commit frente a rollback. No acredita pintura de
navegador ni latencia productiva.
