# Local-first V2 — contención y procesamiento — 21-12-2026

**Iteración acotada con mejora válida, resultados mixtos y sin GO de publicación.** V2 conserva íntegramente el planificador V1 y trabaja en otra rama/worktree. V1 y S07 siguen congelados. No se modifica Core, protocolo, esquema, almacenamiento, WAL, negocio o UI. No se realiza commit/push/merge/despliegue ni escritura productiva.

## Diez respuestas

1. **¿Catálogo ya en paralelo?** Su transporte HTTP ya podía coincidir con captura y otros requests. La preparación comparte vuelos y procesa hasta cuatro AppViews, y hasta tres fechas de Attendance. Las páginas del mismo catálogo siguen una secuencia para preservar revisión. Las continuaciones/validaciones JS no se trasladaban a un Worker; async/await no las convierte en cómputo paralelo.
2. **¿Qué era independiente?** Transporte HTTP, espera del servidor y solicitudes independientes; el envío de pendientes libera la conexión local mientras espera HTTP. SQLite web ya usa el Worker de expo-sqlite para sus llamadas. Las operaciones dependientes conservan su orden y el ACK vuelve a requerir una transacción local. UI/JS y SQLite Worker pueden avanzar a la vez, pero el coordinador serializa el acceso.
3. **¿Qué bloqueaba?** Reconciliación completa de RECORDS: leía todas las filas y después repetía una consulta de existencia por cada registro y otra de pendientes para cada fila sincronizada. Las trazas V1 muestran tareas de 569–726ms. También permanecen lecturas previas al guardado, snapshots activos, renderizados e indicadores. No se atribuye toda la diferencia a HTTP.
4. **¿Qué salió del coordinador?** Copia inmutable de cada registro remoto y serialización de sus values, antes de encolar la transacción. Dentro se revalidan scope activo, prueba completa, generación, versiones y pendientes. Se reutilizan las filas locales que la misma transacción ya había leído, junto con una lectura por lote de referencias pendientes. No se usan caches de otra transacción. La prueba de cada ID se consume una vez; IDs repetidos vuelven a leer SQLite y observan la escritura anterior.
5. **¿Qué cómputo es realmente paralelo ahora?** No se añadió un Worker ni un hilo de aplicación. Red y SQLite Worker ya existían. La preparación sigue en el hilo principal, ahora sin ocupar el coordinador. Evitar round-trips redundantes fue la mejora seleccionada; el JSON preparado cuesta aproximadamente 0,25–0,31ms para 500 registros en los tres eventos observados, insuficiente para justificar aquí una arquitectura nueva de Workers. Ese dato no mide el costo de todos los JSON/UI de la aplicación.
6. **¿Cuánto bajó ocupación SQLite?** En 500 filas existentes sincronizadas se eliminan 500 SELECT de existencia y 500 comprobaciones individuales de pendientes, reemplazándolos por una lectura de pendientes por lote y reutilizando el SELECT global ya necesario. Se conservan las lecturas especiales de comandos inciertos y los casos repetidos. En el intervalo Registrar→carácter se observaron tres reconciliaciones V1 de 568,85/638,34/726,33ms y una V2 de 212,225ms. Es una reducción observada, **no una distribución completa ni una conclusión estadística con n=1**: las tareas fuera del intervalo no se registran ahí. La mediana de espera de las capturas no mejoró universalmente; se detalla abajo.
7. **¿Qué mantiene online/offline diferente?** Lecturas locales preventivas antes de persistir, trabajo activo que no se puede interrumpir, barreras causales, snapshots/historial/ACK y procesamiento/renderizado principal. Se mantienen las comprobaciones remotas de permiso, política, selección y conteos necesarias. No se usa TTL como autoridad, modo offline artificial ni una ventana parcial como cobertura completa.
8. **¿Garantías V1?** Conservadas en diseño y pruebas dirigidas: registro/outbox atómicos, versiones, recibos originales, identidad/idempotencia, replay, recuperación, conflictos explícitos, reconciliación completa, aislamiento, foco y carácter. Permanecen prioridad, barreras, máximo tres adelantamientos y progreso de secundarios; el archivo del planificador no cambia. No se declara validación exhaustiva.
9. **¿Transversal?** Sí: la reconciliación/upsert genérica de RECORDS sirve a registros y caches fuente de workflows. No contiene condiciones por nombre de Attendance, RUT, entidad o contrato. También se verificó el recorrido genérico RECORDS en OPFS real.
10. **¿S07 intacto?** Sí. No se integró, reconstruyó ni ejecutó ninguna suite de S07; su manifiesto y archivos fuente se verifican sin escribirlos. No se reutiliza su compactación excluida. No se infiere un resultado de S07 a partir de esta campaña.

## Paralelismo: anterior y actual

