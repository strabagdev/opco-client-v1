# Motor Local-first compartido — iteración acotada 21-12-2026

**Mejora implementada y validada de forma dirigida; no es un GO de publicación.** El candidato independiente reduce la mediana online normal un 39,2% en este banco. No logra <150ms normal ni <200ms consecutivas; reconexión y algunos máximos empeoran. No se integra ni modifica S07. Sin commit, push, merge, despliegue o cambios productivos.

## Qué bloqueaba y qué cambió

El coordinador anterior encadenaba todo por FIFO. Una captura durable podía quedar detrás de snapshots, presentación y reconciliación secundarios, aunque todavía no hubieran comenzado. La aplicación también ejecuta lecturas locales/validaciones previas a guardar; no toda la espera está dentro de la transacción y no toda diferencia online/offline es red.

Se añadió `sqlite-work-queue.ts` en el mismo singleton:

- CREATE/UPDATE de RECORDS y guardado STATE_UPDATE son interactivos. Attendance reutiliza STATE_UPDATE; no hay engine específico ni nueva cola de sincronización.
- Sólo transacciones secundarias revisadas son adelantables: snapshots STATE_UPDATE/RECORDS, reconciliación completa, presentación y aplicación de catálogo. Sus comprobaciones de versión, ámbito y trabajo pendiente siguen dentro de la misma transacción original. El nombre histórico attendance-snapshot también pertenece al almacenamiento STATE_UPDATE compartido.
- SQL ordinario, recibos, marcado de envío, operaciones desconocidas, migración y ciclo de vida son **barreras causales FIFO**. No se promueve una captura a través de ellas. Capturas conservan su orden; trabajos secundarios conservan su orden relativo.
- Antes de iniciar trabajo secundario se cede un turno al bucle de eventos y se vuelve a comprobar si llegó interacción. Ninguna transacción activa se interrumpe ni se publica parcialmente.
- Como máximo tres operaciones interactivas pueden adelantar al trabajo secundario más antiguo dentro de un segmento. Después progresa ese trabajo. Los errores no envenenan la cola; close espera el drenado completo y no abre otro Access Handle.

Sólo cambia la planificación: no cambian cuerpos, IDs, idempotencia, recibos, versiones, esquema, OPFS, políticas, outbox, cobertura ni protocolo. No se fragmentan snapshots. No se fuerza modo offline, desactiva sync o elimina una comprobación remota. No se incorporó la compactación experimental de S07 ni optimización especulativa de caché.

La primera implementación tuvo una carrera al terminar el drenado, detectada por 14 timeouts de pruebas existentes. Una prueba permanente mínima la reprodujo RED. Se corrigió la finalización de la cola antes de seguir;121 pruebas del singleton/planificador pasaron. No se aumentaron timeouts ni se ocultó aquella ejecución. Una guarda posterior de transición espera también el tail de un coordinador anterior durante Fast Refresh; su control RED/GREEN pasó y las124 pruebas finales de cola/singleton/SQLite quedaron aprobadas. El módulo de planificación medido es idéntico al congelado; la guarda de adopción sólo interviene cuando existe una cola anterior, condición distinta de los perfiles nuevos medidos.

## Banco y resultados

Cada una de las diez copias inicia con 500 personas, 150 retiros históricos, **cinco retiros totales diarios durante 30 días**, un contrato y una experiencia Attendance. No son cinco retiros por persona. Los escenarios usan esquemas y perfiles nuevos, misma preparación completa, SQLite inicial sin pendientes y 1502 entradas de metadata en ambas variantes. Las experiencias auxiliares RECORDS/STATE_UPDATE de la fixture son idénticas y se usan para cobertura compartida; no se agregan experiencias al producto.

Node 20.19.5, PostgreSQL 16.16 UTF8 local real, Core publicado `4fa0fa5` sin cambios, Chromium 161.0.8219.4 y SQLite 3.50.3/OPFS, service worker real, una pestaña por perfil. Un solo Core y un solo perfil/variante activos a la vez. Builds exportados del mismo modo e instrumentación idéntica. No se ejecutaron otras suites/builds durante la campaña. Calentamiento: login sintético, preparación, abrir Attendance y seleccionar sin registrar. No hay capturas de calentamiento ocultas.

Los dos escenarios con pendientes añaden 20 comandos sintéticos fuera de la muestra y 250 ms de retraso declarado en POST workflow, igual para ambas variantes. El historial inicial sigue siendo 150. Se observó backlog remoto en las primeras 7 de 10 capturas de sync y en 8/10 de reconexión V3 frente a 7/10 candidato; las últimas capturas ocurrieron después del drenado. **No se presenta cada una de esas diez muestras como si aún tuviera backlog activo.** Los 20 pendientes se confirmaron en cada serie y el outbox quedó vacío. El conteo es un límite inferior derivado de respuestas HTTP pendientes, no una lectura adicional de SQLite durante el clic.

Métrica principal: pointerdown confiable en Registrar → **primer carácter confiable aceptado y conservado** en el buscador automáticamente enfocado, sin tocarlo otra vez. No se sustituye por COMMIT, campo teóricamente disponible o ACK. El reloj no incluye digitación/búsqueda/selección humana. Se observa el DOM y se inyecta inmediatamente el carácter mediante CDP; su transporte está incluido en ambas variantes. Se verificó service worker y reapertura del mismo bundle; no se ejecutó aquí una actualización/downgrade PWA entre versiones, que queda en el gate exhaustivo. El carácter y el RUT completo permanecen durante la selección siguiente y respuestas posteriores.100/100 capturas verificaron commit anterior al carácter y foco automático.

Milisegundos, diez muestras por celda. Mediana y máximo son descriptivos; no se formula conclusión estadística fuerte con n=10 ni se compara con cargas de etapas anteriores.

| Escenario | V3 mediana | Local-first mediana | V3 máximo | Local-first máximo | Mejora de mediana |
|---|---:|---:|---:|---:|---:|
| Online normal | 589.6 | 358.2 | 2342.9 | 1443.2 | 39.2% |
| Offline | 51.7 | 51 | 63.1 | 56.8 | 1.4% |
| Consecutivas online | 340.3 | 309.2 | 1335.9 | 1494.5 | 9.1% |
| Con pendientes y sync | 307.6 | 256 | 1124.7 | 1204.1 | 16.8% |
| Reconexión con pendientes | 443 | 463.4 | 729 | 1416.4 | -4.6% |

[Métricas descompuestas y muestras individuales](validation/LOCAL_FIRST_20261221.json). Se preservan también trazas completas, recursos CDP y los incidentes del arnés fuera del repositorio. No hubo expansión automática ni segunda campaña masiva: exactamente 100 capturas medidas. Los recursos CDP por serie se incluyen en el JSON: el heap final observado varió entre46,3 y90,1 MB; no se fuerza GC ni se interpreta una medición final aislada como fuga o cuota estable. Se usó el mismo host y la misma configuración con una variante activa; no se controlaron cuotas del sistema ni se midió energía de dispositivos físicos.

Descomposición observada: en online normal, mediana de espera del coordinador 81,8→20,8ms; transacción 27,5→17,2ms; Registrar→admisión 388,0→289,5ms; COMMIT→campo 12,9→9,8ms. En offline, transacción 22,0→22,2ms y espera 0 ms en ambas. Estas son medianas de distribuciones distintas: **no se suman ni se atribuye por su resta un porcentaje causal** de toda la mejora. El cambio probado es prioridad+cesión cooperativa en conjunto; no se midió aisladamente cada parte. Las transacciones conservan las mismas consultas: una duración menor bajo carga no acredita por sí sola una optimización SQL.