| Operación | Paralelismo anterior | Paralelismo actual | Bloqueo SQLite restante |
|---|---|---|---|
| Descarga de catálogo | HTTP solapable; páginas por revisión secuenciales; vuelos compartidos | Igual | Sólo lecturas previas y aplicación final atómica |
| Descarga de snapshots | Red puede solaparse con captura; montaje/validación en JS | Igual | Cercas previas y aplicación completa |
| Solicitudes HTTP | Transporte del navegador independiente de JS/SQLite | Igual | No mantiene el coordinador mientras espera red |
| Envío de pendientes | Single-flight; orden causal; espera HTTP independiente | Igual | Claim y ACK requieren transacciones |
| ACK | Callback JS + transacción durable | Igual | Exclusión necesaria para base/recibo/outbox |
| JSON | Aplicación JS principal; no Worker propio | Copia/serialización remota antes del coordinador | JSON de datos locales/pending y validaciones siguen dentro cuando requieren coherencia |
| Comparación y combinación | JS principal dentro de las tareas | Ventana local por transacción elimina lecturas repetidas | Versiones, fence, pendientes y selección coherente permanecen dentro |
| Persistencia SQLite | Worker SDK web + singleton serial | Igual, menos round-trips | Transacción indivisible, sin bases separadas ni WAL nuevo |
| Reconciliación | Tarea atómica con consultas N+1 | Mismo efecto/protecciones, lote local consumible | Mantiene exclusión durante las escrituras y limpieza verificada |
| Historial | Lecturas coordinadas y React principal | Igual | Lecturas/presentación todavía compiten |
| Indicadores | Invalidaciones y lecturas/React principal | Igual | Telemetría y recibos no se omiten |

La aplicación no delega su JSON/merge a un Worker. No se midió cómo el navegador implementa internamente Response.json; su Promise no acredita un hilo dedicado. La reducción de sección crítica no equivale a paralelizar JavaScript ni a interrumpir un snapshot activo.

## Banco equivalente y resultados medidos

Se reutilizan **sólo** los datos válidos Local-first V1 del congelado verificado. V3 publicado es referencia histórica, no se repite su matriz. Mismo host/configuración, Node 20.19.5, Chromium 161.0.8219.4, PostgreSQL 16.16 UTF8, SQLite 3.50.3/OPFS, Core 4fa sin cambios, misma semilla/configuración/día operacional, 500 personas y 150 retiros históricos: cinco retiros totales diarios durante 30 días. Cada escenario V2 usa schema/perfil nuevos. Preparación completa idéntica, cero pendientes iniciales y 1502 entradas de metadata en las cinco variantes, como V1. No se fija cuota CPU ni utilización del sistema: la comparación es descriptiva, no un ensayo simultáneo pareado.

Instrumentación principal, calentamiento y red iguales: Registrar confiable→**primer carácter confiable aceptado y conservado**, foco automático sin volver a tocar buscador. No se sustituye por COMMIT/campo disponible/ACK ni se usan esperas de Playwright como reloj. Se añade sólo una observación diagnóstica de preparación para el nuevo trabajo V2, sin restar su overhead. Ambos escenarios con pendientes añaden 20 comandos y 250 ms de retraso POST declarado, como V1. En V2 había backlog remoto no confirmado en las primeras 8/10 capturas de cada uno; las últimas dos suceden después de drenarlo. No se presentan todas las muestras como si siguieran con backlog activo. Los 20 pendientes y las 10 capturas se confirmaron en cada serie, outbox final vacío.

Milisegundos; diez muestras por escenario/variante. Medianas/máximos e [individuales y tareas](validation/LOCAL_FIRST_V2_20261221.json). No se informa p95 como estadística sólida con n=10.

| Escenario | V1 mediana | V2 mediana | Mejora % | V1 máximo | V2 máximo |
|---|---:|---:|---:|---:|---:|
| Online normal | 358.2 | 315.6 | 11.9 | 1443.2 | 721.7 |
| Offline | 51 | 50.2 | 1.6 | 56.8 | 56.0 |
| Consecutivas | 309.2 | 263.7 | 14.7 | 1494.5 | 986.0 |
| Sincronización activa | 256 | 262.1 | -2.4 | 1204.1 | 730.7 |
| Reconexión | 463.4 | 462.4 | 0.2 | 1416.4 | 1016.9 |

Las metas <150ms online y <200ms consecutivas no se alcanzan. Offline se conserva. Los máximos bajan, pero reconexión todavía alcanza 1016,9ms. La mediana de sincronización empeora 2,4%; reconexión queda prácticamente igual. No se elimina ningún valor desfavorable ni se atribuye una mejora universal a V2.