Persisten secciones críticas activas y barreras. En la peor captura candidata de reconexión (1416,4ms), la traza registra 600,4ms antes de invocar persistencia, 777,4ms de espera del guardado, 20,7ms de transacción y una reconciliación secundaria de RECORDS de 726,3ms dentro del intervalo observado. En la peor consecutiva (1494,5ms) hubo siete snapshots, uno de 497,9ms. No se atribuye todo a la red ni se promete que la prioridad pueda interrumpirlos. El máximo consecutivo sube 11,9%, el de sync 7,1% y el de reconexión 94,3%; la mediana de reconexión empeora 4,6%. Son límites reales pendientes de estudiar antes de publicar, no resultados descartados por ser desfavorables.

## Validación de garantías

- **275 pruebas dirigidas aprobadas**, cero fallos/omitidas: singleton, planificador, SQLite real de prioridad/atomicidad/rollback, STATE_UPDATE runtime, S01–S03, snapshots selectivos, recuperación CREATE/UPDATE, revisión y aislamiento de sesiones. **39 adicionales** de foco, entrega y comandos de edición aprobadas, más un control nuevo de adopción del coordinador anterior:315 pruebas únicas aprobadas en total. No se repitieron miles de pruebas ni se presenta esta cobertura como suite exhaustiva.
-100/100 intenciones de Attendance contrastadas individualmente entre clave original, fila local, ID remoto, estado, versión, valores, recibo Core y PostgreSQL; outbox drenado y PRAGMA integrity_check correcto. Se comprobó también el historial completo del día y los pendientes adicionales, no sólo el número final de filas.
- Una experiencia genérica **RECORDS** en OPFS real conservó CREATE al cerrar por completo y reabrir Chromium offline. Se perdió su HTTP después del commit y se recuperó la misma clave con un único registro/recibo. Una edición local contra versión remota modificada quedó en conflicto, conservando la intención local y el recibo original sin sobrescribir el valor remoto. La modificación remota de ese control fue una escritura sintética directa en PostgreSQL, no una validación de permisos de un segundo dispositivo.
- Typecheck aprobado; lint0 errores y25 avisos preexistentes; build productivo Client y SW generados; Core sin cambios construido conwebpack; diff-check de archivos existentes y nuevos. Dos errores de lint del nuevo arnés (Buffer sin import) se corrigieron, sin suprimir reglas. Las fuentes productivas no importan instrumentación.
- El arnés funcional tuvo dos carreras de inicialización: acceso a sesión UI antes de restaurarla y acceso a SQLite inmediatamente después de reabrir. Se conservaron los fallos, se esperó la disponibilidad real y se reanudó la intención existente sin crear ni descartar otra. La comprobación final pasó. No se repitió el banco de rendimiento por esos fallos.

El defecto preexistente S07 de intenciones independientes iguales sigue fuera de alcance: este lote no lo corrige ni transforma la convergencia STATE en FACT. Las 100 capturas verificadas son intenciones distintas sobre sujetos distintos; no se generaliza ese resultado al escenario conocido de dos declaraciones iguales.

La planificación garantiza progreso de trabajo secundario **admitido y finito**, no conectividad, autorización o ausencia de fallos externos. Nunca certifica sincronización sin el recibo válido. Los conflictos no se convierten en reintento infinito ni se resuelven por prioridad.

## Respuestas operacionales y límites

**¿Registrar localmente sin esperar al servidor?** Sí para CREATE y rutas ya respaldadas por la outbox/preparación vigente: se libera después de su COMMIT durable, sin esperar ACK. Era una garantía V3 y permanece. No se extiende esa afirmación a cualquier edición directa heredada sin comando durable ni a datos sin preparación/autorización suficiente.

**¿Mientras sincroniza?** Sí, comprobado con los pendientes y en el motor genérico. La captura puede adelantar secundarios aún no iniciados; espera una transacción activa o una barrera causal anterior cuando corresponde.

**¿Qué sigue requiriendo internet?** Validar selección/política vigente, autorización y conteos remotos cuando las reglas lo requieren; confirmar operaciones y resolver concurrencia con Core. La previsualización local no acredita que otro dispositivo no haya registrado algo. WITH_WARNING y las ediciones con base remota conservan sus reglas. No se sustituyen estas comprobaciones por TTL ni por asumir que el catálogo preparado es autoridad remota.