La espera mediana del coordinador, por escenario, fue V1→V2: normal 20,8→29,55ms; offline 0→0; consecutivas 20,5→20,69; sync 17,9→32,31; reconexión 22,4→49,17. Las transacciones de captura V2 tuvieron medianas 20,33/22,40/19,58/23,22/39,36ms. **No se cumplió una reducción general de espera de capturas**, aunque el trabajo redundante de reconciliación y los máximos medidos disminuyeron. No se suman/restan medianas para fabricar una descomposición causal. La preparación fuera del coordinador se observó tres veces en intervalos de captura con 500 registros (0,255/0,270/0,310ms); un control dirigido posterior de 100 registros midió 0,095ms de preparación y 147 ms de transacción de upsert directo, que no es la reconciliación por lote optimizada ni forma parte de las 50 capturas.

## Pruebas y límites

-50/50 capturas íntegras, una pestaña por perfil, foco automático y carácter conservados. Contraste individual de intención, SQLite/outbox, recibo propio, ID/versiones/valores y PostgreSQL; historial completo del día contrastado; PRAGMA correcto. No hay nuevas muestras V1/V3.
-224 pruebas dirigidas, cero fallos y omitidas: componente modificado, SQLite real, replay/recuperación CREATE, lecturas/reconciliación y planificador V1. No se repiten suites de miles ni auditorías ajenas al cambio. Cuatro pruebas permanentes nuevas cubren eliminación de lecturas N+1, datos inmutables ante mutación tras encolar, ID repetido con versión más nueva y protección de pendientes incluso con metadata de ámbito inconsistente. RED dos fallos de V1; GREEN del bloque completo 39/39.
-Recorrido adicional RECORDS en OPFS: CREATE offline, cierre completo/reapertura, HTTP perdido después de commit y replay con un solo efecto/recibo; edición obsoleta conserva local y conflicto sin sobrescribir el remoto, recibo original intacto. Queda un conflicto sintético intencionalmente pendiente después del control, sin borrarlo. La modificación remota de ese control usa PostgreSQL sintético, no un segundo dispositivo productivo.
-Typecheck, lint (0 errores/25 avisos preexistentes), build productivo Client/SW y diff-check aprobados. Se verifican además scripts y archivos nuevos. No se modificó ni volvió a construir Core: se utilizó una copia temporal de su runtime publicado previamente construido.
-El primer intento del lanzador eligió Node18 al recibir un ambiente mínimo y Core no arrancó: **cero muestras**. Se conserva el error y se fija el ejecutable del propio proceso Node 20, igual al banco V1. Hubo una errata inicial del script de orquestación, corregida antes de iniciar pruebas. Ningún timeout se amplió ni se deshabilitaron pruebas.

Se preserva exclusión para toda la aplicación atómica. La ventana reutilizada sólo existe en esa transacción: ausencia/presencia de pendientes se consulta dentro, no durante la descarga; el fence/versión actual se revalida antes de escribir. Nunca se usan sus resultados para certificar otra transacción ni para borrar por snapshot parcial. Un ID repetido consume la prueba y relee, preservando efectos/versiones precedentes. La preparación no introduce una versión remota como base de edición pendiente.

No se prueba actualización/downgrade PWA entre versiones ni hardware nativo en esta iteración. No se cuantifica el porcentaje total CPU/red/espera del hilo principal: la instrumentación registra esperas/tareas/preparación, no una atribución completa. Persisten trabajo activo y lecturas previas al guardado; Worker nuevo no se justifica con el trabajo inmutable observado. Antes de publicar faltan suites exhaustivas de la fuente final, matriz N/N-1/rollback/PWA y revisión focalizada de reconexión/esperas/máximos. No se inicia V3 automáticamente.

## Preservación

Base Client a5f2c97dc27786de67955e603967cc694bbd9669, Core 4fa0fa578e2844e2988a4ea471d9891991e5279e; main/origin iguales y 0/0, deployments Railway SUCCESS confirmados sólo en lectura. V2 parte de las fuentes completas de V1, no sólo de main. Rama `perf/local-first-v2-contention-20261221`, worktree aislado. No hay cambios Core, esquemas, protocolo, negocio o UI.

V1 conserva su respaldo reproducible y manifiesto `44d93edff00ce207efc8f8e7e734a75883adaeecb13090dc0fa6017e6a7c04f3`; S07 permanece aparte sin reconstrucción ni ejecución de suites. V2 se respalda de forma reproducible en `/home/dannysilver/.codex/backups/opco-local-first-v2-20261221-final/`, con fuentes nuevas, delta frente a V1, manifiestos SHA-256 y evidencia seleccionada sin credenciales, DB, perfiles, logs o builds. Laboratorio detenido al cierre, bases/OPFS sintéticos conservados.

Cambios V2: `local-db.ts` (preparación y ventana transaccional), `sync-critical.sqlite.test.ts` (cuatro regresiones), helpers del banco (selección de variante, ejecutable Node y preparación observada), resumen V2. Documentos actualizados: STATUS.md, STATE_UPDATE.md, CLIENT_ARCHITECTURE.md, este informe y README del banco. El informe y las métricas V1 se conservan como historia, sin reescribirlos.