**¿Por qué online aún difiere de offline?** Lecturas locales preventivas anteriores al guardado, snapshots/catálogos/historial, ACK, renderizados y tráfico remoto desencadenan trabajo adicional concurrente. Por ejemplo, el guardado online ONE_PER_DAY consulta pendientes del sujeto antes de persistir. Este lote no elimina esa defensa ni optimiza su lector completo; hacerlo exige otra prueba de equivalencia. La cola reduce espera admisible, no elimina el coste de trabajo activo ni todas las barreras.

**¿Puede postergarse indefinidamente sync?** No por capturas continuas bajo esta política: límite de tres adelantamientos y FIFO secundario. Los 20 pendientes progresaron en las cuatro series con backlog. Red/permisos/errores pueden mantener trabajo pendiente; eso se informa y conserva, no se convierte en una falsa confirmación.

**¿S01–S03?** Conservados en el diseño y en las pruebas dirigidas de replay, atomicidad, versiones, pérdida de respuesta, reconciliación completa y aislamiento. Core es el mismo publicado; no hay cambios de contrato ni almacenamiento que necesiten migración. Falta la validación exhaustiva previa a publicación; no se afirma una demostración universal de todos los intercalados.

**¿Transversal?** Sí: el punto de integración es el singleton usado por RECORDS y STATE_UPDATE, no la UI de Attendance. La verificación genérica adicional es RECORDS. No hay motor/cola offline alternativa, funcionalidad de negocio nueva ni cambios visuales.

**¿S07 intacto?** Sí: fuentes 1745/1745 y manifiesto del congelado verificados antes y después. Ni sus ramas, worktrees ni respaldos se modifican. S07 sigue fuera de este candidato. Como hipótesis, podría beneficiarse de menos espera en tareas que use del mismo singleton; no se integró ni midió aquí, y no se presume que esto resuelva su coste de representación, recibos o regresión.

## Qué falta y cómo conservarlo

Esta iteración termina con mejora concreta y resultados mixtos, sin GO de publicación. Antes de publicar: suites exhaustivas de la nueva fuente, matriz real N/N-1 y rollback, actualización/downgrade PWA con pendientes, validación prolongada/focalizada de reconexión y sus máximos, carga operativa adicional y revisión de recursos/dispositivos objetivo. Sólo entonces decidir si ampliar el lector previo o reducir secciones críticas; no se implementó eso especulativamente en este lote. Las metas aspiracionales siguen pendientes. No se inicia otra ronda automáticamente.

Base Client main/origin/HEAD `a5f2c97dc27786de67955e603967cc694bbd9669`; Core `4fa0fa578e2844e2988a4ea471d9891991e5279e`, ambos 0/0 tras fetch. Railway fue leído únicamente para verificar los deployments SUCCESS de esas bases; no se cambiaron servicios. Candidato en `perf/local-first-shared-engine-20261221`, worktree aislado; Core baseline también aislado y sin diff. Trabajos previos preservados. No se hicieron commits ni se preparó nada en el índice.

Scripts reutilizables: [banco y procedimiento](../scripts/diagnostics/local-first-benchmark/README.md). Cambios productivos: `local-db.ts`, `sqlite-work-queue.ts`; pruebas permanentes del planificador/SQLite. Documentación actualizada: AGENTS.md, CLIENT_ARCHITECTURE.md, STATE_UPDATE.md, STATUS.md y este informe. Respaldo privado reproducible con hashes: `/home/dannysilver/.codex/backups/opco-local-first-20261221-final/`; incluye fuentes, diferencias y evidencia seleccionada sin secretos, perfiles, DB, logs ni builds. La base PostgreSQL de laboratorio queda preservada y los procesos propios se detienen al terminar. El respaldo de código no es un respaldo productivo de PostgreSQL.
