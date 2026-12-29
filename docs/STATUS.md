## R5-RC — preparación local 29-12-2026, sin publicación

R5 obtuvo GO técnico y cierre de Attendance. Los NO-GO de iteraciones anteriores conservados abajo son históricos y están supersedidos dentro del alcance validado. Funcionalidad congelada; versión propuesta2026.12.29.1. [Alcance, actualización, retorno y pauta](R5_RELEASE_20261229.md). La preparación y decisión definitiva se acreditan en su manifiesto/reporte externo; no implican publicación autorizada.

## A1+B1+C1 — cierre parcial / NO-GO integrado — 29-12-2026

A1 corregido y R1 recuperable/verificado. B1 y C1 preservados; falta separar `refreshLocalDayState` de la generación de búsqueda. Prueba RED SQLite nueva y fallo UI offline antes de reconectar: antecedentes no se publican aunque las capturas sean durables. Última suite anterior a esa RED3396/0/100; no presentarla como aprobación final. Primeras pasadas/métricas preservadas, sin ocultar el fallo. No publicar ni continuar optimizando. [Cierre, bloqueo exacto y puntos de recuperación](LOCAL_FIRST_FOUNDATIONS_20261229.md). El reloj saltó04:39→11:32UTC; se detuvo la implementación por límite absoluto. Core/versionado/políticas/producción intactos.

> Revisión final28-12-2026: NO-GO/P1. SQLite real reproduce que el lector acotado devuelve un recibo físico más antiguo mientras LBO/lector completo devuelve la copia sincronizada reciente. Preparación de liberación detenida, sin corrección funcional ni versionado. Prueba RED preservada.

> Ajuste secundario28-12-2026: GO técnico acotado, sin publicación. Consolidación transaccional del snapshot grande,90 capturas comparativas y3378 casos únicos validados tras revalidar la expectativa afectada. Ciclo completo y captura de historial mejoran conjuntamente; estrés600 aún tiene esperas perceptibles. Ambos candidatos anteriores conservados. Ver [cierre](ATTENDANCE_LOCAL_FIRST_SECONDARY_20261228.md).

> Corrección dirigida posterior: NO-GO. Lectura por persona transaccional validada, mejora selección con600 registros y captura con20 pendientes, pero desplaza espera a Registrar en historial600. Candidato original conservado; ver [comparación y bloqueo exacto](ATTENDANCE_LOCAL_FIRST_REGRESSIONS_20261228.md). Sin publicación.

> Cierre local-first 28-12-2026: NO-GO de publicación del candidato aislado por regresión medida de selección con historial600 y espera con pendientes. Sin cambios productivos. Ver [resultados](ATTENDANCE_LOCAL_FIRST_20261228.md).

## Corrección local-first Attendance — 28-12-2026 — candidato local sin publicación

Bases funcionales LBO1.0 verificadas: Client9157839/Coreb94ff9e; main posteriores sólo documentales. Interacción preparada sin GET crítico, lecturas compartidas acotadas con frescura/overlays preservados, prioridades de lecturas revisadas y reutilización de preparación vigente. No se altera Core, protocolo, FACT/STATE, claves o configuración productiva. Validaciones y comparación en [ATTENDANCE_LOCAL_FIRST_20261228.md](ATTENDANCE_LOCAL_FIRST_20261228.md). Los resultados de laboratorio no autorizan publicar.

## Publicación controlada A01.1 + S07 — 25-12-2026

FACT permanece desactivado. [Alcance, actualización, compatibilidad y rollback](PUBLICATION_A011_S07_20261225.md). Identidad y resultados efectivos se registran en el informe de cierre externo.

## A01.1 + S07 — corrección de reevaluación SQLite

GO técnico del candidato corregido con FACT desactivado:190 pruebas dirigidas, typecheck, lint, build y diff-check aprobados. Se conecta la transición SQLite ocupado→disponible con A01, sin cambios en Core, esquema, protocolo ni garantías de sincronización. Prueba RED anterior preservada; GREEN sin control DOM ni intervención manual. FACT desactivado y D01 excluido. [Informe de implementación y validación](A011_SQLITE_IDLE_20261225.md). Los cierres NO-GO/C anteriores se conservan como historia.

## A01 + S07 — candidato conjunto sin publicación

Cierre C: integración preservada, sin GO; activación automática de retorno no completó30s bajo503 sintético y requiere explicación. A/B/C/D y retorno por reapertura aprobaron. FACT desactivado y D01 excluido. [Contrato y alcance](A01_S07_20261223.md). La conclusión y las transiciones reales se conservan en el respaldo final de esta ejecución; no presumir GO a partir de esta nota.

## Etapa 4 S07.1 — integración sobre V2.1, sin publicación

Integración completa para S07.2; bases Client e7804aa / Core4fa0fa5 publicadas intactas.406 pruebas Client y32 Core dirigidas, tipos y diff-check aprobados; Chromium/OPFS dos perfiles. No GO de publicación ni comparación de latencia. [Informe y límites](S071_INTEGRATION_20261222.md). Los apartados siguientes son históricos.

## Local-first V2.1 — admisión corregida / sin GO de publicación — 22-12-2026

Relevo serial inmediato de identidades nuevas después de pases saludables, recuperación progresiva conservada, Retry-After explícito y fixture SQLite corregido sin ampliar timeouts. RED/GREEN y barreras reales: esperas de5/15/30/60s pasan a~0,5s; mecanismo también reproducido en fuente publicada. Suite3313/0/100;5 lifecycle reparados. Rendimiento: mejores medianas, máximo online y captura15 desfavorables; no certificar colas sin evaluación focalizada. No GO de publicación ni otra etapa automática. Core/V2/V1/S07 intactos, sin commit/push/merge/despliegue. [Informe y diez respuestas](LOCAL_FIRST_V21_20261222.md).

## Local-first V2 — 21-12-2026 — iteración acotada / sin GO de publicación

Continúa desde V1 íntegro en worktree independiente; V1/S07 congelados, Core sin cambios. Preparación inmutable fuera del coordinador y lecturas locales por lote de la misma transacción eliminan N+1 de reconciliación.50 capturas V2,224 pruebas dirigidas y checks aprobados. Mejoran medianas normal/consecutiva y máximos; sync mediana empeora y reconexión casi igual. No se alcanzan metas150/200ms. [Informe, paralelismo, límites y comparación V1/V2](LOCAL_FIRST_V2_20261221.md). Sin GO ni publicación; no se ejecutaron suites masivas ni se inicia V3. Los apartados siguientes preservan historia.

## Motor Local-first compartido — 21-12-2026 — iteración acotada / sin GO de publicación

Desde Client a5f2c97 y Core 4fa0fa5 publicados, worktrees independientes y S07 completamente congelado. Prioridad no preemptiva con barreras causales, equidad y cesión cooperativa en el singleton.100 capturas OPFS en banco500personas/150retiros/30días: mediana online589,6→358,2ms, resultados mixtos y reconexión peor.315 pruebas dirigidas únicas aprobadas, typecheck/lint/build comprobados; no suites completas ni despliegue. [Informe, límites y muestras](LOCAL_FIRST_SHARED_ENGINE_20261221.md). No integrar S07 ni declarar GO con este banco. Los apartados siguientes conservan historia.

## Etapa 3 S07 — validación local final / NO-GO

Bases publicadas preservadas: Client `a5f2c97dc27786de67955e603967cc694bbd9669`, Core `4fa0fa578e2844e2988a4ea471d9891991e5279e`. Implementación genérica STATE/FACT, recibos propios, conflictos durables y resolución explícita en infraestructura compartida. Core 1637 y Client 3301 aprobadas; 178 integraciones PostgreSQL pertinentes y 74 opt-in Client aparte; Chromium/OPFS y barreras reales verificadas. **No cerrado para publicación: regresión online equivalente frente a V3.** Sin commit/push/merge/despliegue ni cambios productivos. [Informe, trece respuestas y bloqueo](S07_VALIDATION_20261221.md), [arquitectura](S07_INDEPENDENT_OPERATIONS.md). Las secciones siguientes conservan historia.

## R1/V3 — validación cerrada, sin publicación

GO TÉCNICO para solicitar autorización de publicación controlada. Base Client `6de201a6e0ccb5d31c82eb2d25561be573e88531`; Core protegido `4fa0fa578e2844e2988a4ea471d9891991e5279e` sin cambios. Fuente en `perf/continuous-capture-r1-v3-20261220`, V2 intacta. Suite 3288/0/100, 74 opt-in pertinentes, A/B 320/320 con 5000 ms, typecheck/lint/build y comprobaciones finales documentadas. 1380 capturas de rendimiento con integridad contrastada; 660 V3. Las metas de latencia son parciales: normal mediana/p95 239.4/511.5 ms, consecutivas p95 1602.0 ms. Los fallos de búsqueda de las líneas base y las incidencias del instrumento están preservados. No S04–S07, protocolo/esquema/outbox ni Core nuevos; sin commit/push/merge/despliegue. [Informe y doce respuestas](CONTINUOUS_CAPTURE_R1_V3_20261220.md), [métricas](CONTINUOUS_CAPTURE_R1_V3_METRICAS_20261220.md). Etapa 1 continúa publicada; los apartados siguientes son historia.

## Etapa 2 R1 — 20-12-2026 — GO técnico, sin publicación

Client candidato sin commit en `perf/sync-concurrency-r1-20261220`, base publicada `6de201a6e0ccb5d31c82eb2d25561be573e88531`; Core `4fa0fa578e2844e2988a4ea471d9891991e5279e` sin cambios. R1 original recuperado y V2 acotada, sin R2/S04–S07 ni cambios de protocolo/esquema/UI. Gates originales de 5000 ms intactos: V2 30+100 por caso concurrente sin timeouts; OPFS 360/360, capturas online/offline, historial grande, viewport, conflicto V0/V2 y rollback PWA verificados. Suite 3263 aprobadas/100 opt-in omitidas, más 74 opt-in pertinentes aprobadas; typecheck/lint/build/diff-check OK. ACK/consulta conservan diferencias negativas explícitas; no se promete mejora universal. Fetch final: bases vigentes y main/origin 0/0 en ambos. [Informe, respuestas y límites](SYNC_CONCURRENCY_R1_20261220.md), [agregados](validation/SYNC_CONCURRENCY_R1_20261220.json). Sin commit/push/merge/despliegue ni cambios productivos. Los apartados siguientes preservan historia previa, no el estado publicado actual de etapa 1.

## Etapa 1 S01–S03 — cierre definitivo — 19-12-2026

**GO técnico acotado / NO-GO operacional.** S01/S02/S03 cerrados y validados; candidato sin R1/R2, suites idénticas reutilizadas, comparación focalizada frente a producción y build normal comprobados. S07 ALTA pendiente exige decisión explícita; faltan respaldo fresco/restore PG18 aislado autorizado y preflight público. Fuentes y evidencia preservadas fuera del producto, sin commit ni despliegue. [Informe definitivo](STAGE1_RELEASE_20261219.md), [procedimiento](STAGE1_OPERATIONS_20261219.md), [S07](SYNC_FINDINGS.md). Los apartados siguientes conservan historia de variantes anteriores; no describen el candidato definitivo.

## Concurrencia S01–S03 — 19-12-2026 — validación terminada / cierre pendiente / NO-GO

Lote independiente R1 adaptado: evita materializar historial ajeno a cada upsert; no R2 ni cambios de protocolo/schema/outbox. Python mejora63% bajo carga, pero A original conserva1/30 timeouts al límite5000ms. OPFS120 casos completos; A aislado no mejora en total. Comparación real de captura30+30: mediana155→147ms, p95233→257ms; se informa la cola, no se afirma mejora uniforme.320 efectos de creación verificados tras reapertura offline;120 retiros contrastados individualmente con recibos/IDs/versiones/valores; conflicto de dos perfiles conservado. Fixture STATE_UPDATE corregida sin relajar verificadores. Client3252 aprobadas/100 opt-in omitidas, typecheck/lint/build/diff-check OK; bundle sin hooks de diagnóstico. Core sin cambios de fuente, diff-check OK. Fetch final y main/origin0/0 en ambos. Respaldo productivo diferido; sin commit/push/merge/despliegue. [Informe, fallos conservados y bloqueos](SYNC_CONCURRENCY_20261219.md); [evidencia agregada](validation/SYNC_CONCURRENCY_20261219.json).

## Revalidación del cierre — 19-12-2026 — candidatos idénticos; NO-GO vigente

Fetch y hashes confirmados sin cambios de fuente; Core de retorno protegido recuperado y build webpack nuevamente aprobado. Lectura Railway confirma el mismo backup del 12/12, sin schedules. Se retiene la evidencia anterior sin fingir nuevas ejecuciones de suites. Persisten carga y backup fresco/restauración aislada. [Revalidación actual](SYNC_CRITICAL_RECHECK_20261219.md); [cierre completo](SYNC_CRITICAL_CLOSURE_20261219.md).

## Cierre S01–S03 — 19-12-2026 — funcional/OPFS aprobado; NO-GO inmediato

Suites completas Core 1636 / Client 3240; opt-in PostgreSQL 298 / Client 94 aprobadas. Chromium/Playwright con OPFS real, compatibilidad bidireccional y retorno Core protegido probados. Permanecen estrés concurrente al timeout original y respaldo productivo fresco/restauración aislada. Sólo cambios de pruebas/build/documentación en este cierre; sin publicación ni optimizaciones separadas. [Informe definitivo y procedimiento](SYNC_CRITICAL_CLOSURE_20261219.md); [evidencia por caso](validation/S01_S03_CLOSURE_20261219.json).

## Cross-version compatibility — 19-12-2026 — validated locally; rollback limits remain

Continues on the rebuilt S01–S03 branches. Capability negotiation and identity-only
legacy CREATE ACK preserve later edits as explicit conflicts. No S04–S06 or separate
performance optimizations. [Architecture and rollback](VERSION_COMPATIBILITY.md); [actual validation and matrix](VERSION_COMPATIBILITY_VALIDATION_20261219.md).
No commit, push, merge or deployment.

## Reconstrucción S01–S03 sobre main verificado — 19-12-2026 — validación local cerrada / NO-GO publicación inmediata

main local normalizado con origen, respaldos completos verificados y regla permanente en AGENTS.md. Candidato aislado sobre Core748798f / Client2c6971a; conserva PANEL export, catálogo Attendance y creationCommand. [Reconstrucción, preservación y resultados](SYNC_CRITICAL_REBUILT_20261218.md). Sin commit/push/merge remoto/despliegue. Los resultados de la base antigua no se transfieren como validación de este árbol.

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

## Attendance P2: recibo individual — candidato local 2026-12-15

Reproducido: A confirmada en SQLite no liberaba el formulario mientras B esperaba
HTTP. Invalidación post-commit por el canal existente y retirada explícita del
observador, sin cancelar envíos. Alcance y límites en
[ATTENDANCE_LOCAL_READ.md](ATTENDANCE_LOCAL_READ.md). Sin publicación ni KPI.

## Attendance: actualización no bloqueante — candidato local 2026-12-15

Parche revisado sobre `9bd029db33fb7ff7a245580ab5ac6d045f415104`.
Catálogo separado del snapshot; ACK directo y resolución durable liberan el
formulario antes de las recargas/diagnósticos. Conserva guardas de sesión y ticket
de carga. Contrato y límites: [ATTENDANCE_LOCAL_READ.md](ATTENDANCE_LOCAL_READ.md).
Sin cambios de Core ni publicación. Los handoffs anteriores siguen como historia.

## Revisión de catálogo — correcciones locales en validación — 2026-12-13

Época al retirar/reincorporar fuentes y propiedad por ejecución de known; migración de metadatos sin poda. Resultados nuevos en runs/catalog-review-fixes-20261213, pendientes de controles del build nuevo. No KPI ni publicación. El estado anterior se conserva como histórico.

## Catálogo incremental Attendance — trabajo local nuevo, sin publicar — 2026-12-13

Contrato y límites en [ATTENDANCE_CATALOG_DELTA.md](ATTENDANCE_CATALOG_DELTA.md). Validación en curso; KPI bloqueado hasta controles de identidad/Chromium/OPFS. No representa recuperación de los artefactos perdidos.

## Sesión offline: consistencia de credenciales y ámbito — local 2026-12-08

Base publicada comprobada: 50d0b147 /2026.12.08.1. La escritura de una credencial
incompatible invalida primero su propietario offline; las restauraciones contrastan
JWT/usuario/aplicación/owner/contexto. Refresh no reproduce comandos con una cookie
de otra cuenta. Logout conserva snapshots por propietario y outbox. Sin cifrado
aparente, migración, cambio de Core, cola o motor nuevo. Contrato y límites:
[OFFLINE_SESSION_PROTECTION.md](OFFLINE_SESSION_PROTECTION.md). Candidato aislado,
sin staging, commit ni publicación; resultados externos incluyen intentos fallidos.

## RECORDS: identidad de respuesta al resolver — local 2026-12-06

Quinto lote aislado sobre `a4a6e867`. La resolución con versión remota exige que
el ID del GET coincida con el serverId seleccionado antes de copiar datos o borrar
UPDATE. ID distinto/ausente/vacío/null produce error local y conserva fila/outbox;
la guarda transaccional previa sigue rechazando una identidad local obsoleta.
Sin cambios en lifecycle, consultas auxiliares, motor o esquema. Regresiones y
límites: [RECORDS_REMOTE_RESOLUTION.md](RECORDS_REMOTE_RESOLUTION.md).
Sin staging, commit, publicación o producción; cuatro candidatos previos intactos.

## RECORDS: resolución remota y continuación lifecycle — local 2026-12-06

Lote separado sobre el contenido P2/P3 `f8e693ad`. Resolver con la versión remota
reutiliza la guarda transaccional del descarte: selección vigente de fila/UPDATE y
una sola operación vinculada; combinaciones múltiples o selecciones obsoletas se
conservan y rechazan. Sin cambio de motor/lifecycle. Una prueba nueva conecta el
lifecycle y sincronizador reales con SQLite archivo y transporte/React simulados:
startup confirma C/reconcilia A y el timer existente de 5s confirma B sin llamada
manual al motor; offline, background, logout o contrato inactivo conservan B.
Contrato, límites y reversión: [RECORDS_REMOTE_RESOLUTION.md](RECORDS_REMOTE_RESOLUTION.md).
Sin publicación, nueva versión, esquema ni PostgreSQL repetido. Originales intactos.

## Outbox P2/P3 — lote aislado local — 2026-12-06

Base de contenido `3d994e497a05b91ff54b7555ed51d2dfe6e46436`, sin integrar los
candidatos previos. Descarte failed exige una única operación vinculada dentro
de la transacción; combinaciones múltiples se conservan y rechazan explícitamente.
P3 acredita el orden exitoso UPDATE de la otra representación → replay CREATE A
→ UPDATE B con Core/PostgreSQL locales y autenticación JWT real de identidad
sintética, sin error de red inducido ni intervención manual. Sin OPFS/navegador.
Alcance, auditoría de productores y límites: [RECORDS_OUTBOX_MULTIPLE.md](RECORDS_OUTBOX_MULTIPLE.md).
Sin publicación. No reclasifica el fallo ni los timeouts históricos.

## RECORDS: guardas de ACK y descarte — lote local separado, 2026-12-06

Base de contenido CREATE 70e4eb2a, preservada en su checkout original. El ACK
protege otras filas locales con trabajo pendiente; el descarte revalida su selección
dentro de la transacción. Se añade el ensayo de edición detrás del COMMIT del ACK.
Política de colisión, evidencia y límites: [RECORDS_OUTBOX_GUARDS.md](RECORDS_OUTBOX_GUARDS.md).
Sin staging, commit, publicación, cambio de esquema ni acceso productivo.

## CREATE incierto con edición posterior — local, 2026-12-06

Sobre 659b0e8b, el claim existente congela cuerpo/clave CREATE antes de la red en el
JSON de la outbox. Ediciones B/C conservan A; su ACK promociona la última intención
mediante CREATE→UPDATE y la transacción existente. La edición/reintento releen su
estado dentro del fence; errores y ACK antiguos respetan ámbito/clave. Sin nuevo
motor, cola, schema, Core ni publicación. Contrato, compatibilidad histórica,
rollback y límites: [RECORDS_CREATE_RECOVERY.md](RECORDS_CREATE_RECOVERY.md).
El lote documental de auditoría anterior se conserva separado, sin incorporarlo.

## Revisión de cantidad sustituida — candidato local 2026-12-04

La resolución explícita de un rechazo confirmado conserva la intención original y
prepara un único sustituto con identidad nueva en la transacción/outbox existentes.
Un resultado incierto exige reconciliar el envío original. Cancelar no escribe;
las guardas de ámbito, sesión, metadata y conexión retiran respuestas obsoletas.
Contrato, trazabilidad, pruebas y contingencia: [INTEGER_REPLACEMENT_RESOLUTION.md](INTEGER_REPLACEMENT_RESOLUTION.md).
Sin migración, namespace nuevo, motor, publicación ni cambios productivos.

## Cabecera — jerarquía adaptable — local, 2026-12-03

Sobre 133cfd89 /2026.12.03.1. Móvil separa menú/conexión de título configurado y
contrato; desktop/tablet usa el ancho en una distribución compacta. Título y
contrato envuelven sin límites de líneas. Volver conserva su condición y handler,
junto al título. Una sola estructura de controles, con espacio de estado reservado;
elimina sólo encabezados de experiencia repetidos en subpantallas mediante el
ExperienceHeading existente. No cambia el Stack, navegación, permisos ni conexión.
Sin consultas, observadores o temporizadores nuevos. Sin commit/push/deploy.

## Navegación — jerarquía visual de categorías — local, 2026-12-02

Sobre c92f0115 /2026.12.02.2. El componente de experiencias asignadas compartido
por menú lateral y móvil distingue encabezados no interactivos mediante mayúsculas
de estilo, tipografía pequeña semibold y mayor espacio superior; sus ítems usan
sangría uniforme. Inicio conserva su posición independiente. Colores activos,
grupos, orden, rutas, permisos y política online no cambian. Paleta clara/oscura,
nombres completos y áreas táctiles existentes conservados. Sin nuevas consultas,
observadores ni instancias del contenido. Sin commit/push/deploy.

## PANEL — textos compactos y ayudas contextuales — local, 2026-12-02

Base c2019d02 /2026.12.02.1. Consulta/Fecha sin sufijo visual obligatorio en filtros
DATE (required y validación conservados), origen y límites en ayudas por foco/toque,
feedback activo sin enumeración de módulos ya cargados. Cargando…/Actualizando…;
configuración y cálculos intactos. Contrato en [PANEL_COPY.md](PANEL_COPY.md).
El título histórico corto se propone por separado, sin aplicar configuración.
Sin commit/push/deploy ni cambios productivos; pendientes históricos preservados.

## PANEL — feedback de lectura en el cuerpo — local, sin publicar — 2026-12-02

Base ea8ecd7c /2026.12.01.3. Proyección por dataset de los estados de consulta
existentes fuera de la grilla: carga inicial circular, actualización compatible,
vacío confirmado y fallo/selección requerida visibles. Conserva filtros y reserva
el área configurada de resultados. Sólo retiene datos de la misma consulta, ámbito,
generación autenticada y conexión continua; reconectar exige otra respuesta válida.
No cambia transporte, revisión, recuperación, política offline, métricas ni corte
del informe. Sin nueva cola, timer, preparación, consultas u observadores Web.
Contrato y límites en [PANEL_BODY_FEEDBACK.md](PANEL_BODY_FEEDBACK.md).
Sin commit/push/deploy, cambios productivos ni cierre de incidentes históricos.

## PANEL — distribución compacta de filtros e informe — local, 2026-12-01

Sobre a64d98b2 /2026.12.01.2. Filas flexibles compartidas, modo y fechas compactos,
texto que puede crecer y acciones existentes en línea cuando caben. Los controles
se reubican completos sin árboles por breakpoint, observadores o consultas nuevos.
Valores, etiquetas, validaciones, handlers e identidad/corte del informe se conservan.
Contrato de presentación: [PANEL_EXPORT.md](PANEL_EXPORT.md). Sólo candidato local;
sin commit/push/deploy, cambios productivos o cierre de pendientes históricos.

## Attendance — búsqueda en Registros del día — local, sin publicar — 2026-12-01

Sobre fbbfb770 / 2026.12.01.1, filtro local independiente del ingreso. Reutiliza
el conjunto diario existente, sus páginas verificadas y presentación compatible.
Identificación con comparación configurada, texto sin mayúsculas/tildes, grupos
completos por persona y conteos separados; cobertura parcial y presentación ausente
se explican sin certificar ausencia remota. Cambiar fecha/ámbito/generación retira
la consulta. Sin nuevos GET, preparación, observadores, persistencia o comandos.
Contrato y rollback: [ATTENDANCE_DAY_SEARCH.md](ATTENDANCE_DAY_SEARCH.md).
Validación: 104 dirigidas aprobadas; Chromium/OPFS con Core/auth/PostgreSQL locales
reales, 137 registros y 35 coincidencias de una persona, cero escrituras desde UI.
Reapertura offline, cobertura parcial simulada, toque/Tab/Enter y capturas claro/oscuro.
La única suite general registra 2974 aprobadas, 2 vencidas y 100 opt-in omitidas.
El par dirigido limpio pasa 2/2 en base y candidato; no explica los vencimientos ni
cierra incidentes históricos. Logs fallidos y comparación inicial con carga concurrente
se conservan en el backup de este lote. Los únicos cambios de código posteriores a
la suite son imports sin uso/duplicados y la precisión del texto de datos parciales,
acreditados por identidad AST, pruebas dirigidas y build final; no se repite la suite.
El usuario aclaró el supuesto bloqueo manual: faltaba seleccionar Lote; no se
continúa como regresión. Se conservan Attendance compacto, semáforo, PANEL, índices
y candidatos. Sin commit/push/deploy ni cambios productivos. Los pendientes históricos,
C-14, Safari/native, comprobación física y descargas aplazadas siguen separados.

## Cierre consolidado y C-14 — composición local para revisión — 2026-12-01

Sobre dc4ce02e /2026.11.30.4 se componen exclusivamente b9e4cbdc (6/8) y
683d7f0d (2/2), conservados intactos. Se retiran dos conteos puros sin uso en
PanelRenderer (lint23→21 avisos, cero errores). Por separado, los fixtures
current-batch/prewarm rechazan RPC pendientes al close, preservan el error del
worker, rechazan trabajo posterior y esperan stdio close. Contrato/regresión en
[SQLITE_TEST_FIXTURE_TERMINATION.md](SQLITE_TEST_FIXTURE_TERMINATION.md).

C-14 acredita el recorrido Web de una conexión OPFS por perfil/origen: B queda
bloqueada, Reintentar no altera el borrador de A y el cierre voluntario del
propietario permite recuperar la misma base, con cuatro comandos/filas idénticos.
Cerrar sólo SQL no libera el pool del worker. La recuperación puede volver a
Inicio; navegación asignada monta Attendance offline. No hay parche de runtime
C-14 ni soporte de dos formularios simultáneos. Alcance/controles fallidos/límites:
[OPFS_INITIAL_RECOVERY_C14.md](OPFS_INITIAL_RECOVERY_C14.md).

Attendance compacto, recuperación PANEL, apertura, permisos, sincronización,
namespace y formato10 permanecen intactos. No se atribuyen los vencimientos
históricos al ajuste del arnés; conservan causa indeterminada y resultados fallidos.
El defecto de revisión PANEL está publicado, pero su incidente original mantiene
investigación agotada y causa indeterminada. Retorno a Inicio, comprobación física,
Safari/native y descargas productivas Excel/PDF aplazadas siguen delimitados.

Versión propuesta2026.12.01.1, asignada una sola vez para este contenido; aún sin
commit ni publicación. Inventario, comparación documental, evidencias reutilizadas
y rollback a dc4ce02e están en el backup externo de composición. No se repiten
suites generales ni escenarios acreditados. Sin commit/push/deploy, Core,
configuración, datos productivos o almacenamiento de usuarios. Índices habituales,
candidatos previos y cambios ajenos se conservan.

## PANEL — bounded revision recovery — local, unpublished — 2026-11-30

On published f618ad83 (Attendance compact 2026.11.30.3), a proven REVISION_REMOTE_CHANGED gets one fresh versioned negotiation
inside the existing consultation generation and readId. Rejected data is never
persisted; stale session/query/connectivity results retire. Exhaustion retains the
safe technical cause and a useful message. No preparation/timer/engine, formulas,
configuration, export, Attendance or storage changes. Historical incident remains
unconfirmed. Contract: [PANEL_REVISION_RECOVERY.md](PANEL_REVISION_RECOVERY.md).
Release proposal 2026.11.30.4; preserve the published compact Attendance source.
No commit, push, deploy or productive mutations; the original incident and timeout remain open.

## Attendance — compactar Registros del día — local, sin publicar — 2026-11-30

Sobre cb69c45c: nombre configurado y cantidad real en línea, acción Editar discreta
para un registro confirmado y chevrón para consultar grupos; sin botón grande.
Se conservan los detalles configurados, captura, observación explícita y estados,
las claves/guardas canónicas y los handlers por ID. Sin nuevas lecturas por fila,
sincronización, permisos ni almacenamiento. Versión local propuesta 2026.11.30.3;
el vencimiento original conserva causa abierta. Alcance y rollback en
[ATTENDANCE_COMPACT_DAY_LIST.md](ATTENDANCE_COMPACT_DAY_LIST.md).
PANEL_READ_FAILED y cambios ajenos separados; sin commit/push/deploy.

## Attendance — presentación y avisos de lectura — local, sin publicar — 2026-11-30

Base Client 31973e74. La lista conserva la comparación canónica, pero lee el snapshot
original de metadata: no reordena descriptores vinculados a su fingerprint. Reutiliza
la hidratación por lote y las guardas de ámbito/generación. El identificador permanece
cuando no hay presentación compatible; la explicación técnica pasa a Diagnóstico,
sin repetirse por persona ni certificar cobertura/ACK. El aviso distingue carga
inicial de actualización y sigue la consulta/ámbito vigentes. Icono y texto semibold
usando verde/ámbar/rojo/neutro; altura fija, sin nuevos observadores o solicitudes.
PANEL conserva causa segura y HTTP por readId mediante el callback existente.
Sin cambios de comandos, sincronización, persistencia, configuración o registros.
El fallo histórico de Control histórico por lote no se atribuye a revisión, red o
almacenamiento sin evidencia. Contrato en
[ATTENDANCE_PERSON_PRESENTATION.md](ATTENDANCE_PERSON_PRESENTATION.md).

## Superficies continuas — etapa 2 — local, sin publicar — 2026-11-30

Sobre el candidato local de etapa 1 f9b44bb8: Attendance con superficies continuas,
formulario/registros en paralelo sólo cuando caben y desplegable móvil sin desmontar
su contenido. Acción en flujo, fecha de consulta separada del día de registro y
presentación DATE en español. Se conservan handlers, confirmaciones condicionales,
calendario, captura, guardas de ámbito y comparación canónica. Sin nuevas lecturas,
observadores, sincronización o persistencia. Contrato y límites en
[CONTINUOUS_SURFACES_STAGE2.md](CONTINUOUS_SURFACES_STAGE2.md); controles y resultados
exactos en el informe externo de entrega. R1/R2, etapa 1 e índices preservados.
Sin commit, push, deploy ni acceso productivo; vencimiento histórico aún abierto.

## Superficies continuas — etapa 1 — local, sin publicar — 2026-11-30

Sobre Client 2fe6ba2b: cabecera única, navegación asignada compartida y estado global
compacto sin nuevos disparadores ni observadores de datos. Stack estable a todos
los anchos; sólo se retiran títulos duplicados bajo el shell. Attendance conserva
su interior y reglas. Alcance, límites previos de navegación con borrador, evidencia
y rollback en [CONTINUOUS_SURFACES_STAGE1.md](CONTINUOUS_SURFACES_STAGE1.md).
Continuación: comparación canónica de metadata evita retirar grupos compatibles
por orden de propiedades al reconectar. Las invalidaciones reales siguen activas.
Detalle, borrador y confirmación validados con respuestas retenidas; seis capturas
claro/oscuro para revisión. La comparación general instrumentada termina con
2858/0/100 en base y 2876/0/100 en candidato. El timeout original sigue sin causa
demostrada y sus resultados anteriores se conservan como fallidos.
R1/R2 e índices originales se preservan. Sin commit, push, deploy ni acceso productivo.

## PANEL — vista previa compacta del informe — local, sin publicar — 2026-11-29

Base publicada d78b4f69. Se presentan resumen adaptable, fecha o período legible y
zona común por sección. Las reglas de orden no se imprimen; siguen internas. No
cambia el paquete, su invalidación/ticket ni la verificación de descargas. Contrato
en [PANEL_EXPORT.md](PANEL_EXPORT.md). Sin configuración productiva, commit, push
o deploy. Los dos timeouts anteriores, C-14 y recepción diferida siguen abiertos.

## PANEL — exportación online genérica — local, sin publicar — 2026-11-29

Día/Período por DATE configurado, orden multi-criterio compartido y preview/Excel/PDF
del mismo snapshot autorizado. Sin cambios productivos. Contrato, límites medidos
y rollback en [PANEL_EXPORT.md](PANEL_EXPORT.md). La consulta retira paquete/ticket al cambiar y no los revive al volver a filtros previos; regeneración explícita de ambos formatos. C-14 y recepción diferida separados.

## Visual Análisis category online-only — local, not published — 2026-11-29

On published 62c3f5b9, share the existing type-to-visual-category resolver across
navigation and the current online policy. All analytics cards remain visible but
cannot navigate offline; readers/routes block cached results and retain filters.
Preparation/count/coverage exclusion reuses the existing policy; operational
sources and shared catalogs remain unchanged. Existing Core readiness plus valid
query proof is required online, without polling, a new coordinator, categoryId or
Core configuration. Contract: [ANALYSIS_CONNECTIVITY.md](ANALYSIS_CONNECTIVITY.md).
No data deletion, queue changes, commit/push/deploy or exportable report.

## Diagnóstico — compact version header — local, not published — 2026-11-29

On published a54fc92c, the existing C-15 state stays in the root layout while its
summary moves from PWA to the common diagnostic header. Human executing version,
verified update status and last check in the explicitly labelled device zone precede
collapsed technical JSON/copy. Header and menu share the unchanged explicit update
actions and protections. Tab changes do not check again or register observers.
No version protocol, worker, sync/storage, Core or export-report change. Contract:
[WEB_VERSION_UPDATES.md](WEB_VERSION_UPDATES.md). Local evidence and inventory are
delivered separately; no commit, push, deploy or productive profile access.

## C-15 — web document identity and explicit update — local, not published — 2026-11-28

On published10c3f92c, C-12→C-13 exact archived bundles show that activation of a
new SW does not replace an open old document. A normal explicit reload adopts the
new entry and preserves the pending command; offline reopening retains it. The
new local menu separates executing/publication/worker identity, verifies fresh
publication and downloaded code, warns before reload, and drains the existing
SQLite coordinator. No auto-reload, reset, new sync/update engine or polling.
See [WEB_VERSION_UPDATES.md](WEB_VERSION_UPDATES.md). Test-only2cca0764 remains
separate. User-device attribution, C-14, historical failures and Safari/native
are not closed by this isolated evidence.

## Published test contracts — separate local repair, 2026-11-28

Base10c3f92c (C-13 published). Tests supply the PANEL effect's purpose/session/read
scope and preserve its race checks. REPORT assertions follow the approved analysis
online policy while retaining exact compatibility checks. Exact-record observation
uses a response for its requested DATE, independently of the current clock; a bad
DATE still rejects without saving. No product module, configuration or data changed.
Contract and limits: [TEST_CONTRACT_REPAIR.md](TEST_CONTRACT_REPAIR.md).
Original failed runs remain failed; final evidence is recorded separately. C-14/C-15
and the other outstanding audit items remain outside this lot. No commit/push/deploy.

## C-13 — exact local ownership keys — local, unpublished — 2026-11-27

Base 78a55430. Full-scope keys replace 32-bit identities in remote cache and scoped
metadata. Existing row/outbox identities are preserved; conflicting scope UPSERTs
fail atomically. Ambiguous fingerprint-only metadata stays stored and unassigned.
Private action handles and diagnostic text are separated. Compatibility, operational
effects and rollback limits: [LOCAL_SCOPE_ISOLATION.md](LOCAL_SCOPE_ISOLATION.md).
No change to Core, sync engines, namespace/schema10, commands or production settings.
Preparation repetition, 6/7, seven timeouts, PANEL classification and Safari/native
remain separate. No commit, push or deploy.

## Preparación: recuperación y observabilidad — local, 2026-11-27

Una recuperación de escritura ya no fuerza preparar todas las experiencias después
de cada backoff; conserva la coordinación, lectura de asignaciones y pruebas existentes.
El diagnóstico conserva motivo de selección, run anterior y un último fallo seguro
por ámbito. Contrato: [OFFLINE_PREPARATION_OBSERVABILITY.md](OFFLINE_PREPARATION_OBSERVABILITY.md).
La repetición productiva ~10 s y «6/7» no se atribuyen sin correlación de esa sesión.

## Análisis sólo online — ajuste adicional local, 2026-11-26

REPORT TABLE/MATRIX usan sólo lecturas verificadas con Core. PANEL dispone de propósito
OPERATIONAL/ANALYSIS opcional en editorCore; sin clasificar conserva comportamiento.
El prewarm excluye análisis del trabajo/progreso, manteniendo asignaciones y dependencias
operativas compartidas. No se borra caché: sigue habilitada la reutilización validada online.
Contrato: [ANALYSIS_CONNECTIVITY.md](ANALYSIS_CONNECTIVITY.md). Delta identificado aparte
del lote Attendance/preparación; sin publicación ni configuración productiva.

## Attendance — lista estable y altas por franja — local, 2026-11-26

Base publicada fe93336e (árbol e6113ca2). Se separa la hidratación compatible del
cambio de consulta en Registros del día; los grupos permanecen montados y conservan
expansión al buscar/editar y volver. No se retienen filas de un ámbito incompatible.
Con calendario y franjas, sólo nuevas altas usan estado, DATE y captura del mismo
instante definitivo. Ediciones y comandos persistidos conservan su semántica.
Contrato y límites: [ATTENDANCE_BACKGROUND_BANDS.md](ATTENDANCE_BACKGROUND_BANDS.md).
Sin publicación, cambios en Core, configuración ni datos productivos. C-13/C-14/C-15,
cuatro vencimientos anteriores y la ejecución productiva 6/7 siguen separados.

## C-09 — closure of terminal observation, local, 2026-11-26

Based on the frozen composite fb8367d1. A post-refresh observer now uses the existing
scoped reconciler once after a flight ends without a visible diagnostic; C-08 session
generation also guards publications/preflight. Existing forms, outbox, coverage and
navigation invalidations remain unchanged. Four full-run expirations keep their
original results; independent directed guarantees do not close their causes. The
productive 6/7 run and visual evidence without bundle/time/runId remain uncorrelated.
No publication; original commit 7c1b7a46 is intact. Contract: [OFFLINE_BACKGROUND_UPDATES.md](OFFLINE_BACKGROUND_UPDATES.md).

## C-09 — background invalidations — separate local follow-up, 2026-11-26

Based on intact candidate commit 7c1b7a46/tree 7f133f6f, without publication.
Resolved RECORDS/STATE_UPDATE/REPORT views retain their renderer during compatible
credential renewal; RECORDS preserves its draft under identical metadata. A 5xx
assigned-list read uses the existing validated local fallback, never for auth or
compatibility rejections. Superseded local metadata reads finish their own indicator.
The existing cache-change channel scopes relevant invalidations; navigation ignores
coverage-only checkpoints, and identical catalogs retain identity. Day revalidation
does not empty a compatible person search. Real scope/session/configuration changes
still retire it. Local catalog preparation warnings online are separated from
selected-ID failures; offline completeness and required contexts remain checked.
Contract: [OFFLINE_BACKGROUND_UPDATES.md](OFFLINE_BACKGROUND_UPDATES.md).
Original C-09, outbox/namespace, C-13/C-14/C-15 and historical timeouts are preserved.
The productive 6/7 run remains unidentified; no claim of a productive fix.

## C-09 — formulario y cobertura durante preparación — local, sin publicar — 2026-11-26

Base publicada 09378ad3. Attendance conserva su instancia durante renovación
compatible, con retiro ante cambio de ámbito/generación o denegación. La definición
preparada conserva metadata de búsqueda estable; la procedencia de la consulta no
invalida por sí sola el catálogo. El selector relee cobertura tras el sellado del
coordinador existente, sin recargar opciones. La lectura de persona se separa de
ediciones del borrador y distingue fecha no comprobada de cambio operativo real.
Contrato en [OFFLINE_PREPARATION_FORM.md](OFFLINE_PREPARATION_FORM.md). Sin optimizar
las 35 lecturas, cambiar outbox/namespace ni cerrar C-13/C-14/C-15 o vencimientos.

## C-12 — migración local atómica y copias parciales — local, sin publicar — 2026-11-25

Base c6d992ddd06adb3b596d8e39a239188e4e42b30b. El opener single-flight usa su
transacción existente para esquema, conversiones y marcador 10; journal_mode se
solicita antes de BEGIN. Las dos conversiones existentes verifican _legacy y la
copia por identidad/valor antes de retirar la fuente. Ambigüedad conserva tablas,
bloquea ready y ofrece reintento sin restablecimiento. Contrato y límites en
[SQLITE_MIGRATIONS.md](SQLITE_MIGRATIONS.md). Sin cambios de namespace, outbox,
sincronización o Core. C-09 Lote parcial y C-02 permanecen separados.

## C-11 — trabajo nuevo durante una pasada — local, sin publicar — 2026-11-25

Base publicada 5ba9ae89c7db710dd4ece7de0ca65edf736fb385. El ticket existente
conserva una solicitud de reevaluación cuando absorbe otro disparador combinado.
Una pasada completada comprueba pendientes elegibles antes de retirar recuperación;
si llega otra demanda durante esa lectura, conserva una comprobación diferida.
Reutiliza exclusivamente la espera/backoff de C-10 y sus guardas de ámbito/generación.
No cambia motores, ACK, comandos, almacenamiento ni reglas de negocio. Contrato en
[SYNC_RECOVERY.md](SYNC_RECOVERY.md). C-09 (catálogo Lote parcial aunque preparación
completed) sigue separado, sin causa atribuida a C-11. Sin commit, push ni deploy.

## C-10 — recuperación de envíos transitorios — local, sin publicar — 2026-11-25

Base db480c3809d885606424c95f9f69a81ec9598146. El lifecycle consume los resultados
retriable de RECORDS y STATE_UPDATE y comparte el backoff de readiness existente;
login y Diagnóstico comunican sus resultados al mismo coordinador. Una sola espera,
con cancelación por sesión/generación, offline o background, y revisión de pendientes
antes de intentar. No cambia outbox, comando, identidad ni clientRequestId; failed,
conflict y autenticación inválida no provocan un loop automático. No se promete
sincronización mientras el navegador esté suspendido. Contrato y límites en
[SYNC_RECOVERY.md](SYNC_RECOVERY.md). Sin cambios Core/productivos, commit/push/deploy.

## Attendance: vigencia del aviso de franja — local, sin publicar — 2026-11-24

El aviso se retira al iniciar otro flujo, buscar/cambiar persona o contexto, cancelar
o entrar en edición. Tras el commit identifica el resultado local o confirmado por
Opco sin cambiar DATE, captura, A/B manual, predeterminado ni outbox. La nota viaja
sólo dentro de la llamada de UI y reutiliza el sector único de comunicaciones.
Contrato y validación en [ATTENDANCE_BAND_NOTICE.md](ATTENDANCE_BAND_NOTICE.md).
C-09 permanece pausado; nombre/cargo y configuración productiva quedan separados.

## Attendance: altas por día operativo, consulta independiente — local, sin publicar — 2026-11-23

Sustituye el candidato manual 529f11e, cuya publicación se detuvo antes de commit/push/deploy.
Con calendario, las altas nuevas usan AUTO y el mismo instante definitivo para DATE y captura;
selector, históricos y attentionDate sólo consultan. Conteos y current se verifican para el día
operativo de registro. Si cambia mientras una confirmación está abierta, se exige revisar de nuevo
sin guardar automáticamente. Ediciones y pendientes existentes conservan fecha e identidad.
Sin calendario no cambia el comportamiento. A/B manual, contexto y repetición intactos.
Alcance en [ATTENDANCE_OPERATIONAL_REGISTRATION.md](ATTENDANCE_OPERATIONAL_REGISTRATION.md).
C-06/C-02 y las 27 filas productivas quedan fuera. Sin commit/push/deploy.

## C-06 SQLite lifecycle — integración local sobre 62280d6, sin publicar — 2026-11-23

Base publicada: 62280d6be0f98a50331c884a02795cc9617d16bf. Se conserva el registro
obligatorio por día operativo y C-01/C-04/C-05. Los nueve archivos de código y pruebas
C-06 mantienen el contenido acreditado del candidato 556aebf; sólo se actualiza el
contexto documental. Se retira el cierre de beforeunload, se coordina el cierre
explícito y CLOSE_FAILED mantiene el handle en cuarentena y el formulario montado.
Reintentar solicita confirmar la recarga y advierte la pérdida de cambios sin guardar;
Cancelar conserva el borrador y no habilita SQL ni repite escrituras inciertas.
La suspensión BFCache conserva conexión y cola; la salida definitiva no presume que
el navegador espere promesas. Se reutiliza la evidencia Chromium/OPFS acreditada.
Los timeouts históricos siguen sin causa demostrada: NO-GO para publicar mientras
esa incertidumbre continúe. Comparación acotada predefinida sobre esta nueva base,
sin cambiar límites, workers ni fixtures; una ejecución verde no resuelve su causa.
Sin commit/push/deploy, cambios Core/Misceláneos ni acceso a colas reales. C-02 y las
27 filas quedan fuera. Contrato y límites en [SQLITE_LIFECYCLE.md](SQLITE_LIFECYCLE.md).

## C-01 RECORDS syncing — corrección local, sin publicar — 2026-11-22

Se verificó que el hallazgo del commit fe376189da510ea4886bdb24e72c85e40bbee7e5
permanece en HEAD/publicado fbbc8481da81d7b1eadb483a4d3f2f665fdc7495. El parche
local incluye RECORDS syncing en selección y conteo sin cambiar STATE_UPDATE,
identidades, comandos, idempotencia, esquema o namespace. Reproducción base →
candidato mediante SIGKILL, SQLite real y HTTP sintético: ocho regresiones pasan
en el candidato. Alcance y límites en [RECORDS_SYNC_RECOVERY.md](RECORDS_SYNC_RECOVERY.md).
No se investigan C-08/C-11/C-13 ni se modifica producción; sin commit/push/deploy.

## Cierre Técnico current Por Fecha — LOTE DELIMITADO, SIN PUBLICAR — 2026-10-04

Cierre exclusivo de la corrección de subjects[].current; ambos repositorios siguen en main con HEAD
intacto (Core 6a4374a0d1032786577c054d3ad4dcf46034c71f; Client
d1ae50cdea72a80215de16ebfdce5142ccdd2063). Todos los pendientes previos conservados. Índices Git
vacíos antes/después; no staging, commit, push o deploy. V11 pausado. Error finalizing statement
productivo permanece abierto e independiente; no reabrir el hallazgo sin dateFieldId.

### Inventario Publicable Exacto

| Repo / archivo | Contenido exclusivo del lote |
| --- | --- |
| Core src/lib/state-update-workflow.ts | Diff completo: 3 hunks, +19/-1. GET pide selection=workflow-current; opción declarada; filtrado/orden para current visible. |
| Core src/lib/state-update-workflow.test.ts | Diff completo: +78 líneas, bloque state-update dated subject current selection con cinco regresiones. |
| Core docs/EXTERNAL_API.md | Diff completo: +7 líneas en GET workflow/state-update sobre current por campo de fecha y límites. |
| Core docs/STATE_UPDATE.md | Diff completo: sección Visible Workflow Current Selection, incluyendo validación y este cierre. |
| Client docs/STATUS.md | Sólo esta sección Cierre Técnico current Por Fecha y la sección Vigente Por Fecha — CORRECCIÓN CORE Y VALIDACIÓN LOCAL. |
| Client docs/OFFLINE_FIRST_AUDIT.md | Sólo sección Vigente Por Fecha — CORRECCIÓN CORE Y VALIDACIÓN LOCAL. |
| Client docs/STATE_UPDATE.md | Sólo sección Corrección de current visible por fecha — 2026-10-04. |

En Core los cuatro archivos forman todo el diff actual, sin otros pendientes. En Client los tres
archivos documentales mezclan investigaciones anteriores: **no incluir sus diffs completos** ni hacer
staging por archivo; el lote contiene únicamente las secciones indicadas. El resto del texto pendiente
se conserva fuera del lote. No hay cambio funcional Client en esta corrección.

Excluidos, preservados y sin ejecución en este cierre: src/lib/state-update-conflict-resolution.test.ts
(+43 líneas previas); src/lib/sqlite-projection-v10-open.experimental.test.ts (untracked);
tests/experiments/sqlite_projection_migration.py y tests/experiments/state_update_latest_contract.mjs
(untracked). También todas las otras secciones pendientes de STATUS/OFFLINE_FIRST_AUDIT/STATE_UPDATE:
V11/proyecciones/compatibilidad, diagnósticos e investigaciones previas, caso sin fecha y etapas
anteriores del incidente. No se eliminan ni se presentan como parte de esta entrega.

### Alcance Confirmado Y Checks

Único caller que solicita selection=workflow-current: GET workflow. Sólo con uniqueness=subject y
dateFieldId configurado reordena por ese DATE descendente/ID ascendente y excluye valores ausentes,
coherente con latest; current=null si ninguno fechado. POST no pasa la opción: escritura/unicidad/
conflicto conservan lookup previo. REPORT CURRENT también conserva default. Attendance sigue por
subject-date y workflows sin fecha mantienen selección previa. updatedAt sigue versión remota,
no criterio de vigente visible en el alcance corregido. No schema/migraciones/dependencias modificados.
La distinción entre selección visible y target de escritura es intencional y no se extiende en este cierre.

Implementación Core git blob 864f4cd0f41bd9171b6c525733a207159a7e6095 y regresiones blob
2ff9572ccc3e219f5ff75c8e77ec5474e7dc5b14 coinciden exactamente con la validación anterior.
Snapshot de contenido tracked antes/después de suite/build: ningún archivo alterado por esos checks.
Se reutilizan npx tsc --noEmit y npm run lint Core PASS, pruebas focalizadas 71/71 y evidencia local
online/primera apertura offline/reapertura OPFS. No se repitió navegador ni se crearon fixtures.
Client sólo recibe documentación en esta etapa: no suite, typecheck, lint o build repetidos.

Checks NUEVOS Core con DATABASE_URL de .env.local explícita y guard localhost/5432/
opco_development/opco_dev (sin imprimir valor ni conectar a producción):

- npm run test PASS: 111 archivos pasan, 2 omitidos (113); 1112 tests pasan, 16 omitidos (1128).
- Omitidos por opt-in existente: api-record-writes.postgres.test.ts (RECORD_PATCH_PG_INTEGRATION)
  y panels.postgres.test.ts (PANEL_PG_INTEGRATION_DATABASE_URL). No se habilitaron ni se crearon datos.
- npm run build PASS: Next 16.3.0 Turbopack, compilación, TypeScript y 20/20 páginas estáticas.
- git diff --check PASS en ambos repositorios; sin cambios generados tracked o staged.

Revisión del lote: sólo implementación, regresiones y documentación sanitizada; sin valores secretos,
passwords, tokens/JWT, claves privadas, DATABASE_URL literal, .env, bases, logs, exportaciones reales
ni artefactos. .next, next-env.d.ts y tsconfig.tsbuildinfo generados/ignorados quedan fuera del lote;
se conserva el estado local y no se elimina cache ajena. Los paths .env.local en documentación sólo
indican origen de configuración, no contenido. El parche acotado del lote se verificó aplicable a HEAD
sin tocar índice/worktree; no representa publicación ni inclusión de los demás pendientes.

Límites: suite completa con dos integraciones opt-in omitidas; build no es deploy. Evidencia browser
previa sintética sólo del procedimiento y fecha activa 04-10, no cobertura offline histórica completa,
mutaciones/conflictos offline, native ni reproducción/solución del incidente SQLite productivo.
Lote listo para publicación posterior exclusiva de esos contenidos; publicación no autorizada aquí.

## Vigente Por Fecha — CORRECCIÓN CORE Y VALIDACIÓN LOCAL — 2026-10-04

Corrige sólo subjects[].current visible del GET de STATE_UPDATE con uniqueness=subject y dateFieldId.
Core main/6a4374a0d1032786577c054d3ad4dcf46034c71f conserva un diff nuevo sin commit; Client
main/d1ae50cdea72a80215de16ebfdce5142ccdd2063 conserva todos los pendientes. V11 pausado,
caso independiente sin dateFieldId no reabierto. Error finalizing statement productivo sigue abierto.

Causa: findExistingStateUpdates ordenaba updatedAt DESC y tomaba primero por sujeto, aunque latest
usa fecha configurada DESC/id ASC. Consumers revisados: GET workflow, POST engine y proyección REPORT
STATE_UPDATE CURRENT. Corrección mínima en Core: GET pide selection=workflow-current; sólo cuando
uniqueness=subject y dateFieldId existe se filtra la fecha no nula y reordena los registros ya cargados
por fecha DESC/id ASC antes de agrupar por sujeto. Usa exclusivamente el campo configurado. Fechas
iguales y ausentes siguen el criterio existente de latest (empate por id; excluir ausentes; current=null
si ninguno fechado). Sin fallback a timestamps/revisión. Default lookup de POST/unicidad/conflictos,
REPORT y sujeto-fecha/Attendance conservados; updatedAt sigue siendo versión remota. No se afirma
que la selección del target de escritura cambió: la regresión prueba que sigue eligiendo su target previo.

Regresión real en state-update-workflow.test.ts: tres casos nuevos fallaron antes del cambio
(R99 en vez de R1, empate/ausente incorrecto, todos sin fecha con current no nulo); no-date pasó.
Run final focalizado Core: state-update-workflow, attendance-workflow y api-reports, 71/71 PASS.
Cinco regresiones cubren R1 Fecha 04-10 frente a R99 Fecha 03-10/modificación posterior, empate por id,
ausentes, no-date y target de conflicto conservado. npx tsc --noEmit y npm run lint Core PASS.
Client typecheck PASS, lint sin errores con dos warnings require() preexistentes en
records-sync.local-db-regression.test.ts. Diff-check ambos repos PASS. Sin suite completa ni build Core.
Export Client temporal necesario para navegador: Expo Web --clear, sin reemplazar dist existente;
entry-4dd0d77abe906953cfca390977c2112e.js verificado con API sólo localhost:19390;
SW opco-shell-27ea03bc89480400, 28 recursos, incluye worker/SQLite WASM.

Fixture autorizado Prisma/transacción en namespace local_current_20261004_9391: fuente Procedimientos,
target Versionado; WORKFLOW/state-update; subjectFieldId *_subject RELATION ONE a *_source;
dateFieldId *_date DATE Fecha; uniqueness subject; historyMode append; estados *_revision TEXT
Revisión required=false, *_status SELECT Estatus required=true y *_date DATE Fecha required=false;
extraFieldIds=[] y sin defaultOptionId inferido. Estatus sintético Validado sintético, valor
VALIDADO_SYNTHETIC/optionId *_option. Un procedimiento buscable Inspección de tolva sintética.
*_new R1 con Fecha 2026-10-04/updatedAt 08:00Z y *_old R99 con Fecha 2026-10-03/updatedAt 09:00Z
(el mismo 04-10). Tipos de Revisión/Estatus, opciones/default omitido, IDs, permisos y timestamps son
sintéticos, no acreditan datos exactos productivos. No escrituras UI ni prueba POST con ese fixture.

DATABASE_URL leída de Core .env.local y explícita en Prisma y proceso Core. Guard host/puerto/base/rol;
PostgreSQL confirmó opco_development/opco_dev, 127.0.0.1/32:5432. Core localhost:19390, Client
localhost:19391; sólo sesiones sintéticas. Online GET search=tolva HTTP 200 devuelve current=*_new/R1
Fecha 04-10 y latest ordenado [*_new, *_old], total=2/hasMore=false. No REPORT.

Chrome 154.0.8037.93 Windows headless/CDP 9391, **corrida válida en perfil nuevo exclusivo**
C:\Windows\Temp\opco-current-20261004-9393, sin Playwright ni perfil habitual.

| Paso | Evidencia acreditada | Límite |
| --- | --- | --- |
| Preparación sin visitar workflow | Inicio pasó de Preparando 0/1 a Listo; requests incluyen definición workflow, fuente y records antes de apertura | No se capturó runId/telemetría terminal interna; Listo por sí solo no acredita cobertura histórica completa. |
| OPFS antes de apertura | SW controlador, crossOriginIsolated=true, seis archivos expo-sqlite, DB 126976 bytes y cinco 4096 | Lectura de metadata de archivos, sin segunda conexión SQLite ni extracción DB. |
| Primera apertura offline y buscar tolva | CDP offline activo hasta resultado estable; navigator.onLine=false/probe Core=false; sujeto, R1 y Fecha 04-10; Sin conexión, sin Cargando | Active date 04-10; no todas las fechas/historial ni writes/conflicts offline. |
| Cierre completo | Browser.close y comprobación posterior cero procesos del perfil | No habitual/PWA instalada/native. |
| Reapertura offline mismo perfil | Core y servidor Client detenidos; emulación antes de Page.navigate desde about:blank; shell/session/workflow recuperados, tolva devuelve mismo sujeto/R1/Fecha; online=false | Red cortada por CDP, no wifi físico. API local imposible por servicios detenidos; intentos GET fallidos no son respuestas remotas. |
| Persistencia | Mismos seis nombres/tamaños OPFS tras cierre; mismo SW controlador y R1 | No demuestra todos los contenidos internos, outbox o cobertura completa. |

Sin excepciones Runtime en las dos etapas válidas; no error SQLite, spinner permanente ni defecto nuevo.
Se observaron dificultades **del arnés**, no contabilizadas como PASS: socket CDP inicial, selectores de
Pressable y expresión await corregidos; servidor temporal inicialmente omitió API en CSP y se reinició
con env correcta; una corrida preliminar soltó emulación antes de terminar debounce y reconectó.
Se descartó para acreditar búsqueda offline y se repitió desde perfil limpio 9393, manteniendo conexión
hasta resultado estable y Browser.close. No cambio funcional adicional por estos problemas del arnés.

Limpieza: fixture/usuario/token propios eliminados vía Prisma; cero org/users/records/views/tokens
confirmados. Ambos grupos de servicios propios detenidos, Chrome propio cerrado; se retiran sólo
perfiles 9391/9392/9393, helpers Windows propios y directorio temporal del ensayo. No base/perfil previo
ni pendientes existentes tocados. Documentos Core STATE_UPDATE/EXTERNAL_API y Client STATUS,
STATE_UPDATE/OFFLINE_FIRST_AUDIT actualizados. Sin esquema, migración, dependencias, producción,
commit, push o deploy. No se explica ni resuelve el incidente productivo de finalización SQLite.

# Current Status

## Cierre Final Del Lote De 25 Archivos 2026-10-03

**Listo para publicacion este lote especifico; la auditoria general permanece abierta.**
Revision final del diff acumulado en `main`: **25 paths pendientes, 22 modificados y tres nuevos**,
sin cambios staged. Alcance confirmado: preparacion y lectura offline STATE_UPDATE, cobertura target
completa/parcial/ausente, conflictos visibles y resolucion por identidad durable con restauracion/outbox
atomicas, proteccion ante respuestas de requests sustituidos, carga coherente Attendance y feedback por
intencion seleccionada en ambos renderers, con sus pruebas y documentacion. No se amplio implementacion.
Este cierre modifica exclusivamente STATUS; conserva los otros 24 archivos pendientes byte a byte.
Sin cambios Core/API/wire, esquema/migraciones, dependencias, configuracion ni datos productivos.

### Checks Finales Del Arbol Acumulado

- `npm test -- --maxWorkers=2`: PASS, **890/890 tests, 74/74 archivos**, maximo dos workers.
- `npm run typecheck`: PASS.
- `npm run lint`: PASS, cero errores; dos warnings preexistentes `no-require-imports` en
  `src/sync/records-sync.local-db-regression.test.ts:182-183`, fuera del diff del lote.
- `npm run build`: PASS, export web con worker/WASM SQLite y service worker generado.
- `git diff --check`: PASS tras actualizar este cierre.

No hay checks fallidos ni bloqueos concretos de este lote. El build uso la configuracion local existente
sin modificarla; `dist` permanece ignorado y no se incluye. Inventario y revision de contenido sin secretos,
configuracion local, fixtures externos, bases, logs, exportaciones ni artefactos incluidos. Los valores
sinteticos embebidos en tests y SQLite `:memory:` son arneses de prueba, no datos reales ni archivos de DB.
Documentacion del lote: `CLIENT_ARCHITECTURE.md`, `STATE_UPDATE.md`, `OFFLINE_FIRST_AUDIT.md` y `STATUS.md`;
solo este ultimo se actualizo durante el cierre. Sin commit, push ni deploy.

### Evidencia Reutilizada Y Limites

No se abrio Chrome, no se uso Playwright y no se agregaron escenarios. No hubo cambio funcional ni fallo
que invalidara la evidencia vigente. Se conserva su procedencia detallada en las secciones siguientes:

- **CDP 9351: API sintetica local, OPFS/WASM real**, Metro con bundle nuevo. Acredita los recorridos del
  renderer generico, seleccion exacta append, rollback, latest/remote id en esos fixtures, confirmacion,
  nuevo conflicto y transporte fallido. No acredita Core/PostgreSQL ni diagnostica la anomalia `latest`
  observada con Core anteriormente.
- **CDP 9361: Core real local y PostgreSQL de desarrollo, OPFS/WASM real**, Metro con bundle nuevo.
  Acredita exclusivamente el handler durable Attendance `Usar mi cambio`: confirmacion seleccionada,
  transporte bloqueado, nueva version conflictiva y otra operacion exitosa mientras la seleccionada falla.
  No hubo respuestas API simuladas en ese recorrido ni datos productivos; se mantiene la limpieza y
  validacion de destino documentadas. No extiende garantias al modal de escritura online u otros saves.
- **Carreras cubiertas solo automaticamente:** nueva edicion durable durante red retenida y respuestas
  anteriores complete/conflict/retry/failure, con SQLite real en memoria; guards de scope/desmontaje y
  feedback del handler con colaboradores controlados. No se inyectaron esas carreras en Chrome.
- Ambos recorridos usaron Metro de desarrollo; **el export de este cierre no se probo en navegador**.
  No se acredita identidad byte a byte entre bundles historicos y export. Transporte bloqueado no es wifi
  fisico; cuota/fallo fisico OPFS, nativo, multi-tab y todas las combinaciones extra siguen sin acreditarse.

Permanecen abiertos y fuera del lote: causa productiva de `Error finalizing statement`, restriccion SQLite
entre AppViews, contenido retenido, resumen RECORDS contaminado, bloqueo OPFS, formato REPORT, anomalia
`latest` con Core y cobertura offline restante. No se incorporan ni se declaran corregidos esos hallazgos.
Este cierre reemplaza los conteos y checks historicos inferiores; la etapa Attendance posterior reemplaza
el antiguo limite sobre su handler durable `Usar mi cambio`, sin cerrar la auditoria general.

### Inventario Final Exacto (25 Paths)

- `app/(app)/index.tsx`
- `docs/CLIENT_ARCHITECTURE.md`
- `docs/OFFLINE_FIRST_AUDIT.md`
- `docs/STATE_UPDATE.md`
- `docs/STATUS.md`
- `src/components/read-loading-indicator.test.ts`
- `src/lib/app-view-definitions-cache.test.ts`
- `src/lib/app-view-definitions-cache.ts`
- `src/lib/app-view-prewarm.test.ts`
- `src/lib/app-view-prewarm.ts`
- `src/lib/attendance-offline.ts`
- `src/lib/attendance-snapshot-cache.test.ts`
- `src/lib/local-db.test.ts`
- `src/lib/local-db.ts`
- `src/lib/state-update-conflict-resolution.test.ts` (nuevo)
- `src/lib/state-update-offline.test.ts`
- `src/lib/state-update-offline.ts`
- `src/renderers/workflows/attendance/AttendanceWorkflow.tsx`
- `src/renderers/workflows/attendance/attendance-conflict-handlers.test.ts` (nuevo)
- `src/renderers/workflows/attendance/attendance-workflow-logic.test.ts`
- `src/renderers/workflows/attendance/attendance-workflow-logic.ts`
- `src/renderers/workflows/state-update/StateUpdateWorkflow.tsx`
- `src/renderers/workflows/state-update/state-update-conflict-handlers.test.ts` (nuevo)
- `src/renderers/workflows/state-update/state-update-workflow-logic.test.ts`
- `src/renderers/workflows/state-update/state-update-workflow-logic.ts`


## Attendance: Feedback De Usar Mi Cambio 2026-10-03

Correccion exclusiva del handler de conflicto durable de Attendance. Se preservaron los 24 archivos
pendientes de `main`; ahora hay **25 paths pendientes** por el nuevo test del handler. No se cambio el
motor sync, Core/API/wire, esquema/migraciones, dependencias, configuracion ni otros pendientes.

Causa: el handler guardaba con el metodo generico y anunciaba `server-confirmed` al terminar el ciclo
global, sin leer el resultado de la intencion elegida. Ahora reutiliza
`resolveStateUpdateConflictWithLocal`, `getStateUpdateResolutionOutcome` y `stateUpdateResolutionFeedback`
existentes. Valida localRecordId/conflictIdentity y owner+contrato+AppView+target+sujeto+fecha dentro de la
resolucion durable; la red se espera despues del commit. Solo un recibo del request seleccionado permite
confirmacion. Pendiente, nuevo conflicto, fallo y request sustituido permanecen distintos. El feedback
scoped sigue visible aunque otro conflicto/resumen global tenga prioridad. Scope/montaje y single-flight
impiden callbacks obsoletos; comenzar otra edicion limpia el feedback previo. La proteccion de valores/
outbox ante respuestas tardias se reutiliza del engine existente, sin modificarlo.

Evidencia automatizada: **83/83 tests en siete archivos afectados**, con maximo dos workers, incluidos
10 tests nuevos que ejecutan el handler real extraido por AST, sin copiar su implementacion.
Los **10/10 fallan contra la copia anterior**: otra operacion finalizada no confirma failed/pending/
conflict/superseded, transporte rechazado aun consulta el recibo, confirmacion seleccionada, offline,
edicion posterior durante sync retenido y salida de scope/desmontaje. Las regresiones compartidas de
SQLite real en memoria comprueban que una nueva edicion durable se guarda durante red retenida y que
completion/conflict/retry/failure anteriores no la consumen. El test del handler usa colaboradores
controlados; no acredita por si solo OPFS. Typecheck PASS; lint PASS, cero errores y dos warnings RECORDS
preexistentes en `records-sync.local-db-regression.test.ts:182-183`; `git diff --check` PASS final.
Sin suite completa, build/export, Playwright, commit, push ni deploy en esta etapa.

### Chrome/CDP, OPFS Y Core Reales

Chrome de Windows/CDP **9361**, perfil exclusivo `opco-attendance-feedback-9361`. Client servido desde
**Metro 19361**, iniciado despues de guardar el handler con `--clear --localhost`, cache vacia y bundle
nuevo de 2812 modulos; worker SQLite de 16 modulos. Proxy **localhost 19362** agrega COOP/COEP y sustituye
solo la URL de API virtual de `.env.local` por **Core real localhost 19360**, sin alterar handlers/SQL.
Se inspecciono `config.apiUrl` efectivo: `http://localhost:19360`. No se genero export ni se uso el `dist`
existente. No se simularon respuestas API. Core se sirvio mediante `next start --hostname 127.0.0.1
--port 19360`, artefacto `.next` local existente con BUILD_ID `TLmF-2kT2X3XkTwe9NkWO`.

DATABASE_URL se cargo **exclusivamente de operational-core/.env.local**, se valido hostname `127.0.0.1`,
puerto `5432`, database `opco_development` y usuario `opco_dev`, y se paso explicitamente al proceso Core
y a cada PrismaClient de fixture/lectura/limpieza. PostgreSQL confirmo `current_user=opco_dev`,
`current_database=opco_development`, `inet_server_addr=127.0.0.1`, puerto 5432. No se mostro la URL/secreto.
Fixture minimo aislado: organizacion/usuario/app externa/contrato propios, una AppView Attendance,
source con dos personas y target con relacion/fecha/SELECT PRESENTE-AUSENTE; sin observacion ni contexto.
Login y conflictos se obtuvieron de Core real. Los helpers sembraron la intencion mediante los metodos
reales del singleton, sin escribir outbox por SQL directo. OPFS/WASM real: `crossOriginIsolated=true`,
`storageState.status=ready`; se leyeron pasivamente valores, server_id y outbox del fixture.

| Recorrido afectado | Feedback observado | Resultado real seleccionado |
| --- | --- | --- |
| Overwrite aceptado | `Cambio confirmado por Opco.` | Persona 1, remoto `cmusn8eez0007vqn9dkysz2o9`: PostgreSQL AUSENTE y relacion correcta; misma fila OPFS synced, request confirmado y outbox ausente. |
| Transporte STATE_UPDATE bloqueado por CDP | `Cambio guardado; envio pendiente.` | OPFS pending_update/OpcoNetworkError y outbox conservada; PostgreSQL mantuvo PRESENTE/version anterior. Bloqueo retirado al terminar. |
| Version remota cambio despues de elegir conflicto | `Opco devolvio un nuevo conflicto. Revisa ambas versiones.` | Core devolvio CONFLICT real; fila/outbox continuaron conflictivas; no overwrite silencioso ni confirmacion. |
| Otra operacion exitosa y seleccionada rechazada | `El envio del cambio fallo. La intencion se conserva.` | Se desactivo temporalmente solo la opcion AUSENTE del fixture: Persona 1 quedo failed con su outbox y remoto PRESENTE sin cambio. Persona 2 quedo synced, sin su outbox y remoto PRESENTE `cmusnkmjz001mvqn9hgk1t6f2`. Se restauro la opcion. |

Limites: edicion posterior/respuesta tardia y salida de scope son regresiones controladas, no carreras
inyectadas en Chrome en esta etapa. Transporte bloqueado no representa wifi fisico ni cuota/fallo OPFS.
No se acreditan nativo, multi-tab, todas las combinaciones de campos extra ni otros caminos de guardado
Attendance. El recorrido solo valida este handler durable; no extiende garantias al modal de conflicto
de escritura online ni cambia su comportamiento. Los errores iniciales de formato del helper de POST se
corrigieron en el helper temporal antes de los escenarios; no son reparaciones del producto.

Limpieza: fixture/usuario propios y sus registros, relaciones, accesos, tokens/idempotencia/auditoria
eliminados; perfil exclusivo eliminado (Test-Path false); solo Core 19360, Metro 19361, proxy 19362 y
Chrome 9361 propios cerrados. Helpers y credenciales temporales retirados de /tmp. Sin configuracion,
secretos, bases, logs ni artefactos en el diff; `dist` permanece ignorado. Core worktree sin cambios.

Archivos de esta etapa: `src/renderers/workflows/attendance/AttendanceWorkflow.tsx`, nuevo
`src/renderers/workflows/attendance/attendance-conflict-handlers.test.ts`, `docs/STATE_UPDATE.md`,
`docs/STATUS.md` y `docs/OFFLINE_FIRST_AUDIT.md`.
**La auditoria general sigue abierta**: finalizacion productiva, restriccion entre AppViews, contenido
retenido, resumen RECORDS, bloqueo OPFS, formato REPORT y cobertura offline restante no se modifican.
Los conteos y el limite Attendance de las secciones inferiores corresponden a etapas historicas;
esta seccion reemplaza exclusivamente ese limite para Usar mi cambio del conflicto durable.


## Cierre Tecnico Acumulado Final 2026-10-03

Revision del diff completo en `main`: **24 archivos pendientes, 22 modificados y dos nuevos**, nada
staged. Este cierre solo actualiza STATUS y OFFLINE_FIRST_AUDIT; preserva toda la implementacion y pruebas
pendientes. Alcance confirmado: preparacion/lectura offline STATE_UPDATE, conflictos visibles online,
resolucion por identidad durable, restauracion/outbox atomicas, feedback por intencion del renderer
generico y carga coherente Attendance, con pruebas/documentacion. Sin cambios Core/API/wire, esquema,
migraciones, dependencias o configuracion. **La auditoria general permanece abierta.**

- Checks sobre el arbol acumulado: `npm test -- --maxWorkers=2` **880/880 tests, 73/73 archivos**;
  `npm run typecheck` PASS; `npm run lint` PASS, cero errores y dos warnings preexistentes
  `no-require-imports` en `src/sync/records-sync.local-db-regression.test.ts:182-183`;
  `npm run build` PASS (export web, worker/WASM SQLite y service worker);
  `git diff --check` PASS tras documentacion. Ninguna regresion nueva ni reparacion de implementacion.
- Consumidores del adapter: `app-view-prewarm.ts` usa `attendanceStateFields`, sin cambios;
  AttendanceWorkflow usa conversion de items/latest/statuses y, en las dos lecturas locales de conflictos,
  `stateUpdateConflictToAttendanceRecord`. La unica adicion del adapter es `conflictIdentity`; conserva
  ids/options, labels, observacion opcional, contexto y estados previos. Su accion `Usar Opco` transmite
  esa identidad y localRecordId al metodo compartido. Los tests Attendance/prewarm existentes pasan.
  Limite previo: `Usar mi cambio` de Attendance sigue usando save generico y feedback basado en el ciclo
  global; no recibe automaticamente la comprobacion por intencion ni los guards visuales de resolucion
  del renderer generico. No se declara corregido ni se amplia aqui ese camino.
- Proteccion comprobada en codigo y regresiones: seleccion validada por owner/contrato/AppView/target/
  sujeto/fecha/localRecordId/snapshot/request; respuestas antiguas complete/conflict/retry/failure no
  escriben sobre el request sucesor. Una edicion durable completa mientras el POST sigue retenido.
  Restauracion y outbox se confirman o revierten juntas mediante el coordinador existente. Los callbacks
  transaccionales contienen solo SQLite/calculo local; sync y GET se esperan despues del commit.
  Aislamiento logico no resuelve el indice `server_id` compartido entre AppViews ni contenido retenido.

Procedencia de la ultima evidencia Chrome (CDP 9351): **Metro de desarrollo**, no export. Se cerro el
Chrome anterior y se reinicio Metro con `EXPO_OFFLINE=1 EXPO_NO_DOTENV=1`, override de API local, `CI=1`
y `npx expo start --web --clear --localhost --port 19351`. El registro de ejecucion muestra cache vacia
y compilacion nueva de entry (2812 modulos) y worker (16). El guard de montaje se guardo a las 03:06:26;
la primera navegacion del Chrome nuevo a `http://localhost:19352/view/view` fue a las 03:06:53, antes de
los escenarios finales. El proxy localhost 19352 agregaba COOP/COEP y sustituia solamente la URL de API
del bundle por el fixture localhost 19350; no sustituia handlers ni SQL. Se inspecciono la URL de runtime.
El DOM mostro los mensajes nuevos de esta implementacion y OPFS verifico sus identidades/rollback;
esto acredita el codigo funcional actual. Despues solo se quitaron un setter duplicado y espacios SQL,
y se agregaron pruebas; no cambio comportamiento. No se retuvo un hash del bundle historico ni se afirma
identidad byte a byte con el export. El build de este cierre genero `dist` actualizado, pero **ese export
no fue el artefacto usado por Chrome**. No se repitieron escenarios de navegador ya acreditados.

`latest` posconflicto queda **verificado solo** para los fixtures de contrato del recorrido 9351:
`Usar Opco` mostro `remote-c` / `Estado remoto` manteniendo el otro append conflictivo;
`Usar mi cambio` mostro `remote-b` / `Cambio local`, confirmacion y outbox seleccionada ausente.
Nuevo conflicto y socket POST cerrado mostraron respectivamente conflicto conservado y envio pendiente,
sin confirmacion falsa. Se compararon DOM, filas OPFS y registro remoto del servidor sintetico; no es
validacion Core/PostgreSQL. La anomalia `latest` del fixture Core anterior sigue sin diagnostico.
Las carreras de nueva edicion/respuesta tardia son regresiones del engine/SQLite real en memoria, no
recorridos nuevos de Chrome; cuota/fallo fisico OPFS, nativo y multi-tab no estan acreditados.

Higiene: solo los 24 paths inventariados; sin secretos, configuracion local, fixtures externos, DB, logs
ni artefactos generados. Los datos sinteticos y el script SQLite en memoria de las regresiones son codigo
de prueba, no bases/exportaciones. `dist`, `.env`, `.env.local`, `.expo` y `node_modules` siguen ignorados.
El build usa la configuracion local existente, sin modificarla. El perfil CDP 9351 y fixtures/procesos de
ese recorrido ya se eliminaron en la etapa anterior; este cierre no inicia ni elimina otros servidores.
Sin produccion, commit, push ni deploy.

Permanecen abiertos: causa productiva de `Error finalizing statement`, restriccion SQLite entre AppViews,
contenido retenido, resumen RECORDS contaminado, bloqueo OPFS, formato REPORT y cobertura offline restante.
No hay bloqueo de checks de este cierre; esos pendientes y el limite Attendance arriba no se cierran.
Las secciones inferiores registran etapas historicas y sus conteos (21 archivos/850 tests o 269 focalizados);
el inventario y checks actuales son los de esta seccion.

### Inventario Final Exacto

- `app/(app)/index.tsx`
- `docs/CLIENT_ARCHITECTURE.md`
- `docs/OFFLINE_FIRST_AUDIT.md`
- `docs/STATE_UPDATE.md`
- `docs/STATUS.md`
- `src/components/read-loading-indicator.test.ts`
- `src/lib/app-view-definitions-cache.test.ts`
- `src/lib/app-view-definitions-cache.ts`
- `src/lib/app-view-prewarm.test.ts`
- `src/lib/app-view-prewarm.ts`
- `src/lib/attendance-offline.ts`
- `src/lib/attendance-snapshot-cache.test.ts`
- `src/lib/local-db.test.ts`
- `src/lib/local-db.ts`
- `src/lib/state-update-conflict-resolution.test.ts` (nuevo)
- `src/lib/state-update-offline.test.ts`
- `src/lib/state-update-offline.ts`
- `src/renderers/workflows/attendance/AttendanceWorkflow.tsx`
- `src/renderers/workflows/attendance/attendance-workflow-logic.test.ts`
- `src/renderers/workflows/attendance/attendance-workflow-logic.ts`
- `src/renderers/workflows/state-update/StateUpdateWorkflow.tsx`
- `src/renderers/workflows/state-update/state-update-conflict-handlers.test.ts` (nuevo)
- `src/renderers/workflows/state-update/state-update-workflow-logic.test.ts`
- `src/renderers/workflows/state-update/state-update-workflow-logic.ts`

## Resolucion Exacta Y Atomica De Conflictos STATE_UPDATE 2026-10-03

Etapa acotada a los tres limites demostrados de resolucion; **la auditoria general sigue abierta**.
Se conservaron los 21 archivos inicialmente pendientes de `main`, sin stage, commit, push ni deploy.
Esta etapa modifica 12 archivos; agrega el test de resolucion y toca `attendance-offline.ts` para
transportar la identidad seleccionada en el adapter que comparte `Usar Opco`.

- Causa confirmada antes de editar: `discardStateUpdateLocalChange` encontraba la fila mas reciente por
  sujeto, sin recibir el `localRecordId` seleccionado; eliminaba outbox y restauraba valores en statements
  independientes. El renderer anunciaba `server-confirmed` despues del sync global sin comprobar la
  intencion elegida. Las finalizaciones de STATE_UPDATE tampoco comprobaban si el request durable habia
  cambiado mientras llegaba la respuesta.
- Cuatro regresiones fallaron con la implementacion inicial: append equivocado, outbox perdida al fallar
  la restauracion, seleccion obsoleta aceptada y respuesta tardia consumiendo otra intencion. Las siete pruebas
  de los handlers reales tambien fallaron (7/7) contra la copia inicial: cuatro anunciaban confirmacion
  para pending/conflict/failed/superseded, una no consultaba recibo, otra omitia identidad seleccionada y
  otra publicaba feedback despues de abandonar el scope. Las pruebas posteriores demostraron duplicacion de la fila append al releer su remoto y perdida de la
  identidad de confirmacion al refrescar; otra regresion rechazo la confirmacion de un registro remoto
  diferente. No se corrigieron los demas pendientes de la auditoria.
- Ambas acciones validan `localRecordId`, owner, contrato, AppView, target, sujeto, fecha logica y una
  identidad de los valores/snapshot de conflicto y `clientRequestId` de outbox, dentro del coordinador
  compartido. `Usar Opco` restaura el snapshot/identidad remotos y elimina solo la operacion seleccionada
  en una transaccion. `Usar mi cambio` reescribe esa fila/outbox atomicamente con un request nuevo para el
  overwrite. La red ocurre despues del commit, nunca dentro de la transaccion.
- Confirmacion, nuevo conflicto, fallo y retry releen identidad durable dentro de sus transacciones:
  una respuesta anterior no consume ni reemplaza la nueva edicion. El resultado visible consulta la fila
  y outbox exactas despues del sync/refresh: resolucion local, envio pendiente, confirmacion remota,
  nuevo conflicto, fallo o seleccion sustituida. Otro conflicto y el resumen global no ocultan ese
  feedback. El montaje y scope vigentes impiden feedback de una resolucion visual obsoleta.
- Metadata interna agregada al JSON existente: `clientRequestId` de snapshot, `remoteRecordId` del
  conflicto y `expectedRecordId` de overwrite. No hay cambio de Core, wire/API, esquema/migraciones,
  dependencias ni configuracion. La relectura reutiliza un append confirmado solo si coinciden remoto,
  owner, contrato, target, AppView, sujeto y fecha; la marca de request se conserva solo para la misma
  version remota y estados/extras compatibles. Esto no resuelve el indice compartido entre AppViews.
- Automatizacion final: **269/269 pruebas, 10 archivos afectados**; 23 regresiones de SQLite/engine en
  `state-update-conflict-resolution.test.ts` y siete pruebas de los handlers reales del renderer. El nuevo arnes ejecuta SQL y
  rollback con SQLite real en memoria mediante `python3`, sin librerias/dependencias nuevas; atraviesa
  el singleton/coordinador de produccion, pero no representa Expo/OPFS. Incluye ambas acciones, dos append
  del mismo sujeto, rollback en ambos caminos, scope completo, red caida, nuevo conflicto, fallo, remoto
  incorrecto y respuesta tardia tras guardar una edicion real mientras la red sigue retenida.
- Chrome/CDP **9351**, perfil exclusivo temporal, Client/Metro **19351**, proxy localhost **19352**,
  API sintetica localhost **19350**, Expo SQLite OPFS/WASM real y `crossOriginIsolated=true`.
  Dos append del mismo sujeto sobrevivieron cierre/reapertura. `Usar Opco` sobre el mas antiguo dejo solo
  la otra outbox/conflicto, mostro la resolucion local junto al conflicto restante y mostro `remote-c` /
  `Estado remoto` en latest. Fallo inyectado tras DELETE y antes de restauracion: comparacion integral
  de `entity_records` y `pending_operations` antes/despues identica, rollback completo.
  `Usar mi cambio` uso la fila append elegida, envio un overwrite con version esperada/request nuevo,
  mostro `Cambio confirmado por Opco`, latest `Cambio local`, server id `remote-b` y outbox cero.
  Respuesta `CONFLICT` valida mantuvo la intencion, actualizo la version remota y mostro nuevo conflicto;
  cierre del socket del POST dejo `pending_update` / `OpcoNetworkError` y `Cambio guardado; envio pendiente`,
  sin confirmacion remota. Una respuesta sintetica CONFLICT mal formada durante preparacion del fixture
  quedo como fallo explicito con outbox conservada; el fixture se corrigio y se repitio el caso valido.
- Aislamiento del navegador: solo datos sinteticos en un perfil nuevo. La URL virtual de Metro tomaba
  `.env.local` pese al override CLI: se inspecciono y el proxy sirvio una copia temporal del bundle con
  la URL de API sustituida por el fixture; no se edito ese archivo ni configuracion. La primera tentativa
  de bootstrap al destino local previo no obtuvo contexto/datos; no se uso Core para crear o modificar
  fixtures. No hubo acceso a produccion. No se genero export, screenshot ni se uso Playwright.
- Limites: el recorrido usa una API local de contrato controlado, no valida Core/PostgreSQL ni movil,
  multi-tab, cuota o fallo fisico del almacenamiento. Las carreras de edicion/respuesta se verifican con
  regresiones controladas; no se inyectaron todas en Chrome. Conflictos historicos sin remoto retenido
  no adquieren retroactivamente su id: el guard adicional del remoto usa el id del snapshot nuevo o el
  server id existente cuando disponible. La navegacion completa reprodujo `ACCESS_HANDLE_BUSY` conocido;
  se cerro/reabrio solo el perfil de prueba sin reset, conservando OPFS. Ese limite sigue abierto.
- Checks de esta etapa: typecheck, lint (cero errores; los dos warnings RECORDS conocidos) y
  `git diff --check` pasan. Sin suite completa ni build/export. Se eliminaron unicamente los fixtures,
  perfil y procesos creados para esta prueba; los demas archivos pendientes permanecen intactos.

Archivos de esta etapa: `src/lib/local-db.ts`, `src/lib/local-db.test.ts`,
`src/lib/state-update-offline.ts`, `src/lib/state-update-conflict-resolution.test.ts`,
`src/lib/attendance-offline.ts`, `src/renderers/workflows/attendance/AttendanceWorkflow.tsx`,
`src/renderers/workflows/state-update/StateUpdateWorkflow.tsx`,
`src/renderers/workflows/state-update/state-update-workflow-logic.ts`,
`src/renderers/workflows/state-update/state-update-conflict-handlers.test.ts`,
`docs/STATUS.md`, `docs/STATE_UPDATE.md` y `docs/OFFLINE_FIRST_AUDIT.md`.


## Cierre Técnico Acumulado 2026-10-03

Cierre acotado de revisión y checks; **la auditoría general permanece abierta**.

- Revisión del diff completo: limitado a preparación/lectura offline STATE_UPDATE, proyección y resolución
  de conflictos durables, publicación coherente del día Attendance, sus pruebas y documentación. No se
  encontraron cambios ajenos. Los 21 archivos iniciales siguen pendientes en `main`; nada staged.
- Verificación acumulada: `npm test -- --maxWorkers=2`: **850/850 tests, 71/71 archivos**;
  `npm run typecheck`: **PASS**; `npm run lint`: **PASS**, cero errores y dos warnings conocidos
  `no-require-imports` en `records-sync.local-db-regression.test.ts:182-183`, fuera del diff;
  `npm run build`: **PASS**, export Web, worker/WASM SQLite y generación del service worker;
  `git diff --check`: **PASS**, después de actualizar la documentación.
- La primera suite dio 849 aprobados y un fallo textual en `read-loading-indicator.test.ts`: esperaba
  la comparación inline reemplazada por el guard `isStateUpdateVisualRequestCurrent`. Este cierre sólo
  actualizó esa expectativa y documentación; no amplió implementación. La segunda suite completa pasó.
- Persistencia compartida revisada en código y suite: cobertura target y conflictos usan owner, contrato,
  AppView, target y fecha lógica; escrituras locales reutilizan `entity_records`/`pending_operations` y el
  singleton/coordinador; limpieza por ausencia afecta sólo `synced` en snapshots completos. Intención
  pendiente no coincidente se conserva; la reconciliación exacta existente puede completar una intención
  ya confirmada remotamente. Fechas ISO anteriores se consultan por prefijo; definiciones sin nombres
  tienen fallback neutral; filas sin marcador son parciales y vacío sin marcador es ausente. Estos checks
  usan dobles SQLite/API y no acreditan todas las restricciones del motor OPFS real.
- Evidencia Chrome/OPFS reutilizada: STATE_UPDATE preparación CDP 9340, conflicto durable 9342 y
  Attendance 9343/9345, descritas abajo/en STATUS. No se repitió navegador ni se usó Playwright: el fallo
  nuevo fue de una expectativa textual y no mostró regresión del runtime. No se accedió a Core ni datos.
- Higiene: `dist`, `.env`, `.env.local`, `.expo` y `node_modules` permanecen ignorados; no hay configuración,
  secretos, DB, logs, exportaciones reales, fixtures externos ni artefactos en el diff. Los helpers/datos
  sintéticos dentro de tests son cobertura unitaria existente en estos 21 archivos, no fixtures de Core.
  El build usa la configuración local existente sin modificarla; su export no acredita una publicación.
- Sin cambios de Core, datos, esquema/migraciones, dependencias o configuración. Sin commit, push o deploy.

### Pendientes Y Límites

1. **Causa productiva de `Error finalizing statement`**: falta diagnóstico seguro del incidente original;
   la colisión sintética no identifica su causa.
2. **Restricción SQLite entre AppViews que comparten registros**: colisión `server_id` reproducida en
   OPFS, todavía sin corrección; el scope lógico no elimina el índice compartido.
3. **Contenido retenido al cambiar de AppView**: reproducción vigente; falta scope visual por AppView.
4. **`latest` después de resolver conflicto STATE_UPDATE**: la anomalia del fixture Core anterior sigue
   sin diagnostico. El recorrido CDP 9351 verifica latest exclusivamente para remote-b/remote-c con
   servidor sintetico y OPFS real; no acredita universalmente las respuestas Core.
5. **Resumen RECORDS contaminado**, **bloqueo OPFS** y **formato REPORT `[object Object]`**: reproducidos,
   pendientes de correcciones separadas.
6. **Cobertura offline de las demás experiencias**: RECORDS depende de full refresh; PANEL/REPORT de
   queries visitadas; Attendance de fecha/cobertura. No se declara garantía global, nativa ni multi-tab.

Limites historicos del cierre anterior, corregidos en la etapa de resolucion exacta/atomica descrita arriba:

- `Usar Opco` llama `discardStateUpdateLocalChange` por sujeto/scope; el helper selecciona la fila más
  reciente y no recibe el `localRecordId` mostrado. Con varios append del mismo sujeto no queda acreditado
  que descarte exactamente el conflicto elegido. Además borra outbox y restaura fila en statements
  separados: fallo entre ambos no está cubierto como resolución atómica.
- `handleUseLocalConflictChange` emite `Conflicto resuelto`/`server-confirmed` tras `syncPendingRecords()`
  global sin verificar el estado terminal de la fila elegida. Una corrida finalizada no prueba por sí sola
  que esa intención haya sido confirmada; falta cobertura de nuevo conflicto/fallo en ese paso.

Estos límites impiden declarar resolución universal de conflictos. El recorrido Chrome existente sólo
acredita el caso exitoso descrito; se conservan explícitamente las diferencias frente al alcance esperado.

### Inventario Exacto (21 Archivos Pendientes)

- `app/(app)/index.tsx`
- `docs/CLIENT_ARCHITECTURE.md`
- `docs/OFFLINE_FIRST_AUDIT.md`
- `docs/STATE_UPDATE.md`
- `docs/STATUS.md`
- `src/components/read-loading-indicator.test.ts`
- `src/lib/app-view-definitions-cache.test.ts`
- `src/lib/app-view-definitions-cache.ts`
- `src/lib/app-view-prewarm.test.ts`
- `src/lib/app-view-prewarm.ts`
- `src/lib/attendance-snapshot-cache.test.ts`
- `src/lib/local-db.test.ts`
- `src/lib/local-db.ts`
- `src/lib/state-update-offline.test.ts`
- `src/lib/state-update-offline.ts`
- `src/renderers/workflows/attendance/AttendanceWorkflow.tsx`
- `src/renderers/workflows/attendance/attendance-workflow-logic.test.ts`
- `src/renderers/workflows/attendance/attendance-workflow-logic.ts`
- `src/renderers/workflows/state-update/StateUpdateWorkflow.tsx`
- `src/renderers/workflows/state-update/state-update-workflow-logic.test.ts`
- `src/renderers/workflows/state-update/state-update-workflow-logic.ts`

## Attendance Initial Day Publication Fix 2026-10-03

- Demonstrated cause corrected: both initial-load branches hydrated Attendance data without publishing
  `loadedDate`, while the explicit retry path wrote `loadedDate` from `finally` even after a failed read.
  Since `hasCompatibleDay` requires exact date equality, a valid prepared day kept its total, latest rows
  and day-dependent interaction inaccessible.
- Attendance now publishes the snapshot data and logical date from the same completed read. A remote
  response is publishable after its cache/local overlay succeeds; an offline response is publishable only
  when the exact day hydration marker exists. Absence and read failure never accredit a day. Publication
  additionally requires the current request and full owner, contract, AppView, target-entity and date
  scope, so an inverse-order response cannot replace the selected day. Existing local overlays, conflicts
  and write controls remain on the shared STATE_UPDATE storage/runtime.
- Automated evidence: 57 focused tests pass across Attendance logic/component, snapshot cache and prewarm.
  The new regressions cover remote and prepared-local success, valid empty hydration, absent/failure, and
  stale request/date/user/contract/AppView/target scopes. Existing local-DB tests cover persistence and
  reopening of the scoped hydration marker. Typecheck passes; lint has zero errors and only the two known
  `no-require-imports` warnings outside this scope. Final `git diff --check` is recorded below after docs.
- Real browser evidence: Windows Chrome 153 used CDP ports 9343/9345, disposable profiles, the generated
  local Web shell, real Expo SQLite OPFS/WASM, Core local and the explicitly verified PostgreSQL target
  `opco_dev@127.0.0.1:5432/opco_development`. First online opening showed date `2026-10-03`, total `1` and
  the prepared row. In a fresh profile, prewarm reached `Listo`; CDP then kept `navigator.onLine=false`
  throughout the first Attendance visit, which showed `Sin conexión`, total `1`, the row/state and search
  control. Closing Chrome and reopening from `about:blank` with the network cut before navigation produced
  the same visible result under a controlling service worker with OPFS available. No screenshot was taken.
- Evidence limits remain explicit: inverse-order responses and read failure are controlled regressions,
  not injected browser failures. The separate STATE_UPDATE post-conflict `latest` browser limitation stays
  open; this stage does not alter generic STATE_UPDATE, RECORDS, REPORT, OPFS recovery or sync behavior.

## STATE_UPDATE Durable Conflict Visibility Fix 2026-10-02

- Demonstrated cause corrected: a successful online `GET workflow/state-update` replaced the renderer's
  response and remote summary before consulting the durable local conflict. SQLite correctly retained the
  `conflict` record, remote snapshot and outbox operation, but the generic STATE_UPDATE renderer lost its
  warning and resolution entry points until it was offline again.
- Online and offline reads now query conflicts with the complete existing scope (owner, contract, AppView,
  target entity and logical date), overlay the local requested version on the compatible remote response,
  and retain the remote version for comparison. Searches/subject loads filter only presentation inside that
  already-scoped set. A successful GET does not discard differing local intent or retry a conflict; existing exact-match
  snapshot reconciliation remains available.
- The generic renderer exposes the existing whole-intent choices `Usar mi cambio` and `Usar Opco`.
  Choosing local validates the exact conflicting row and reuses its `localRecordId` and outbox identity,
  including append workflows, while creating the required new semantic request id for overwrite. Choosing
  Opco resolves by subject within that scope; exact append-row selection remains limited as noted above. Both paths invalidate older visual reads before publishing
  their result, so a late callback cannot restore a conflict already resolved.
- Automated evidence: the focused run passed 179 tests across four files. Regressions cover remote/local
  projection without duplicate latest rows, no-conflict behavior, late-request invalidation, complete
  conflict query scope, reuse of an append conflict's record/outbox identity, persistence normalization and
  the unchanged sync-engine rule that conflicts are terminal until explicit action. Typecheck passed; lint
  completed with zero errors and the two pre-existing `no-require-imports` warnings in the RECORDS local-DB
  regression. Final `git diff --check` is recorded after this documentation update.
- Real browser evidence: Windows Chrome 153 used CDP port 9342, an exclusive disposable profile and real
  Expo SQLite OPFS/WASM against Client `localhost:3003`, Core `localhost:3000`, and the explicitly verified
  local PostgreSQL destination. A synthetic STATE_UPDATE was saved as `En espera` during a persistent CDP
  network cut while Core independently acquired `Operativo`. Reconnect produced a real conflict; the online
  GET then kept both versions and both actions visible. Full Chrome close/reopen preserved the conflict.
  A separate PANEL remained usable and did not show the renderer conflict. Explicit `Usar mi cambio` showed
  both versions in the confirmation modal, completed the overwrite, removed the warning, and left one remote
  target record; a later reload did not restore or resend the conflict. No screenshot was taken.
- Browser-evidence limit: the concurrent target inserted directly for this synthetic conflict was not
  returned in the fixture's `latest` list after resolution, although PostgreSQL confirmed the final
  `waiting` value, one target record and exactly the conflict probe plus explicit overwrite requests.
  This stage therefore does not claim a real-browser check of post-resolution latest rendering; the
  unchanged no-conflict response path and overlay de-duplication are covered automatically. The fixture
  artifact was not investigated further because that would expand beyond durable conflict visibility.
- Scope limits remain separate: Attendance's initial-day visibility, the RECORDS summary contamination,
  induced cross-AppView SQLite restriction, retained content between AppViews, REPORT formatting and the
  production `Error finalizing statement` incident are not changed or declared resolved here. The local
  export was generated only because OPFS validation required the current bundle; `dist` remains ignored.

## STATE_UPDATE Offline Preparation Fix 2026-10-02

- Demonstrated cause corrected: generic STATE_UPDATE prewarm fetched the initial `items/latest` response
  but discarded it, saved only source records/definition, and declared success. Offline reads then used
  source hydration as sufficient readiness, so a never-downloaded target snapshot appeared as a valid
  empty history. Date-scoped snapshots also compared stored ISO dates with a `YYYY-MM-DD` query by exact
  JSON string equality.
- Generic prewarm now persists the initial target snapshot before writing scoped coverage metadata. The
  metadata reuses `app_metadata`, keyed by fingerprinted owner plus contract, AppView, target entity and
  logical date; no migration was added. A first page is `complete` only when Core reports no following
  page. Any paginated first page is `partial`, and a snapshot/metadata persistence failure leaves the run
  failed instead of accrediting complete coverage. Existing mismatched pending local intent is still not
  overwritten by remote snapshots.
- STATE_UPDATE logical dates are canonicalized to `YYYY-MM-DD` for new local writes, snapshot identities
  and reads. Existing ISO-valued snapshots remain queryable with a prefix comparison and are normalized
  only when exposed as workflow dates; audit/version timestamps remain unchanged.
- Prepared definitions now retain source and target display names. Older definitions remain readable and
  use neutral `Registros` / `Actualizaciones` labels instead of exposing technical ids. Older snapshots
  with rows but no coverage marker are conservatively presented as partial; an unmarked empty cache is
  absent, not a confirmed empty result.
- UI semantics: complete + zero rows shows `Sin actualizaciones`; absent shows
  `Información no disponible sin conexión.`; partial coverage is explicit; a SQLite read failure remains
  an error and never falls through to the empty label. Home consumes the same target coverage marker, so
  source hydration alone no longer advertises generic STATE_UPDATE as offline-ready.
- Automated evidence: 194 focused tests passed across seven files. Coverage includes initial prewarm
  persistence, names, complete/partial metadata, failed snapshot persistence, owner/contract/AppView/date
  scoping, pending-intent preservation, ISO/date-only compatibility, prepared empty versus absent/legacy
  partial presentation, selection guards and loading integration. Typecheck and lint passed; final
  `git diff --check` passed.
- Technical close: the complete suite passed 842 tests across 71 files with at most two workers, the web
  build passed, and final `git diff --check` passed. Typecheck, lint and the Chrome/OPFS walkthrough were
  reused because their corresponding implementation remained unchanged. The build produced only ignored
  local `dist`; no secret, local configuration, fixture, database, log or generated artifact is tracked.
  Shared STATE_UPDATE storage continues to preserve pending local intent, and the full suite found no
  Attendance or other-renderer regression. No outbox/sync engine, SQLite schema, API, dependency or Core
  file changed.
- Real browser evidence: Windows Chrome 153 used CDP port 9340, an exclusive disposable profile and real
  Expo SQLite OPFS/WASM against Client `localhost:8081`, Core `localhost:3000`, and the explicitly verified
  local PostgreSQL destination. A synthetic dated STATE_UPDATE AppView with one subject/update completed
  prewarm. Its first visit occurred after CDP had switched offline and showed the human target name and
  prepared record, with no technical-id subtitle, absent/partial warning or read error. An online visit
  followed by offline reopen also showed the record. After fully restarting Chrome with the same profile,
  the STATE_UPDATE endpoint was blocked before Home loaded; switching offline and opening the AppView still
  showed the persisted record/name without error, proving the result came from retained OPFS rather than a
  second workflow refresh. No screenshot was taken.
- Scope limits remain explicit and separate: this does not diagnose or resolve the production `Error
  finalizing statement` incident; the induced SQLite restriction between AppViews remains pending; and
  incompatible content retained when changing AppView remains pending. A hard offline navigation directly from `about:blank`
  cannot load the development shell; restart persistence was therefore tested by loading the local shell
  while blocking STATE_UPDATE network reads, then switching offline before opening the experience.

## STATE_UPDATE Offline Coverage Diagnostic 2026-10-02

- Renderer confirmed from the exact labels `Últimas actualizaciones` and `Sin actualizaciones`:
  `WORKFLOW` with `config.workflowKey = state-update`, rendered by `StateUpdateWorkflow`. The title is
  `appView.name`; online the subtitle is `targetEntityType.name`, while the prepared offline definition
  stores only entity ids and reconstructs that subtitle with `targetEntityTypeId`. This explains the
  technical identifier reported under `Versionado Procedimientos` without inferring its type from its name.
- `10/10` means ten AppViews reached a terminal prewarm result. `completed` counts every AppView with
  `appViewCompletedAt`, including `success`, `skipped`, and `failed`; the run status is `completed` only
  when none has result `failed`, but `skipped` remains terminal. It does not mean ten experiences have all
  resources needed by their initial offline renderer.
- Coverage by renderer is intentionally different. RECORDS prewarms its definition only and remains
  demand-cached until a successful full records refresh. Attendance stores its definition, fully paginates
  source records, and attempts each current-month daily snapshot; individual day failures are swallowed, so
  the AppView run can succeed while Home readiness reports a partial month. Generic STATE_UPDATE stores its
  definition and fully paginates source records, but currently discards the initial workflow `items/latest`
  response and has no target-snapshot hydration marker. REPORT and PANEL query snapshots are exact-query,
  demand-cached resources and their prewarm branch is `skipped`; BOARD, DASHBOARD and unsupported workflows
  are also terminal `skipped` definitions rather than offline data preparation.
- Demonstrated prewarm gap: the generic STATE_UPDATE branch calls Core and receives its initial latest page,
  hydrates every source-record page, saves the prepared definition, then returns `success` without calling
  `upsertStateUpdateSnapshot`. Its readiness check requires only successful source hydration. Therefore an
  absent target snapshot is classified as ready and the renderer treats `sourceHydrated` as sufficient to
  return a response whose empty local target query renders `Sin actualizaciones`. There is no generic marker
  that can distinguish a valid remote zero, never downloaded target data, or a partial first page.
- Focused automated reproduction passed in `app-view-prewarm.test.ts`: a response with one real latest item
  finishes `completed 1/1`, `failed 0`, hydrates its source record, and leaves zero target snapshots/records.
  This is a controlled store/API characterization, not SQLite evidence.
- Real local browser reproduction used Windows Chrome 153 through CDP port 9339, an exclusive disposable
  profile, Expo Web through a temporary Windows TCP proxy at `localhost:3004`, Core local only, and the
  explicitly verified `.env.local` PostgreSQL target `opco_dev@127.0.0.1:5432/opco_development`. One
  synthetic STATE_UPDATE AppView, two synthetic source subjects and one synthetic target update were used.
  Prewarm ended `completed 3/3`, `failed 0`, in 486 ms. Before that AppView had ever been opened, persistent
  CDP offline mode showed its target entity id and `Sin actualizaciones`; searching still returned both
  subjects as `Sin estado`. This proves source coverage while target history remained absent.
- Visiting the same AppView online showed the human target name and the synthetic latest update, and saved
  one local `synced` workflow record. A later offline open still showed `Sin actualizaciones`. Safe local
  diagnostics exposed the second defect: the snapshot record date was
  `2026-10-02T00:00:00.000Z`, while STATE_UPDATE's offline scope is the canonical date-only
  `2026-10-02`; `listStateUpdateLatest` and subject lookup compare the JSON strings strictly. Thus even a
  visited date-scoped snapshot is not selected offline. No normal empty-state evidence can currently
  distinguish this mismatch from an actual remote zero.
- Separate finalization reproduction: an earlier comparison fixture temporarily assigned two synthetic
  AppViews to the same target record. The second online snapshot necessarily reused the same remote
  `server_id` under another AppView-specific local id, conflicting with the unique local server identity.
  The coordinator recorded `transaction:attendance-snapshot` as `error`, but Expo exposed only
  `Error finalizing statement`; the original SQLite code/context was lost. The previous AppView response
  remained visible under the new title because STATE_UPDATE response state is not scoped to `appView.id`,
  and opening telemetry classified that retained response as completed, so the header returned to `Listo`.
  This is real OPFS evidence for context loss and incompatible retained content, but it was induced by the
  duplicate fixture and does not prove that the reported production AppView has a duplicate target view.
- Minimum correction proposed for a later implementation stage: persist generic STATE_UPDATE's initial
  response during prewarm; normalize snapshot dates to canonical `YYYY-MM-DD`; store a scoped target
  hydration marker that distinguishes complete, partial and absent coverage using server pagination; and
  preserve source/target display names in the prepared definition. Readiness and offline empty UI should
  consume that marker without deleting prior valid snapshots. The cross-AppView retained response and
  preservation of the primary SQLite error should be regression-tested as a separate bounded correction.
- Data risk and missing incident evidence: these paths write only local definitions/cache snapshots and do
  not mutate outbox or Core records. The failed synthetic transaction rolled back and no pending intent was
  at risk. To correlate the user's incident, capture while visible: PWA preparation status/counts, the safe
  SQLite `Ultimas` line, STATE_UPDATE `Last visible UI error`, and the affected local-record date/AppView
  fingerprint. Also confirm whether another AppView shares the same target entity/records. Do not export
  OPFS, response bodies, tokens, credentials, names, or record values.

## Initial SQLite Finalization Diagnostic 2026-10-02

- Reported incident: Client showed `Error finalizing statement` in `Versionado Procedimientos` while
  search contained `tolva`, rows remained visible and the global header said `Listo`. This initial pass
  did not have the later exact labels; the renderer is now confirmed as STATE_UPDATE in the diagnostic
  above. Production and the user's SQLite/OPFS storage were not accessed.
- Confirmed path and context loss: REPORT calls Core, awaits `upsertReportSnapshot`, and on any error
  awaits `getReportSnapshot` before rethrowing. A failure in that fallback read replaces the original
  request/write error. PANEL has the same unguarded fallback pattern. Expo SQLite 57 shorthand methods
  prepare, execute/read and then await `finalizeAsync` in `finally`; on Web the worker emits only
  `Error finalizing statement` when `sqlite3_finalize` is not `SQLITE_OK`. A finalization rejection can
  therefore replace the preceding execute/constraint/I/O error before Client receives it. The shared
  coordinator records only operation name, duration and `error` status, not the underlying SQLite
  result or chained cause.
- Coordination: all normal Client reads, writes and transactions use the singleton coordinated
  connection. Search, snapshot persistence and offline preparation are queued, and a failed operation
  does not stop the queue. A search started while an earlier REPORT request remained pending completed
  independently in the controlled test; exact query keys and mounted/request guards prevent an older
  selection from becoming current. Concurrency alone did not reproduce a finalization failure.
- Focused evidence: a temporary Vitest diagnostic plus existing REPORT/coordinator tests passed 7
  selected tests across 3 files. With controlled API/store/statement doubles it reproduced (a) a
  finalize rejection replacing an execute rejection, (b) a prior same-query REPORT snapshot remaining
  available when refresh persistence fails, and (c) a `tolva` search finishing while an older request
  remains in flight. These are mocks, not SQLite/OPFS evidence. A follow-up attempt to import the real
  Expo `SQLiteDatabase` class in Vitest stopped before test collection because the Node harness does not
  transform React Native Flow; it neither confirms nor rejects the browser incident. The historical
  2026-09-23 OPFS reproduction proves this generic message previously hid a unique-index failure, but
  it does not identify the cause of this incident.
- Visible rows and header: the later STATE_UPDATE OPFS reproduction showed that response state can survive
  an AppView id change. Opening telemetry reports `completed` when that retained response exists even if
  the new read fails, which allows the header to return to `Listo`. This explains the combination locally,
  but the duplicate-target fixture induced that failure and does not identify the user's primary error.
- Data risk: the demonstrated paths are reads and cache/snapshot writes; no outbox mutation, remote
  write or destructive reconciliation is initiated by REPORT/PANEL search. Previously valid snapshots
  and visible in-memory rows remain usable. The unknown original SQLite failure could still mean that
  the newest read snapshot was not persisted; reset or cache deletion is not an appropriate diagnostic.
- Minimum incident evidence is now STATE_UPDATE-specific: copy the PWA preparation rows, safe coordinator
  `Ultimas` line, `Last visible UI error`, and affected local-record date/AppView fingerprint while the
  error is present. Retain only browser-console stack frames and Network method, route template, status and
  request id; do not copy response bodies, query values, tokens or database files.

## PANEL KPI Compact Presentation 2026-09-30

- Cause and geometry: KPI modules had a 240 px visual minimum, while the module shell added 6 px outer padding, 12 px content padding and a second bordered KPI card with 16 px padding and its own 120 px minimum. The repeated calculated-at line consumed another row. Because PANEL derives one shared effective row unit before applying persisted `x/y/w/h`, an `h=1` KPI raised that unit to 240 px and enlarged neighboring modules.
- Correction: the KPI visual floor is now 120 px. Only KPI content uses a compact 6 px inset, 4 px title gap and no nested card chrome; TABLE keeps its independent 300 px floor and bounded two-axis viewport. The module title stays at the top, and the value fills and centers in the remaining space. Calculated-at remains in the response/model for diagnostics and snapshot semantics but is no longer repeated in simple or composed KPI presentation. Offline `Offline`/`Datos guardados`, loading, terminal errors and retry remain visible; compact initial loading reuses the shared accessible progress indicator at 28 px.
- Long values: formatting still comes exclusively from the existing KPI formatter. Client does not truncate, abbreviate, round beyond that formatter, or change signs/units. Web derives a bounded `clamp(22px, glyph-ratio cqw, 38px)` from the actual module content width; native retains the equivalent 22-38 px bounded `onLayout` calculation. The numeric line remains single-line inside its own horizontal viewport. If 22 px still does not fit, only that viewport scrolls and the configured module width remains unchanged.
- Layout conversion: with the validated local config `rowHeight: 8`, an `h=1` KPI sets the shared effective unit to 120 px; therefore `h=1` rendered at 120 px and an `h=2` KPI in the same PANEL rendered at 240 px. A TABLE at `h=4` rendered at 480 px and began exactly after the KPI extent. Without an `h=1` KPI, each module still uses `max(its visual floor, h * effectiveRowHeight)`; persisted coordinates and the TABLE height correction are unchanged.
- Real local browser evidence: Windows Chrome 153 used CDP port 9338 and an exclusive profile, Client at `localhost:3003`, Core local through a temporary Windows loopback proxy, and the explicitly validated `.env.local` database `opco_dev at 127.0.0.1:5432/opco_development`. At 1280x900, four quarter-width KPI modules measured 308.2 px wide; `h=1` was 120 px, `h=2` was 240 px, short/percent/composed values used 38 px, the long negative decimal used 27.07 px, and the long integer used 24.53 px. The long two-line title measured 36 px. At 390x844, modules stacked at 355.2 px wide with the same 120/240 px heights, font sizes from 31.58 to 38 px, no module overlap and `body.scrollWidth === 390`. At an intermediate 222 px value viewport, the longest integer reached the 22 px floor and exposed local horizontal scrolling (`scrollWidth 242 px`) without page overflow. No KPI contained `Actualizado`; TABLE remained separated and usable. No screenshot was taken.
- Evidence scope: the existing local PANEL and its real six-row TABLE were used read-only. KPI height/format variants (short, negative decimal, percentage, long integer and composed percentage) were substituted only in the local response in memory through CDP and were never written to Core or SQLite. The 53 focused tests passed and cover compact/larger layout, mixed TABLE distribution, formatting bounds, title/value structure, full-value scroll fallback, loading/error/offline signals and removal of visible timestamps. Typecheck passed; lint completed with zero errors and only the two pre-existing `no-require-imports` warnings in the RECORDS local-DB regression; `git diff --check` passed.
- Technical close 2026-10-01: the complete suite passed 833 tests across 71 files with at most two workers; typecheck, lint and the web build passed; final `git diff --check` passed. The build generated only the ignored local `dist` output and did not publish it. The optional compact loading branch is used only by PANEL KPI initial loading; the original initial and refresh branches remain explicit for Home, RECORDS, workflows, PANEL TABLE and REPORT.

## Consistent Screen Read Indicators 2026-09-30

- Scope: Home, AppView route bootstrap, RECORDS, Attendance/STATE_UPDATE, PANEL and REPORT now use one compact indeterminate read indicator. `Cargando…` means no compatible content is available; `Actualizando…` keeps only content for the same owner/contract/experience/query visible. Empty and terminal error states do not animate. Offline snapshots keep their existing static provenance/unavailability copy and retries; the global header remains the only global summary.
- Query isolation: Home scopes cards by owner+contract and ignores a cache callback after the remote result settles. RECORDS includes owner, contract, entity and debounced search in its visible scope. Attendance scopes day content by date. STATE_UPDATE rejects a response for another date. PANEL retains a module snapshot only for the same normalized dataset query. REPORT retains a result only for the exact period/search query. Existing request sequence or mounted guards prevent late responses from replacing a newer selection.
- Architecture preserved: no request, cache strategy, timeout, retry policy, outbox/write synchronization, SQLite schema, API, dependency or configuration changed. RECORDS remains cache-first; PANEL/REPORT keep exact snapshot rules. Save and load-more spinners remain action-local and are not read indicators. Reduced motion renders a static progress segment; the progressbar has a polite accessible label and no invented percentage.

| Screen | Previous indicator | Current states | Evidence |
| --- | --- | --- | --- |
| Home/list | Generic spinners; no retained-content refresh distinction. | Initial `Cargando…`; cache-first `Actualizando…`; static local-copy notice; empty/error with retry. | Real Chrome/CDP desktop + 390 px; automated scope guards. |
| Route/definition | Centered spinner. | Initial `Cargando…`; existing terminal error/retry. | Automated integration/source coverage. |
| RECORDS | Spinner could coexist ambiguously with rows. | Initial load, compatible cache-first refresh, empty, retained-content error/retry and static offline copy. | Real Chrome/CDP with six local records; automated query guard. |
| Attendance | Separate day/search spinners. | One day/search read bar, date-compatible content, empty/error/retry and existing offline-day warning. | Automated request/date guards; no local Attendance AppView available for real capture. |
| STATE_UPDATE | Separate workflow/search spinners. | One workflow/search read bar, date-compatible response, empty/error/retry and existing offline warning. | Automated request/date guards; no local STATE_UPDATE AppView available for real capture. |
| PANEL | Module spinners replaced content; compatible failures did not keep the module visible. | Per-module initial/refresh bars, compatible TABLE/KPI retained on refresh/error, empty remains terminal. | Real Chrome/CDP showed KPI `Actualizando…` and TABLE `Cargando…`, then six rows; desktop + 390 px. |
| REPORT | Every request replaced the report with a spinner. | Exact-query initial/refresh distinction; compatible report survives refresh/error; changed period/search hides stale results; empty remains terminal. | Automated mounted/query guards; no local REPORT AppView available for real capture. |

- Real visual evidence used Chrome 153 for Windows through CDP port 9337 and the exclusive prior local validation profile, Core at `localhost:3000`, Client at `localhost:3003`, and the explicitly validated `.env.local` PostgreSQL destination `opco_dev@127.0.0.1:5432/opco_development`. Home refresh bars measured 1240x28 px at 1280x900 and 350x28 px at 390x844 while cached cards remained visible. RECORDS refresh measured 1225x28 px with six compatible rows visible. PANEL simultaneously showed a 240x28 px KPI refresh and a 1176x84 px TABLE initial state, then rendered its KPI and six rows at 390 px. Every measured page had `body.scrollWidth === innerWidth`; screenshots showed usable controls and no overlap.
- Automated evidence: the affected run passes 156 tests across 12 files and covers initial vs refresh, success, empty, error with/without compatible content, offline content/unavailability, accessibility/reduced motion, renderer adoption and stale-selection guards. Typecheck passes. Lint passes with only the two pre-existing `no-require-imports` warnings in `records-sync.local-db-regression.test.ts`.

## Offline Preparation Terminal Progress 2026-09-29

### Defect Reproduced And Corrected

- Demonstrated cause: a failed AppView normally became a terminal per-AppView result, but if the
  subsequent SQLite operation that preserved or marked that failure also threw,
  `prewarmOneAppView` rejected into the fail-fast worker pool. The global run published `failed`,
  released its owner+contract single-flight key, and rethrew while sibling workers were still alive.
  Those siblings could then publish `running` after the terminal state, and a later
  Home/session/reconnect trigger could begin a second global run. This explains both a retained
  `Preparando` state and apparent automatic restarts without attributing the issue to PANEL or to
  the request timeout.
- Correction: failure preservation is best-effort and cannot escape the AppView boundary; a
  defensive worker guard converts any other unexpected AppView exception into a completed failed
  result. The run waits for every worker, emits one terminal state, and global setup failure resolves
  after recording that terminal instead of creating an unhandled background rejection. Previous
  ready definitions remain untouched when failure marking cannot be written. Dedupe and all caches
  remain scoped by owner+contract; outbox, write synchronization, SQLite schema, timeouts and
  one-tab policy are unchanged.
- Correlation and header: each run now records a safe `runId` plus its real trigger (`home`, contract
  selection or lifecycle trigger), while diagnostics retain the per-AppView fingerprint, stage,
  duration and result. The sole global header displays a compact real `processed/total` progress
  bar; processed includes successes, skipped AppViews and failures, and does not claim offline
  availability. A failed terminal says `Preparación incompleta · N fallos`, keeps `N/total
  procesadas`, and uses a static warning icon with no spinner, animated bar or working pulse. Existing send errors, conflicts, write
  confirmations and other active operations retain their previous priority; Diagnóstico and normal
  later retry triggers remain available.
- Regression evidence: the focused prewarm test forces one definition failure plus a second failure
  while writing its local marker, leaves another AppView pending, verifies concurrent trigger dedupe,
  a single `2/2` failed terminal with no later `running`, preservation of the previous `ready`
  definition, and a later successful `2/2` retry with a different run id. Header tests cover active
  to completed, active to incomplete, persisted interruption and a later active retry. The focused
  run passed 62 tests; typecheck passed; lint passed with only the two pre-existing
  `no-require-imports` warnings.
- Technical close: the complete suite passed 825 tests across 69 files with at most two workers;
  typecheck and the web build passed; lint completed with zero errors and the same two pre-existing
  warnings; `git diff --check` passed. The generated `dist` remained an ignored local artifact and
  was not published.
- Real local evidence used Core at `localhost:3000`, Expo Web at `localhost:3003`, and only the
  explicit `.env.local` PostgreSQL destination `opco_dev@127.0.0.1:5432/opco_development`. Chrome
  153 for Windows used CDP port 9336 and the exclusive
  `C:\Temp\opco-cdp-offline-progress-20260929` profile. With network latency applied only in that
  profile, the real header showed `1/2 procesadas`: the progress region measured 220x16 px at
  1280x900 and at 390x844, with no page-level horizontal overflow or overlap. Blocking only the
  local RECORDS definition request produced static `Preparación incompleta · 1 fallo`, `2/2
  procesadas`, a static warning icon, opacity 1 and no CSS animation. PWA diagnostics correlated
  `trigger=home`, one run id, `failed`, 2/2 and one failed
  AppView. Removing the block and performing the existing later Home trigger produced a different
  run id and `completed`, 2/2, failed 0. These are browser/Core observations, distinct from the
  controlled API and store regression.

### Reported Panel Incident Not Confirmed

- The exact reported `Panel Protocolos - Piloto` is absent from local PostgreSQL (zero matching
  AppViews), so its assigned AppView ids, workflow configuration and incident diagnostic copy remain
  unavailable locally and production was not accessed. The equivalent local contract had one
  RECORDS AppView and one PANEL; PANEL completed as the existing unsupported/skipped prewarm
  definition and did not execute PANEL datasets. No local fixture or database row was created or
  modified.

### Visual Observation Limit

- The local browser observation without restarts lasted five seconds: during that interval the
  terminal label and request count remained unchanged. This short observation supports the visual
  state check only; it is not evidence of indefinite stability. The no-late-`running` and later-retry
  guarantees come from the controlled regression, not from the five-second browser window.

## PANEL TABLE Configured Height 2026-09-29

- Trace and cause: Core persists TABLE `layout.h` and PANEL `layout.rowHeight` unchanged. Client receives
  `rowHeight` in the assigned AppView config, while the PANEL execution API returns the same module coordinates.
  Client then derives one effective pixel row height before applying
  absolute desktop `top`/`height`. The TABLE-specific 300 px minimum was divided by each TABLE's own `h`,
  so a TABLE-only panel always resolved to `h * (300 / h) = 300 px`; `h=4`, `h=8`, and `h=12` therefore
  produced the same module height. No `maxHeight` caused the clipping: the module and content are flex
  containers, while the row body is the bounded vertical ScrollView around the existing horizontal one.
- Correction: the 300 px TABLE minimum is calibrated to the editor's default TABLE height of six layout
  units, giving a 50 px effective Client unit. A TABLE below six units still raises the shared unit enough
  to keep its own 300 px floor and prevent overlap; heights above six units use that 50 px unit unless some
  other module requires a larger shared unit. Saved `x/y/w/h`, Core's `rowHeight`, KPI rules, and both scroll
  directions remain unchanged. Thus `h=4` is floored at 300 px, `h=8` is 400 px, and `h=12` is 600 px.
- Regression coverage now asserts the TABLE-only `h=4/8/12` sequence, including container height and the
  resolved shared row height. Existing cases continue covering TABLE+KPI distribution, multiple TABLEs,
  narrow stacking, configured coordinates, search/pagination placement, and nested vertical/horizontal
  scrolling. The affected test passed 48/48, typecheck passed, and lint passed with zero errors and the two
  existing `no-require-imports` warnings in the RECORDS local-DB regression.
- Local HTTP evidence used only Core at `localhost:3000` with the explicit `.env.local` PostgreSQL destination
  `opco_dev@127.0.0.1:5432/opco_development`. The synthetic PANEL response was HTTP 200 with six rows, zero
  metrics, four persisted columns, and the requested module `h`; the assigned config retained `rowHeight: 8`,
  and the two-module API response returned TABLEs at `h=12,y=0` and `h=6,y=12`. No API or Core file changed.
- Windows Chrome 153 ran through CDP port 9335 with the exclusive
  `C:\\Temp\\opco-cdp-table-units-20260929` profile. At desktop width, measured module/body heights were
  `300/148 px` for `h=4`, `400/248 px` for `h=8`, and `600/448 px` for `h=12`; search and pagination remained
  outside the body and visible in the captured desktop viewport. With a second TABLE, the first ended and
  the second began at the same pixel boundary (`684 px`) without overlap. At `390x844`, modules stacked at
  the same boundary, the page scrolled vertically, and the table retained a 318 px horizontal viewport over
  635 px of content without page-level horizontal overflow.
- Only the disposable AppView `cmun3d6gy0001vqmugg7k3n62` and its access row were used; deletion was verified
  at zero remaining rows for both. Screenshots and CDP harnesses were temporary local artifacts and were not
  tracked. No production panel or record, migration, dependency, offline snapshot, commit, push, or deploy
  was involved.

## PANEL/TABLE Validation Closure 2026-09-29

- Accumulated Client scope was reviewed on `main`. The functional diff contains only the TABLE-specific
  300 px visual minimum and bounded nested vertical/horizontal scrolling needed for rows and controls to be
  usable without a KPI. Saved layout coordinates and KPI behavior remain intact; all other changes are PANEL
  regressions and documentation. The Core counterpart is limited to initial TABLE columns, repairable opening
  of `columns: []`, and its tests/docs.
- Procedure for an older TABLE with no columns is performed in Core: open the PANEL, open `Módulos`, choose
  `Editar módulo`, select at least one column under `Columnas y diseño`, press the module's `Guardar`, and then
  press `Guardar experiencia`. Reopen the PANEL to confirm the selection persisted before using it in Client.
- Final Client verification passed: `npm test -- --maxWorkers=2` ran 69 files and 822 tests, `npm run build`
  completed the Expo web export and local service-worker generation, and `git diff --check` passed. The build
  output remains local under ignored `dist/` and is not a production publication. Typecheck, lint, and the
  completed Windows Chrome/CDP desktop/narrow-screen verification are reused because Client implementation
  has not changed since those checks.
- The two repository diffs contain no secret, `.env`, local configuration, database, log, generated bundle,
  or other tracked artifact. No production data, migration, dependency, commit, push, deploy, or publication
  was performed. Earlier notes that call `columns: []` repair pending describe the intermediate stage and are
  superseded by the completed Core editor repair documented above.

## PANEL TABLE Standalone Height 2026-09-29

- Cause: PANEL layout used a generic 180 px minimum for every non-KPI module. A TABLE with the editor
  defaults (`layout.rowHeight: 8`, module `h: 6`) therefore received exactly 180 px; its title, search,
  header and pagination consumed the available height and the horizontal ScrollView clipped rows
  vertically. A KPI changed the global effective row height through its 240 px minimum, indirectly making
  the TABLE taller and creating the observed dependency.
- Correction: TABLE now has a type-specific 300 px minimum. The existing layout planner still preserves
  saved `x/y/w/h` coordinates and configured row height; it raises the shared effective row height only
  enough for each module to satisfy its own visual minimum. The table body is a bounded nested vertical
  ScrollView containing the existing horizontal ScrollView, while module title, search and pagination stay
  outside it. No global overflow rule was removed and KPI minimum behavior is unchanged.
- Regression coverage reproduces the old TABLE-only result (`rowHeight: 30`, height 180) and now expects
  `rowHeight: 50`, height 300. It also covers two TABLE modules without overlap, TABLE+KPI retaining the
  prior 120 px effective row height/distribution, mobile stacking without desktop positioning, and the
  bounded vertical/horizontal viewport structure. The affected test file passes 47 tests; typecheck passes;
  lint passes with zero errors and the two existing `no-require-imports` warnings in the RECORDS local-DB
  regression. `git diff --check` is recorded after this documentation update.
- Chrome 153 for Windows ran headless through CDP on port 9333 with the exclusive disposable
  `C:\\Temp\\opco-cdp-table-height-20260929` profile. Core used only the explicit `.env.local`
  `opco_dev@127.0.0.1:5432/opco_development` database and a process-only CORS allowance for Client at
  `localhost:3003`. Pixel captures, not DOM presence alone, confirmed: TABLE-only rows on pages 1 and 2;
  Estado filter and the empty state; search result `María González`; unchanged TABLE+KPI distribution;
  two 300 px TABLE modules meeting exactly without overlap; and a 390 px viewport with no page-level
  horizontal overflow. With six rows, the TABLE body had a 148 px client height and 295 px scroll height;
  scrolling made the final row fully visible while search and pagination remained fixed.
- Only two disposable local AppViews and their access rows were used for TABLE-only and multi-TABLE
  evidence; the existing TABLE+KPI AppView and entity records were read without modification. Legacy TABLE
  configs with `columns: []` remain the separate editor-hydration pending item and were not addressed here.
  No API, offline snapshot, schema, dependency, production, migration, commit, push, or deploy changed.

## Idempotent PATCH Client Technical Closure 2026-09-28

- The reviewed base is `a0d24a6dfc362004fad102bc586c564ef4471601` on `main`; all idempotent
  PATCH Client work remains uncommitted in this worktree. The final inventory is 11 modified files.
- The diff is limited to durable PATCH command recovery in the existing SQLite v10 payload, guarded
  remote reconciliation, affected API/sync tests, the stateful local-database regression, and
  architecture/audit/status documentation. There are no migrations, dependency, configuration,
  credential, local-environment, or generated-artifact changes in the publishable diff.
- Final checks passed with the API destination fixed to `http://localhost:3000`: typecheck, ESLint
  (zero errors and two existing `no-require-imports` warnings in the module-reload regression), 69 test
  files/817 tests with at most two workers, Web export/service-worker generation with SQLite WASM,
  and `git diff --check`. The generated `dist` remains ignored, local-only, and is not a production
  or commit artifact; its bundle contained localhost and not `https://web.opco.cl`.
- The previously approved three Chrome/CDP scenarios remain applicable because functional content did
  not change after them and were not repeated. Evidence remains local Web plus PostgreSQL: OPFS file
  persistence and replay behavior were observed, but raw `sentCommand` was not decoded from OPFS. The
  CREATE-to-UPDATE trace is still not one uninterrupted CDP trace, and the Access Handle/HMR observation
  remains a harness limitation rather than a completed multi-tab validation.
- Core implementing the optional idempotent PATCH pair must be published before this Client. Older
  operations without a durable command retain conservative conflict handling and gain no retroactive
  idempotency. No browser, production, commit, push, deploy, migration, or data write ran in this closure.

## RECORDS Remote Read Replay Guard 2026-09-28

- Cause demonstrated: after Core had accepted an idempotent PATCH whose response was lost, a detail/list
  read reached the shared `upsertRemoteRecords()`. The newer remote version was treated as an external
  conflict even though the UPDATE outbox still held the exact unresolved `sentCommand`; conflict status
  then excluded the operation from replay.
- Correction in the current worktree: the scoped remote upsert and sent-command check run in one SQLite
  transaction. While a valid unresolved `sentCommand` exists, reads preserve local values, its immutable
  values/key/`expectedUpdatedAt`, and `pending_update`. Commands without that descriptor retain the old
  conservative version-conflict behavior; Core-confirmed conflicts and definitive failures remain blocked.
- Stateful SQLite-harness evidence covers repeated remote reads, module restart, exact replay with one
  effective mutation, B preserved while A is recovered, later B synchronization with a distinct key, a real
  later remote-version conflict, legacy UPDATE, and refresh to a newer remote value after A resolves. The
  complete regression file passed 16 tests; the final combined affected run passed 5 files and 176 tests.
  Typecheck and `git diff --check` passed; lint passed with zero errors and two pre-existing
  `no-require-imports` warnings in the source-inspection regression.
- Real validation after the correction used Chrome 153 through CDP with exclusive disposable profiles, the
  actual Expo SQLite Web worker and six OPFS files. The database file persisted across full Chrome restarts
  and grew from 126976 to 131072/135168 bytes. The local export contained SQLite WASM and pointed to the
  process-only same-origin proxy at `localhost:3000`, which forwarded only `/api/v1` to Core local on
  port 3001; PostgreSQL was explicitly `opco_dev@127.0.0.1:5432/opco_development`.
- Lost A (`CDP_SENTCOMMAND_S1_20260928_1700`) was applied once, its HTTP 200 was discarded at
  response stage, and subsequent detail GETs kept A visible/pending without conflict. After restart, Client
  resent the exact key, `expectedUpdatedAt`, and values. PostgreSQL had one `RECORD_UPDATED`, one
  completed PATCH key, and final A; no third PATCH occurred and the final restart had no pending/conflict.
- B during uncertainty (`CDP_SENTCOMMAND_S2_FINAL2_20260928`) survived an offline close/restart.
  The trace was GET, exact replay A, GET preflight, PATCH B with a different key and A's confirmed version,
  then final GET. PostgreSQL ended at B with two mutations, two audits, two completed PATCH keys, and Client
  had no pending/conflict.
- Real later change (`CDP_SENTCOMMAND_S3_FINAL_20260928`) replayed A exactly, then B performed
  remote reads/preflight and became a visible conflict with zero PATCH B attempts. Client retained B while
  PostgreSQL retained the external value; Core recorded A plus the external mutation and only A's keyed PATCH.
- CDP observed behavior, requests, UI and OPFS file persistence, but did not decode `sentCommand` directly
  from OPFS. Preparatory full-document navigation reproduced the known Access Handle/HMR-style limitation;
  valid traces used one SPA instance and proxy gating before restart. Only the indispensable local Web export
  ran; no suite, migration, production, commit, push, or deploy action was performed. SQLite remains v10.

## RECORDS Lost PATCH Response Browser Blocker (Historical) 2026-09-28

- Real Client + Core validation stopped in scenario 1 after demonstrating a product defect. Chrome 153
  used CDP with an exclusive profile; Client was served at `http://localhost:3000`, Core at local port
  3001 through a process-only localhost proxy, and Core used the explicitly validated
  `opco_dev@127.0.0.1:5432/opco_development` database. The runtime loaded the Expo SQLite Web worker and
  its OPFS database file grew while the isolated profile was active.
- Synthetic record `CDP_PATCH_LOST_S1_20260928` started at Cargo=`Base`. Client sent A=`Taller-S1` with
  `clientRequestId=local_c9f8dfbd-433b-4aa1-9acb-be77bf45e5ed` and
  `expectedUpdatedAt=2026-09-28T18:38:05.672Z`. CDP observed the PATCH response-stage HTTP 200 and then
  aborted delivery, so this was a discarded response after Core, not a held response later released.
- PostgreSQL contained Cargo=`Taller-S1`, one `RECORD_UPDATED` audit event (`Base` -> `Taller-S1`), and
  one completed PATCH idempotency row for that exact key. Client retained the local value, but the
  mounted detail persisted `REMOTE_VERSION_CHANGED`/`conflict`; after a full Chrome restart with the
  same profile it still showed Cargo=`Taller-S1`, `Conflicto`, and global `Requiere atencion`.
- Cause: the detail load performs a remote GET after the failed delivery. `upsertRemoteRecords()` treats
  any version change on `pending_update` as an external conflict without checking whether the outbox has
  a recoverable `sentCommand`. `listPendingOperations()` then excludes the resulting `conflict` record,
  so startup cannot replay the completed idempotent command. The outbox descriptor was not extracted
  from the raw OPFS database; its runtime persistence is therefore not claimed independently here.
- Scenarios B-during-uncertainty and real other-user change were not run after this blocker. Two unused
  synthetic bases, `CDP_PATCH_LOST_S2_20260928` and `CDP_PATCH_LOST_S3_20260928`, were also created in
  local PostgreSQL. After evidence capture, all three synthetic records plus their four audits and four
  idempotency rows were removed; zero matching records remain. No functional code, schema, migration, dependency,
  configuration, production data, commit, push, or deploy changed; no suite or build was run.

## RECORDS Idempotent PATCH Integration 2026-09-28

- Client now derives PATCH `clientRequestId` from each UPDATE `intentId` and sends it with the durable
  `expectedUpdatedAt`. The exact command is persisted atomically as `sentCommand` inside the existing
  `pending_operations.payload_json`; SQLite remains schema v10.
- A later B keeps its own visible values/intent in the same row while unresolved A remains immutable in
  `sentCommand`. Recovery resends A directly without GET, consumes Core replay, advances B's remote base,
  then gives B a different key and the normal preflight. No value-equality inference or fallback to an
  unprotected PATCH was added.
- Network/5xx failures retain the exact command and perform one PATCH per sync invocation. Known success,
  conflict, or definitive failure removes only the matching descriptor. A result for superseded A leaves
  B `pending_update`; Core `REMOTE_VERSION_CHANGED` remains a visible durable conflict.
- Compatibility coverage keeps CREATE->UPDATE behavior and handles old UPDATE rows without `intentId` or
  `sentCommand`: they use existing `client_request_id` only for a new protected attempt after preflight.
  A version advanced by a possibly accepted legacy PATCH remains a conflict; no retroactive idempotency is
  claimed. Internal `intentId` is absent from the API body.
- Focused automated evidence uses controlled API behavior plus the stateful SQLite-shaped harness, not a
  real Core, network, browser, or Expo OPFS/WASM runtime. It covers accepted A with lost response and one
  effect, B during uncertainty, module restart, different A/B keys, real remote conflict, repeated network
  failures, legacy rows, and CREATE->UPDATE. Browser validation was intentionally not run in this stage.
- Validation on the final functional content: five affected test files passed with 192 tests and
  `npm run typecheck`, `npm run lint`, and `git diff --check` passed. No
  schema, migration, dependency, configuration, Core, production, commit, push, deploy, full suite, or
  build action was performed.

## RECORDS Lost UPDATE Response Characterization 2026-09-28

- Historical characterization before the idempotent PATCH integration showed that an accepted PATCH
  with a lost response became indistinguishable from another user's edit: the next GET saw a changed
  version, Client preserved local intent, skipped a second PATCH, and reported conflict.
- The integration above supersedes that runtime behavior for commands carrying durable `sentCommand`:
  Client now replays the exact keyed PATCH before evaluating the old base. The real remote-change control
  remains and still produces `REMOTE_VERSION_CHANGED`. Values are never compared to infer authorship.
- Legacy rows without a durable sent command retain conservative behavior and receive no retroactive
  idempotency claim. The original evidence used controlled API behavior and a SQLite-shaped harness, not
  Core, browser, OPFS/WASM, production, or real data.

## RECORDS A-to-B Technical Closure 2026-09-28

- Final automated checks on `main` at `487c970c7238a50d84446481a3ff101092222728` passed: typecheck, lint, 69 test files with 811 tests at two workers, Web build/export with Expo SQLite WASM and service-worker generation, and `git diff --check`.
- The final diff is limited to the SQLite v10 RECORDS intent-preservation correction, scoped `local_id`/`server_id` resolution, mounted-detail refresh after direct sync, and their tests/documentation. There are no schema-version, migration, API/Core, dependency, or configuration changes, and no credentials or generated artifacts are included.
- Automated evidence uses the real persistence and sync functions with controlled APIs and a stateful SQLite-shaped harness. It is distinct from the earlier Chrome/CDP evidence with Expo SQLite OPFS/WASM summarized below; no browser scenario was repeated for this closure.
- The UPDATE A-to-B browser scenario has an uninterrupted retained-response trace and passed without reload after the mounted-detail correction. The CREATE-to-UPDATE final-delivery evidence remains limited: Core/PostgreSQL proved one final remote record with `Bodega`, but the CDP harness did not retain one uninterrupted trace of that final transition, so it is not treated as a complete browser verification.
- During an earlier development/HMR setup, Expo Web emitted a transient `Database not found - nativeDatabaseId[0]` message and remounted. The subsequent clean controlled scenario passed, but the HMR observation was not independently reproduced or investigated and is not considered verified by this closure.

## RECORDS Mounted Conflict Refresh 2026-09-28

- The stale conflict was a mounted-view refresh defect, not a durable conflict left after A completed. While A was in flight, the detail GET observed remote A against B's older base and correctly persisted a transient `conflict`; superseded completion of A then transactionally cleared the conflict fields and restored B as `pending_update`.
- Direct/manual `syncPendingRecords()` completion now publishes the existing RECORDS refresh key for the current session scope, and `RecordDetailScreen` consumes that key. A real conflict remains visible because reload reads the still-persisted `conflict`; only the already-cleared transient conflict disappears.
- Focused evidence passed: the stateful SQLite regression observes persisted conflict B/A before confirmation and pending B with null conflict fields afterward; mounted-detail refresh coverage plus lifecycle, reconnect, and RECORDS sync tests passed (4 files, 53 tests). Typecheck, lint, and `git diff --check` passed.
- Chrome/CDP with an exclusive profile and real Expo SQLite OPFS/WASM reproduced the transient banner. Releasing A's retained HTTP 200 kept the same mounted URL and changed the detail to `Bodega` + `Pendiente` with no conflict, without reload. Six OPFS files remained and the Expo SQLite worker bundle was loaded.
- The independent stale-conflict item is resolved. No schema, migration, API/Core, dependency, configuration, production, or real-data change was made.

## RECORDS Pending CREATE Edit 2026-09-28

- Cause: the detail and edit routes retain `local_id`, but `loadRecordWithOfflineCache()` previously sent that identifier to Core before resolving the scoped SQLite row. Once CREATE assigned `server_id` and the row became synced, Core returned 404 for the local identifier and the fallback deliberately rejected a synced cache row.
- Minimal correction: individual RECORDS loading first resolves by `owner_key + contract_id + entity_type_id + (local_id or server_id)`. A row without `server_id` opens directly from local storage; a row that already has `server_id` refreshes from Core using that remote identity while the original local route remains valid. No schema, API, Core, dependency, or configuration changed.
- Focused automated evidence passed: `offline-records.test.ts`, the stateful SQLite A-to-B regression, and RECORDS sync tests (3 files, 65 tests). The new coverage rejects a Core request using a pending local id and verifies that the same local-id route resolves through `server_id` after CREATE confirmation. Typecheck and lint passed.
- Browser evidence with Chrome/CDP and Expo SQLite OPFS/WASM: Core processed CREATE A=`Taller` while its response was retained; `/record/local_.../edit` opened successfully instead of showing `Registro no encontrado`; saving B=`Bodega` succeeded locally. After release, Core still had exactly one synthetic remote record with A while Client showed durable B pending, and B remained after a full Chrome restart with the same exclusive profile. The runtime loaded the Expo SQLite Web worker.
- Browser completion evidence: Core logged the final PATCH 200 and PostgreSQL contained exactly one matching synthetic record with Cargo=`Bodega`. The CDP harness did not preserve one uninterrupted trace of that final delivery: an aborted Fetch interception contaminated the first disposable profile, and the final clean attempt timed out waiting for a local-id URL after the route had already advanced to `server_id`. The database result proves completion and uniqueness, but the exact final response-release transition remains a harness limitation. No additional product change was made; the separate stale-conflict presentation issue was subsequently resolved and validated as documented above.

## RECORDS A-to-B Browser Validation 2026-09-28

- Environment evidence: Chrome 153 for Windows ran headless through CDP with a dedicated disposable profile, while Expo started with automatic browser opening disabled. Core was guarded against `opco_dev@127.0.0.1:5432/opco_development`; Client used `http://localhost:3000` and the verified private `client-review@operational-core.local` credentials. No habitual browser profile or production destination was used.
- SQLite Web evidence: the runtime loaded the Expo SQLite worker, created six files under the `expo-sqlite` OPFS directory including a 131072-byte database file, and later grew that file to 135168 bytes. After a real page reload while B's PATCH was intercepted before Core, the same OPFS files remained and the detail rendered durable local value `Bodega` with status `Pendiente`.
- UPDATE A-to-B passed for durable data. CDP retained A's HTTP 200 response after Core had applied `Taller`; B was then saved as `Bodega`. B stayed visible and durable, survived reload while its PATCH was held before Core, and synchronized after release. Core ended with exactly one matching remote record and `Bodega`.
- UPDATE presentation observation: before A's retained response was released, detail's remote read saw A and displayed a conflict for local B. Completing A corrected SQLite to pending, but the mounted detail kept the stale conflict label until reload. No B data or outbox intent was lost; this presentation-only issue is resolved by the mounted conflict refresh validation above.
- The original CREATE-to-UPDATE browser blocker is resolved by the scoped local-first identity lookup documented above. The prior run retained CREATE A after Core created one `Taller` record and reproduced `Registro no encontrado` at `/record/local_.../edit`; the current run opened that same route shape and saved B locally. No v11, schema, migration, or Core change was needed.
- Compatibility and automated evidence remain valid: legacy operations without `intentId` fall back to `client_request_id`; API bodies exclude `intentId`; the final complete suite passed with 69 files and 811 tests at two workers, and Web export/service-worker generation passed with Expo SQLite WASM included.

## RECORDS Consecutive Edit Preservation 2026-09-26

- SQLite v10 RECORDS outbox payloads now carry a local intent identity. Completion, retry, definitive failure, and conflict handling only mutate the intent they actually sent, so a later edit remains locally visible and durable.
- When CREATE is confirmed after a later local edit, the existing outbox intent is converted transactionally to UPDATE with the confirmed server id and remote version. UPDATE confirmation refreshes that same remote base without replacing the later local values; the next preflight still detects genuine remote changes as conflicts.
- Focused coverage uses the real local persistence and RECORDS sync functions with a controlled API and a stateful SQLite-shaped harness. It covers A-to-B preservation and resend, module reload, remote conflict, network failure, late A failure/conflict, and CREATE-to-UPDATE without duplicate creation. It does not exercise Expo Web's real OPFS/WASM SQLite engine or production data.

## Recovered Client Improvements 2026-09-24

- The validated candidate restores four independent changes on base
  `84c6d21a2692b3d26cd3072e01aa0d7303520686`: KPI module titles without a duplicate metric label,
  RECORDS read/send error wording, the unified header with scoped offline-preparation status, and
  per-run entity-definition request deduplication.
- The complete pre-consolidation tree, including the incomplete SQLite v11/outbox experiment and its
  tests, is preserved at
  `/home/dannysilver/dev2026/backups/opco-client/2026-09-24-pre-consolidation-v11-full-84c6d21`.
- At that recovered candidate SHA, consecutive RECORDS edits during synchronization remained unresolved
  and no v10 reconstruction or v11 migration was active. The current v10 correction is documented above.
- The 13 recovered implementation/test files are byte-identical to the validated candidate at
  `/home/dannysilver/dev2026/backups/opco-client/2026-09-24-four-patches-validation-84c6d21`.
  The persistence and sync files remain identical to base `84c6d21a2692b3d26cd3072e01aa0d7303520686`,
  and SQLite remains at schema v10. The matching candidate passed typecheck, lint, 799 tests, and
  the production Web build.
- Local visual review confirmed the RECORDS experience, the PANEL table, and a KPI that shows only
  its module title with value `1`. Failed and interrupted offline-preparation transitions were not
  manually verified and remain an explicit visual follow-up.

## PANEL Related Fields Release 2026-09-22

- Client moved by fast-forward from `8805de170aff78ae191e71e6f94a970c67fc3f89` to functional SHA `fff8aaf9125d8f30a16906feb11606a796d7d1d9` after Core `90dd4b909a7a0d83553cf518ec7488d121d00a1b` was active and ready. Railway reported `success` for that exact Client SHA. The public HTML serves `entry-81e6d5a243671168fa2d1a0581e6d736.js`, matching the validated local Web export; the bundle contains `relatedFields` and `related:` markers.
- Client resolves filter metadata through the selected direct source relation and cached target definition, and formats MANY target values in one TABLE row. Existing PANEL configs remain compatible. Typecheck, lint, full Vitest (790 passed), and Web build passed. No production AppView, entity, record, environment, or storage change was made for this release.
- Compatible rollback: revert Client to the prior SHA above, then Core to `8882cd4d9eabcc7d47c9aeb02c2c53583d2f8c1b` with forward commits/redeploys. If related fields are configured later, remove them while new Core is active before its rollback. The local screenshot confirms related Categoria selection only; production columns, filters, and offline behavior remain manually unverified.

## PANEL Release 2026-09-22

- Client moved by fast-forward from `d6142589656d5282be0c6f62f36019d0da5aafe0` to
  `4e401a017f82dee46d50b17b1c6a34070d55538c`, after Core
  `a8e08724d62792e29397ca2d0356070167290abe` was active and ready. Railway reported
  `success` for the Client service on that exact commit. The public site serves
  `entry-609278ef5c01c25ef0698d10c18f7ca2.js`, matching the validated local web export;
  that bundle contains typed-filter and `moduleResults` markers.
- The same Client tree passed typecheck, lint, full Vitest (789 passed), web export, and service
  worker generation. No AppViews, records, local storage, or environment configuration changed.
- Compatible rollback order: revert Client code to the prior SHA above, then Core to
  `aae812b97907f5b8e8b9754dcfa16b892404d0ab` if needed, using forward commits/redeploys
  rather than force push. Older Client shows composed KPI as unavailable (`-`), not recalculated.
- Manual verification of Core save feedback, Client filter controls, offline selections, and KPI
  presentation is still pending; no manual validation is claimed.

## PANEL Metric Composition 2026-09-21

- Client renders Core's `moduleResults` for composed KPI modules; it formats the received value
  and reason without recalculating A/B. Existing KPI and TABLE modules retain their paths.
- Results come from one matching PANEL response or snapshot. Filter query keys and request sequence
  guards prevent showing a prior selection during a new load or accepting a late response.
- Publish Core first, Client second, and only then configure composed KPI modules. An older Client
  displays a composed KPI as unavailable (`-`); it does not calculate A/B. Existing KPI and TABLE
  modules remain compatible.
- Validation: typecheck, lint, full suite (788 tests), and web export with service-worker generation
  passed. Manual review remains for the editor flow, offline selection changes, and responsive
  presentation; no manual validation is claimed here.

## PANEL Filters And Grouping Review 2026-09-21

- PANEL sends normalized filter values to Core and keys offline snapshots by filter values,
  dataset, pagination/search, scope, and config revision. Clearing a text input removes its
  filter key from subsequent queries.
- Client now reads bound entity definitions through the existing definition cache and renders typed
  filter controls. Required selections block only bound dataset requests; independent datasets
  continue. Options send internal values, relations send record ids, and empty optional controls
  are absent from requests and snapshot keys. This does not change metric conditions or KPI
  composition calculations. Typecheck, lint, full suite (789 tests), and web build passed; manual
  checks of controls and offline behavior remain pending.
- Dynamic metric breakdown by a dataset field is not yet a Client response or visualization type.

## Visibility Investigation 2026-09-21

- Case remains open: `showInClient` stays checked after saving, and the field is reportedly absent
  from full record detail. The earlier `showInClient=false` explanation does not cover this case.
- Full detail fetches the entity definition and record independently when opened. Network definitions
  replace the in-memory definition and are written to SQLite cache; cache is used when the request
  fails. RECORDS detail may use a locally pending or cached record value. Detail includes active
  fields only when their formatted record value is nonempty; it does not use `showInClient`, an
  AppView field selection, or a field-count limit.
- The unresolved case needs the field's presence/type/key in the definition and that key's presence
  and emptiness in the individual record response, then comparison with the displayed detail.
- In a clean worktree based on `origin/main`, generic RECORDS rendering was traced without touching
  local storage or production data. RECORDS Client summaries use `showInClient` when it is explicitly
  present, otherwise they fall back to `showInList`.
- Therefore `showInList=true` with `showInClient=false` is expected to show the field in the Web
  record list but hide it from compact Client record cards. Full Client record detail remains
  unfiltered by `showInClient`.
- The definition cache replaces cached definitions with the fresh API definition, including explicit
  `showInClient=false`, so the normal network reload path updates cached visibility without special
  invalidation code in Client.
- No name-based special case was found for Personas, Estatus, Estado, or internal record status.
  Dynamic status-like fields are rendered according to their field metadata and option definitions.

## Stabilization Closed

Selective stabilization was published to production at
`2833b7becb922d6c0476d8841958b81e3c6d5c0c`. The user confirmed that RECORDS loads and supports
search, and that Attendance shows the list and counter for the selected date. The local environment
remains separated; ENV-024, local destinations, development tooling, seeds, credentials, and guards
were not published.

The responsive header follow-up was published at
`351005db9ee8e3b7fb31011a12f3e986d58b5e24`.

The absence of an automated test against Expo Web's real OPFS/WASM engine remains a coverage
limitation, not an open incident.

## Header And Save Feedback Closed

- Visual review at 390 px with "Daniel Esteban Silva Cruz" demonstrated that placing the user and
  Diagnostics in the same compact actions zone allowed Diagnostics to overlap the brand. Compact now
  uses three explicit rows: brand/navigation with Diagnostics, avatar with the wrapping full name,
  and the centered status indicator. The user confirmed the correction at 390 px: brand and
  Diagnostics remain separate, the complete user name is visible, and status is centered.
- Widths 1024 and 1280 retain three equal flexible desktop zones, which centers status against the
  complete header. The status indicator remains informational and separate from the Diagnostics
  button. The user confirmed the desktop header at 1024 px.
- RECORDS reports local success only after its atomic SQLite record/outbox save resolves. Attendance
  and STATE_UPDATE do the same for offline saves and report remote success only after a successful
  write response.
- Write confirmation outranks concurrent read activity, while durable errors and conflicts retain
  priority. Feedback is scoped by user, contract, and AppView; expiration requires the matching
  monotonic presentation id, so an older timer cannot clear a newer result. Once cleared, the resolver
  presents the current connectivity, sync, pending-work, or read state.

No synchronization, outbox, configuration, or data behavior changed in this review. The requested
compact and 1024 px visual checks are complete.

Validation passed: complete suite (68 files and 784 tests), TypeScript, lint, `git diff --check`, and
web export plus service-worker generation. The habitual export first inherited a Metro cache entry
from another worktree; rebuilding with an empty bundler cache passed.

Offline/outbox behavior remains documented in [`STATE_UPDATE.md`](STATE_UPDATE.md); broader client
architecture and future scope remain in [`CLIENT_ARCHITECTURE.md`](CLIENT_ARCHITECTURE.md).

### 2026-10-07 — Cierre de identidad/current STATE_UPDATE v10 y adaptación uniqueness

Corrección local completada, sin publicar. El bloqueo de representación documentado el 06 quedó
resuelto: normalizeStateUpdateUniqueness admite cadenas históricas y el objeto {mode:...} de Core
para none/subject/subject-date, rechazando desconocidos con INVALID_STATE_UPDATE_UNIQUENESS.
API y caché get/list/write entregan la misma representación interna. Definiciones legacy válidas
se leen sin reescribir almacenamiento; inválidas producen definición/status error controlados.
Core no cambió. No se alteraron outbox, claves de intención/idempotencia, esquema ni índice UNIQUE.

Se activa el arreglo scoped para subject/append/dateFieldId: dos eventos remotos con igual sujeto
y Fecha permanecen separados; current y latest reutilizan el mismo evento y se conserva el
contenido completo de current. Se reutiliza el alias legacy del mismo evento sin reset de caché.
Current offline: fecha configurada DESC/ID remoto ASC, sin filtro por fecha de consulta para
historia synced, excluyendo fechas ausentes y manteniendo el overlay pendiente de consulta.
La ausencia de fecha autoritativa no se sustituye por la fecha consultada.

Cobertura: ambos productores pasan el total esperado en respuestas completas; contenido
insuficiente impide reconciliación y complete. La cobertura exige IDs únicos realmente
persistidos (no el número de referencias current/latest). Marcadores legacy sin prueba se
leen partial en el modo acotado. Pendientes/conflictos y rollback permanecen protegidos.

Regresiones red antes del cambio de boundary: 11 fallos por objeto no normalizado/configuración
inválida aceptada, con los nueve casos previos verdes. Tras el cambio,
src/lib/state-update-remote-snapshot.test.ts tiene 26 casos PASS, incluyendo raw API -> prewarm
-> SQLite cache -> hidratación, caché histórica, tres modos/string/object, rechazo de valores
desconocidos, contenido incompleto y conservación de extras completos del current.
Checks finales afectados: 13 archivos/369 pruebas PASS; typecheck PASS; lint de ocho archivos
afectados PASS; git diff --check PASS. Export web temporal + SW PASS; sin escribir dist.
Se ejecutaron API, cache, prewarm, SQLite/local-db, state-update/offline/conflictos/sync,
Attendance y lógica de workflows. No suite completa ni experimentos v11.

Fixture Core/PostgreSQL local (DATABASE_URL de .env.local explícita en ambos procesos, guard
localhost/opco_development): misma configuración acreditada, relación ONE Procedimiento,
uniqueness.mode=subject, append, Fecha DATE y Revisión TEXT opcionales, Estatus SELECT obligatorio
con opción/valor sintético explícito VALIDADO_SYNTHETIC. El default de producción sigue
desconocido; no se inventó. Un procedimiento TOLVA, eventos A/R1 y B/R99 con Fecha 2026-10-04,
IDs A<B, B modificado después, fecha consultada posterior. Usuario/organización/contrato/AppView
nuevos y sintéticos; no se escribió en producción.

Chrome con perfil exclusivo nuevo, API/Client localhost:19420/19421 y OPFS real:
- Online TOLVA mientras preparación de fondo estaba retenida: navigator.onLine=true,
  HTTP GET workflow 200, sujeto y current R1 visibles, dos filas/dos IDs remotos, sin error.
- Tras liberar preparación: complete/total=2/contentVerified=true; siguen dos eventos.
- Búsqueda offline tras el recorrido online: sujeto/current R1 y ambos eventos persistidos;
  sin duplicados, fechas propias conservadas, sin Error finalizing statement observado.
- Cierre completo: 0 procesos Chrome del perfil. Core y Client HTTP propios detenidos.
  Reapertura del mismo perfil con red emulada offline antes de cargar la ruta: SW activo,
  crossOriginIsolated=true, OPFS conserva dos IDs y current R1; sin error SQLite observado.

Esta secuencia reproduce el recorrido online aclarado por el usuario y la persistencia tras cierre;
no representa el almacenamiento productivo ni prueba por sí sola su sentencia SQLite primaria.
Preparación concurrente controlada de una AppView sintética, no el inventario productivo 10/11.
La versión histórica es anterior a la consulta; el empate además comprueba el ID ascendente.

Inventario de esta continuación: opco-api.ts y app-view-definitions-cache.ts (normalización),
local-db.ts (boundary cache y controles de contenido/fecha), state-update-offline.ts y productores
app-view-prewarm.ts/StateUpdateWorkflow.tsx (total esperado), regresión remota extendida y estos
tres documentos. local-db.test.ts conserva el matcher ajustado de la etapa anterior.
Todos los pendientes ajenos y las pruebas anteriores de snapshot-date/conflictos están intactos
por comparación SHA256; Core limpio en 6ed194af04717073fedb3087eb4ad836b234014a, Client main
en 76babead92d82239fcc9ac78f3e1e1d6b3df939d, index vacío.

Fixture eliminado: 0 objetos propios en nueve modelos comprobados. Perfil, credenciales,
build temporal y procesos propios retirados; no se borraron cachés habituales. Evidencia
sanitizada fuera de Git en backups/state-update-uniqueness-close/2026-10-07.
Sin commit/push/deploy, V11 pausado. Error finalizing statement productivo sigue abierto,
pendiente de correlación; problema independiente entre AppViews y caso sin fecha no retomados.


### 2026-10-07 — Lote STATE_UPDATE v10 listo para publicar: cierre técnico

El lote publicable se delimita contra Client main 76babead92d82239fcc9ac78f3e1e1d6b3df939d:
7 archivos de implementación/prueba existente, 2 regresiones nuevas y 3 documentos con sólo
las secciones de cierre de identidad/current/uniqueness y este cierre técnico. No se publican
las notas intermedias de diagnóstico ni los demás pendientes documentales.

Checks completos con máximo dos workers: árbol de trabajo 77 archivos/927 pruebas PASS;
HEAD + lote seleccionado aislado 76 archivos/923 pruebas PASS. Los cuatro casos de diferencia
son dos caracterizaciones V10 experimentales y dos diagnósticos entre AppViews, excluidos del
lote. No se modificaron ni retiraron esos pendientes. Typecheck PASS, lint completo PASS
con 0 errores y 2 advertencias preexistentes de require() en
src/sync/records-sync.local-db-regression.test.ts:182/183, build:web/export/SW PASS, diff-check PASS.
Build realizado en copia temporal, con endpoint localhost, sin copiar .env ni sobrescribir
el dist habitual. No se cambiaron dependencias, migraciones, esquema ni Core.

Revisión: definición cacheada objeto/string se normaliza sin reset/rewrite al leer; un modo
inválido da error controlado. Una fila legacy synced del mismo evento conserva su alias.
Un evento perdido por una versión anterior exige hidratación online exitosa para recuperarlo:
no puede reconstruirse a partir de una cobertura antigua. Los marcadores antiguos sin prueba
son partial, y total de contenido insuficiente impide complete/reconciliación destructiva.
Las identidades y serialización efectiva de intenciones/outbox/idempotencia siguen intactas;
las filas no synced y conflictos no se sobrescriben. Lookups/lectura/reconciliación filtran
owner/contrato/entidad/AppView y current además sujeto. Attendance/subject-date/sin fecha
retienen sus caminos anteriores; tests completos de los consumidores pasan. El UNIQUE v10
entre AppViews distintas permanece como limitación independiente, sin corrección en este lote.

Evidencia Chrome/OPFS reutilizada: SHA256 de todos los archivos funcionales finales coincide
con el contenido validado en backups/state-update-uniqueness-close/2026-10-07. Online con
preparación concurrente, offline y reapertura sin servicios conservan R1 y dos eventos.
No hay riesgo funcional nuevo que justifique repetir navegador o fixtures. Alcance: fixture
sintético completo de dos eventos/una AppView; no datos productivos, native, múltiples tabs
ni garantía de vigente global con snapshot parcial. Error finalizing statement productivo
permanece sin correlación concluyente de sentencia/causa primaria. V11 pausado.

Parches e inventario verificables: backups/state-update-technical-close/2026-10-07,
state-update-implementation.patch y state-update-documentation.patch; ambos aplican sobre
el HEAD indicado y reproducen exactamente los archivos seleccionados. Sin secretos, .env,
configuración local, bases SQLite/PostgreSQL, logs, builds ni experimentos en el lote.
Main, índice y pendientes excluidos se conservan. Sin commit/push/deploy.

Inventario exacto de archivos y hunks:

- src/lib/app-view-definitions-cache.ts: todos los 2 hunks actuales pertenecen al lote.
- src/lib/app-view-prewarm.ts: todos los 1 hunks actuales pertenecen al lote.
- src/lib/local-db.test.ts: todos los 1 hunks actuales pertenecen al lote.
- src/lib/local-db.ts: todos los 22 hunks actuales pertenecen al lote.
- src/lib/opco-api.ts: todos los 3 hunks actuales pertenecen al lote.
- src/lib/state-update-offline.ts: todos los 4 hunks actuales pertenecen al lote.
- src/renderers/workflows/state-update/StateUpdateWorkflow.tsx: todos los 3 hunks actuales pertenecen al lote.
- src/lib/state-update-snapshot-date.test.ts: archivo nuevo completo.
- src/lib/state-update-remote-snapshot.test.ts: archivo nuevo completo.
- docs/STATE_UPDATE.md: sólo desde «## Cierre v10: uniqueness normalizado, identidad remota y current offline — 2026-10-07» y el nuevo cierre técnico; el resto del diff se excluye.
- docs/STATUS.md: sólo desde «### 2026-10-07 — Cierre de identidad/current STATE_UPDATE v10 y adaptación uniqueness» y el nuevo cierre técnico; el resto del diff se excluye.
- docs/OFFLINE_FIRST_AUDIT.md: sólo desde «### 2026-10-07 — Cierre local v10: integración uniqueness/current/identidad aprobada en fixture» y el nuevo cierre técnico; el resto del diff se excluye.

Excluir íntegramente src/lib/state-update-conflict-resolution.test.ts (2 caracterizaciones
entre AppViews), src/lib/sqlite-projection-v10-open.experimental.test.ts y tests/experiments/*.
Los demás hunks documentales previos (V11, SQLite/productivo, caso sin dateFieldId y etapas
intermedias) quedan en el working tree; no se eliminan ni se preparan.


## 2026-10-07 — Consistencia Inicio/workflow y copia de cobertura STATE_UPDATE

Causa local demostrada: Inicio leía el mismo marcador diario sin dateFieldId,
historyMode ni uniqueness. Omitía la validación existente que degrada a partial los
marcadores antiguos sin contentVerified=true para subject/append/con fecha. Inicio y
workflow ahora construyen su scope con buildStateUpdateCoverageScope. El lector conserva
sus reglas; no se escribe ni promociona ningún marcador.

«Copiar State Update», en la pestaña STATE_UPDATE del diagnóstico compartido, conserva
el diagnóstico home_local_today para las AppViews con definición local. Además copia
visible_workflow para la AppView visible: fecha seleccionada y configuración efectivas
obtenidas del estado/response del workflow mediante el contexto de actividad existente.
El shell proporciona la AppView de la ruta visible. La copia toma ese contexto al pulsar;
la fecha del workflow nunca se infiere del reloj ni del marcador de Inicio. Al cambiar
fecha se actualiza el contexto en memoria; al abandonar/cambiar scope se descarta.

Cada sección incluye queriedDate (o all si no hay campo fecha), markerPresent (marcador
válido leído), status efectivo, contentVerified (null si falta), downloadedThroughPage,
pageSize, total y lastSuccessfulRefreshAt. Scope identificado por fingerprints existentes
de owner/contrato/AppView/entidades/campo fecha, más uniqueness/historyMode. No incorpora
valores de registros, nombres ni IDs crudos en las nuevas secciones. status se lee con
la validación existente: no equivale al status crudo almacenado de un marcador legacy.

homeDateSource=local_today y visibleDateSource=workflow_context; never_clock distinguen
los dos orígenes. visible_workflow exige coincidencia entre la ruta, la actividad y el
owner/contrato/AppView. Si faltan contexto o respuesta efectiva, o hay un scope anterior,
se informa availability=unavailable y visibleWarningExplanation=not_established;
expresamente el marcador de Inicio no explica el aviso visible. Si el scope es conocido
pero carece de marcador, se exporta su propia queriedDate con markerPresent=false y
status=absent, sin sustituirlo por otro día. Definiciones no cacheadas se distinguen de
marcadores ausentes. Attendance no publica este contexto ni entra en el colector de Inicio.

La prueba de latest no acredita todos los sujetos ni sus vigentes.
subjectsLastFullRefreshAt refleja únicamente la evidencia de hidratación previa de la
entidad fuente: subjectsAvailability=previous_full_refresh o unverified.
currentCompleteness=not_certified siempre, porque no existe un marcador que acredite
la totalidad de vigentes. No se infiere cobertura completa desde filas visibles.

Regresiones locales: wiring Inicio/workflow/helper, complete/partial y marcadores antiguos;
copia presente/ausente; distintas fechas de Inicio/selección con marcadores distintos;
texto del camino real del botón capturado en un destino clipboard de prueba; ausencia
de valores/PII y de escrituras al copiar; contexto ausente, fechas cambiadas, salida y
reportes tardíos; rechazo de owner/contrato/AppView/scope/type distintos; aislamiento de
Attendance y separación latest/sujetos/vigentes. SQLite real en memoria mediante harness
Python y singleton de producción. Las conexiones de componentes/botón se comprueban
estructuralmente; no se afirma una nueva prueba manual de navegador ni clipboard del SO.

La copia lee el marcador vigente al pulsar, no un marcador histórico congelado cuando
apareció el aviso. Preparación concurrente puede haberlo actualizado entre ambos instantes:
los metadatos exportados sirven para correlacionar, pero no prueban por sí solos la causa
del mensaje previo. Una definición o respuesta no disponible no se inventa ni se sustituye.

Validación final del lote aislado: 940 pruebas en 77 archivos con máximo dos workers
(17 regresiones propias); typecheck PASS; lint global PASS, 0 errores y las 2 advertencias
require preexistentes de records-sync.local-db-regression.test.ts:182/183; build web y
service worker PASS sin .env/.env.local; diff-check PASS. Árbol HEAD + 12 archivos/hunks
seleccionados, sin V11, diagnósticos independientes ni sus pruebas. Los bytes funcionales
coinciden con el workspace; las secciones documentales previas permanecen intactas.
Parche e inventario verificables conservados en
/home/dannysilver/dev2026/backups/state-update-coverage-close/2026-10-07/ fuera de /tmp.
No cambia preparación, paginación, descargas, persistencia, escrituras/outbox, conflictos,
sincronización, esquema, Core ni dependencias. El nuevo contexto sólo vive en memoria y
usa el ciclo de actividad existente. V11 pausado; sin producción, commit, push ni deploy.
La validación manual productiva tras 01b07b5 acredita lectura y persistencia tras reapertura
offline, no escrituras/sync ni cobertura completa. La causa del aviso productivo y la
causa primaria de Error finalizing statement siguen sin correlación concluyente.

## 2026-10-07 — Preparación de vigentes STATE_UPDATE, sin historial completo

Implementación local, sin commit/push/deploy: para `subject + append + dateFieldId`, prewarm recorre toda la lista origen preparada y consulta cada `subjectRecordId` con `pageSize=1`; persiste exclusivamente `subjects[].current` mediante el snapshot existente. Reutiliza el pool de cuatro por AppView. Un marcador SQLite v10 en `app_metadata`, separado de latest y con scope/configuración completos, sólo certifica current tras comprobar la fuente completa y la persistencia por sujeto; diferencia vigente, ausencia explícita, fallo y consulta no acreditada. El diagnóstico copia únicamente cantidades/metadatos del marcador.

Fixture local Core/PostgreSQL: 130 sujetos y 217 eventos. Primera apertura offline sin visita previa y cierre/reapertura de Chrome/OPFS con ambos servicios detenidos conservaron D0, V1, V115 y R1 (empate Fecha/ID); sujeto 129 sin versiones. Cache: 136 eventos distintos, 117 sujetos con evento, 13 sin versión. Current completo para 130; latest sigue parcial 20/217. El cierre corrigió el conteo anterior: 262 eventos de red CDP, pero una preparación `home` con 131 GET (uno global y 130 por sujeto), sin búsqueda online. El capturador no guardó el método HTTP; el doble conteo es compatible con los preflight CORS locales. El marcador de vigentes midió 4.968 ms en el entorno local, sin estimación productiva. No se alteraron triggers ni se descargó todo el historial.

Checks: 168 pruebas afectadas/8 archivos, máximo dos workers; typecheck, lint (0 errores, 2 warnings previos), export temporal web para CDP y diff-check aprobados. Fixture PostgreSQL propio eliminado, cero restantes. Contrato, inventario y límites en la nueva sección de `docs/STATE_UPDATE.md`; evidencia y parche incremental preservados fuera de /tmp en `backups/state-update-current-preparation/2026-10-07/`.

Ajuste DATE previo preservado por separado, igual que V11, diagnósticos y pendientes ajenos. Main y su HEAD siguen intactos; Core no se modificó. No se probó sincronización de escrituras productivas. La causa exacta del incidente productivo `Error finalizing statement` sigue sin correlación concluyente.

## 2026-10-07 — Cierre preparación de vigentes y DATE: BLOQUEADO

Candidato de 12 archivos/hunks delimitado, incluyendo DATE y excluyendo V11/pendientes independientes. Código funcional idéntico al ensayo Chrome/OPFS anterior; no se amplió implementación. Main/HEAD 9b8eff7fa291abef337afa38c53b05a273d0acc4 e índice intactos; Core sin cambios.

Se corrigió la interpretación de 262 eventos CDP: SQLite OPFS sintético conserva una preparación `home`; Core registra 137 GET del fixture, seis del benchmark y 131 de preparación (uno global + 130 por sujeto). El runner no repitió preparación online deliberadamente. El contador no guardó métodos/tipos; el doble conteo es compatible con preflight CORS entre los puertos locales, sin evidencia individual archivada de OPTIONS. Las repeticiones deliberadas de las regresiones unitarias son independientes. No se demostró duplicación automática ni se cambiaron disparadores. Los 4.968 ms de vigentes y 7.684 ms del run completo son mediciones locales, sin estimación productiva.

Checks del candidato aislado: **953 pruebas/78 archivos**, máximo dos workers, typecheck, lint (0 errores, 2 warnings previos), build web/SW y diff-check aprobados. Chrome/OPFS previo reutilizado sólo para fixture limpio, primera apertura y reapertura; no acredita compatibilidad de los nuevos escenarios de revisión.

**Bloqueo demostrado en revisión:** dos regresiones fuera del candidato fallan con SQLite real antes/después de reabrir: current remoto nulo conserva un vigente synced anterior visible; current remoto con fecha menor que un evento antiguo cacheado no gana offline. En ambos casos el marcador termina complete y contiene el resultado autoritativo correcto. El lector selecciona de todo el historial cacheado e ignora el resultado guardado por sujeto. Por tanto no se declara listo para publicar, aunque los checks generales pasen.

Propuesta mínima sin implementar: usar la autoridad persistida por sujeto para seleccionar el current remoto en su scope, preservando overlays pendientes/conflictos e historial. No borrar cachés, descargar todos los eventos ni cambiar esquema, criterio de Core o outbox. Detenido antes de ampliar la corrección. DATE permanece validado como ajuste visual separado.

Parche candidato/inventario verificables y evidencia del bloqueo en `backups/state-update-current-preparation-date-close/2026-10-07/`; `readyToPublish:false`. Detalle de archivos/hunks y causa en la última sección de STATE_UPDATE. Pendientes excluidos conservados byte a byte. V11 pausado y causa productiva exacta de Error finalizing statement todavía abierta. Sin producción, commit, push ni deploy.


## 2026-10-07 — Cierre final preparación/current offline/DATE: listo localmente

El bloqueo anterior queda resuelto dentro de los mismos doce archivos del lote. El lector honra la autoridad persistida y compatible por sujeto después del overlay pendiente/conflicto: evento exacto o null explícito. Fallo, ausencia o incompatibilidad mantienen el fallback conservador sin certificar complete. Valida referencias reales y fuente antes de acreditar cobertura; no reescribe marcadores ni elimina historial/outbox. Attendance, escrituras, esquema v10 y DATE preservados.

Las dos regresiones bloqueantes están integradas y pasan tras reabrir SQLite, junto con compatibilidad de marcadores, scope, referencias y pendientes/conflictos. Lote aislado: **966 pruebas/78 archivos**, máximo dos workers; typecheck, lint (0 errores, 2 warnings previos), build web/SW y diff-check PASS.

Chrome/OPFS con caché previa: Core local confirma V115 y null del sujeto 129; preparación home seguida de dos aperturas frías offline con cierre completo, servicios detenidos y mismo perfil intacto conserva ambos resultados. Los dos eventos obsoletos permanecen en historial: 138 filas, 130 resultados current verificados, 13 null; latest parcial 20/217. El primer intento de navegación dura encontró OPEN_FAILED / Invalid VFS state antes del lector; sin modificar código ni almacenamiento, cierre completo permitió validar las dos aperturas frías. Este impedimento de arranque queda separado y sin causa investigada.

Conteo corregido: **una preparación home, 131 GET** (global +130 por sujeto). Los 262 eventos anteriores no demostraban dos preparaciones y no archivaron métodos. La captura nueva sí distingue 131 GET/131 OPTIONS. Los 4.968 ms anteriores y 9.485 ms actuales son mediciones locales, sin estimación productiva. No se cambiaron disparadores.

Parche/inventario/hashes duraderos: backups/state-update-current-authority-close/2026-10-07/. Doce paths, excluidos V11 y pendientes independientes byte a byte. Fixture propio eliminado, procesos cerrados, perfiles conservados. Evidencia automatizada CDP, sin revisión manual nueva ni validación de escrituras productivas. Main/HEAD e índice preservados, Core sin cambios. Sin producción, commit/push/deploy. V11 pausado; causa exacta productiva Error finalizing statement sin correlación concluyente.

## 2026-10-09 — Attendance: diagnóstico de modificación offline, sin corrección

Recorrido local Core/PostgreSQL + Chrome/OPFS real: CAPACITACIÓN → PRESENTE online requiere confirmar overwrite con la versión del conflicto y pasa. Offline no muestra esa confirmación; conserva identidad/base/intención pero omite overwrite. Reconnect devuelve HTTP 200 CONFLICT / CURRENT_VALUE_DIFFERS con base exactamente igual a la versión remota, una intención y un intento. No se demostró pérdida de versión, confirmación aceptada o intervención de otro escritor. Contrato exige autorización explícita además de versión coincidente; propuesta mínima, no implementada, en docs/ATTENDANCE_OFFLINE_CONFLICT_DIAGNOSIS.md.

Sólo documentación y dos regresiones de handlers; 12 pruebas handlers, 18 sync y 3 overwrite Core PASS; typecheck/lint focalizado/diff-check PASS. Sin suite completa, build ni cambio funcional. Fixture propio eliminado y procesos cerrados; perfiles preservados. Pendientes ajenos intactos, V11 pausado; sin producción, commit/push/deploy. No se extrapola la rama local a producción sin su petición/respuesta.

## 2026-10-09 — Attendance: confirmación mínima del reemplazo offline

Cambio sólo en AttendanceWorkflow.tsx: modal existente antes de reemplazar offline un vigente remoto synced compatible; cancelar sin fila/outbox, aceptar con intención y base copiadas. La base explícita confirmada prevalece sobre la selección; guardias por scope/secuencia y selección offline protegen respuestas tardías. Persistencia atómica/sync existentes, sin cambios. No se autorizan operaciones antiguas ni conflictos por lectura; creación/mismo valor/pendientes conservan su recorrido.

Chrome/OPFS definitivo: CAPACITACIÓN online → aceptar PRESENTE offline → cerrar Chrome y detener ambos servicios → reabrir mismo perfil offline. Misma intención/autorización/base, cero intentos; al iniciar servicios/reconectar, UPDATED en la misma fila remota, una fila synced, cero pendientes. Control con lectura fresca y cambio remoto posterior: EXPECTED_UPDATED_AT_MISMATCH, intención/base conservadas y ambas versiones en conflicto; PostgreSQL conserva una sola fila con el valor remoto nuevo. Reapertura inicial con servicios vivos y control con selección vieja no se acreditan; detalles en ATTENDANCE_OFFLINE_CONFLICT_DIAGNOSIS.md.

49 pruebas focalizadas/4 archivos (incluidas 6 SQLite reales con reapertura/rollback/scopes y 15 handlers de caracterización/confirmación), máximo dos workers PASS. Dos regresiones fallan contra HEAD anterior y pasan corregidas. Typecheck/lint global/diff-check PASS, sólo dos warnings require previos. Export temporal final para CDP, sin suite completa/build global. Fixture propio eliminado, procesos cerrados, perfiles preservados. Core/API/esquema/dependencias y pendientes ajenos intactos; main/HEAD/índice sin publicación. V11 pausado; incidente productivo y auditoría general abiertos. Sin commit/push/deploy.


## 2026-10-10 — Cierre técnico de reemplazo Attendance: bloqueado

El candidato aislado comprende el renderer Attendance, sus dos archivos nuevos de regresiones y las secciones documentales de este reemplazo. No se modificó código funcional durante el cierre. Se añadieron tres regresiones de selección/persona y respuestas tardías. Suite completa aislada: 990 pruebas en 80 archivos, máximo dos workers; typecheck correcto, lint sin errores (dos advertencias preexistentes), build web correcto y diff-check correcto. El build emitió una advertencia no fatal de escritura del caché Metro temporal.

La revisión adicional detectó un bloqueo: después de confirmar offline un cambio remoto y reabrir SQLite, guardar otra vez el mismo valor pendiente pasa por saveStatus/saveEntry sin overwrite. La consolidación pierde overwrite=true y cambia la identidad idempotente, conservando fila y expectedUpdatedAt. Una regresión separada ejecuta los handlers reales y persistencia SQLite real con reapertura; falla al exigir que sobreviva la autorización de la misma intención. No forma parte de las 990 pruebas aprobadas. No se corrigió durante este cierre. El lote NO está listo para publicar. Falta preservar la autorización ya confirmada de una intención semánticamente idéntica, sin autorizar operaciones antiguas ni cambios diferentes.

Se reutiliza la evidencia previa Chrome/OPFS porque el renderer funcional es idéntico: Core local comprobó cancelación sin escritura, aceptación offline durable tras cierre/reapertura, sincronización en la misma fila sin duplicados y conflicto ante modificación remota posterior. Guards de persona/scope/respuestas tardías, rollback y operaciones antiguas se comprueban mediante pruebas automatizadas; el nuevo bloqueo sólo mediante handlers reales y SQLite, sin nuevo recorrido Chrome/Core. No acredita resolución del conflicto productivo ni cierre de la auditoría general. V11 continúa pausado.

Respaldo delimitado: /home/dannysilver/dev2026/backups/attendance-offline-replacement-close/2026-10-10/. Incluye parche candidato, inventario/hashes y regresión bloqueante separada. Pendientes ajenos conservados byte a byte. Sin cambios Core/API/esquema/dependencias/configuración, producción, commit, push o deploy.


## 2026-10-11 — Attendance: repetición de intención confirmada

Resuelto únicamente el bloqueo del cierre anterior. La regresión archivada se incorporó a src/lib/attendance-pending-authorization-review.test.ts y falló antes del cambio ejecutando saveStatus/saveEntry reales y SQLite con reapertura: overwrite desaparecía al consolidar un guardado ordinario; la comparación de identidad consideraba ese cambio una intención nueva.

Attendance lee la operación durable del registro dentro del usuario/contrato/entidad/AppView/persona/fecha. Compara todos los estados y extras con el normalizador de intenciones existente. Una intención confirmada idéntica vuelve a guardar con su base original; la persistencia comprueba nuevamente la equivalencia dentro de la transacción y retorna sin escribir fila/outbox. Conserva clientRequestId, overwrite, expectedUpdatedAt, intentos, errores y estado de envío. La opción interna preserveIdenticalConfirmedIntent se utiliza sólo en Attendance, update-current/subject-date, sin modificar contratos API ni otros workflows. No concede autorización a operaciones antiguas que carecen de ella.

Un cambio de estado o extras de un pendiente confirmado requiere nuevamente el modal existente, conservando la base de la intención anterior. Cancelar no escribe; aceptar crea una intención distinta explícitamente autorizada. Se mantienen guardias de scope/persona/secuencia/desmontaje y protección frente a respuestas tardías. No se refresca la base contra Core para evitar conflictos. El respaldo candidato de 2026-10-10 permanece intacto y describe el estado anterior bloqueado.

Evidencia automática: 180 pruebas afectadas / 6 archivos, máximo dos workers, PASS (50 handlers/persistencia/sync más 130 local-db/intenciones). La regresión integrada utiliza los handlers reales y SQLite en disco; verifica reapertura, comparación de extras, cancelación sin tocar ambas tablas, base e identidad, autorización explícita para contenido distinto, no reiniciar un envío en curso, operaciones antiguas y envío/conflicto posteriores. Typecheck PASS, lint sin errores con dos advertencias require preexistentes, diff-check PASS. Sin suite completa.

Evidencia Chrome/CDP automatizada, sin revisión manual: perfil exclusivo nuevo, SQLite OPFS real y Core/PostgreSQL exclusivamente locales; DATABASE_URL de .env.local validada como 127.0.0.1:5432/opco_development/opco_dev y pasada explícitamente. CAPACITACIÓN online → confirmar PRESENTE offline → cerrar Chrome y detener servicios → reabrir mismo perfil offline → volver a guardar PRESENTE: misma identidad/autorización/base, cero intentos. Cambiar a CAPACITACIÓN abre confirmación y cancelar conserva fila/outbox. Reiniciar servicios/reconectar devuelve UPDATED con la autorización/base originales, una sola fila remota con identidad inicial y cero pendientes. Control separado con consulta fresca: confirmar CAPACITACIÓN, cambiar después el remoto sintético y reconectar conserva CONFLICT, base/identidad local y ambas versiones. PostgreSQL confirma una sola fila remota.

Cambios de extras/cancelación, envío en curso y guardias de scope/respuestas tardías se acreditan por pruebas automatizadas, no por el recorrido Chrome nuevo. No se acreditan los intentos iniciales de login (CSP del servidor temporal sin API local), bloqueo de acceso exclusivo tras reintentos ni control que utilizaba selección antigua; se preservaron sus perfiles. No se amplió implementación a esos recorridos. Evidencia sanitizada: /tmp/opco-attendance-identical/evidence.json. Recursos PostgreSQL propios eliminados (cero restantes), procesos propios cerrados; perfiles sintéticos conservados, almacenamiento habitual intacto.

Archivos de esta corrección incremental: AttendanceWorkflow.tsx, local-db.ts, state-update-offline.ts, attendance-existing-offline-diagnosis.test.ts, nuevo attendance-pending-authorization-review.test.ts y estas secciones de ATTENDANCE_OFFLINE_CONFLICT_DIAGNOSIS.md/STATE_UPDATE.md/STATUS.md. El archivo attendance-offline-replacement.test.ts anterior sigue intacto. Pendientes excluidos preservados byte a byte. Main intacto, Core sin cambios. V11 pausado; conflicto productivo no autorizado/resuelto y auditoría general abierta. Sin producción, cambios de esquema/API/dependencias/configuración, commit, push o deploy.


## 2026-10-11 — Cierre técnico final Attendance

Candidato aislado desde main/HEAD 50937aff0d4abf27faf887dd2823e36c58039b4b: nueve archivos (tres de implementación, tres regresiones y tres documentos). Se incluye la confirmación offline y la conservación de intención idéntica tras reapertura; en STATE_UPDATE.md y STATUS.md sólo las secciones Attendance desde 2026-10-09. Se excluyen V11, OFFLINE_FIRST_AUDIT, caracterización independiente de conflictos, pruebas experimentales/diagnóstico de cobertura y los prefijos ajenos de los documentos compartidos. Todos conservados byte a byte, índice y HEAD intactos.

Suite completa aislada final: **998 pruebas / 81 archivos PASS**, máximo dos workers, 24,30 s. Typecheck PASS, lint cero errores y dos warnings require preexistentes, build web/SW PASS, diff-check PASS. Primera corrida conjunta con build: 977 PASS/21 timeouts en state-update-prewarm-current-investigation.test.ts y un EPIPE; reejecución focalizada 22/22 PASS y suite completa posterior 998/998 PASS, sin cambios de código/pruebas/timeouts/configuración entre corridas. La causa del fallo inicial no se demuestra; no se lo atribuye a Attendance ni se oculta ese límite.

Implementación idéntica byte a byte al export Chrome/OPFS del ensayo 2026-10-11 en los tres archivos funcionales; no se repitió navegador ni se crearon fixtures. Se reutiliza CDP automatizado con Core real/PostgreSQL local: cancelar sin escritura, aceptación durable, cierre completo con servicios detenidos, reapertura offline, guardado idéntico con identidad/autorización/base conservadas, cambio distinto y cancelación, reconexión UPDATED en misma fila sin duplicados/pendientes y control con lectura fresca/modificación remota posterior que conserva conflicto. Extras cambiados, envío en curso, rollback, scopes y respuestas tardías se acreditan con pruebas automatizadas, no con nueva revisión manual de navegador.

Diagnóstico productivo separado: una operación Attendance del 09-10-2026 en conflicto, retryCount=1; cero operaciones elegibles para autosync. Resumen global: dos conflictos; diferencia no explicada, sin prueba de duplicación. No se autoriza ni resuelve el conflicto productivo; no se investiga ese conteo en este cierre. Auditoría general abierta, V11 pausado.

Parche/inventario/hashes y evidencia sanitizada en /home/dannysilver/dev2026/backups/attendance-offline-replacement-close/2026-10-11/. Respaldo bloqueado anterior del 2026-10-10 intacto; este nuevo cierre lo sucede. El lote no contiene secretos, configuración local, logs, export/build, bases ni perfiles. Core/API/esquema/dependencias/configuración sin modificaciones. Sin producción, commit, push o deploy.

## 2026-10-11 — Requiere atención, alcance de presentación

La cabecera y el tab Problemas del diagnóstico existente presentan una proyección local por usuario/contrato que une fila y outbox vinculadas. El agregado anterior reproduce dos conflictos para una sola intención STATE_UPDATE; el diagnóstico productivo todavía carece de correlación suficiente para atribuirle exactamente esa causa. Se muestran metadatos cacheados disponibles, motivo comprensible y navegación al conflicto/fecha correctos sin enviar ni modificar intenciones; faltantes explícitos, sin búsquedas de etiquetas por red.

Lote: `_layout.tsx`, `app-diagnostics.ts` y su prueba, `local-db.ts`, nuevos `sync-attention.ts`/pruebas pura y SQLite, renderers Attendance/STATE_UPDATE y estas secciones en STATUS/STATE_UPDATE. 179 pruebas focalizadas/8 archivos, typecheck y lint correctos (dos warnings preexistentes); diff-check. CDP local escritorio/móvil con Core y OPFS acreditó acceso a handlers existentes y ausencia de cambios fila/outbox y de POST al navegar. No suite completa, publicación ni datos productivos. Evidencia de actualización tras resolver: regresión SQLite; sin resolución manual adicional. Un intento inicial bloqueado por exclusividad OPFS se mantiene como límite independiente. Pendientes excluidos preservados; V11 pausado.

## 2026-10-11 — Cierre técnico de Requiere atención

Candidato aislado desde main bc476384f96f1f5d3d905e3f60eb8dd2ba77e2ee: 12 archivos, con implementación, regresiones y únicamente las nuevas secciones Requiere atención de STATUS/STATE_UPDATE. Se excluyen byte a byte V11, OFFLINE_FIRST_AUDIT, caracterización independiente de conflictos, diagnóstico de cobertura, pruebas experimentales y todos los prefijos ajenos de documentos compartidos. Índice vacío; HEAD intacto. Inventario con rangos de hunks y hashes, parche y SHA256SUMS: /home/dannysilver/dev2026/backups/requires-attention-close/2026-10-11/.

Suite completa del candidato: **1007 pruebas / 83 archivos PASS**, máximo dos workers, 20,04 s. Typecheck PASS; lint cero errores, dos warnings require preexistentes; build web/service worker PASS; diff-check PASS. La primera corrida aislada pasó 1006 pruebas y falló una expectativa antigua que exigía un indicador no interactivo; se adaptó exclusivamente esa prueba al acceso mediante botón previsto en este lote, sin modificar implementación. Una invocación inicial en el árbol de trabajo fue interrumpida y no se acredita como validación del candidato.

La vinculación es owner_key + contract_id + entity_type_id + local_record_id/local_id; no usa persona ni fecha para deduplicar. Identidades locales distintas permanecen separadas aun con sujeto/fecha iguales (regresión pura). Los destinos conservan AppView/entidad y fecha lógica validada, con identidad local del conflicto; faltantes/incompatibilidades no inventan destino. Resolución y handlers existentes intactos. Navegar no escribe, reenvía ni autoriza; se reutiliza CDP Chrome/OPFS local escritorio y móvil porque todos los archivos funcionales permanecen idénticos al ensayo anterior. La actualización tras resolución sólo está acreditada mediante SQLite automatizado, no por acción manual en navegador; tampoco se acredita dispositivo móvil físico.

Mantener tres conclusiones separadas: doble conteo demostrado localmente, diferencia productiva todavía sin correlación concluyente y bloqueo exclusivo OPFS independiente. Sin nuevas pruebas de navegador, fixtures, cambios Core/API/esquema/dependencias/configuración, datos productivos ni publicación. Auditoría general abierta y V11 pausado.

## 2026-10-11 — Propuesta desktop, sin implementación

Revisión en main dfdeae0f7fdcdaddc823ab11eb307c5d98259ef1: breakpoint compartido de 900 px, gutter 20 px; cabecera con identidad/estado/acciones y menú de usuario, volver en experiencia; Inicio agrupado por Registros/Flujos/Análisis, con contexto y tarjetas. Las tarjetas wide usan flexBasis 260, flexGrow 1, maxWidth 360; el contenedor y contexto ocupan todo el ancho. No existe navegación lateral global con destinos adicionales: las experiencias ya son los destinos de Inicio, mientras Diagnóstico y sesión son acciones de cabecera.

Inspección visual local con Chrome/CDP en 1440×900, 1024×768 y 390×844, export existente y fixture sintético de seis experiencias (tres RECORDS y tres Attendance), un contrato y un usuario. El perfil cacheado anterior no permitió abrir Inicio por bloqueo exclusivo OPFS; se usó perfil nuevo y fixture temporal porque la caché existente no bastaba. API/Core/PostgreSQL sólo locales, guardia DATABASE_URL 127.0.0.1:5432/opco_development/opco_dev, destinos HTTPS bloqueados durante revisión. Capturas en /tmp/opco-desktop-review/; se inspeccionaron imágenes, no sólo texto DOM. Sin desbordamiento horizontal en esos tres tamaños. A 1440 el contexto ocupa 1400 px y cada tarjeta ~360, dejando ~300 px libres al final de cada grupo; a 1024 aparecen tres tarjetas de ~321 px y el título largo probado se parte en dos líneas. Móvil conserva una columna y scroll vertical; tres filas de cabecera para identidad/usuario/estado. El espacio inferior con seis experiencias no demuestra defecto: no se propone inflar tarjetas para llenar la altura.

Propuesta única para una implementación posterior: mismo shell Expo y componentes, sin sidebar. Desde 900 px, cabecera e Inicio alineados en contenedor centrado de máximo 1280 px incluyendo padding horizontal de 24 px; identidad/volver a la izquierda, estado en espacio central flexible, Diagnóstico/usuario a la derecha con ancho según contenido y nombres capaces de envolver sin tapar controles. Cabecera con padding vertical 12 px y controles de al menos 40–44 px; conservar títulos, acciones y handlers. Contexto permanece arriba en panel compacto de dos columnas, selección de contratos existente debajo con wrap, sin esconder datos ni convertirlo en navegación lateral. Grupos existentes más legibles (título 14 px, peso 700/800), separación entre grupos 20 px y retícula con gap 16 px: tres columnas iguales desde 1200, dos entre 900 y 1199, sin maxWidth individual que deje hueco al final; última fila conserva ancho de columna, no se estira para rellenar. A 1440: marco 1280, contenido 1232, tarjetas ~400; a 1024: contenido 976, tarjetas 480. Tarjetas mantienen icono, nombre, tipo y disponibilidad, padding 12 y mínimo 64 px, altura según texto y sin truncar advertencias. Por debajo de 900 preservar layout compacto actual: gutter 20, una columna, gap 10 y cabecera en sus tres filas; a 390, contenido 350 px. Aplicar el límite de ancho al contenido de Inicio, no imponerlo a tablas/renderers internos de experiencias.

Archivos/componentes previstos: src/lib/app-shell-layout.ts (tokens responsive), app/(app)/_layout.tsx (cabecera), app/(app)/index.tsx (HomeScreen/contexto/grupos/tarjetas), src/lib/app-diagnostics-layout.test.ts (regresiones de layout), src/lib/home-experiences.test.ts sólo si se necesita proteger agrupación/orden, y documentación STATUS. No modificar home-experiences.ts ni preparación/disponibilidad, session, API, SQLite, sync o renderers de workflow para esta propuesta. Mantener mecanismos Link/router y handlers existentes. No se añaden pantallas, destinos, iconos obligatorios, filtros ni dependencias.

Confirmación manual productiva aportada por el usuario: pulsar el estado superior abre Diagnóstico. La presentación y navegación de conflictos productivos siguen pendientes de verificación porque no había problemas visibles. Esto no valida resolución ni sincronización.

Límites: revisión del diseño actual, no validación de la propuesta implementada; datos sintéticos, sin prueba visual de múltiples contratos, grupo Análisis, nombres extremos, teclado/lector de pantalla ni dispositivo móvil físico. Se observó preparación en curso: no se acredita completitud, offline ni sincronización en esta revisión. Bloqueo OPFS sigue separado. Recursos sintéticos propios retirados; no se borra almacenamiento habitual. Sólo documentación modificada, pendientes ajenos preservados; sin suites/build nuevos ni commit/push/deploy. V11 pausado y auditoría general abierta.

## 2026-10-11 — Cabecera e Inicio responsive implementados localmente

En main dfdeae0f7fdcdaddc823ab11eb307c5d98259ef1, lote exclusivo de presentación: app/(app)/_layout.tsx (estilo de cabecera desktop), app/(app)/index.tsx (HomeScreen/retícula), src/lib/app-shell-layout.ts (tokens/cálculo), nuevo src/lib/app-shell-layout.test.ts y esta sección. Pendientes anteriores y propuesta documental preservados. Sin barra lateral ni nuevos destinos/componentes funcionales; mismos Link, keys, estados, handlers y efectos de datos.

Desde 900 px, cabecera e Inicio centrados con máximo 1280 incluyendo padding horizontal 24; Inicio usa dos columnas hasta 1199 y tres desde 1200, gap 16 y anchos iguales también en la última fila. Home mide su ancho útil mediante onLayout para contemplar scrollbar; la medición sólo modifica estado de presentación, no dependencias de carga/preparación. Cabecera desktop conserva sus tres áreas flexibles, padding vertical 12, estado/progreso centrales y Diagnóstico/usuario a la derecha; el nombre largo envuelve naturalmente sin ocultar acciones. Grupos desktop con gap 20 y título 14; alturas según contenido, sin truncar nombres ni avisos. Por debajo de 900 se mantienen gutter 20, una columna, gap 10, tipografía y cabecera compactas originales. El límite de ancho no está en shell.content/Stack ni en renderers: TABLE/PANEL/REPORT/workflows conservan su área y lógica; no se modificaron sus archivos.

Checks focalizados PASS: 64 pruebas / cinco archivos, máximo dos workers (layout responsive, diagnóstico/layout, agrupación Inicio, refresh de disponibilidad y feedback de cabecera), typecheck, lint (cero errores y dos warnings require preexistentes), git diff --check. No suite completa ni build de cierre; se generó únicamente export temporal para el ensayo visual local.

Evidencia real: Chrome/Chromium CDP, SQLite OPFS, Core/PostgreSQL locales con DATABASE_URL de .env.local validada como 127.0.0.1:5432/opco_development/opco_dev. Perfil exclusivo nuevo, fixture temporal de seis experiencias RECORDS/Attendance, nombre de usuario y títulos largos. Se inspeccionaron las capturas 1440×900, 1024×768, 390×844 y límites 899/900 y 1199/1200. Anchos observados sin scrollbar: 400, 480, 350, 859, 418, 567,5 y ~373,33 respectivamente; scrollbar también contemplado en las primeras capturas. Sin overflow horizontal ni superposición de áreas de cabecera. Progreso real 3/6 y avisos de disponibilidad capturados en los tres tamaños principales durante preparación; después se comprobó Requiere atención con conflicto exclusivamente sintético en los siete tamaños. No se cambiaron valores o avisos para simular disponibilidad en DOM.

Ensayo final de redimensionado: misma instancia montada del proveedor de sesión (fibra React/alternate), mismo singleton SQLite, filas/outbox idénticos, runId/prewarmStartedAt/trigger de preparación sin cambios y cero solicitudes API durante el recorrido de tamaños. Tab mostró :focus-visible y outline nativo; Enter abrió Diagnóstico desde el estado y una experiencia RECORDS desde la tarjeta. Input de la experiencia permaneció como el mismo nodo DOM al cambiar 1440/1024/390/1440, con cero solicitudes API por redimensionado; ancho observado de ese input ~1317 px en 1440, mayor que el contenido limitado de Inicio (1232). Volver a Inicio funcionó mediante la acción existente. Capturas/evidencia sanitizada del ensayo en /tmp/opco-responsive-implementation/, sin inclusión en el lote.

Límites: viewport móvil emulado, no dispositivo físico/lector de pantalla; sin revisión visual individual de TABLE/PANEL/REPORT, grupo Análisis o múltiples contratos. La protección de sus áreas se verifica por alcance del diff; el recorrido visual de experiencia se hizo con RECORDS. La navegación offline sintética no acredita nueva auditoría de persistencia/sync. Fallos iniciales del script de comprobación (serialización de referencias y posición previa de foco) no se acreditan como éxitos y se corrigieron sólo en el script temporal, sin cambiar handlers. Conflicto fixture generado con los mecanismos existentes sólo para presentar el estado, no se resolvió conflicto productivo. Se mantiene la confirmación manual productiva anterior: pulsar estado abre Diagnóstico; presentación/navegación de conflictos productivos todavía pendientes. Bloqueo OPFS independiente, V11 pausado y auditoría general abierta.

Fixture sintético propio retirado y procesos propios cerrados; perfiles de prueba conservados sin borrar almacenamiento habitual. Sin Core/API/SQLite/esquema/dependencias/configuración, datos productivos, commit/push/deploy.

## 2026-10-11 — Cierre técnico responsive de cabecera e Inicio

Candidato aislado desde main dfdeae0f7fdcdaddc823ab11eb307c5d98259ef1: cinco archivos, únicamente _layout.tsx, index.tsx, app-shell-layout.ts, nuevo app-shell-layout.test.ts y las secciones propias de propuesta/implementación/cierre responsive en STATUS. Los demás prefijos documentales, OFFLINE_FIRST_AUDIT, STATE_UPDATE, pruebas de caracterización/diagnóstico independientes y experimentos V11 quedan fuera y se preservan byte a byte. Índice vacío, HEAD intacto.

Suite completa aislada PASS: **1015 pruebas / 84 archivos**, máximo dos workers, 17,99 s. Typecheck PASS; lint cero errores y dos warnings require preexistentes; build web/service worker PASS, sin .env local y con API https://web.opco.cl para el export del candidato. git diff --check y comprobación estricta de whitespace del parche PASS. El parche reconstruye exactamente los cinco archivos cuyos hashes acredita el inventario. Sin suite/build repetidos tras añadir sólo esta sección documental.

Implementación funcional idéntica durante el cierre: se reutilizan capturas reales y ensayo CDP previo de redimensionado, sin nuevo navegador, fixture ni conexión Core/PostgreSQL. El contenido limitado a 1280 es Inicio; la cabecera desktop también se alinea a ese marco, pero shell.content/Stack y áreas de experiencias no reciben maxWidth. No hay cambios de handlers, keys de grupos/tarjetas, renderers, sesión ni efectos de carga; onLayout sólo mantiene la medida de presentación. Evidencia previa: misma sesión/SQLite, run de preparación intacto, filas/outbox idénticos y cero solicitudes al cambiar ancho; mismo input de experiencia y cero solicitudes dentro de ella, regreso a Inicio y teclado/foco disponibles.

Respaldo duradero: /home/dannysilver/dev2026/backups/responsive-home-header-close/2026-10-11/, con parche, inventario de archivos/hunks/hashes, SHA256SUMS y once capturas locales inspeccionadas que contienen exclusivamente etiquetas y datos sintéticos (sin credenciales ni datos personales reales). Las capturas se conservan por autorización explícita de este cierre; no se copian logs, bases, perfiles, credenciales ni otros diagnósticos/artefactos rechazados previamente. Las imágenes no forman parte del parche publicable.

Límites: esta etapa adapta cabecera e Inicio; TABLE/PANEL/REPORT/workflows todavía no recibieron un rediseño desktop. El recorrido visual interior fue RECORDS, no todos los renderers. Móvil es viewport emulado; sin dispositivo físico/lector de pantalla ni prueba visual de múltiples contratos/Análisis. La diferencia productiva de conflictos sin correlación y el bloqueo OPFS siguen independientes; auditoría general abierta. Sin ampliación de implementación, Core/datos/API/esquema/configuración/sincronización, commit/push/deploy. V11 pausado.


## 2026-10-12 — Shell desktop, Inicio y Asistencia implementados localmente

Alcance basado en la propuesta aprobada `design/proposals/desktop-home-attendance`, paleta azul.
Barra sólo Inicio/categorías presentes, Opco/organización/selector compacto con nombres completos;
experiencias en el cuerpo, categoría activa dentro de la experiencia y rutas existentes conservadas.
224 px de barra entre 900–1199, 264 desde 1200; móvil debajo de 900 mantiene bloque de contratos,
grupos y colores compactos anteriores. Inicio máximo 1280 exclusivo, dos/tres columnas y grupos
unitarios compartiendo fila. Header conserva sincronización/progreso/Diagnóstico/usuario/volver.
Otros renderers reciben el espacio restante, sin recolor ni rediseño internos.

Asistencia: búsqueda 560, formulario 640, controles 800; resultados/registros del día en filas
horizontales de ancho útil con nombre/estado alineados, separadores, hover/foco, sin tarjetas.
Formulario/acciones con alturas naturales y wrap. Un Stack y una experiencia, mismos handlers;
comparación AST confirma ocho handlers Attendance idénticos a HEAD. Ningún cambio en Session,
Core/API/persistencia/outbox/sincronización/esquema/dependencias/configuración. Catálogo lateral
proyectado de la caché autorizada por usuario/contrato y publicación de los datos ya cargados en
Inicio, sin nuevas solicitudes API. Las respuestas tardías de catálogo se protegen por scope y
generación. El selector usa el handler existente de contrato y regresa a Inicio.

Checks afectados: 110 pruebas / 13 archivos, máximo dos workers, typecheck PASS, lint PASS
(dos warnings previos de require en records-sync.local-db-regression.test.ts), diff-check PASS.
Sin suite completa. Export web local para Chrome/OPFS, artefactos y perfiles fuera del repositorio.
Perfil exclusivo, CDP directo, sin Playwright; capturas reales 1440×900, 1024×768 y 390×844,
límites 899/900 y 1199/1200 sin overflow global. Nombres largos, selector completo/Enter/Escape,
foco/hover, categorías, contrato activo y segundo contrato con catálogo aislado comprobados.
Cero API por seleccionar categoría y por resize con observación editada; siete anchos conservan
valor, y ensayo suplementario conserva la misma instancia coordinada SQLite. Atrás/adelante y
PANEL con tabla real PASS; RECORDS/REPORT conservan su presentación y área disponible.

Core/PostgreSQL únicamente locales: DATABASE_URL de .env.local validada como
127.0.0.1:5432/opco_development/opco_dev, pasada explícitamente al proceso. OPFS real con
crossOriginIsolated=true. Sólo API 127.0.0.1:19640 en las solicitudes del navegador. Fixture propio:
dos contratos, tres personas, campos/estados sintéticos. CAPACITACIÓN online → PRESENTE offline
con confirmación, cancelación sin nueva intención, aceptación con overwrite/base durable,
lectura offline y reconexión: misma fila remota, sin duplicados, cero pendientes/conflictos.
Las pruebas de reapertura y respuestas tardías son automáticas; no se equiparan al ensayo visual.

Límite independiente: STATE_UPDATE navega y conserva categoría/ancho, pero al compartir el destino
con Attendance en este fixture mostró Error finalizing statement y preparación incompleta.
No se certifica esa lectura, no se capturó la sentencia/causa SQLite primaria aquí y no se atribuye
al incidente productivo. Sin ampliar corrección de persistencia. Un perfil temporal restauró otra
pestaña propia y activó ACCESS_HANDLE_BUSY; se cerró sólo la extra y se usó Reintentar; un retry
posterior falló al abrir ese perfil, conservado sin reset. Perfil exclusivo nuevo completó el
ensayo final. Los problemas iniciales de URL local/CSP del export y calculatedFields del fixture
PANEL se corrigieron sólo en procesos/configuración sintética. Fallos de scripts DOM/fecha/SQL
no son acreditados como fallos funcionales de la aplicación.

Detalle, inventario y límites: docs/DESKTOP_INTERFACE.md y
`design/validation/desktop-implementation-2026-10-12/`, capturas reales y visor comparativo estático
contra el prototipo. Propuesta y documentación previa preservadas byte a byte, salvo esta adición.
Pendientes excluidos y Core se verifican al entregar. No validación con dispositivo físico, lector
de pantalla o usuarios nuevos. Otros renderers requieren su propio diseño desktop; cierre aislado
y suite completa pendientes. Sin commit/push/deploy; V11 pausado, auditoría/incidentes abiertos.

Control real adicional Attendance: tras una intención CAPACITACIÓN confirmada offline, un escritor
controlado de Core local modificó la misma fila a AUSENTE. Reconectar retuvo un conflicto y la
intención; ambas versiones/acciones visibles a 1440/1024. Diagnóstico → Problemas → Revisar conflicto
volvió a AppView/fecha/registro seleccionado correctos, fingerprint durable del outbox intacto
(identidad, payload y attempts). Sólo después se pulsó Usar Opco sobre el fixture: una fila vinculada,
cero conflictos y cero pendientes. No resolución automática ni actuación productiva. Selección del
contrato real con fondo #E8EFFA y texto #202B3A en bundle final comprobada.

Borde de enlaces directos: use-app-view.ts publica también el catálogo completo que ya recibe
(caché/remoto), sin nuevas peticiones, conservando su cancelación original. Tres regresiones del
hook con cargador real comprueban API única, fallback y no publicar respuestas tardías. El bundle
final se abrió directamente desde sesión/OPFS propios conservados, con Core apagado/API bloqueada;
Flujos activa y sin overflow. No es un nuevo ensayo online de Core. Una muestra inicial de resize
en ese arranque registró tres solicitudes sin aislar el trabajo pendiente; se conserva sin atribuir
causa. El ensayo Core previo conserva los mismos handlers/estilos de Attendance.

Control final de enlace directo/caché: después de ventana quieta de 2 s, se mantuvo el ancho fijo
10 s. Allí aparecieron las mismas tres solicitudes (/me, catálogo, Attendance), sin resize. La
secuencia posterior de siete tamaños produjo cero solicitudes y ningún overflow, conservando
Flujos activa y OPFS real. Se archivan las muestras anteriores, sin atribuirles causa ni cambiar
sesión/sincronización. Candidato final: 110 tests / 13 archivos PASS, typecheck/lint/diff-check PASS.

Limpieza: cero entidades del fixture propio restantes; Chrome/Client/Core propios detenidos,
ningún reset de caché/SQLite/outbox/perfil habitual. Galería estática de revisión únicamente:
http://127.0.0.1:19647/validation/desktop-implementation-2026-10-12/.
Inventario: 15 archivos de implementación/pruebas/documentación, más evidencia visual separada;
STATUS sólo se amplía al final. Fuente/prototipo y 225 pendientes excluidos verificados por hash.
No lote aislado/full suite ni publicación en esta etapa. V11 y auditoría permanecen como estaban.


### 2026-10-12 — Cierre técnico desktop, sin publicación

Lote aislado de 15 archivos: shell/Inicio/Attendance desktop, catálogo lateral de lectura,
paleta azul, cuatro regresiones, declaraciones de prueba y DESKTOP_INTERFACE/este apéndice.
STATUS anterior (232753 bytes), prototipo, V11, diagnósticos y documentación ajena excluidos.
Parche/inventario/SHA256 y comparación: `design/validation/desktop-technical-close-2026-10-12/`.

Suite completa con máximo dos workers: 1033 PASS / 88 archivos, 28,14 s. Primera ejecución:
1031 PASS, dos timeouts de 5000 ms en pruebas SQLite de null autoritativo y write EPIPE;
causa no demostrada. Repetición completa sin build/export concurrentes PASS, sin omitir pruebas,
cambiar timeouts ni configuración. Typecheck PASS; lint PASS (dos advertencias require existentes);
npm run build web + service worker PASS; diff/reconstrucción PASS. Artefactos sólo temporales.

Contraste real HEAD 7fc76dc y candidato: perfiles exclusivos y bases SQLite OPFS independientes;
Core idéntico y mismo fixture PostgreSQL local, restaurado secuencialmente sólo en sus eventos propios.
DATABASE_URL .env.local validada 127.0.0.1:5432/opco_development como opco_dev y pasada explícitamente.
Tres sujetos/dos contratos/ocho vistas; Attendance y STATE_UPDATE comparten entidades. En ambos:
CAPACITACIÓN online → PRESENTE confirmado offline → reconectar → Home → STATE_UPDATE.
Attendance acaba con una fila vinculada y cero pendientes; STATE_UPDATE muestra Error finalizing
statement en ambos. Error reproducido preexistente al lote, sin causa SQLite primaria ni correlación
productiva acreditada. No se certifica lectura STATE_UPDATE; ninguna corrección de persistencia.

Contenido funcional final idéntico: evidencia visual/móvil/resize anterior reutilizada. Comprobación
adicional del candidato aislado con Core: categorías, atrás/adelante, enlace directo RECORDS,
contrato correcto y aislamiento del catálogo. Otros renderers reciben espacio, no rediseño interno.
259 pendientes excluidos verificados por SHA256 y prefijo anterior STATUS intacto; Core limpio.
Lote listo para revisión de publicación, no publicado. Límites/desglose en DESKTOP_INTERFACE.
Fallo STATE_UPDATE y apertura OPFS previa siguen separados y abiertos; auditoría general abierta.
Sin producción, commit, push/deploy ni cambios API/esquema/config/dependencias. V11 pausado.

### 2026-10-12 — Integración local del runtime STATE_UPDATE compartido en SQLite v10

**Integrado y validado localmente; NO publicable.** Se mantiene el bloqueo de coexistencia con
Client publicado 49913c3e84aeaa0c15138508269b70b9c408caac. V11 pausado; ningún commit/push/deploy,
cambio de Core/API/esquema/dependencias ni acceso productivo.

- Identidad remota compartida y snapshots separados por AppView/configuración en app_metadata.
  Lectores, getCachedRecord scoped, resolución de relaciones, hidratación, confirmación y
  restauración están adaptados conjuntamente. No se ocupa una segunda fila física con el mismo
  server_id; el UNIQUE y SCHEMA_VERSION=10 permanecen intactos.
- Intenciones/recibos conservan su identidad durable y referencia lógica. Append, claves
  idempotentes, overwrite/base, pendientes/conflictos y RECORDS están protegidos. Envío y
  respuestas tardías comprueban que la intención seleccionada sigue siendo actual y pertenece
  al scope. Cancelaciones y acciones de Attendance conservan sus handlers existentes.
- La hidratación Attendance conserva todos los IDs de latest, incluso para igual persona/fecha,
  y respeta el current autoritativo; el resumen no lo sustituye por otro ID. La regresión real
  del adaptador anterior conservaba sólo uno de dos eventos; ahora conserva ambos tras reapertura.
- ACK no acredita contenido completo; autoridades/cobertura afectadas se invalidan. Una
  representación sparse no elimina contenido recibido de la misma versión; Attendance conserva
  Observación de current aunque latest la omita. No se inventan campos ni se amplían descargas.
- Regresión real contra HEAD 49913c3: hidratar el mismo evento en dos AppViews falla con SQLite
  UNIQUE (owner/contract/entity/server_id). El mismo caso pasa en el candidato, sin cambio de esquema.

Checks afectados: 275 pruebas en 19 archivos; 22 de preparación y 23 de resolución seleccionada
(320 en total), máximo dos workers; typecheck PASS, lint PASS con cuatro warnings (dos helpers que
quedaron sin uso y dos require preexistentes en pruebas RECORDS), git diff --check PASS. No suite
completa. Export aislado exclusivamente necesario para OPFS, sin build/publicación productiva.
Las dos caracterizaciones históricas que esperan la colisión UNIQUE y el archivo diagnóstico
independiente siguen intactos/excluidos; no se presenta su resultado como suite completa verde.
Se registran las ejecuciones anteriores con timeouts/EPIPE, sin causa atribuida ni resultados ocultos.

Core real: DATABASE_URL leída de .env.local, validada exclusivamente como
127.0.0.1:5432/opco_development/opco_dev y pasada explícitamente. Fixture propio: tres sujetos,
un evento remoto, dos vistas principales y una Attendance de control con fila física v10 anterior.
La Observación del fixture se corrigió a TEXTAREA, exigido por Core; no cambió el esquema.
Chrome/OPFS real con perfil exclusivo y export de fuentes funcionales idénticas al candidato:

- Attendance→STATE_UPDATE y orden inverso, sin colisión ni duplicar el evento remoto.
- PRESENTE confirmado offline, cierre/reapertura con identidad/autorización/base intactas;
  reconexión automática actualiza la misma fila Core, sin duplicados ni outbox seleccionada.
- Cambio remoto posterior produce conflicto real y conserva ambas versiones/intención. En el
  bundle final, “Usar Opco” por UI restaura sólo ese cambio y conserva byte a byte el conflicto
  de otra AppView, incluso ligado físicamente al mismo ID remoto.
- Preparación exitosa mediante mecanismo existente y comprobación autoritativa por sujeto:
  lectores Attendance/generic coinciden con Core. Último cierre completo y reapertura offline,
  con Core y servidor web detenidos: ambos lectores y pantallas visibles conservan datos,
  sin Error finalizing statement, schema 10 e integrity_check=ok.

Límites separados: un ensayo prolongado/reintentado dejó 28.391 lecturas en cola y ocho pantallas
Attendance retenidas; causa todavía no demostrada, sin corrección añadida. Tras interrumpirlo había
una definición generic kind=error y no se acreditó esa lectura; preparación exitosa posterior sí
recuperó una configuración válida. Chrome también restauró dos páginas y produjo ACCESS_HANDLE_BUSY;
se cerraron exclusivamente páginas propias y se comprobó reapertura de una sola página, sin borrar
la base. ACCESS_HANDLE_BUSY/Invalid VFS state no son barreras de seguridad ni solución de coexistencia.
Hubo ajustes del arnés (viewport, CSP local, campos de fixture, inputs ocultos retenidos por Expo y
espera del owner real) registrados en la evidencia; no son cambios funcionales del producto.

Un export de prueba se generó accidentalmente en dist ignorado del repositorio; quedó fuera del lote.
No se afirma conservación byte a byte de un dist previo no inventariado. Los pendientes inventariados
sí se verifican mediante hashes, incluidas secciones ajenas de documentación y experimentos V11.
Evidencia sanitizada, inventario y parche del delta propio:
`design/validation/state-update-v10-runtime-local-2026-10-12/`.

La causa productiva exacta de Error finalizing statement y la auditoría offline general siguen abiertas.
El segundo fixture verifica dos eventos por persona/fecha: Attendance mantiene B según Core,
STATE_UPDATE mantiene A según Fecha/ID; ambas AppViews conservan ambos eventos. La confirmación
offline de B y reapertura conservan autorización/base. La cobertura Attendance permanece parcial
si un resumen omite Observación; no se descarga contenido adicional ni se certifica esa ausencia.
La limpieza elimina únicamente fixtures, credenciales temporales, instrumentación y procesos propios;
no toca almacenamiento habitual ni conflictos productivos.

Cierre del límite de lectura (13-10): el SQL interno reutiliza normalizePreparedAppViewDefinition,
como el getter público. Una definición histórica uniqueness={mode:"subject-date"} conserva lectura
por AppView/fecha tras reapertura; valores desconocidos siguen como configuración inválida. Regresión
falla antes y pasa después. Control OPFS final con cache sintética histórica (sin Core/ACK): positivo,
fecha distinta ausente, snapshots sin cambios, unknown controlado e integrity=ok tras reapertura.
Los casos Core reales anteriores usan definiciones normalizadas; este último ajuste no cambia sus
valores/scope, y su evidencia se distingue de la simulación de cache histórica.

#### 2026-10-13 — Cierre técnico aislado del candidato v10 (NO PUBLICABLE)

Reconstrucción exacta desde runtime-v10-local.patch/inventory del respaldo del 12-10,
sobre HEAD 49913c3e84aeaa0c15138508269b70b9c408caac. No cambió código funcional ni pruebas
publicables en este cierre; sólo esta documentación y evidencia sanitizada nueva.

- Primera suite completa, máximo dos workers: 1016 PASS, 36 FAIL /1052, 89 archivos;
  15 fallos local-db.test.ts y 21 timeouts en prewarm-current, más un EPIPE del arnés.
  Se inició junto a typecheck/lint/build; no se atribuye causalidad a esa concurrencia.
- Repetición completa sin otros checks concurrentes: 1037 PASS, 15 FAIL /1052,
  88 archivos PASS/1 FAIL, sin timeouts ni EPIPE. Prewarm aislado: 22/22 PASS.
  local-db.test.ts en HEAD: 96/96 PASS; candidato: 81/96 PASS. Hay expectativas de
  SQL/filas físicas/reconciliación anteriores y mocks sin la nueva identidad/precondición.
  No se descartaron ni editaron esas pruebas. Queda bloqueado el cierre verde hasta
  revisar los 15 casos/adaptar su contrato sin debilitar garantías; no se los declara
  inocuos ni evidencia suficiente de un defecto funcional específico.
- Typecheck PASS; lint PASS con cuatro warnings; build web PASS; diff-check PASS.
  Nuevas: configuredSnapshotDateSql (local-db.ts:4470) y
  markStateUpdateSyncDiagnosticsReconciledFromSnapshot (:5872), sin uso.
  Preexistentes: no-require-imports en records-sync.local-db-regression.test.ts:182/183;
  lint del HEAD aislado confirma exactamente esas dos. No se limpian helpers en este cierre.

Cola: sonda exclusiva con funciones reales y SQLite Python, API sintética de 130 sujetos/217
eventos, dos preparaciones completas y una interrumpida: al retornar, active=null y
waitingTotal=0; durante dos esperas de 200 ms no se generaron nuevas operaciones. La
interrupción conserva current coverage parcial. Otra sonda, cuatro hidrataciones repetidas
de dos AppViews y 500 lecturas detrás de una operación retenida deliberadamente, drena a
cero y permanece sin actividad nueva 500 ms después. Son controles de cola/transitoriedad,
no reproducción de los ocho componentes retenidos en Chrome. La evidencia OPFS anterior
prepare-final registra preparación terminada/cola=0 y reaperturas posteriores también=0.
El ensayo de 28.391 lecturas se interrumpió: no hay seguimiento temporal que demuestre
su drenaje, bloqueo permanente o generación indefinida. Su disparador permanece sin
correlación; no se declara resuelto ni se añade una corrección.

Escenarios funcionales Core/Chrome anteriores reutilizados sólo por identidad SHA256
de las diez fuentes funcionales. No se repitió navegador. Snapshots en ambas AppViews,
reapertura, ACK real, Usar Opco y conservación de conflictos ajenos siguen acreditados
en los escenarios documentados; no implican compatibilidad con runtime antiguo.

Bloqueos separados: compatibilidad con Client 49913c3 sigue pendiente; cierre de suite
completa tiene 15 fallos; ensayo UI de crecimiento de cola sin explicación concluyente.
Incidente productivo Error finalizing statement sigue sin correlación exacta. V11 pausado.
Respaldo final verificable: design/validation/state-update-v10-technical-close-2026-10-13/.
Sin Core/API/esquema/dependencias/configuración/datos productivos, commit, push ni deploy.

#### 2026-10-13 — Resolución acotada de los 15 fallos local-db del candidato v10

Los 96 casos de local-db.test.ts quedan conservados y pasan; sus garantías se revisaron
contra HEAD 49913c3. Dos fallos revelaron regresión real: la hidratación ya no reparaba
una huérfana confirmada ni completaba/reconciliaba una intención update-current que
coincidía exactamente con current. Las comprobaciones nuevas con SQLite real fallan
2/2 sobre el candidato previo y pasan con la corrección. Se restituye sólo en el scope
owner/contract/entity/AppView/configuración/sujeto/fecha; current es autoritativo, no
se infiere confirmación desde latest. Coincidencia usa el comparador semántico existente.
Se exige identidad actual de fila/outbox/request, IDs remotos conocidos compatibles y
valores/extras exactos. Append/none, conflictos, otros scopes o contenido distinto se
preservan. No se añade overwrite ni se cambia versión base para evitar un conflicto.

Los restantes trece casos se adaptan sin eliminar pruebas: dos coordinador (resultado
con metadatos nuevos); dos limpieza (proyecciones/manifiestos, no borrar filas compartidas);
tres ACK (fila/outbox durables reales y lectura del recibo/estados); tres conflicto
(estado público, ambas versiones y rollback real de fila/outbox/metadatos); tres latest
(paginación/orden/fecha sobre datos reales, sin totales SQL inventados). Se verifica
reapertura e integridad. Cuatro regresiones adicionales protegen aislamiento/append,
ID remoto distinto, rollback de reconciliación/autorización y conflicto update-current.

configuredSnapshotDateSql retirado. El helper de telemetría vuelve a usarse para preservar
reconciled_success; no es código muerto. Retirado el mock de intención que ya no usa
ningún caso. Lint conserva sólo los dos require preexistentes de RECORDS.

Validación afectada: 118/118 (local-db 96, runtime 22); suite completa aislada, máximo
dos workers: 1056/1056 en 89 archivos. Typecheck/lint/build/diff-check PASS. El build
usa EXPO_ROUTER_APP_ROOT explícito por el node_modules enlazado del aislamiento; se
verifica que el bundle contiene las rutas/SQLite, no sólo un shell vacío. No cambia
configuración del repositorio. Evidencia y hashes del candidato final en
design/validation/state-update-v10-local-db-failures-close-2026-10-13/.

Chrome/OPFS repetido para el código modificado: recuperación de huérfana, confirmación
exacta tras timeout simulado, rollback de recibo y conflicto ajeno intacto. Datos/DTO
sintéticos por funciones reales; NO Core real/ACK/red/sincronización nuevos. Cierre
completo y reapertura offline con servidor detenido: persisten recibos y conflicto,
schema=10/integrity=ok. Chrome restauró dos páginas: una ready y otra ACCESS_HANDLE_BUSY;
se cerró sólo la fallida y se verificó la restaurada. No se borró almacenamiento.
La evidencia Core anterior es histórica: no se presenta como repetida ni como código
funcional idéntico. Cola de 28.391 y coexistencia antigua no se investigaron aquí.

Límite del arnés: primer export sin rutas descartado; intento export accidental en dist
ignorado del workspace, excluido del lote, sin afirmar su conservación byte a byte.
El ensayo before inicialmente lanzado en cwd equivocado se descartó; el before válido
es el candidato reconstruido anterior y falla 2/2. Hubo correcciones de fixtures de
prueba (propiedades públicas de conflicto/fecha de scope) y ws existente para Node20.
No son cambios funcionales ni se atribuyen a Core.

Cierre técnico verde; publicación aún BLOQUEADA por compatibilidad con runtimes anteriores.
Incidente productivo sin correlación exacta y auditoría offline general abiertos.
322 pendientes originales preservados por hashes; respaldos previos intactos.
Sin Core/producción/API/esquema/dependencias/migraciones, commit, push ni deploy; V11 pausado.

El último export limpio se hizo con caché Metro reconstruida: se comprobó ausencia de
__v10Fix15, presencia de rutas/SQLite y build npm completo. El primer build de cierre
había reutilizado contexto Metro del arnés y fue descartado; no se lo usa como build
final. Se retiró la instrumentación del dist ignorado mediante el export limpio,
sin afirmar que se restauró su contenido previo no inventariado.

#### 2026-10-13 — Corte controlado sin transferencia: un usuario, computador e iPhone

El usuario confirmó que es el único usuario, tiene un computador y una PWA iPhone y
renuncia voluntariamente a TODOS los cambios/conflictos/snapshots/pendientes locales de
ambos. NO renuncia a datos remotos de Core. Esto elimina el requisito de handoff/importación
antigua que bloqueaba el plan anterior, sólo para este corte conocido. No declara
compatibilidad general con runtimes antiguos ni soporte multi-tab.

Cambio mínimo: LOCAL_DATABASE_NAME=opco-client-v10-epoch2.db para apertura, recuperación
y reset confirmado. Schema/version10/índice/runtime integrado sin cambios. No abre,
copia, reconcilia, sincroniza o elimina opco-client.db. La base anterior queda abandonada
en disco; tampoco se borra ahora almacenamiento real de ningún dispositivo. Mantener
constante el nombre nuevo en builds compatibles. Cambio de generación requiere documento
nuevo/cierre completo, no Fast Refresh con una conexión anterior retenida.

Identificación de sólo lectura en Diagnóstico > PWA y en ingreso web antes de autenticarse:
Base local del runtime y Bundle de esta pagina. El nombre de entrada se lee del documento,
no del service worker; URL query/valores de registros no se muestran. Si no existe o es
ambiguo se declara no disponible. No hay peticiones, auth, nuevas conexiones o handlers
de negocio por esas etiquetas. Ingreso web muestra metadatos para verificar antes de
permitir API; login/selección de organización/acciones permanecen como estaban.

Core/PostgreSQL sólo local: DATABASE_URL de .env.local validada explícitamente como
127.0.0.1:5432/opco_development/opco_dev y pasada a procesos. Fixture propio con una persona
TOLVA, dos WORKFLOW (Attendance y STATE_UPDATE append/subject con Fecha) compartiendo
un evento CAPACITACIÓN; status/fecha/relation configurados, sin Observación opcional.
Prisma sólo para fixture, POST real para evento y sync; sin cambios/migraciones Core.
Diferencias respecto de producción: 1 sujeto/1 evento, datos sintéticos y defaultPRESENTE
conocido; producción no se infiere. Token nativo/Bearer del arnés, no login PWA real de iPhone.

Chrome/OPFS mismo perfil exclusivo:
- Old49913c3 usa ./opco-client.db, marcador y pendiente sintético abandonable.
- Tras cerrar TODOS los contextos, candidato usa ./opco-client-v10-epoch2.db; antes de
  preparación: filas=0,outbox=0,marcador anterior ausente. Prewarm existente desde Core
  prepara ambas vistas, ~3104 ms locales, sin visita previa a experiencias. Snapshot
  genérico conserva estado/versión semilla Core; identidad se verifica mediante serverId,
  no comparando alias local de current con ID remoto. Latest/cobertura mantienen políticas.
- Lectura offline, guardado confirmado mediante store real (autorización explícita del
  arnés, no nuevo clic UI), cierre/reapertura: PRESENTE, request/base/overwrite conservados.
- Control secuencial antiguo, carga explícita del bundle499 con SW bypass/API bloqueada:
  escribe sólo base antigua. Al reabrir candidato offline, fingerprint lógico de TODOS
  filas/outbox/metadatos de base nueva idéntico. Es control de aislamiento, NO rollback
  ni ruta normal de actualización.
- Reconexión con motor/API/Core reales: attempted1/completed1/failed0/conflicts0, misma
  fila remota, total1,sin outbox. Última reapertura offline conserva PRESENTE, integrity=ok,
  schema10,marcador legacy ausente. Ambas bases sólo sintéticas propias de prueba.
- Intento concurrente old/new produjo ACCESS_HANDLE_BUSY; no cuenta como protección.
  Corte manual exige un contexto a la vez y cierre completo. Invalid VFS state no se usa.
- Export limpio sin hook: a390×844, API bloqueada/Core detenido, etiquetas de identidad
  visibles antes de login, bundle real correcto, sin overflow. NO iPhone físico/Safari probado.

Errores de arnés conservados: seed leyó data.results en respuesta cruda single result;
el POST sí creó el evento y luego se leyó/renovó sólo auth, sin duplicar. Comparación
inicial de ID usó alias local y dio false; serverId y versión/estado Core se verificaron
después. Arranque de inspección redundante produjo EADDRINUSE, sin nuevos servicios.
No se presentan esos intentos como validaciones exitosas ni como defectos nuevos de Core.

Checks finales: 1059/1059 en89 archivos del candidato aislado,maxWorkers2; typecheck/lint/
build/diff-check PASS, dos warnings require RECORDS preexistentes. Parche anterior
22/81 preservado; nuevo candidato e incremento de corte guardados aparte con inventario/
hashes en design/validation/state-update-v10-controlled-cut-2026-10-13/.

Procedimiento futuro detallado en PROCEDURE.md: cerrar old en ambos; bloquear TODOS los
requests a APIweb.opco.cl mientras se permite descargar Client; comprobar labels/bundle
REAL en computador Y PWA instalada; sólo después liberar API, recargar/entrar y preparar
fresco desde Core. No basta shellCacheVersion/icono/Safari externo. Sin bloqueo API
verificado, no abrir una versión desconocida online: podría autosincronizar work viejo
antes de revisar su build. La barrera de red es una condición operativa aún no aplicada
ni acreditada en los dispositivos reales. No es un nuevo guard o motor de sincronización.

No publicación ni borrado real autorizado por esta etapa. No hay transferencia/puente/
reconciliación entre generaciones/V11. Rollback sólo build compatible con esta representación
y filename; nunca49913c3. Cola28.391, incidente productivo exacto y auditoría general abiertos.
Limpieza únicamente fixture/perfil/instrumentación/procesos propios, Core tracked intacto
y pendientes del repositorio preservados.

## 2026-10-13 — Attendance: aviso de cobertura y límite de fecha (LOCAL, SIN PUBLICAR)

### Reporte manual productivo, recibido del usuario

Sobre Client publicado cc29c95b1fdc97d69053907c67da406b1330b81e, el usuario reporta
PRESENTE visible junto a aviso de datos del día no disponibles y total «-». Confirmó
que guardó offline, cerró/reabrió y luego sincronizó correctamente con Core. Se registra
como prueba manual productiva de esa lectura/persistencia/escritura/sincronización reportada;
NO como certificación del snapshot completo del día, ni reproducción local del navegador real.
No se accedió a producción o a su almacenamiento para esta investigación.

### Evidencia local y corrección acotada

Regresión con funciones reales, SQLite de archivo y reapertura: un snapshot Attendance
completo acredita markAttendanceDaySnapshotHydrated. Una intención offline confirmada
se conserva al reabrir. El sincronizador recibe un UPDATED simulado y persiste el recibo
PRESENTE; persistStateUpdateReceipt invalida el marcador de día y autoridades, conservando
registro e identidad y consumiendo sólo su outbox. Tras otra reapertura hay datos legibles,
pero marcador ausente. Una respuesta completa posterior, persistida mediante
cacheAttendanceRemoteSnapshot, restaura el marcador. El ACK simulado prueba la rama local,
no una nueva sincronización con Core real. No se modifica ese comportamiento de persistencia:
una respuesta de escritura individual no acredita contenido completo del día.

Esto demuestra una explicación local de la combinación observada, NO demuestra que ése
fue el recorrido exacto del navegador productivo. No hay fallo demostrado de reconocimiento
ni pérdida del registro. Para distinguir en producción se necesita fecha efectiva, scope
owner/contrato/AppView/entidad (fingerprints), existencia/lastSuccessfulRefreshAt del marcador,
resultado y completitud del último refresh y secuencia temporal del ACK/refresh.

Defecto de presentación: el texto absoluto «Datos ... no disponibles» contradice la
existencia de registros locales. Attendance ahora distingue «Hay registros locales de
este dia, pero su cobertura completa aun no esta verificada. El total no esta disponible
sin conexion.» del caso sin registros. Conserva el aviso y «-», y nunca acredita cobertura
por un registro, búsqueda parcial o recibo. No amplía descargas ni modifica marcas.

Fechas: se limita la fecha efectiva de Attendance antes de usarla en lectores/handlers,
incluidas rutas y selección retenida. Fechas futuras/invalidas se llevan a hoy; hoy y
anteriores se conservan. Siguiente queda disabled/aria-disabled y su handler no cambia
fecha ni limpia el formulario al llegar a hoy. Se usa formatLocalDateInput y calendario
local existentes, sin ISO UTC. La derivación usa useMemo para conservar las garantías
del React Compiler; no se cambian handlers de guardado/confirmación/resolución. No se
borra ningún registro futuro, ni se modifican otros workflows o la preparación mensual.

### Validación y límites

78 pruebas focalizadas PASS / cinco archivos / máximo dos workers: lógica Attendance,
reemplazo offline/reapertura/ACK, revisión de autorizaciones, snapshots y runtime v10.
Typecheck PASS; lint PASS con dos warnings require RECORDS preexistentes; diff-check PASS.
Sin suite completa ni build de cierre. Export temporal indispensable para comprobación
visual; sin cambios de dependencias/configuración del repositorio.

Chrome local con perfil exclusivo, renderer real y sesión/datos/cobertura SIMULADOS:
1440x900, 1024x768 y 390x844; aviso parcial y persona PRESENTE con total «-», día completo
con total1 sin aviso, día ausente con aviso; ruta attentionDate=2099-01-01 usa hoy local,
Siguiente disabled sin lectura extra, Anterior y retorno hasta hoy funcionan. Sin overflow
horizontal. Capturas inspeccionadas: desktop y móvil. No es OPFS ni Core real ni Safari/iPhone
físico: persistencia/reapertura se acreditan sólo mediante SQLite automatizado en esta etapa.
Dominios productivos bloqueados durante el ensayo. Primeros intentos de arnés fallaron
por esperar título desktop móvil y seleccionar Anterior por role inexistente; corregidos
sólo en el arnés. Lint inicial detectó derivación no memoizada; corregida y checks repetidos.

Archivos propios: AttendanceWorkflow.tsx, attendance-workflow-logic.ts y su prueba,
attendance-offline-replacement.test.ts; sólo esta sección en STATE_UPDATE.md y STATUS.md.
Evidencia sintética en design/validation/attendance-day-coverage-and-date-2026-10-13/.
Pendientes anteriores byte a byte preservados; limpieza sólo de servidor/perfil/exports
propios. Core/API/esquema/outbox/sync intactos; sin commit/push/deploy. V11 pausado y
la auditoría general abierta.

## Attendance: recuperación del día después del ACK — 2026-10-14 (sin cierre técnico)

La prueba manual productiva reportada acredita guardado offline, cierre/reapertura y
sincronización posterior con Core. No acredita un snapshot completo del día. Esta etapa
corrige causas reproducidas localmente; no correlaciona por sí sola el navegador productivo.

El ACK invalida correctamente el marcador del día: el recibo no contiene todos los campos
configurados ni el snapshot completo. La recuperación existente se activa después de la
sincronización. Antes dependía además de refrescar definición y lista de personas: un fallo
en esa lectura impedía persistir una respuesta del día ya obtenida correctamente. Ahora
recupera el día sin esa dependencia, usando el mismo endpoint y persistencia existentes.

Se comprobó además que latest de Core omite Observación; el current de la consulta por
persona sí contiene el campo, incluido null. Cuando la respuesta global contiene todo el
día (límite existente de 10) pero falta ese contenido requerido, se consulta current por
cada persona representada, serialmente y como máximo diez veces. Sólo se certifica tras
persistir y verificar todo el contenido. Días mayores que el límite conservan cobertura
parcial: no se descargó todo el historial ni se certificó un ACK o una fila local.

En Chrome se reprodujo otra causa: una carga concurrente del mismo scope incrementaba
el identificador de presentación y cancelaba la hidratación, incluso después de recibir
current completo. La persistencia ahora valida usuario/contrato/AppView/entidad/fecha y
configuración semántica; la presentación conserva su guard contra respuestas antiguas.
Cambiar persona/búsqueda no descarta una recuperación válida del mismo día. Cambiar de
scope/configuración sí la descarta. El error primario se publica antes del fallback local,
que conserva los datos; no se sustituye por un total inventado ni se oculta el fallo.

Evidencia nueva: Core/PostgreSQL locales, DATABASE_URL explícita de .env.local validada
como opco_dev en 127.0.0.1:5432/opco_development, sesión web real, Chrome exclusivo y OPFS.
Fixture sintético: una persona, un registro por día, CAPACITACIÓN/PRESENTE; caso inicial
sin Observación y segundo con Observación opcional TEXTAREA. El primer caso parte del día
preparado. El segundo parte de cobertura no verificada y reproduce la omisión de contenido.
Cambio offline confirmado → cierre/reapertura con intención conservada → reconexión:
Core UPDATED, misma fila, total1, overwrite y base confirmada conservados. Después del GET
completo y current requerido, marcador verdadero; cierre completo y reapertura sin Core:
PRESENTE, total1, un evento, cero pendientes/conflictos/fallos, sin aviso de cobertura.
Las cuatro fuentes funcionales exportadas son idénticas a las del repositorio; bundle local
entry-20a9a944e060bea1b1324500908262b5.js. Capturas reales desktop y móvil conservadas.

El límite de fecha usa calendario local; reloj de medianoche y retorno del segundo plano
actualizan hoy. Pruebas de reloj y rutas/estado restaurado; en Chrome se simuló avance de
fecha mediante Date/visibilitychange: límite actualizado sin perder búsqueda ni generar
lecturas Attendance adicionales. Ruta futura vuelve a hoy y Siguiente queda deshabilitado.
No se borran registros futuros. No es una prueba física de paso de medianoche en iPhone.

127 pruebas focalizadas PASS (11 archivos, máximo dos workers), typecheck PASS, lint sin
errores y dos warnings require preexistentes en records-sync.local-db-regression.test.ts
182/183; diff-check PASS. No suite completa ni build de cierre: sólo export temporal
indispensable para OPFS. Pruebas incluyen fallo de recuperación, reapertura SQLite,
pendiente de otra AppView preservado, autorización/conflictos y contenido no verificable.

Separado: una regresión de once AppViews RECORDS, una fallida y diez exitosas, produce
11/11 procesadas y un fallo sin ninguna consulta Attendance. Procesadas incluye fallidas.
NO se identifica ni corrige el incidente productivo «Preparación incompleta · 1 fallo,
11/11 procesadas». Faltan runId/scopeKey/trigger, contadores, etapa/AppView/error del fallo
y respuesta primaria. lastAppView puede no ser la que falló; el resumen actual sólo
conserva error.name, sin causa HTTP. No se amplía telemetría en este lote.

Controles excluidos de éxito: reutilizar una base tras modificar remotamente su fixture
produjo CONFLICT real y lo conservó; no se presenta como sincronización completada.
ACCESS_HANDLE_BUSY en un intento de navegación repetida sigue separado; cierre completo
permitió el ensayo final sin reset. Errores iniciales del arnés (payload/field TEXT en vez
de TEXTAREA) fueron corregidos sólo en fixtures. No son defectos demostrados de Core.

Sin cambios de Core, esquema, outbox ni motor de sincronización, commit/push/deploy.
Pendientes ajenos preservados. Se detienen procesos propios; no se borran almacenamiento,
perfiles ni fixtures en esta etapa. V11 pausado; auditoría general e incidente productivo
sin correlación permanecen abiertos. Esto es evidencia funcional, no cierre publicable.

## Cierre técnico Attendance — recuperación ACK, cobertura y fecha — 2026-10-14

Candidato aislado desde HEAD cc29c95b1fdc97d69053907c67da406b1330b81e, main:
11 archivos propios; sólo las secciones Attendance 2026-10-13/14 en estos documentos.
Los 402 pendientes excluidos permanecen byte a byte, incluidos los experimentos y el
rediseño independiente de indicadores de carga. Índice vacío; sin commit/push/deploy.

Revisión: recuperaciones concurrentes del mismo scope pueden persistir aunque una búsqueda
reemplace su presentación. Respuestas de otro usuario/contrato/AppView/entidad/fecha o
configuración no activan esa recuperación. No se usa la secuencia visual para cancelar
contenido válido. Marcador sólo después de persistencia con contentVerified, incluida
Observación recibida en current; ACK/fila local/página parcial no certifican el día.
Consulta de Observación interrumpida no certifica; una invocación posterior recupera sin
bucle automático. Fallo de GET/persistencia conserva recibos y pendientes. La regresión
SQLite reabre después del ACK y del fallo y conserva una intención de otra AppView.
Confirmaciones, autorización, conflictos e identidad siguen usando el runtime existente.
No se cambiaron outbox, sincronización, SQLite, Core ni esquema.

Dos regresiones adicionales de concurrencia/interrupción PASS. Ningún cambio funcional
desde Chrome/OPFS: se reutiliza la evidencia de día preparado → cambio offline confirmado
→ cierre/reapertura → reconexión → UPDATED en misma fila → snapshot verificado → cierre y
reapertura offline, PRESENTE/total1, un evento y cero pendientes/conflictos. Caso adicional
con Observación opcional obtiene su current por persona antes de verificar. Capturas
reales desktop/móvil y reporte sanitizado incluidos como evidencia, no como código del lote.
Calendario local: hoy/anterior válidos, ruta futura acotada, Siguiente deshabilitado en hoy;
reloj de medianoche y segundo plano probados. La prueba de avance de día en navegador fue
simulada; no se acredita un iPhone físico ni paso real de medianoche.

Suite completa del candidato: 90 archivos, 1075 pruebas PASS con un worker (máximo dos),
70,41 segundos. Se conservan los resultados iniciales: con dos workers, primera ejecución
21 timeouts y un EPIPE; segunda, 14 timeouts y un EPIPE, ambos en el archivo preexistente
state-update-prewarm-current-investigation.test.ts. Sus 22 pruebas aisladas pasaron. No se
atribuye causa a esos fallos, no se aumentaron timeouts ni se omitieron/debilitaron pruebas.
Un lanzamiento inicial accidental desde el árbol de trabajo fue interrumpido y no cuenta
como validación del candidato.
Typecheck PASS; lint PASS, cero errores y dos warnings require preexistentes en
src/sync/records-sync.local-db-regression.test.ts:182/183. Build web PASS con API pública
https://web.opco.cl; export sólo en /tmp, sin solicitudes a producción. Bundle generado
entry-6ea725dc52333ccc2252cc07e52390ab.js y service worker 3b87b49380218079.
Diff-check PASS. No secretos, configuración local, exports, logs o bases en el parche.
El parche preliminar tenía un error de serialización de fin de línea: el parche final usa
Git, se reconstruye íntegramente y verifica hashes de cada archivo.

Inventario, parche, SHA256SUMS y evidencia en
 design/validation/attendance-day-recovery-close-2026-10-14/.
Lote cerrado técnicamente para revisión; no publicado ni autorizado para publicar.
«11/11 procesadas, 1 fallo» sigue independiente y sin causa productiva confirmada: este
lote NO lo corrige. Tampoco cierra la auditoría offline ni los problemas OPFS históricos.
V11 pausado. No se borró almacenamiento ni datos; sin cambios Core/esquema/configuración.

## Unificación visual de lecturas — 2026-10-14 (LOCAL, SIN PUBLICAR)

Base main publicada: 4169fc33b524d52cd3222d6157b0d03a74d1679c. Se reutilizan
experience-activity/use-experience-activity y resolveAppShellStatusIndicator. Antes,
ruta y renderers reportaban activeRuns pero además dibujaban barras de lectura; Inicio
no reportaba y RECORDS omitía la lectura inicial. Guardado/paginación estaban mezclados
con las lecturas en los workflows.

Ahora Inicio, bootstrap y RECORDS/Attendance/STATE_UPDATE/PANEL/REPORT publican readCount
y readMode en el canal existente. activeRuns mantiene el contexto general de actividad;
la cabecera distingue lectura de guardado y cargar más. Muestra Cargando/Actualizando y
el nombre de Inicio/experiencia. Sin datos compatibles, el cuerpo muestra Esperando datos
estático; durante una actualización conserva el contenido compatible con los guards ya
existentes. Detalle, crear/editar y problemas de RECORDS, junto con su bootstrap, también reportan
lectura en ese canal. Las opciones de relación/validación del formulario conservan sus
mensajes junto al campo y el guardado conserva su spinner. PANEL conserva estados estáticos por módulo y sus errores/reintentos cuando
unos módulos tienen datos y otros no. Botones de guardado y cargar más conservan sus
spinners, confirmaciones, feedback y handlers locales; no se centralizan las escrituras.

El reporter sigue el foco de navegación. Una identidad de reporter dentro del mismo
scope evita que el cleanup o respuesta del bootstrap saliente borre la actividad del
renderer entrante. Scopes incluyen usuario, contrato y AppView; Home usa su propio scope.
Attendance cuenta la recuperación ACK por scope/configuración; STATE_UPDATE cuenta las
lecturas en vuelo por scope y excluye appendLatest. Contadores exclusivamente visuales,
decrementados en finally; no cambian secuencias, consultas, cancelaciones, cachés,
cobertura, outbox ni sincronización. Una respuesta de otra ruta/scope no publica en la
cabecera actual. Actividades concurrentes conservan el indicador mientras haya lecturas
pertinentes; salir de la ruta retira su presentación sin cancelar su petición.

Errores/conflictos, offline, feedback de guardado y preparación incompleta conservan su
prioridad y acceso a Diagnóstico; el contexto de lectura se añade sin sustituirlos.
Preparación incompleta conserva su progreso existente. No se añade motor, polling,
reintentos ni solicitudes. El único pulso de lectura es el existente en cabecera, ahora
sin movimiento mientras la preferencia no esté resuelta o sea de movimiento reducido.
Una señal success mientras hay lecturas activas no borra un error anterior: sólo la
finalización exitosa lo retira. Este último ajuste se cubre con regresión y una revisión
visual dirigida que inyecta estados sintéticos en el canal real, sin peticiones. Las
otras capturas preceden ese ajuste y se reutilizan sólo para escenarios no afectados.
El estado central se anuncia con live region polite; el cuerpo no repite animaciones ni
anuncios de progreso. Referencia API consultada: Expo Router SDK57,
https://docs.expo.dev/versions/v57.0.0/sdk/router/ (useFocusEffect con callback estable).

259 pruebas focalizadas PASS en 17 archivos, máximo dos workers: actividad/feedback,
presentación estática, guards de contenido compatible, modelos de los cinco renderers,
Attendance/confirmación/conflictos/SQLite/reapertura y refresh. Typecheck PASS; lint sin
errores, con las dos advertencias require preexistentes en
src/sync/records-sync.local-db-regression.test.ts:182/183; diff-check PASS. No suite completa.
Export web temporal indispensable para navegador, no build de cierre ni export publicable.

Revisión visual REAL de componentes/pantallas en Chrome exclusivo: 1440x900 y 390x844.
Sesión, API, demoras, personas y caché fueron SIMULADOS en una copia temporal: no acredita
Core, OPFS, escritura/sincronización ni iPhone físico en esta etapa. Inicio con experiencias
visibles durante actualización; bootstrap y renderers sin datos con estado estático;
REPORT conserva tabla durante refresh; PANEL muestra datos de un módulo y error del otro.
Regreso a Inicio con lectura de otra ruta pendiente deja el estado de Inicio. Movimiento
reducido: opacidad central estable1; foco de teclado visible (outline solid3px). Resize
390/1024/1440 en REPORT no aumenta las llamadas del arnés. Sin overflow global en las
capturas finales. Detalle, crear, editar y problemas de RECORDS se revisaron también en
escritorio y móvil; para problemas se demoró sólo la caché sintética, pues esa pantalla
lee localmente. Un primer wait erróneo del arnés esperaba una API que no existe en ese
recorrido: se corrigió sin añadir peticiones al producto. Autenticación/arranque,
Diagnóstico y rutas genéricas legacy /entity no se rediseñan en este lote de AppViews. Contenido/estados y navegación son de los componentes reales; errores
PANEL/REPORT y demoras del arnés son escenarios sintéticos, no fallos productivos.

Los primeros fixtures omitían layout/transformation de PANEL y table.visibleFieldIds de
REPORT; se corrigieron sólo en el arnés y se repitieron sus capturas. También se corrigió
un selector del arnés. La revisión móvil se interrumpió al terminar el servidor temporal
(ERR_CONNECTION_REFUSED); se repuso el proceso propio y se completó la revisión. Ninguno
se atribuye al producto. Las capturas válidas y resultados sanitizados se conservan en
 design/validation/read-loading-unification-2026-10-14/.

25 archivos propios: siete rutas de app, componente read-loading-indicator y prueba,
experience-activity y prueba, app-shell-feedback y prueba, hook use-experience-activity,
cinco renderers principales, detalle/formulario/problemas RECORDS y prueba PANEL, y sólo
esta sección de STATE_UPDATE/STATUS. Los 402
pendientes excluidos se preservan byte a byte; se preservan las secciones ajenas de estos
documentos. Sin cambios Core/API/esquema/dependencias/configuración. Sin borrado de cachés,
fixtures anteriores o outbox, ni commit/push/deploy. Sólo se detienen procesos de revisión.
No atribuye ni resuelve «11/11 procesadas, 1 fallo»; incidente independiente. V11 pausado;
auditoría general abierta. Implementación local para revisión, sin cierre técnico completo.

## Cierre técnico — unificación de indicadores — 2026-10-14 (SIN PUBLICAR)

Base main 4169fc33b524d52cd3222d6157b0d03a74d1679c. Reconstrucción inicial exacta del
respaldo 25 archivos / 75 hunks, SHA256 comprobados. Ese respaldo se conserva intacto.
No cambió implementación: la suite descubrió una expectativa textual antigua en
state-update-coverage-consistency.test.ts, que buscaba la llamada anterior del reporter.
Se adaptó al mismo contexto pasado por useVisibleActivity con readCount/readMode y
reporterId; se añadió una comprobación equivalente contra el store real: contexto
conservado con dos/una lecturas, cierre del reporter saliente ignorado y finalización
sin perder el contexto para Copiar diagnóstico. No se eliminó ni debilitó la cobertura.
Por eso el lote final añade únicamente ese archivo de regresión (26 archivos).

Suite completa sobre candidato aislado: 90 archivos / 1082 pruebas PASS, un worker
(máximo dos), 70,98 segundos. Primera ejecución: 1058 PASS / 23 fallos; 22 timeouts y un
EPIPE en state-update-prewarm-current-investigation.test.ts, más la expectativa textual
indicada. La causa de los timeouts/EPIPE NO está demostrada; no se atribuye al diseño,
al build paralelo ni al producto. No se alteraron timeouts ni se omitieron pruebas.
Prueba de cobertura adaptada: 19 PASS. Typecheck PASS. Lint PASS, cero errores y dos
warnings require preexistentes en records-sync.local-db-regression.test.ts:182/183.
Build web PASS: entry-dcd9fe7b06c165c83fa0b45f9524bd05.js, shell 54854ee6d82b2b4a,
API https://web.opco.cl; dist sólo en /tmp, fuera del lote. El build precede únicamente
al ajuste de pruebas/documentación, que no altera su contenido funcional. Diff-check PASS.
Una comprobación auxiliar Node falló con EPERM al invocar Git; se completó leyendo
archivos de HEAD previamente verificados, sin atribuir causa al error del arnés.

Revisión de garantías: los contadores de lectura de Attendance/STATE_UPDATE decrecen
en finally, independientemente de la secuencia usada para presentar respuestas. Son
por scope; cierre/cambio de ruta limpia sólo al reporter propietario. La regresión
2→1→0 y los reports tardíos/scopes ajenos conservan actividad válida y cierran al final.
Un success anticipado no borra un error mientras haya actividad. Error/conflicto,
offline, guardado y preparación incompleta conservan prioridad, texto y acceso a
Diagnóstico mientras el contexto de lectura se añade. Cuerpo inicial estático; PANEL
retiene mensajes y resultados individuales. Guardado/cargar más mantienen spinners y
handlers junto a su acción. No se introducen timers, reintentos o polling de datos.
El pulso central se detiene al dejar working, reducir movimiento o desmontarse.

Comprobación AST adicional contra HEAD: llamadas API/caché, sus argumentos y listas de
dependencias de hooks de datos idénticos en los 19 archivos de implementación. Sin
cambios en API, consultas, persistencia, cobertura offline, outbox o sincronización;
no se tocaron sus módulos. Pruebas completas incluyen las garantías existentes de
Attendance, RECORDS, conflictos, intenciones, idempotencia y SQLite.

Revisión visual reutilizada: las 19 fuentes funcionales coinciden con las del lote
revisado. Capturas principales preceden al ajuste de conservación de error; su camino
afectado tiene captura dirigida posterior. Las rutas adicionales RECORDS se comprobaron
después de su integración. Son componentes reales Chrome desktop/móvil con sesión/API,
caché, demoras y reportes de actividad SINTÉTICOS. No se presentan como evidencia nueva
con Core/OPFS, sincronización productiva, iPhone físico o lector de pantalla. Se conserva
la distinción entre pruebas SQLite automatizadas y revisión visual del arnés.

Inventario final, parche, hashes, resultados de checks y referencia a capturas en
 design/validation/read-loading-unification-close-2026-10-14/.
Sólo las secciones propias de unificación/cierre se incluyen de STATE_UPDATE/STATUS;
secciones ajenas y 402 pendientes excluidos byte a byte preservados. No secretos,
configuración local, perfiles, bases, logs, capturas o exports en el parche publicable.
Las capturas siguen en el respaldo visual anterior, fuera del lote de código.
HEAD e índice intactos; sin Core/esquema/configuración/dependencias, commit/push/deploy.
Cierre técnico para revisión, sin autorización de publicación. «11/11 procesadas,
1 fallo» continúa independiente, abierto y sin causa confirmada. V11 pausado;
auditoría general abierta. Rutas legacy entity/autenticación/Diagnóstico fuera de este
rediseño; conservan sus estados originales según la delimitación de implementación.

## Preparación incompleta 11/11 · diagnóstico individual — 2026-10-15 (LOCAL, SIN PUBLICAR)

Base publicada 235ba5e6dcf7ae1ad806e7a93a330591ff61ae26. Alcance exclusivo del incidente
reportado a 2026-10-14T01:07:09Z: once AppViews procesadas, un fallo. La evidencia
histórica documentada no identifica AppView, fase ni causa primaria. El diagnóstico
original de esa hora no está disponible entre los archivos consultados; no se afirma
haberlo inspeccionado ni se atribuye el fallo a Attendance, red o SQLite.

Defecto diagnóstico demostrado: prewarm conserva un Map por AppView durante la ejecución,
pero buildOfflinePreparationDiagnostics reduce ese Map a contadores, lastAppView y top
lento sin identidad de experiencia. Un éxito posterior puede dejar lastAppView exitoso.
setOfflinePreparationDiagnostics persiste ese resumen en app_metadata, por owner
fingerprint; el consumidor de sesión verifica el scope de usuario/contrato existente.
Normalización al leer no puede reconstruir detalles que nunca se persistieron.
11/11 significa procesadas, incluidas fallidas; no once preparaciones exitosas.

Se conserva ahora failedAppViews para la ejecución actual: nombre de experiencia de
AppView (no nombres de registros/personas), fingerprint, tipo/workflow, fase, código
seguro, HTTP status cuando la excepción es OpcoApiError. runId/scope ya existentes
identifican la ejecución. Los éxitos posteriores no sustituyen sus fallos. Persistencia
JSON/lectura usan el mecanismo app_metadata existente, sin esquema nuevo. Una ejecución
posterior sustituye el diagnóstico de la anterior; no se introduce historial de runs.
El catch de una etapa conserva esa etapa fallida. No cambian consultas, concurrencia,
reintentos, snapshots, cobertura, intenciones ni sincronización de escrituras.

Categorías seguras: HTTP_ERROR con estado HTTP, NETWORK_ERROR por clase de excepción,
TypeError/Error/UNKNOWN. Mensajes reconocidos de UNIQUE o finalización se traducen a
SQLITE_CONSTRAINT_UNIQUE o STATEMENT_FINALIZATION_FAILED; este último NO demuestra una
restricción concreta. Nunca se copian mensajes libres, details, tokens, cuerpos, nombres
de columnas ni valores de registros. Errores genéricos siguen sin causa primaria detallada.

Acceso: pulsar el estado superior → Diagnóstico. En PWA → Preparacion offline se ven
fallos individuales y runId; en Sincronización → Copiar diagnóstico se copia el mismo
contexto persistido. Diagnósticos antiguos sin failedAppViews indican expresamente
«Detalle no conservado por esta versión; repetir la preparación para capturarlo».
No se interpreta una lista ausente como cero fallos. En el siguiente intento con este
código, guardar la copia antes de iniciar otra preparación permitirá identificar la
experiencia y la fase, y distinguir HTTP/categorías reconocidas. No hay publicación ni
captura nueva del dispositivo del usuario en esta etapa.

Evidencia AUTOMATIZADA: once experiencias sintéticas RECORDS, primera con HTTP 503 al
cargar definición y diez exitosas; 11/11, failed=1, lastAppView success, fallo individual
conservado tras serialización/normalización y presente en copia. Sin mensajes/payloads
privados. Reintento explícito posterior exitoso conserva definiciones listas y deja la
lista de fallos vacía. Regresiones de categorías seguras, marcador antiguo, ausencia de
run, run sin fallos y cableado a las secciones existentes. No evidencia Core/Chrome/OPFS
nueva ni reproducción de la causa histórica productiva. Las comprobaciones de UI son
unitarias/de cableado, no revisión visual de navegador.

Checks: 89 pruebas focalizadas PASS en cinco archivos; otras dos PASS de local-db.test.ts
filtradas por «offline preparation» (95 no seleccionadas). Typecheck PASS; lint PASS con dos warnings require preexistentes en
records-sync.local-db-regression.test.ts:182/183; diff-check PASS. No suite completa ni build. La primera prueba nueva usó erróneamente
.filter sobre el Map del fixture: corregida a [...values()]. La importación node:fs del
test falló typecheck por la configuración de tipos existente; se reutilizó la convención
require declarada de las pruebas del repositorio, sin dependencias. No fueron fallos
del producto.

Nueve archivos propios: app/(app)/_layout.tsx, app-view-prewarm.ts y su prueba,
sync-status-diagnostics.ts y su prueba, nuevos offline-preparation-diagnostic.ts y su
prueba, sólo esta sección de STATUS y STATE_UPDATE. Los 402 pendientes excluidos y las
secciones documentales ajenas se conservan. Sin Core/API/esquema, borrado, datos
productivos, commit/push/deploy. V11 pausado. Incidente productivo ABIERTO: diagnóstico
habilitado localmente; experiencia y causa históricas todavía no acreditadas.

## Cierre técnico — diagnóstico individual de preparación — 2026-10-15 (SIN PUBLICAR)

Candidato aislado desde main 235ba5e6dcf7ae1ad806e7a93a330591ff61ae26. Nueve archivos:
app/(app)/_layout.tsx; app-view-prewarm.ts y su prueba; sync-status-diagnostics.ts y su
prueba; nuevos offline-preparation-diagnostic.ts y su prueba; sólo las secciones propias
de diagnóstico/cierre de STATUS y STATE_UPDATE. No se amplió implementación en el cierre:
únicamente se añadió una regresión de varios fallos y separación entre runs.

Garantías: fallo seguido de éxito conserva su experiencia, fingerprint, fase y código.
Varios fallos se guardan separados (HTTP 403 en definition_load; fallo de escritura en
sqlite_write), asociados al runId del resumen. El siguiente run tiene otro ID, empieza
con failedAppViews=[] y no mezcla el anterior. El parser mantiene legibles los resúmenes
históricos sin la nueva lista; el detalle ausente se explica y no se presenta como cero
fallos. Pantalla y copia reutilizan offlinePreparationFailureRows y el mismo contexto de
preparación. No se modifica el motor, las peticiones, snapshots, cobertura, reintentos,
intenciones, conflictos ni sincronización de escrituras. Revisión del diff: sólo
instrumentación observacional, serialización/normalización y presentación; ningún módulo
de persistencia o sincronización editado. No cambia el esquema ni la base epoch2.

Suite completa AISLADA: 1091 pruebas / 91 archivos PASS, un worker (máximo dos), 58,51 s.
Typecheck PASS. Lint cero errores y dos warnings require preexistentes en
records-sync.local-db-regression.test.ts:182/183. Build web final PASS; bundle
entry-ba34ca42dffb1deb6fb4a81a89710821.js; shell e17c9c4b7cd6ac8b. Verificados cableado del
detalle en bundle, API https://web.opco.cl y opco-client-v10-epoch2.db; es un export local,
no despliegue ni acceso a Core. Diff-check PASS. No se omitieron pruebas ni cambiaron
sus timeouts. El build sólo precede al texto de este cierre, sin cambios funcionales.

Revisión visual REAL de las pantallas PWA/Sincronización del candidato en Chrome exclusivo
1440x900 y 390x844. Sesión, API, caché y errores controlados son SINTÉTICOS; se ejecutaron
prewarm y normalización reales. Se observó «11/11 procesadas · 1 fallo», luego dos fallos
con distintas experiencias/fases/códigos. Copiar diagnóstico mostró «Copiado»; se leyó el
clipboard real y coincidieron las filas y runId. No contenía los mensajes, payload,
columnas privadas ni token sintéticos usados como señuelos. Móvil sin overflow global;
el detalle histórico muestra el aviso de campos no conservados. Nuevo run exitoso sin
fallos anteriores. Cero excepciones de runtime en el recorrido final. Los flags de
conectividad/caché del arnés NO acreditan red, preparación con Core, SQLite/OPFS, ni el
incidente productivo. No se usó Playwright. Capturas/resultado/clipboard sintéticos en el
respaldo de cierre, fuera del parche publicable.

Límites y tropiezos del ensayo, sin atribución productiva: la conexión CDP inicial fue
bloqueada por el sandbox (EPERM); se completó con acceso local autorizado. Se corrigió
el selector del arnés para las pestañas role=tab. La primera lectura del clipboard no
tenía foco/permiso. Un stub de getSQLiteCoordinatorDiagnostics devolvía Promise, causando
«No se pudo copiar»; se sustituyó exclusivamente en la copia visual por el getter síncrono
real. Se descartaron exports que no incluían el cableado nuevo y se regeneraron con
--clear; el build final usa la variable existente EXPO_PUBLIC_OPCO_API_URL, tras corregir
el nombre equivocado usado en un primer comando. Se observaron reinicios de la sesión
sintética durante intentos preliminares; su causa no se demostró. Para el ensayo final
se usó un perfil nuevo con el export ya terminado; la copia visual deshabilita la llamada
de registro SW de su root layout para reducir interferencias de actualización, sin
cambiar archivos del candidato. Esto no demuestra la causa de los reinicios previos.
Ninguna captura preliminar ni build descartado se acredita como resultado final.

Cómo capturar el próximo fallo, DESPUÉS de una publicación autorizada y comprobar el
bundle nuevo ejecutado: 1) con conexión y el contrato correcto, abrir Inicio y esperar
la preparación automática; no hace falta un botón nuevo. 2) Si aparece preparación
incompleta, no iniciar otra preparación ni cambiar de contrato antes de copiar: el
marcador conserva sólo el último run. 3) Pulsar el estado superior → Diagnóstico → PWA;
en Preparacion offline revisar runId, Scope, contadores y cada Fallo. 4) Abrir la pestaña
Sincronización → «Copiar diagnóstico de sincronización» y conservar el texto, incluida
la sección «Preparación offline — fallos por experiencia». 5) Si dice «Detalle no
conservado», corresponde a un marcador histórico: registrar esa limitación y realizar
una nueva preparación online volviendo a abrir Inicio. 6) Guardar el texto antes de
reintentar. Error/UNKNOWN puede requerir reproducción dirigida adicional; no se infiere
una causa primaria ni un tipo de fallo a partir del contador o del último éxito.

Inventario exacto, parche, SHA256SUMS y evidencia sanitizada en
 design/validation/offline-preparation-diagnostics-close-2026-10-15/.
402 pendientes excluidos byte a byte intactos; documentación previa preservada. HEAD e
índice sin modificar. Sin Core, esquema, dependencias, configuración, datos productivos,
borrado, commit/push/deploy. Incidente de 2026-10-14T01:07:09Z sigue sin experiencia ni
causa histórica confirmadas. Cierre del diagnóstico, no resolución del fallo productivo.
V11 pausado; auditoría general abierta.


## STATE_UPDATE identidad compuesta — primera etapa local — 2026-10-18

Implementado únicamente subject-date-fields + update-current en Core/editor y Client. Roles SELECT
simples/obligatorios, definición compartida entre AppViews, reserva única transaccional, bloqueo de
escrituras genéricas/borrado para entidades nuevas que activan el modo. Sin adopción de entidades
pobladas, sin reinterpretar modos anteriores. Client selecciona fecha/contexto antes de buscar,
prepara sólo el contexto explícito, persiste scopes e intenciones exactos en SQLite v10/epoch2 y
reutiliza confirmación, outbox, conflictos, restauración e indicador central.

Pruebas focalizadas, máximo dos workers: Client 264/12 archivos (presupuesto CLI20s; ver limitación abajo); Core 200/5 archivos y repetición de
los nueve casos PostgreSQL sobre migración final limpia. Typecheck, lint y diff-check aprobados;
lint Client conserva dos advertencias require-imports de HEAD, Core cero. Sin suite completa ni build
Core; export local Client indispensable para Chrome/OPFS. Chrome real acredita preparación/búsqueda,
creación offline, edición confirmada, cierre/reapertura offline con autorización durable, ACK real sin
duplicados, conflicto por cambio remoto posterior, restauración y aislamiento al cambiar contexto.
El ajuste final de ausencia no verificada se repitió en el bundle final
entry-4fa1cfed7a91b8872d4bf9f7dba0fd41.js; no se acredita prueba productiva o revisión móvil.

Migración aditiva 20261018000100_state_update_composite_identity sólo en
127.0.0.1:5432/opco_development como opco_dev, URL de .env.local pasada explícitamente. Tras limpiar
fixtures se reaplicó exclusivamente la migración experimental propia: 23 aplicadas/cero fallidas,
checksum final correcto y las 22 entradas anteriores intactas. Sin migración SQLite ni cambio de base.
Serializador real del Client anterior 1b4bdaa contra HTTP local: 400 COMPOSITE_IDENTITY_REQUIRED;
no demuestra coexistencia completa de runtimes. Horarios/duración, eliminación Client, reglas de
horómetros, REPORT/PANEL y V11 permanecen fuera. Incidentes productivos históricos, OPFS y preparación
incompleta no se atribuyen ni se declaran resueltos por esta implementación.

Lote exacto: 14 archivos Client y 11 Core (implementación, regresiones y cuatro secciones documentales).
[Inventario y parches propios](../design/validation/state-update-composite-stage1-2026-10-18/inventory.json).
Se conservan las 402 exclusiones por hash y los pendientes adicionales de entrada; las secciones
ajenas de STATE_UPDATE/STATUS permanecen byte a byte como prefijo anterior. Ambos main/HEAD e índices
intactos. Se limpiaron sólo fixtures/procesos/perfil propios, conservando registros locales ajenos.
Sin commit, push, deploy ni acceso productivo; requiere cierre técnico posterior antes de publicar.


Última revisión: se cerraron fecha/sujeto como estados editables sólo para el modo nuevo en Core, y
la lectura directa scoped por ID en Client (fecha/contexto también en pendientes). Regresiones fallaron
antes y pasan después. El último lector se comprobó además en Chrome/OPFS tras reapertura, bundle
entry-aa67ade897355755cfe604791b321382.js, con snapshot sintético por funciones reales; no es una nueva
prueba de sincronización Core. Client 264 afectadas; Core 200 afectadas. Sin suite completa.


Transición de Fecha del modo compuesto comprobada antes/después en Core real con HTTP lento: no se
mantiene visible la fila del contexto anterior. Cambiar fecha limpia sólo estado visual e invalida
respuestas antiguas; seleccionar el mismo valor es noop. No cambia Attendance ni la outbox.

Límite de cierre: ejecución Client estándar5s con21 timeouts/EPIPE; repetición del archivo con14
timeouts. No se adjudica causa. Misma selección264 pruebas pasa con CLI --testTimeout=20000 y dos
workers, sin editar tests/configuración. Typecheck/lint/diff-check pasan (dos warnings de HEAD).
No acreditar PASS estándar ni publicación lista. La inestabilidad del presupuesto queda abierta,
separada del resultado funcional, V11 y los incidentes históricos. Se limpiaron siete organizaciones
propias en total más perfiles/procesos sintéticos; datos ajenos preservados.


Validación del bloqueo subject-date-fields — 2026-10-19: comparación aislada HEAD/candidato del archivo
con timeouts históricos: 22/22 y 22/22 con un worker y 5 s normales. La causa del primer timeout histórico
no se reprodujo; el stack EPIPE identifica el harness, no prueba su causa primaria. No se amplió timeout.
La primera suite completa reveló seis fallos por identity ausente en el contexto del harness de handlers;
se corrigió sólo esa prueba, conservando/reforzando aserciones. HEAD 7/7, candidato corregido 7/7.
Suite completa final Client 1104/1104, Core 1112 PASS/25 omitidas, un worker; typecheck/lint/build y
diff-check PASS en ambos. Dos warnings Client ya existentes en HEAD; Core cero. Build Core webpack en
archive fuera del sandbox con entorno local explícito, después de errores de captura TypeScript vacía
y AUTH_SECRET omitida, conservados en el informe. Nueve integraciones PostgreSQL previas reutilizadas,
no acreditadas como ejecutadas por la suite estándar. Sólo SELECT confirmó 23 migraciones/cero fallidas,
checksum aditivo y digest de las 22 previas intactos, sin reaplicar. Runtime funcional idéntico: se
reutiliza Chrome/OPFS con sus límites. Cápsula anterior preservada y lote actualizado de 15 Client/11 Core
con hashes y reconstrucción exacta. 402 exclusiones y pendientes adicionales intactos. Sin commit/push/
deploy, sin nuevos fixtures; V11 pausado. No se cierran auditoría general ni incidentes históricos.


Revisión de evidencia subject-date-fields — 2026-10-19: 25 omisiones Core identificadas nominalmente
(9 PANEL, 7 escrituras genéricas, 9 compuesto), por flags de integración ausentes. Nueve casos compuestos
PG previos reutilizados con runtime/SQL idénticos. Sólo dos ensayos nuevos indispensables: 2 PASS con
PostgreSQL local validado y un worker. Acreditan valor del ganador concurrente, rollback del guardado
completo después de auditoría real y ausencia de mutaciones por identidad incompleta; retry/replay
produce un único efecto. No cambio funcional, suite/build/navegador ni migración repetidos. Evidencia y
parche de ensayo separados en design/validation/state-update-composite-evidence-review-2026-10-19/.
Core+migración aditiva primero; Client después; activar modo sólo con ambos compatibles. Tras activación,
rollback limitado a builds compatibles en ambos, conservando slots/guardas/datos/intenciones. Sin down
migration/conversión inversa validada. Cápsula y pendientes originales intactos; sin publicación, V11 pausado.


Preparación publicación subject-date-fields — 2026-10-19, SIN COMMIT/PUSH/DEPLOY: inventario consolidado
Core11/Client15 con pruebas y documentación complementarias; runtime funcional idéntico. Checks previos
y 9+2 integraciones PG reutilizados; sólo lint/typecheck de pruebas nuevas. No suites/build/navegador.
Lectura origin/main coincide con HEAD/base en ambos. Railway destino Core/production/Postgres validado;
SELECT READ ONLY productivo confirmó22 aplicadas/0 fallidas/sin divergencias, única pendiente
20261018000100_state_update_composite_identity. Sin migración ni lectura/escritura de datos de aplicación.
BLOQUEO previo a migrar: PITR off,sin schedules,único backup listado con expiresAt21-09-2026; no respaldo
reciente/restauración probada acreditados. Mecanismos CLI/API y dump/restore18.6 identificados, no ejecutados.
Procedimiento Core+migración habitual -> SUCCESS/SHA/health/readiness -> Client -> bundle/sw.js/API/base
conservada. No activar modo ni crear configuración/entidad productiva; desplegar no cambia AppViews.
Rollback post-activación sólo builds compatibles de ambos. Cápsulas anteriores y 402 exclusiones intactas;
final en design/validation/state-update-composite-publication-prep-2026-10-19/. V11/auditoría general abiertos.

## STATE_UPDATE compuesto — preparación automática del contexto — 2026-10-20, LOCAL SIN PUBLICAR

Sobre main/fa3d625, sin cambios Core ni configuración productiva. Al completar fecha válida e identidad
configurada, prepara automáticamente con el coordinador/pool/preparador existentes. Cobertura completa
se reutiliza sólo cuando su lector sigue verificándola; no se añade TTL. Ausente/parcial: un intento por
scope/época online/señal de sync; fallo terminal, reintento manual o reconexión real, sin bucles de render.
Inicio sin cambios y sin descargar combinaciones no elegidas. Buscar/editar online no depende del botón.
El manual actualiza/reintenta. Respuestas canceladas quedan en su scope; A→B→A espera al escritor previo.
Al volver a un contexto intentado se relee el marcador local, sin nueva descarga. Offline sólo datos y
cobertura persistidos, distinguiendo current de latest; cabecera existente, sin otra animación de lectura.

149 pruebas focalizadas PASS/9 archivos/máximo2 workers, incluyendo SQLite real+reapertura y protección
exacta de intención autorizada ajena, Attendance/modos previos, fallos/reintento y respuestas tardías.
Typecheck PASS; lint0 errores/2 warnings require() previos ajenos; diff-check PASS. Sin suite completa.
Export local indispensable OPFS: bundle entry-f8dc3295b5f27c33eb171b16a4050a0c.js, API localhost20330,
SW9490e12fa2dc41b6. Chrome154/perfil exclusivo/CDP sin Playwright, Core publicado aislado y PostgreSQL
local validado desde .env.local (127.0.0.1:5432/opco_development/opco_dev), sin migraciones. Fixture nuevo
2 sujetos/2 contextos, uno sin reporte. Contexto incompleto no añade solicitudes; completo añade1GET
fuente+2GET current sin botón; búsquedas no duplican preparación. Ambos contextos completos y un evento
por combinación. Un defecto nuevo de presentación al regresar a contexto preparado fue corregido,
con regresión y recorrido repetido sobre el bundle final. No se presenta la corrida anterior como final.
Lectura offline correcta; reapertura tras cero procesos y servidores propios detenidos: mismo bundle,
contexto123.4 correcto, current completo2/2, un evento, cero API exitosas y cabecera sin animación terminal.
Captura inmediata del primer paso offline tenía actividad transitoria: la prueba terminal es la reapertura.

Reconexión, fallos/reintento y conservación de intenciones/conflictos: evidencia automatizada; navegador
sólo preparación/lectura/contextos/reapertura con datos sintéticos, no sync de escrituras ni producción.
Primer export con puerto local anterior descartado; endpoint verificado en el export final. Documentación
y alcance exacto en STATE_UPDATE. 402 exclusiones y demás pendientes ajenos preservados. Sin staging,
commit/push/deploy. V11/auditoría general y «11/11 procesadas, 1 fallo» siguen abiertos e independientes.

Limpieza acreditada: fixture propio retirado; IDs/versiones ajenas locales intactas, sin definición/slot
propio restante. Servidores y relay propios detenidos, Chrome cerrado y tres perfiles de ensayo borrados
tras resolver únicamente su eliminación local (sin ACLs ni perfiles habituales). Export/capturas fuera de Git.


### Cierre técnico aislado — preparación automática del contexto — 2026-10-20

LISTO PARA PUBLICACIÓN POSTERIOR; sin commit, push ni deploy. Base main/fa3d625efa5b1e564e2ddafb3cbadec02de0d1f6.
Candidato reconstruido aislado: 11 archivos / 24 hunks, tres archivos nuevos. Los nueve archivos de
implementación/pruebas conservan exactamente los SHA-256 del inventario de entrada en
/tmp/opco-context-auto-20261020/inventory.json. Ningún ajuste funcional durante este cierre.
El parche inicial contextualizaba los dos documentos sobre sus pendientes anteriores: el parche final
aplica a HEAD y añade sólo las secciones propias; NO incluye las secciones documentales ajenas.

Suite COMPLETA aislada PASS: 1125/1125 pruebas, 94/94 archivos, cero omitidas/fallidas, un worker,
timeouts estándar sin overrides ni aumentos; 61,024 s de proceso local. Typecheck PASS. Lint PASS:
0 errores y 2 advertencias preexistentes en src/sync/records-sync.local-db-regression.test.ts:182/183,
no-require-imports, mismo contenido que HEAD. Build web PASS (npm run build), sin leer .env, API
https://web.opco.cl explícita y caché temporal de Metro aislada. Bundle LOCAL del cierre:
entry-949b57fa62390b3cf96915e3ed4c905e.js, SW e2fcd4112d66f26b con referencia coincidente,
sin destinos API locales; SQLite v10/opco-client-v10-epoch2.db conservados. No es un despliegue.
Diff-check del candidato y del árbol principal PASS; revisión del parche sin secretos, .env,
configuración local, bases, capturas, exports ni logs publicables.

Inventario exacto: implementación en app-view-prewarm.ts, state-update-current-prewarm.ts,
StateUpdateWorkflow.tsx, state-update-workflow-logic.ts y use-context-preparation.ts (nuevo);
pruebas en state-update-context-preparation.test.ts (nuevo), state-update-composite.test.ts,
state-update-workflow-logic.test.ts y use-context-preparation.test.ts (nuevo); únicamente las secciones
propias de docs/STATE_UPDATE.md y docs/STATUS.md. Rutas completas, hunks y hashes en el inventario.
Respaldo durable fuera de /tmp: /home/dannysilver/dev2026/backups/state-update-context-auto-close/2026-10-20/inventory.json,
context-auto-preparation.patch y SHA256SUMS; incluye procedimiento de reconstrucción, resultados
sanitizados y procedencia de la evidencia. Reconstrucción independiente por parche/hashes requerida
y verificada en el informe del respaldo. No usar hashes de los documentos completos del árbol sucio
como hashes del candidato: el inventario final distingue ambas representaciones.

Revisión: coordinador/pool/marcadores existentes, scopes completos, un intento por contexto/época
online/señal de sync, reutilización sólo tras verificar cobertura persistida, fallo terminal y reintento
explícito. Contexto incompleto no dispara preparación; petición inicial de definición reutilizada.
Búsquedas no duplican preparación. Respuestas canceladas no acreditan otro contexto; A/B/A espera
al escritor cancelado. Sin otro motor, TTL, descarga cartesiana ni cambios de Inicio. Cobertura current
separada de latest parcial; sólo persistencia verificada de todos los sujetos acredita complete,
incluido null confirmado. Guardado/autorización/outbox/sync y Attendance sin cambios funcionales.
No se incorporan horarios, nuevos selectores de fecha ni menús desplegables.

Se reutiliza la corrida Chrome/OPFS final con Core/PostgreSQL locales y bundle f8dc3295b5f27c33eb171b16a4050a0c:
preparación automática, búsqueda sin duplicación, cambio de contexto, lectura offline y reapertura
completa con servidores detenidos. Igualdad funcional verificada por SHA-256; las diferencias del
bundle del cierre provienen de construir para API pública y del entorno de export, sin visita productiva.
Sin nuevo navegador en este cierre. Reintentos, reconexión, respuestas tardías y pendientes/conflictos:
evidencia automatizada, no nueva prueba de escritura/sync en navegador ni en producción/móvil.
Captura offline inicial transitoria no acredita indicador terminal; sí lo acredita la reapertura final.
402 exclusiones verificadas byte a byte; demás pendientes y prefijos documentales ajenos, índice y HEAD
conservados. Core intacto. Fixtures/perfiles/procesos del ensayo anterior ya limpiados; aquí no se crean.
V11 pausado; auditoría general e incidente histórico «11/11 procesadas, 1 fallo» siguen abiertos.


## Selectores compartidos de fecha y opciones — implementación local — 2026-10-21

Lote UI sobre ba3dd784: calendarios DATE y períodos REPORT reutilizando temporal-input; CompactSelect
simple/múltiple para RECORDS, contextos/estados STATE_UPDATE, contextos Attendance y filtros PANEL.
Relaciones conservan opciones cargadas y handlers; los límites por renderer constan en el cierre.
No se descargan catálogos completos.
Inicio usa los contratos de sesión existentes en un desplegable compacto; sidebar sin cambios.
Sin defaults nuevos, cambios de IDs/valores, handlers de guardado, consultas ni lógica de preparación.
DATE lógico incluido ISO histórico sin desplazamiento UTC; DATETIME conserva su composición previa.
Sólo Attendance limita a hoy y conserva guardas de ruta/estado/reanudación/cambio de día.

206 pruebas / 15 archivos afectados PASS con un worker y timeouts estándar; typecheck, lint afectado
y diff-check PASS. Lint general: cero errores, dos advertencias previas en records-sync.local-db-regression.test.ts,
archivo intacto. Sin suite completa ni build de cierre; export temporal exclusivamente para revisión UI.
Navegador local exclusivo: renderers reales con sesión/API/store sintéticos, tres viewports
1440×900/1024×768/390×844; calendarios, selección múltiple, teclado/foco, sin recortes/overflow,
resize con valores sin solicitudes y contexto compuesto que habilita búsqueda/preparación.
Confirmaciones/conflictos: pruebas automatizadas de handlers/SQLite; no nueva escritura Core ni OPFS.
No se acredita Safari/iPhone físico, binarios nativos ni Inicio autenticado completo. PANEL valida
filtros: el fixture no entrega el dataset del módulo de resultados. Matriz y límites en STATE_UPDATE.

Respaldo duradero: `/home/dannysilver/dev2026/backups/client-form-controls/2026-10-21/`, con inventario,
parche UI/documental aislado, hashes y evidencia sintética. Prefijos documentales previos, trabajo y
regresiones de horarios, 402 exclusiones y demás pendientes preservados. Sin Core, esquema, migración,
namespace, producción, commit, push ni deploy. V11 pausado; incidentes y auditoría general abiertos.


## Cierre técnico — client-form-controls — 2026-10-21

**LISTO TÉCNICAMENTE PARA PUBLICACIÓN ACOTADA; NO PUBLICADO.** Reconstrucción inicial exacta del
respaldo client-form-controls/2026-10-21 sobre ba3dd784: 15 archivos / 44 hunks, con SHA-256 verificados.
La revisión no cambia implementación ni pruebas: los 13 archivos funcionales/de pruebas conservan
sus hashes. Sólo se precisan los límites documentales y se añade este cierre y su sección canónica.

Candidato aislado: suite completa **1137/1137 pruebas, 96 archivos, cero fallos/cero omitidas**, un
worker, timeout estándar 5 s sin overrides. Duración total 64,69 s; prueba más larga 3189 ms. Typecheck,
lint y build web PASS; diff-check de candidato y árbol principal PASS. Lint: cero errores y dos warnings
no-require-imports, líneas182/183 de records-sync.local-db-regression.test.ts, idéntico a HEAD.
El build es el Client completo, no el arnés sintético; API configurada explícitamente https://web.opco.cl,
sin cargar .env ni visitar producción. Dist/service worker generados sólo en el clon temporal, fuera
del lote. El primer build terminó pero la inspección detectó API vacía en su bundle; ese artefacto
se rechazó. Se repitió sólo el build con TMPDIR/caché temporal exclusivos (sin borrar cachés previas):
entry-90d61a13f7b667a42469cce32e6c2b15.js contiene la API pública y epoch2; index/sw coinciden
(sw c4821a3900c41698). Causa de la API vacía inicial NO DETERMINADA, sin atribuirla al lote ni dar
por corregidas las herramientas. Sin fallos de pruebas, timeouts ni EPIPE en esta corrida; no se
explican los incidentes históricos. Checks reutilizables tras cambios exclusivamente documentales.

Inventario confirmado: CompactSelect simple/múltiple y temporal-input compartidos, aplicación a
formulario RECORDS, estados/contextos/extras STATE_UPDATE, fecha/contextos Attendance, filtros PANEL,
mes/rango REPORT y contrato de Inicio. Se conservan calendario local/guardas de Attendance, DATE
lógico e ISO histórico sin conversión, composición DATETIME, IDs/valores y handlers. No cambian API,
consultas, paginación, snapshots, outbox, autorizaciones, conflictos, preparación ni sincronización.

**No es cobertura universal de relaciones ni de todos los escenarios:** RECORDS consulta página1
hasta100 opciones y filtra localmente (RecordFormScreen no conecta onRelationSearch); PANEL conserva
búsqueda remota por texto, página1 hasta100 y filtros escalares. Sus selecciones múltiples no tienen
recorrido capturable acreditado. Extras RELATION de STATE_UPDATE no reciben catálogo/opciones desde
su caller; quedan sin selector editable, como en HEAD. Estas limitaciones son anteriores, verificadas
contra HEAD, y no se amplían en este cierre. Boolean de formularios y acciones de guardado Attendance
siguen como botones; BOARD/DASHBOARD conservan UI de no soportado. Matriz ampliada en STATE_UPDATE.

Se reutilizan las 26 capturas y ensayos previos al comprobar los hashes de ocho archivos web. Sin
nuevo navegador: renderers reales en 1440/1024/390 con respuestas/sesión/store sintéticos. No Safari
físico/iPhone/PWA, binarios nativos ni recorrido Core/OPFS/sincronización acreditados. Inicio completo
no visitado; PANEL sólo filtros sin dataset de resultados; editar RECORDS reutiliza controles, sin
nuevo ensayo visual de guardado. Estos límites no se convierten en validaciones por pasar el build.

Regresiones experimentales de horarios expresamente FUERA del candidato: archivo de ensayo
state-update-schedule-previous-runtime.test.ts, respaldo schedule-runtime-compatibility/2026-10-21.
Resultado previo 5 PASS de caracterización y 2 RED de conservación (alta/actualización); no rerun,
no skip ni eliminación para lograr PASS. Hash6af3a7899e24934b22eab14b6c1bea43eca38c3690c519c088db7e48fe8ed1d6
conservado. Ningún horario integrado/activado, ni revisión de compatibilidad/migraciones/namespace.

Respaldo final independiente, conservando intacto el respaldo fuente:
`/home/dannysilver/dev2026/backups/client-form-controls-close/2026-10-21/`.
Inventario/parche final/hashes, checks sanitizados, reconstrucción exacta y referencias de evidencia.
15 archivos / 44 hunks: 11 implementación, 2 pruebas, 2 secciones documentales. 402 exclusiones,
demás pendientes, prefijos documentales ajenos/horarios, HEAD e índice preservados byte a byte.
Sin Core, datos productivos, migraciones, commit, push ni deploy. V11 pausado; auditoría abierta.


## Contexto compuesto activo: actualización automática real — 2026-10-23

**LISTO PARA PUBLICACIÓN ACOTADA; NO PUBLICADO.** Base main
`f1ab73b3b49c5339ec7707f074afe38880bc62b2`. Cobertura `complete` ya no omite la consulta remota al
entrar/cambiar contexto, reconectar o recibir la señal existente posterior a sync. Se conserva el
coordinador, pool, guardas de sesión/sync, scopes y preparador existentes. Generaciones agrupan
señales concurrentes y conservan una actualización posterior cuando llega invalidación durante la
lectura. Renders/búsquedas no disparan preparación; fallos no generan ciclos. Sin polling ni producto
cartesiano. Inicio, Attendance y modos anteriores no cambian su política.

El marcador anterior no se sustituye por el avance incompleto de una actualización fallida; se
revalida la copia sobreviviente sin restaurar un marcador sobre una invalidación de ACK. El resultado
del intento se comprueba por separado. Cobertura conservada no significa frescura. Sin botón
permanente de actualización: Reintentar sólo ante fallo/parcial online. Cabecera para actividad;
offline usa lo persistido, explica límites y detiene la actividad de preparación. Pendientes,
conflictos, autorización, identidad, claves idempotentes y guardado existentes intactos.

Validación focalizada de implementación: **232/232 pruebas, 16 archivos, cero fallos/cero omitidas**, un worker y
timeouts estándar. Cinco aserciones RED antes de implementar, ahora PASS. Typecheck PASS; lint PASS
con cero errores y dos warnings preexistentes no-require-imports en records-sync.local-db-regression.test.ts
182/183 (archivo intacto). Diff-check PASS. No suite completa ni build de cierre; export local exclusivo
para OPFS, API local explícita y epoch2 comprobados. Detalle de comandos/hashes en checks.json.

Evidencia real Core/PostgreSQL local + Chrome/OPFS: contexto incompleto sin descarga; completar
prepara automáticamente (1 GET fuente + 2 GET current, pageSize1); búsquedas repetidas sin nueva
preparación. Cobertura complete → desconectar → modificar reporte sintético por Core → reconectar
sin botones: cambio remoto persistido, nuevamente 1+2 GET y sin bucle. Fallo controlado de lectura
con copia previa: datos/cobertura conservados, estado terminal y Reintentar; posterior intento único
exitoso. Cierre completo/reapertura con Core y servidor Client detenidos: búsqueda TOLVA muestra
el cambio desde OPFS, cobertura 2/2, un evento distinto, cero pendientes, cero respuestas API exitosas
ni animación indefinida. Sólo fixtures sintéticos propios; no almacenamiento/datos productivos.
Una corrida intermedia terminó con 211 PASS/21 timeouts estándar concentrados en
state-update-prewarm-current-investigation.test.ts; el primer fallo fue bounds requests, 5149 ms.
Archivo intacto: 22/22 PASS al ejecutarlo solo en candidato y HEAD, con un worker/5 s. Causa no
determinada; sin elevar timeouts, omitir casos ni atribuirlo a este cambio. Todas las corridas
(incluida la fallida y su comprobación posterior) quedan registradas en checks.json.
La coordinación ACK/sync y protección de pendientes/conflictos se acreditan mediante regresiones,
no como un nuevo envío real desde navegador. Sin Safari físico. Infraestructura y advertencias del
ensayo (Turbopack/symlink, CSP local, patrón CDP inicial y caché temporal Metro) precisadas en STATE_UPDATE;
no explican los timeouts/EPIPE históricos. Bundle local entry-25fd9f67396a9d24ef2fb0e4456bb9d2.js.

Lote: cuatro archivos de implementación (use-context-preparation, StateUpdateWorkflow,
app-view-prewarm, state-update-current-prewarm), tres pruebas (use-context-preparation,
state-update-context-preparation, state-update-composite) y sólo estas secciones de STATE_UPDATE/STATUS.
Inventario/parche/hashes reproducibles fuera de Git:
`/home/dannysilver/dev2026/backups/state-update-context-refresh/2026-10-23/`.
402 exclusiones y todos los demás pendientes/prefijos documentales/horarios verificados byte a byte;
Core intacto, fixture propio retirado y servicios/perfiles sintéticos cerrados/limpiados. Sin cambios de
esquema/namespace, migraciones, producción, commit, push o deploy. No se integran horarios ni sus
regresiones RED. Incidente «11/11 procesadas, 1 fallo», problemas SQLite/OPFS y auditoría general
permanecen abiertos; V11 pausado.

### Cierre técnico aislado — actualización automática — 2026-10-23

**LISTO PARA PUBLICACIÓN ACOTADA; NO PUBLICADO.** Candidato reconstruido sobre
`f1ab73b3b49c5339ec7707f074afe38880bc62b2` desde el respaldo de implementación: 9 archivos/16 hunks,
SHA-256 y bytes exactos verificados. Los siete archivos de implementación/pruebas permanecen idénticos;
este cierre modifica únicamente las dos secciones documentales propias, conservando sus prefijos ajenos.

Revisión del recorrido: generaciones consumidas al iniciar agrupan renders/señales equivalentes;
una invalidación recibida durante la lectura deja demanda para el siguiente intento. Completar o
fallar una lectura no emite otra invalidación. La señal post-sync existente sólo se consume tras las
guardas de sesión/readiness/sync; no se modifica el sincronizador. Cancelación/controlador y clave
completa aíslan usuario, contrato, AppView, entidades, definición, fecha y combinación. Un fallo
conserva y revalida la copia anterior, sin restaurar un marcador invalidado ni declararla fresca.
Las regresiones cubren agrupación, actualización posterior, fallos terminales/reintento, cambio de
scope/respuestas tardías y conservación durable de pendientes, conflictos, autorización e idempotencia.
Se mantiene el preparador y su pool; sin polling, nuevos disparadores periódicos ni otras experiencias.

Checks del candidato aislado, sin incorporar pendientes experimentales:

- Suite completa: **1152/1152 pruebas, 96 archivos, cero fallos/cero omitidas**, una corrida con un
  worker y timeouts estándar (test 5000 ms, hook 10000 ms), sin nuevos overrides. Duración66,02 s;
  prueba más larga4381 ms. El archivo de los 21 timeouts previos pasó completo. No reaparecieron
  esos timeouts ni EPIPE. Se conserva la corrida histórica211 PASS/21 timeouts, sus casos/duraciones
  y contraste aislado22/22 en candidato y HEAD: causa **no determinada**, no explicada por este PASS.
- `npm run typecheck` PASS. `npm run lint` PASS: cero errores, dos warnings preexistentes
  no-require-imports en records-sync.local-db-regression.test.ts182/183, idéntico a HEAD.
- `npm run build` web PASS, con API pública explícita, sin cargar `.env` y con caché TMPDIR temporal
  propia. Sin warnings/errores de build en esta corrida. No modifica dependencias ni configuración.
- Artefacto: `entry-2bf6c73c75e7565fc9c1e29990a8676a.js`, SHA-256
  `279ecd164608a9c65a4e4dc41723c87cf509bff32562be154b4bb8d77f1c701f`;
  `sw.js` cache `opco-shell-d0048dd572e2d951`, referencia coincidente con index.
  Módulo config compilado ejecutado aisladamente en VM: API efectiva `https://web.opco.cl`, no vacía;
  fuente de createOpcoApi conserva ese default. Cero destinos API locales en el bundle.
  SQLite10 y `opco-client-v10-epoch2.db` comprobados; UI de actualización presente y botón permanente
  ausente. Es inspección del artefacto local, sin ejecutar la app ni hacer solicitudes productivas.
- `git diff --check` y diff-check del índice del clon PASS. Parche final reconstruido de nuevo;
  hashes de cada archivo y ausencia de secretos, `.env`, bases, capturas, dist o logs en el lote verificados.

Se reutiliza íntegra la evidencia Core/PostgreSQL local + Chrome/OPFS por identidad funcional:
selección completa, cambio remoto mientras offline, actualización al reconectar sin botón, fallo
controlado/reintento y cierre/reapertura offline del mismo perfil con ambos servidores detenidos.
ACK, concurrencia y conservación de intenciones siguen acreditados mediante automatización, sin
convertirlos en nuevo recorrido de escritura Chrome. Sin nuevo navegador ni Safari físico; sin
estabilidad general, nuevas garantías de multi-tab ni correlación con incidentes productivos.

Respaldo final independiente:
`/home/dannysilver/dev2026/backups/state-update-context-refresh-close/2026-10-23/`.
Inventario9 archivos/16 hunks, parche, checks, SHA256SUMS, reconstrucción y evidencia heredada con hashes.
El respaldo fuente permanece intacto. 402 exclusiones, horarios/RED y demás pendientes conservados
byte a byte; main/HEAD e índice habituales sin cambios. Core, esquema, namespace y datos productivos
intactos; sin commit/push/deploy. V11 pausado, auditoría general e incidente «11/11 procesadas,1 fallo»
abiertos. El cierre no identifica ni resuelve las causas históricas SQLite/OPFS o timeouts/EPIPE.

## STATE_UPDATE desktop — IMPLEMENTADO LOCALMENTE, PARA REVISIÓN — 2026-10-24

Lote visual sobre main/HEAD `dfa8779932f2d2df34c78b008c80e9bf9261df0b`: contexto compacto y flexible,
buscador máximo 560, resultados/latest en filas alineadas por metadata, editor máximo 900 con dos
columnas si dispone de 640 px internos, textos largos a fila completa y acciones naturales. Móvil
apilado; mismo breakpoint 900, shell y paleta azul. Sin reglas específicas para Reporte de equipos.

Inventario propio: **5 archivos / 24 hunks**: `StateUpdateWorkflow.tsx`, nuevos `state-update-presentation.tsx` y su prueba,
y únicamente las secciones 2026-10-24 de `docs/DESKTOP_INTERFACE.md` y este STATUS. No incluir los
otros hunks documentales, horarios/RED, experimentos o diagnósticos. No se modifica STATE_UPDATE.md:
contrato, consultas, persistencia y sincronización permanecen iguales. Comparación AST: 13 funciones
y 18 hooks operacionales idénticos a HEAD. Componentes de fecha/selección, handlers, validaciones,
confirmaciones, pendientes/conflictos y actualización automática se conservan.

Validación: **152/152 pruebas afectadas, 12 archivos, un worker y timeouts estándar**, typecheck y
diff-check PASS; lint cero errores y dos warnings preexistentes no-require-imports en líneas 182/183 en
records-sync.local-db-regression.test.ts. No suite completa ni build de cierre, sólo exports para UI.
Comparativas del renderer/shell reales a 1440×900,1024×768,390×844 y medidas de resize en 899/900,
1199/1200. Contexto corto/extenso, resultados/editor, vacío/error/pendiente/conflicto y cuatro modos
actuales. Cero overflow global/excepciones en los escenarios registrados. Borrador/contexto/búsqueda
y nodos conservados: contador de adaptador sintético 21→21 tras resize; cero escrituras. Teclado/foco,
calendario y desplegables abiertos, opciones múltiples y confirmación/cancelación revisados.

**Límite:** shell/renderer reales con respuestas, sesión y almacén en memoria sintéticos. No nueva
prueba Core/PostgreSQL/OPFS/sync, Safari físico ni comprobación productiva. Pendientes/conflictos fueron
inyectados para evaluar UI, no creados/sincronizados. A 390 el SELECT nativo recorta una opción muy larga; reproducido también
en HEAD, se conserva y documenta fuera de este lote. Cargar más y entrada desde Diagnóstico conservan
código y regresiones existentes, sin nuevo recorrido visual de esas rutas. La matriz por experiencia,
controles, tipos y límites se detalla en DESKTOP_INTERFACE. No afirmar cobertura universal ni estabilidad
general del Client. Los intentos inválidos del harness se distinguen de la evidencia final.

Respaldo durable: `/home/dannysilver/dev2026/backups/state-update-desktop/2026-10-24/`;
parche/inventario/hashes y visor de capturas antes/después. Candidato reconstruible para el cierre
técnico posterior; no publicado. 402 exclusiones, horarios y demás pendientes ajenos conservados
byte a byte; HEAD e índice sin cambios. Core/esquema/namespace/datos productivos intactos. Sólo se
retiran procesos/perfil temporales propios. Sin commit/push/deploy. V11 pausado; auditoría general,
«11/11 procesadas, 1 fallo», timeouts/EPIPE históricos y problemas SQLite/OPFS siguen abiertos.

## Extras SELECT STATE_UPDATE — CORRECCIÓN LOCAL, NO PUBLICADA — 2026-10-24

Corregidos Core (opciones/metadata y lectura canónica separada de estados optionId) y Client
(fieldId↔key, selección/labels, envío canónico y lectura de cachés anteriores). Procedencia opcional
por snapshot/recibo; no cambia esquema v10, namespace epoch2, consultas, motor sync ni payloads de
outbox. Valores ausentes/ambiguos/inactivos se conservan y requieren revisión; no se vacían ni se
reinterpretan. No MULTISELECT ni adaptación RELATION; ambos campos productivos son SELECT simples.

325/325 pruebas Client en 14 archivos y 75/75 Core en 3 archivos; un worker. Dos RED archivados
reproducidos antes y PASS tras la corrección. Typecheck, lint y diff-check PASS; Client mantiene dos
warnings require preexistentes. No suite completa/build. Fixture local Core/PostgreSQL + HTTP y
Client API/formulario/SQLite/sync reales: alta, reapertura, ACK, actualización confirmada/replay sin
duplicar, conflicto por cambio remoto con payload/base/ID conservados, «Usar Opco» y lectura offline
por label. Dos reaperturas SQLite, 9 solicitudes, una fila remota y cero outbox al terminar.
No Chrome/OPFS ni revisión visual/navegador físico; SSR/control automatizado no acredita esos caminos.
Inicialmente la prueba de conflicto consultó la lista elegible (que excluye conflictos); se corrigió
el ensayo para comprobar su outbox durable. No se atribuye a un defecto del producto.

Respaldo reproducible por repositorio: `/home/dannysilver/dev2026/backups/state-update-select-extras/2026-10-24/`;
parches, inventario, hashes, checks e informe local sanitizado. Detalle de contrato/límites en
STATE_UPDATE. Se preservan las 402 exclusiones, horarios/RED y pendientes ajenos byte a byte,
incluidos prefijos documentales e índices/HEAD. Fixtures locales propios limpiados; no acceso ni
cambios productivos, migraciones, commit/push/deploy. V11 pausado y auditoría general abierta.

### Cierre SELECT extras — LISTO PARA PUBLICACIÓN SECUENCIAL, NO PUBLICADO — 2026-10-24

Client 11 archivos/48 hunks; Core 4/12, funcionalmente idénticos al respaldo previo. Reconstrucción,
hashes y diff-check PASS. Reutilizados 325 tests Client/75 Core, typecheck y lint (2 warnings previos).
Build Client producción PASS, API efectiva https://web.opco.cl, index/sw coincidentes y base v10
opco-client-v10-epoch2.db. Core producción Webpack PASS; habitual Turbopack bloqueado por EPERM al
abrir su puerto interno PostCSS, sin modificar configuración. Intentos previos de enlace externo de
dependencias y descarga de fuentes no se cuentan como éxito; límite documentado, no causa funcional.

Orden **Core → verificar SHA/health/readiness/contrato → Client** acreditado con PostgreSQL local.
El adaptador publicado c67b9ea lee labels/canónicos nuevos y mantiene estados optionId. Su formulario
antiguo aún manda key: UNKNOWN_EXTRA_FIELD/400 sin mutación; comandos fieldId/canónicos siguen válidos.
No usar edición SELECT extras durante esa transición. Client nuevo sobre Core anterior es inseguro:
current omite un SELECT opcional, formulario envía null y reemplazo confirmado lo borra en fixture.
No revertir Core anterior mientras siga activo Client nuevo. Bundle público actual contrastado por
SHA-256 con el SUCCESS anterior; no se accedió a registros productivos.

Revisión visual local real: 1440/390, opciones desplegadas, Alfa desde current/latest y selección
Beta mediante teclado/ratón; cero escrituras, excepciones, overflow global y lecturas extra por resize.
Sesión/caché en memoria, respuesta capturada de Core local sintético; no nuevo OPFS/sync ni Safari.
El primer artefacto visual mezcló router principal/stub de sesión y fue descartado; sólo el final
verificado acredita la revisión. SQLite/reapertura/sync se reutilizan, no se repitieron.

Parche/inventario/checks/SHA256SUMS y capturas sintéticas fuera de Git:
`/home/dannysilver/dev2026/backups/state-update-select-extras-close/2026-10-24/`.
Se preservan 402 exclusiones, horarios/RED, HEAD/índices y secciones ajenas. Fixture propio limpiado;
sin migraciones, cambios productivos, commit/push/deploy. MULTISELECT/RELATION fuera. V11 pausado;
auditoría general e incidentes independientes permanecen abiertos.

## Seis pendientes OPCO — candidato local — 2026-10-25

Implementados: MULTISELECT extra canónico con revisión de selecciones anteriores; RELATION extra con
metadata/labels/catálogo autorizado paginado y fallback offline explícitamente parcial; DECIMAL opcional
0–6 sin redondeo silencioso; cancelación confirmada de altas locales con prueba de nunca despachadas;
coalescencia de retry explícito SQLite. No se convierte SELECT existente ni se extiende identidad.

Horarios permanecen respaldados sin integrar: ensayo sobre publicado 403be589 mantiene 5 PASS/2 RED;
edición pierde metadata y envío la omite. Borrado remoto no implementado: política administrativa y
recreación ya confirmadas, pero faltan generación/tombstone cercados en escritura/replay/intenciones
y auditoría de eliminación. No se habilita un DELETE que permita resucitar o modificar la recreación.

PostgreSQL local real + Chrome/OPFS con sesión/puente sintéticos: opciones, dos valores, relación por
label, guardado offline, cierre, reapertura y ACK sin duplicados; outbox vacío. Primer intento sin
prewarm y contención por dos páginas propios del ensayo documentados, sin ocultarlos ni correlación
con producción. SQLite real acredita conflictos, cancelación segura y cola drenada tras cien lecturas.
No Safari físico, autenticación Next completa, estabilidad general ni horarios/borrado remoto acreditados.

Cierre proporcional final: Client1182 PASS / 101 archivos; Core1120 PASS / 28 omitidas de tres
integraciones opt-in, más 12 PASS PostgreSQL locales activadas. Typecheck ambos PASS; lint Core PASS
y Client PASS con dos require warnings anteriores. Builds normales Expo y Next/Turbopack PASS; API
pública efectiva y namespace epoch2 verificados en artefacto local. Diff-check PASS. Una validación
compuesta de extras que escapaba sin mapear se corrigió tras RED PostgreSQL; rollback y reintento
GREEN. El caso de concurrencia PostgreSQL que asumía entidad vacía ahora usa otra fecha y conserva
la comprobación de todas las filas anteriores, sin debilitar la garantía.

La pasada intermedia de Client con 21 timeouts a 5 s se conserva: primer caso de
state-update-prewarm-current-investigation.test.ts:121, después fallos sucesivos del mismo archivo;
primero aislado PASS en HEAD403be589 y candidato, y suite final PASS con timeouts normales. No causa
atribuida ni aumento del límite. La primera suite Core tuvo seis fixtures Attendance sin sourceFieldId;
se completaron sus proyecciones reales y todas las aserciones permanecen.

Revisión real final 1440/1024/390: MULTISELECT por Espacio, relación por teclado, sin overflow ni
peticiones de resize; escala inválida bloqueada antes de POST y outbox vacío. Recorrido integrado
final con el mismo código funcional del candidato, Chrome/OPFS y Core/PostgreSQL local: decimales
como strings exactos, dos selecciones, ID/label de relación, payload/requestId intactos tras cierre
y reapertura offline, ACK y un solo reporte; outbox vacío. Se repitió sólo el recorrido afectado
por la precisión exacta y la revisión de opciones. No se presenta como autenticación Next end-to-end.

Inventario/parches/checks verificables en respaldo durable `opco-six-capabilities/2026-10-25/`.
Prefijos documentales ajenos, las 402 exclusiones y trabajo de horarios se conservan; sin commit,
push, deploy, migraciones ni configuración/datos productivos. Core → Client antes de activar sólo
las capacidades viables. V11 pausado; auditoría general e incidentes históricos abiertos.

## Inventario abierto contrastado — seis capacidades — 2026-10-25

| Hallazgo | Estado actual y evidencia nueva |
| --- | --- |
| Colisiones v10 entre AppViews / current-latest | Correcciones publicadas de representación e identidad siguen vigentes; no se repite ni reabre V11. |
| Current autoritativo y preparación / ACK Attendance | Correcciones publicadas conservadas; regresiones del candidato mantienen Attendance y modos anteriores. |
| Apertura/recuperación OPFS | Defecto nuevo reproducido: dos retry explícitos reiniciaban la promesa y abrían dos handles. Regresión RED 3 opens (fallo+2 retries), GREEN 2 (fallo+retry compartido), sin reset ni pérdida. No reintento automático nuevo. |
| Reapertura con contención | Perfil de ensayo presentó dos páginas, una READY con pendiente y otra ACCESS_HANDLE_BUSY. Cerradas sólo páginas propias, una página abrió la misma OPFS offline y sincronizó la intención. No se atribuye el origen de las dos páginas ni se asume soporte multitab. |
| Lecturas repetitivas / crecimiento de cola | Cien lecturas en SQLite real (5×20), un singleton, pending/outbox intactos y waitingTotal=0 al terminar. No prueba estabilidad prolongada, equivalencia con las 28.391 lecturas antiguas ni ausencia de scans costosos de app_metadata. No optimización especulativa. |
| Invalid VFS state / Error finalizing statement históricos | Causa y correlación productiva siguen abiertas; BUSY no es una barrera de seguridad. |
| «11/11 procesadas, 1 fallo» | Sólo su pérdida de detalle diagnóstico fue corregida anteriormente; causa histórica sin confirmar. |
| Coexistencia de horarios | Client publicado 403be589 aún pierde metadata al editar; dos RED preservadas fuera del candidato. No activación ni rediseño de generaciones. |
| Timeouts de preparación | Una pasada tuvo 21 timeouts en state-update-prewarm-current-investigation.test.ts; primera prueba aislada PASS tanto HEAD como candidato con 5 s. No causa atribuida ni timeout aumentado. Resultado final separado en STATUS. |

Sin borrado habitual, cambios de esquema/namespace, motor sync nuevo, producción ni cierre de auditoría.


## Corrección local del parser decimal — 2026-10-25, SIN PUBLICAR

Alcance actualizado por el usuario: únicamente decimalPlaces en el editor. Operador permanece SELECT
simple; la transición a MULTISELECT está cancelada. No hubo cambios funcionales de transición que
revertir; el soporte MULTISELECT publicado, opciones, outbox y configuración productiva no se alteran.

Core entityFieldSchema.validation declara decimalPlaces opcional, entero de 0 a 6. El control y la
lectura del input ya lo admitían, pero el parser lo eliminaba. Contra Core79034ef fallaron seis casos
del parser y dos integraciones PostgreSQL por pérdida de la regla. Con la corrección: 101 PASS
focalizadas en cuatro archivos, más 2 PASS PostgreSQL locales, un worker; typecheck y lint afectado
PASS. Control real SSR y petición multipart Request/FormData, validación, permisos/dominio,
persistencia, lectura del editor/API y reapertura del editor acreditados. Se conserva 12.34 existente
sin redondeo al editar sólo configuración; el exceso de precisión se rechaza al validar una escritura.
No sesión Next autenticada ni navegador nuevos; no suite completa ni build.

Lote reconstruible: Core5 archivos/6 hunks; Client sólo esta sección documental (1 archivo/1 hunk).
Respaldo, checks y hashes:
`/home/dannysilver/dev2026/backups/decimal-precision-editor-fix/2026-10-25/`.
Sin activación productiva, migraciones, commit, push o deploy. 402 exclusiones, horarios/RED y todos
los prefijos documentales anteriores preservados. V11 pausado; auditoría general abierta.


## Horarios — puente local de compatibilidad — 2026-10-25, SIN PUBLICAR

Sin catálogo/editor ni activación. Client conserva revisión/snapshot opcionales en guardado,
comparación, confirmación, DTO/snapshot, sync, recibos y restauración. El guardado idéntico conserva
requestId/autorización/base/entrega; revisión diferente se distingue y no sustituye la intención
fijada sin revisión explícita. No se añade todavía el comando de selección de otra revisión.
Core rechaza schedule/scheduleApplication con400 SCHEDULE_NOT_SUPPORTED antes de idempotencia o
escritura. No se acepta un horario para descartarlo; ninguna migración ni namespace nuevo.

Candidato aislado:372 PASS Client/15 archivos y77 PASS Core/2, worker1/timeouts estándar, sin omitidos;
cuatro RED archivadas→GREEN. Typecheck/lint afectado/diff-check PASS. Payload exacto sin horario de
Attendance y STATE_UPDATE acreditado en HEAD publicado y candidato; regresiones de confirmación,
cancelación, reapertura, sync/conflictos/append/respuestas tardías incluidas. SQLite real en archivo;
transporte/ACK/replay simulados y guard Core con Prisma simulado. Sin aceptación de horarios en Core/
PostgreSQL, nuevo Chrome/OPFS/Safari, suite completa ni build. No se presenta como horarios completos.

Activación aún bloqueada por consumidores previos al puente: SW no excluye JS residente. Primero
Core guard→Client compatible desactivado; acreditar adopción en perfiles antes de catálogo/aplicación
completa y activación posterior. Rollback compatible. Sin cambios de comportamientos sin horario,
configuración/datos productivos, schema, commit/push/deploy;402 exclusiones/horarios previos intactos.
Inventario, parches, hashes y evidencia sanitizada:
/home/dannysilver/dev2026/backups/schedule-runtime-compatibility-bridge/2026-10-25/.
V11 pausado; no se reabre ni se declara cerrada la auditoría general.

## Horarios: catálogo/editor e integración local completa de primera etapa — 2026-10-25

Se retoma el alcance posterior al puente: editor real de catálogo/revisiones/activación explícita
en Core, aplicación transaccional y preparación offline del contexto en Client. Sólo compuesto
update-current, sin horarios productivos activados; SQLite v10 y epoch2 sin cambios. Véase la
sección nueva de STATE_UPDATE para contrato, controles de revisión y límites.

Validación focalizada: **370 PASS Client + 23 PASS de resolución aislada / 149 PASS Core**, con PostgreSQL local real; pruebas
sin horario de Attendance/STATE_UPDATE, reapertura, confirmación, conflictos, replay y protección
contra respuestas tardías. Typecheck, lint afectado y diff-check se registran en checks.json.
Sin suite completa ni build de cierre; export local final para OPFS. Next/editor y Client/API/Auth
reales: preparación automática, aplicación nocturna, edición offline confirmada, cierre/reapertura,
ACK de la misma fila, cola vacía y cobertura recuperada por refresco; posterior reapertura offline.
No se confunde este recorrido con aceptación simulada ni con resolución de conflictos en navegador.

Respaldo reproducible: `/home/dannysilver/dev2026/backups/schedule-catalog-local-integration/2026-10-25/`.
Incluye inventario, parches incremental y combinado con el puente, hashes, checks y evidencia
sanitizada. Preserva 402 exclusiones, experimentos, documentación ajena y respaldos anteriores.
Dos migraciones aditivas aplicadas sólo a PostgreSQL local; sin cambios productivos, commit,
push ni deploy. Activación/publicación bloqueadas por runtimes anteriores todavía no excluidos;
no se atribuye seguridad a ACCESS_HANDLE_BUSY/Invalid VFS state. V11 pausado; auditoría abierta.

## Horarios — evaluación de publicación y activación — 2026-10-26

Se corrige el alcance del bloqueo anterior: **soporte desactivado compatible para avanzar en orden
Core→Client**; la activación sigue condicionada a excluir operativamente runtimes anteriores y cerrar
mediante sync/resolución explícita las intenciones sin horario del destino. Sin borrar pendientes,
namespace nuevo ni cambios de infraestructura. El procedimiento concreto está en la nueva sección de
STATE_UPDATE: comprobar bundle EJECUTADO en computador/Safari iPhone, incluida reapertura offline,
cerrar instancias antiguas y mantener fuera de uso la PWA antigua. No es exclusión técnica automática.

Nueva comprobación indispensable:13 PASS/2 archivos sobre Core/Prisma publicados y PostgreSQL local con
ambas migraciones ya aplicadas; sin aplicar otras migraciones, sin suites/builds/navegador repetidos.
Se reutilizan393 PASS Client/149 Core y caracterización previa de pérdida/transporte. Último publicado
según informe:ea8223a/e3a0a995; consulta pública actual HTTP403, sin prueba nueva del bundle en dispositivos.
No cambios funcionales ni publicación/activación ejecutadas. Respaldo original intacto,402 exclusiones
y demás pendientes preservados. Informe complementario y tiempos medidos en:
`/home/dannysilver/dev2026/backups/schedule-publication-evaluation/2026-10-26/`.
V11 pausado; la auditoría general no se declara cerrada.

## Horarios — cierre técnico sin publicación — 2026-10-26

Lote final combinado: Client18 archivos/92 hunks; Core16/46. Código y pruebas idénticos a lo acreditado:
393 PASS Client/149 Core y13 comprobaciones de compatibilidad adicionales reutilizadas, con límites de
Chrome/OPFS originales. Builds finales Client/Next-Turbopack PASS; API pública efectiva, index/SW y
namespace epoch2 verificados en el artefacto local aceptado. Intentos de build rechazados documentados,
sin ocultarlos ni atribuirles regresión funcional. Typecheck/lint reutilizados por hash; diff-check y
reconstrucción exacta finales PASS. Sin nuevas suites/navegador ni cambios funcionales.

**Bloqueo para publicación: respaldo productivo actualizado aún no acreditado.** Se verificó la copia
lógica19-10 (22 migraciones), hash/restauración histórica; no se creó respaldo ni accedió a producción.
Después de resolverlo y autorizar publicación: Core+migraciones→verificaciones→Client sin activar.
Activación es otra etapa condicionada a adopción de runtimes compatibles y resolver/sincronizar los
comandos sin horario del destino, sin borrados. Rollback compatible tras activar; detalles en STATE_UPDATE.
Inventario/parches/checks/hashes/tiempos:
`/home/dannysilver/dev2026/backups/schedule-technical-close/2026-10-26/`.
402 exclusiones y todos los pendientes/respaldos previos intactos; sin commit/push/deploy/migración
productiva/activación. No se inició lectura de códigos. V11 pausado; auditoría general abierta.

## Inicio — lista offline verificable y diagnóstico seguro — 2026-10-26, SIN PUBLICAR

Corrección genérica de las brechas locales demostradas: lectura de app_views ahora devuelve lista
válida (incluida vacía), ausente o error; el error remoto original se conserva como causa. La lista
válida del owner/contrato activo se presenta sin esperar a la red y permanece tras timeout. Una lista
vacía muestra inmediatamente cero asignaciones; no se reconstruyen permisos desde definiciones.
Sin lista disponible, Inicio distingue ausencia de fallo de lectura y permite reintento explícito.

El guardado online devuelve resultado explícito sin bloquear la presentación remota. Prewarm espera
ese mismo recibo y verifica scope/conjunto de AppViews antes de reconciliar definiciones. Si falla,
termina incompleto con «No se guardó Inicio», sin inventar fallos de AppView ni borrar contenido previo.
Un reintento posterior puede completar. homeList queda en la telemetría persistida existente; los runs
históricos sin este requisito se muestran no verificados. PWA deja de usar contrato seleccionado como
prueba de caché: exige lectura válida o escritura exitosa. Sin nuevas consultas remotas, loops o cambios
de snapshots/outbox/sync de escrituras, esquema, namespace, horarios o renderers.

Diagnóstico → Sincronización → Inicio — lista offline y el botón existente «Copiar diagnóstico de
sincronización» incluyen lectura/escritura, fase, cantidad, fecha, código seguro y fingerprints de
owner/contrato, correlacionados con requestId/pathTemplate de /views y sus tiempos/timeout/HTTP.
Historial de30 eventos en memoria; no se afirma persistencia de ese historial entre reaperturas.
Matching de scopes exactos interno, nunca por fingerprint; sin nombres, tokens, payloads o registros.
Respuestas tardías no sustituyen una respuesta remota final ni inician el guardado de un Home
abandonado. Una escritura ya iniciada termina en su scope original sin publicar en la pantalla nueva.

228 pruebas focalizadas PASS/13 archivos, worker1 y timeouts estándar; SQLite real en archivo y cierre
pagehide/reapertura, fallos de lectura/guardado, reintento posterior, aislamiento y respuestas tardías.
Se añaden garantías de lista requerida sin ampliar cobertura de datos de experiencias; regresiones
prewarm/Attendance/current/identidad previas seleccionadas siguen PASS. Typecheck/lint afectado y
diff-check PASS. No suite completa ni build de cierre.

Revisión visual REAL en Chromium153.0.8010.12 headless Linux, perfil exclusivo,1440x900 y390x844:
10 escenarios del Inicio/shell reales (lista válida, vacía, ausente, error de lectura, error de guardado).
Cada uno hizo1 solicitud /views, sin errores JS/overflow; la lista válida permaneció tras12s de timeout.
Detalle/copiar diagnóstico también acreditados capturando el texto entregado al clipboard. Sesión,
transporte y caché VISUALES sintéticos; durabilidad acreditada separadamente con SQLite real/Python,
sin nuevo OPFS, Core, Safari/iPhone físico ni garantía universal de navegadores. Dos exports temporales
para navegador: el segundo incorpora el contenido final; no son artefactos publicables. Un primer
intento de copia falló por un getter SQLite incompleto del fixture; corregido sólo en el arnés, sin
cambio funcional. Restricciones de sockets iniciales del sandbox no se atribuyen a Client.

No se declara demostrada la causa del incidente del usuario18:36:40.835Z: sigue faltando su correlación
con la lectura/último guardado de app_views. Se corrigen pérdidas de estado/error demostradas localmente
y se habilita capturar ese dato en el siguiente fallo. Respaldo reproducible/inventario/checks/capturas:
`/home/dannysilver/dev2026/backups/home-offline-availability/2026-10-26/`.
402 exclusiones y pendientes ajenos preservados; se incorpora explícitamente la prueba diagnóstica
home-offline-timeout.sqlite.test.ts del respaldo anterior, con sus regresiones ampliadas.
Sin producción, borrados, migraciones, commit/push/deploy. V11 pausado; auditoría general abierta.


## Reintento inicial OPFS bloqueado — corrección local — 2026-10-27

Se corrige exclusivamente el camino demostrado en el diagnóstico OPFS del 26-10:
ACCESS_HANDLE_BUSY al abrir por primera vez → worker parcialmente inicializado → Reintentar
reutilizaba ese worker y terminaba en Invalid VFS state incluso después de cerrar la propietaria.
El botón existente ahora anuncia y solicita una recarga del documento sólo en ese bloqueo inicial
web identificado. Una sesión que alcanzó READY, un estado previo de historia desconocida, errores
de migración, guardado/sync u otros errores VFS mantienen su comportamiento previo. La advertencia
debe estar presentada y seguir vigente al pulsar; respuestas/clics tardíos no reinician una sesión
operativa. Sin reset, cambios de namespace/worker Expo, acceso concurrente forzado ni recarga automática.

RED previo:2 fallos/9 PASS; GREEN final:140 pruebas focalizadas en5 archivos, incluidos13 casos nuevos
(estos13 repetidos tras ajustar sólo el nombre del arnés para lint). Typecheck, lint afectado y
reconstrucción/diff-check documentados en el respaldo. Export local indispensable para OPFS,
no build de cierre ni suite completa. Chrome153/Linux, perfil exclusivo, shell/handler/OPFS reales,
worker Expo sin modificar: segunda pestaña bloqueada muestra la advertencia; cerrar la primera y
pulsar el botón real crea documento/worker nuevos y abre correctamente sin Invalid VFS state.
Control de una pestaña y cierre completo/reapertura offline pasan. Tres registros y tres operaciones
sintéticas (CREATE pendiente, UPDATE en conflicto y STATE_UPDATE autorizado) conservan el hash íntegro
de filas/outbox, identidad, base y autorización; integrity_check=ok, schema10, epoch2 sin cambios.

[Informe, parche e inventario](../../backups/opfs-opening-retry-fix/2026-10-27/REPORT.md).
La [matriz](OFFLINE_ACCEPTANCE_MATRIX.md) distingue publicado596b953 del candidato local y enlaza E17.
Su actualización incremental se entrega separada: la matriz anterior ya era un pendiente ajeno al lote.
Sin Core/red real, Safari/iPhone físico, sincronización nueva, captura de pantalla o revisión visual
manual acreditados: interacción/advertencia verificadas en DOM mediante CDP, transporte sintético.
No se declaran resueltos otros BUSY/VFS históricos ni la auditoría general.402 exclusiones y demás
pendientes ajenos preservados; sin producción, migraciones, dependencias, commit/push/deploy.
Códigos y V11 permanecen pausados.


## Recuperación automática de apertura OPFS bloqueada — candidato local — 2026-10-27

Extiende únicamente el candidato manual anterior, que se conserva íntegro en su respaldo. Sólo ante
ACCESS_HANDLE_BUSY de apertura inicial web conocida, antes de READY, muestra espera comprensible.
Un worker independiente comprueba el pool físico existente de expo-sqlite57.0.1: adquiere y cierra
todos sus handles, sin abrir SQLite, leer/escribir datos ni crear archivos. No necesita mensajes de
la propietaria. Si todos quedan libres, termina la sonda y recarga una vez el documento fallido.
La sesión nueva abre con otro worker Expo; nunca se repite open sobre el parcialmente inicializado.

Comprobaciones secuenciales acotadas: máximo12, espera2/4/8/15s (15s máximo), timeout5s por sonda.
No trabajo de la cola SQLite, recargas periódicas, polling de datos ni desplazamiento de la propietaria.
Un presupuesto en sessionStorage limita a una recarga automática por cadena fallida y se limpia
sólo al alcanzar READY. Si no puede comprobar disponibilidad, expira la espera, falta soporte o se
pierde una carrera, termina en alternativa manual advertida. La comprobación y la apertura siguiente
no son una reserva atómica. Runtimes antes operativos, historia desconocida, migraciones, guardado,
sync y VFS genérico no habilitan la recuperación automática. Otros errores VFS siguen abiertos.

Validación local:155 PASS focalizadas en6 archivos, un worker/timeouts estándar; typecheck, lint
aceptado de archivos afectados y diff-check. Regresión nueva RED contra el candidato manual (13 PASS,
1 fallo) → GREEN sin click. Chrome153/Linux+OPFS reales: propietaria publicada596b953 (239 fuentes
funcionales idénticas) sin protocolo nuevo; espera estable, cierre normal → apertura automática.
Otra propietaria candidata con formulario editado: no se recarga; caída real de su renderer sin
pagehide → la espera detecta liberación y recupera automáticamente. Cierre completo de Chrome y
reapertura offline conservan hash de tres filas/tres operaciones, conflicto, autorización/base/requestId;
integrity_check=ok, schema10/epoch2. Shell/handler/worker reales, transporte sintético; sin Core,
Safari físico ni nuevo envío/ACK. Se verifican DOM e interacción; no revisión manual/capturas nuevas.

Primer export rechazado por transformación Metro de un worker público como módulo: corregido sólo
su constructor y repetido el recorrido afectado. Otro intento quedó en una espera CDP después del
crash; arnés acotado y ensayo completo25,712s. No base borrada para obtener PASS. Un comando de prueba
desde directorio incorrecto falló por resolución npm; RED/GREEN válidos usan dependencias existentes.
[Informe/inventario combinado](../../backups/opfs-opening-auto-recovery/2026-10-27/REPORT.md).
Matriz E18 distingue candidato de publicado; actualización incremental separada de su contenido previo.
402 exclusiones, horarios y demás pendientes ajenos preservados; respaldo manual previo intacto.
Sin producción, namespace/esquema/dependencias, commit/push/deploy. Se detiene para revisión del lote;
lectura de códigos, V11 y auditoría general siguen pausados/abiertos según su alcance anterior.

## Lector por campo — implementado sólo localmente, 2026-10-27

La autorización posterior completó la integración independiente de cámara. Attendance y STATE_UPDATE
usan `codeSearch.fieldId` opcional (TEXT/TEXTAREA activos/buscables del origen), configurable en Core.
El código consulta sólo ese campo, online/offline; editar manualmente conserva global. Ceros/puntuación
sin reinterpretar RUT. Sin metadata/valores cacheados hay límite explícito, no fallback global.
No selección, guardado ni confirmación automáticos; no cambios de payloads/outbox/sync ni epoch2.
Detalle canónico en STATE_UPDATE, «Lector configurable por campo — integración local».

197 pruebas Client focalizadas del candidato aislado,205 Core +1 PostgreSQL local de predicado,
typecheck/lint afectados y build web Client aprobados; diff-check. Chromium/OPFS con renderers reales,
API/cámara sintéticas: una consulta por lectura, repetición, múltiples/vacío, manual global, navegación,
1440/1024/390, reapertura offline con servidor apagado y metadata ausente. Sin Core/browser real combinado,
cámara física/Safari ni credencial original. Dos RED ajenos se reprodujeron también en HEAD y se preservan;
el archivo HEAD pasó23/23 y todos los tests del lote pasan. No suite completa ni publicación.
Core debe preceder a Client; sin migraciones ni activación automática. No habilitar configuración hasta
ambos builds compatibles. Los checks del lector independiente se conservan en su respaldo anterior.
Inventario/parches/hashes/REVIEW y tiempos: `backups/code-reader-field-search/2026-10-27/`.
402 exclusiones y horarios intactos. V11/auditoría general sin reabrir. Credencial real pendiente.


## Comparación genérica de búsqueda — candidato local, 2026-10-28

Implementada sólo localmente la primera etapa autorizada: config.searchComparison v1 y editor Core,
manual/global + dirigida Attendance/STATE_UPDATE/codeSearch, SQL antes de paginar/contar, política efectiva
confirmada y cacheada, lector offline equivalente para políticas configuradas y metadata antigua explícita.
getAppViewAdminData entrega searchable; ausencia de la clave al guardar preserva codeSearch, eliminación
sólo explícita. Una edición exclusiva de regla no recalcula nombres/versiones de registros.
Detalle canónico: STATE_UPDATE, «Comparación por campo v1 — implementación local».

394 pruebas Core y213 Client focalizadas con un worker;5 integraciones PostgreSQL locales adicionales,
SQLite real/reapertura y1512 pares Unicode C/S17.0.0, typecheck y lint afectados aprobados; diff-check.
Sin suites completas, build ni navegador/cámara repetidos. Medición local acotada, sin estimación productiva.
No equivale a comprobar Safari físico, OPFS o credencial real. RECORDS/RELATION/REPORT/PANEL quedan fuera;
comparaciones legacy sin regla preservadas, sin certificar paridad universal ni cobertura/frescura nueva.

Core debe preceder a Client. Mantener reglas desactivadas hasta actualizar runtimes y preparar metadata;
Core anterior no puede confirmar la comparación nueva y el Client falla explícitamente. Rollback a lector
anterior tras activar pierde la capacidad; outbox/payloads intactos. Sin migraciones, namespace ni deps.
Parche/inventario/hashes/REVIEW/checks: backups/workflow-search-comparison/2026-10-28/. Las402 exclusiones,
horarios y pendientes ajenos se preservan. Sin cambios productivos, commit/push/deploy. V11 pausado.


### Cierre comparación genérica v1 — 2026-10-28

LISTO para siguiente etapa autorizada, sin publicar/activar. Reconstrucción exacta: Core23 archivos/59
hunks y Client17/53. Builds habituales PASS automatizados: Core Turbopack59.458s y Client Metro47.168s,
código0, variables ficticias para Core y sin .env/productivo. Artefacto local API https://web.opco.cl,
index/sw con entry-058409be1645b5952e8f472a5a840863.js, epoch2 y lector JS/WASM local precacheado íntegros.
394 Core/213 Client/5 PostgreSQL/typecheck/lint reutilizados por hashes;6 comprobaciones complementarias
con motores/adaptadores reales y Prisma/fetch sintéticos. Sin suites completas ni navegador/cámara.
Core → Client con reglas desactivadas; activación pendiente de runtimes/metadata compatibles. Rollback
Core anterior con Client nuevo impide búsquedas aunque no haya reglas; coordinar retirada de runtime.
Lectores antiguos offline no conocen reglas: no basta actualizar service worker. Sin pérdida ni cambios
de outbox. Attendance/STATE_UPDATE solamente; RECORDS/RELATION/REPORT/PANEL continúan pendientes.
Inventario/parches/checks/tiempos: backups/workflow-search-comparison-close/2026-10-28/.402 exclusiones,
prefijos documentales y demás pendientes preservados. Sin migración/commit/push/deploy; V11 pausado.


## Attendance: edición y confirmación corregidas localmente — 2026-10-28, SIN PUBLICAR

Comando completo preservado al adaptar el conflicto y al confirmar; Observación sola ya no pierde estado.
Confirmación vinculada a sujeto/scope/configuración/contenido y base mostrada, sin transferir autorización.
GET tardío no pisa borrador editado; hidratación normal intacta. Contextos existentes no se sustituyen por
preferencias de alta. Rechazo visible dentro del modal, edición conservada y botón liberado. Offline pide
confirmación también por extras y conserva outbox/idempotencia/conflictos mediante runtime existente.

203pruebas focalizadas + aserción RED archivada→GREEN con Core local; typecheck/lint/diff-check. Chrome/OPFS
real y Core/PostgreSQL local: botones, cancelación, error recuperable, replay real, scopes y respuesta tardía;
cierre/reapertura offline, misma fila al sincronizar y conflicto tras modificación remota, ambas versiones
conservadas. Inyecciones deliberadas distinguidas de evidencia normal; sin Safari físico/cámara/suite completa.

Contrato/límites en STATE_UPDATE, «Attendance: comando confirmado y borrador protegido». Respaldo durable
backups/attendance-edit-confirmation-fix/2026-10-28/: inventario/parche sobre HEAD publicado, hashes, checks,
evidencia y prueba de separación de subjectPresentation. No modifica preparaciones/recálculos de Inicio:
esos costes siguen pendientes de otro lote.402exclusiones, subjectPresentation y demás pendientes intactos.
Sin Core/esquema/configuración productiva/commit/push/deploy/Railway. V11 y auditoría general abiertos.


## Inicio: agrupación de lecturas y preparación — LOCAL, SIN PUBLICAR — 2026-10-29

Lote independiente sobre1714b5348becf59148b76f8d2753e64171a46ebf. Comparte /views/cache/escritura simultáneos
con scope/generación compatibles; disponibilidad local serial con una invalidación pendiente y sólo con foco.
Preparador conserva una pasada posterior ante invalidación real o definición cambiada; no hay TTL ni uso
de complete como frescura. Reentrar después de finalizar sigue preparando todas; recuperar foco no lo hace
por sí solo. Guardados y corrección Attendance no cambian. Mapa completo en STATE_UPDATE, sección «Inicio:
lecturas compartidas y disponibilidad serial».13/13,70968ms y217current,61361ms son evidencia manual de coste,
no prueba productiva de redundancia. Snapshot63071ms no permite inferir causa.

Fixture48sujetos/2AppViews/31días, transporte sintético y SQLite real con cierre/reapertura: /views simultáneo
2→1; entrada SQL4369→1707, cola observada230→37. Current48→48, latest sigue parcial y contenido persistido.
Invalidación durante lectura: HEAD reabreR1, candidatoR2 con pasada posterior;96current justificados por
frescura. Cola final0, fila conflict/outbox idénticas, integridadok. Métricas locales, no OPFS ni Safari,
Core/navegación real nuevos. Sin suite completa/build. Checks y detalles finales en el respaldo.

Siguiente etapa separada autorizada: preparar contrato current por lotes en Core/Client para reducir217
solicitudes sin perder prueba por sujeto; aún NO IMPLEMENTADO. No se incorpora a este lote. Preservados
subjectPresentation,402exclusiones y demás pendientes. Sin producción/configuración/commit/push/deploy.
Respaldo reconstruible:backups/home-preparation-optimization/2026-10-29/. V11 y auditoría general abiertos.


## STATE_UPDATE current por lotes — LOCAL, SIN PUBLICAR — 2026-10-29

Core/Client aditivos: capability v1/fingerprint y GET acotado100IDs, recibo por sujeto evento/null/error,
consulta por conjuntos con selección current intacta. Client valida scope/recibo y cada persistencia;
no fallback indiscriminado tras fallo. Marcador v10 requestBatchSize opcional conserva legacy1 y prueba de
contenido; fallo parcial STATE_UPDATE conserva definición legible, snapshots e intenciones. Inicio mantiene
optimización dd0483a y su política de preparar todas al reentrar; sin nueva configuración ni namespace.

Fixture local217sujetos, HTTP real a handlers/auth reales y PostgreSQL validado:217→3HTTP;5639→57SQL;
7496.271→75.210ms en una muestra secuencial, sin extrapolación productiva. Client sqlite3 real y reapertura:
current verificado, latest parcial, errores no convertidos en null, payload/IDs/outbox/conflictos intactos.
Core3integraciones+81regresiones PASS; Client8nuevas+103afectadas PASS, límites y checks finales en respaldo.
4fallos antiguos por mocks sin searchComparison contrastados iguales en HEAD/candidato; no ocultados ni
modificados. Sin navegador/OPFS/Safari, builds o suite completa nuevos. No es estabilidad offline general.

Orden futuro Core→Client; sin capacidad se negocia individual, recibo incompatible falla explícitamente.
Runtime anterior lee marcador batch como parcial, sin cambiar intenciones; rollback recomendado Client primero.
Detalle/limitaciones en STATE_UPDATE, sección «Current por lotes». Sin producción, migraciones, commit/push/
deploy/Railway. subjectPresentation y402exclusiones preservados. Respaldo reconstruible:
backups/state-update-current-batch/2026-10-29/. V11 y auditoría general abiertos.


## subjectPresentation — integración local, SIN PUBLICAR — 2026-10-28

Implementación opcional por experiencia en Core/editor y Client para resultados y sujeto seleccionado
de Attendance/STATE_UPDATE. Título y secundarios ordenados por IDs, tipos/labels y relaciones en lote;
showInClient es preferencia visual, no ACL. Se preservan accesos reales y campos/configuración global.
Detalle de contrato, caché scoped, preparación y compatibilidad en STATE_UPDATE, «subjectPresentation v1».
No cambia búsqueda, displayName, payloads/identidad/autorización de intenciones ni sincronización.

257 pruebas Core + 2 PostgreSQL locales; 229 pruebas Client únicas + 4 de compatibilidad; SQLite real
con reapertura, renderer real Chromium con API sintética a 1440/1024/390 y componente real del editor.
Typecheck/lint afectados y export local registrados. Sin suite completa ni pruebas de cámara.
No acredita Safari físico, Core+navegador integrados ni reapertura offline/sync del navegador.
Cuatro pruebas de preparación fallan igual en HEAD y candidato (mocks sin searchComparison efectivo);
se conservan fuera del lote, con contraste archivado, sin atribuirlos a este cambio.

Entrega reconstruible: backups/subject-presentation/2026-10-28/ (inventory, parches, checks, REVIEW,
hashes y capturas sintéticas fuera de Git). Core → Client; configurar sólo en etapa posterior autorizada.
Rollback conserva operaciones legacy pero pierde presentación; evitar editor antiguo con configuración
nueva. Sin migración/namespace/dependencias/activación.402 exclusiones y pendientes previos preservados;
Misceláneos y producción intactos. V11 y auditoría general continúan abiertos.


## subjectPresentation — cierre local sobre current por lotes, SIN PUBLICAR — 2026-10-29

Reconstruido sobre Core293d591 y Client6fdff90, conservando confirmación/borradores Attendance,
optimización de Inicio y current por lotes. Ajuste acotado:el lector Core por lotes agrega la misma
proyección visual que el individual. PostgreSQL RED→GREEN;86regresiones Core+2PostgreSQL locales,
135casos Client únicos+4compatibilidad, SQLite con reapertura individual/batch y conflictos intactos.
Typecheck/lint afectados y builds habituales PASS; artefacto local API pública,epoch2,index/sw y
lector precacheado verificados. Editor/componentes visuales sin cambios reutilizan evidencia28-10;
sin suites completas,navegador,cámara,OPFS/Safari nuevos ni acceso productivo. Los4fallos preexistentes
de comparación siguen documentados. Detalle y límites en STATE_UPDATE,cierre de convivencia29-10.
Core→Client; configurar después con autorización. Rollback pierde enriquecimiento; no editar una
AppView configurada con editor antiguo. Sin migraciones,namespace o payloads nuevos.
Inventario/parches/checks verificables:backups/subject-presentation-close/2026-10-29/.
402exclusiones y pendientes ajenos preservados. Continúan separados la interrupción11/13 sin causa
y la preparación de todas las experiencias al volver a Inicio. Sin publicación/activación. V11 pausado.


## Recuperación del ciclo de preparación — LOCAL, SIN PUBLICAR — 2026-10-30

Coordinador vivo como fuente de actividad, replay por usuario/contrato/sesión y deadline HTTP hasta
consumir cuerpo. Run abandonado: una reclamación durable antes de recuperar con el preparador existente,
también con cero escrituras; fallo terminal sin bucles. Recibo separado conserva un terminal cuyo
diagnóstico principal no se pudo guardar; se muestra y puede reconciliar sin nuevas descargas.
Si ambos metadatos fallan y se pierde el runtime, no se promete reconocer una finalización no persistida.

219 casos focalizados PASS reutilizados + una regresión complementaria PASS (SQLite real y reapertura, scopes/respuestas tardías, recuperación única,
Attendance/outbox/conflictos/confirmación); typecheck/lint afectados y diff-check PASS. Chrome153/OPFS real,
perfil exclusivo y cierre completo:11/13→reapertura offline→reconexión automática sin clic/cero pendientes
→13/13→otra reapertura offline. Transporte sintético, sin Core/Safari/cámara o sync productivo acreditados.
Export local indispensable para OPFS; no suite completa. Cuatro fallos antiguos siguen fuera del alcance.

Política intacta: reentrar normalmente a Inicio prepara todas las experiencias. El incidente histórico
11/13 sigue sin atribuirse; esta entrega no acredita estabilidad offline general. Detalle/limitaciones en
STATE_UPDATE, «Recuperación acotada de preparación». Inventario/parche/checks/hashes duraderos:
`backups/offline-preparation-recovery/2026-10-30/`. Las402exclusiones y pendientes ajenos se preservan.
Sin producción, Core, migración, configuración, commit/push/deploy; V11 pausado.

Cierre técnico:15archivos/47hunks, runtime idéntico; nueva prueba de diagnóstico legacy y reclamación
durable durante tres reaperturas. Build habitual PASS usando caché temporal propia; API pública,epoch2,
index/sw y lector JS/WASM precacheado verificados. Primer artefacto rechazado por URL loopback conservada;
sin cambios de configuración ni limpieza de cachés ajenas. Sin repetir navegador/suite. Listo para
siguiente etapa de publicación autorizada; todavía sin commit/push/deploy. Respaldo final:
backups/offline-preparation-recovery-close/2026-10-30/. Mantener límites explícitos ya documentados.


## Inicio: no repetir preparación sólo por reentrada — LOCAL, SIN PUBLICAR — 2026-11-01

Client2d00e933:reutiliza trabajo por AppView sólo dentro del mismo runtime/usuario/contrato/token/día,
con definición y pruebas persistidas válidas. Sigue mostrando lista local inmediata y consultando
`/views`; un marcador completed no se convierte en frescura. Sin feed remoto, la revalidación se limita
a eventos: apertura online nueva, reconexión, resume, cambios detectables de configuración y lecturas
online de experiencias. No TTL/polling. La recuperación única publicada permanece intacta.

Fixture48sujetos/2AppViews/lotes20/30días, API simulada+sqlite3 real:3reentradas pasan114→3GET equivalentes,
4108→127operacionesSQL; reconexión conserva38GET y obtieneR2. Primera preparación conserva38GET, agrega39
lecturas de prueba; no se oculta ese coste. Definición o día Attendance inválido:current ajeno3→0. Datos,
cobertura current completa y latest parcial, conflictos/outbox e integridad sobreviven la reapertura.
165regresiones focalizadas PASS, typecheck/lint/diff-check; sin suite/build/navegador/Core nuevos.

Señales de reconexión/resume se ejecutan en el lifecycle existente, incluso sin escrituras, manteniendo
push/readiness/scopes y sin otro motor. Cancelación de lectura no notifica éxito. Reentrada durante run
comparte promesa; invalidación real conserva pasada posterior. Campos remotos sin señal no se prometen
actualizados sólo por navegar:detalle/política y mapa en STATE_UPDATE, sección1-11. El incidente11/13 y
los4fallos de mocks siguen independientes; sin estabilidad offline general.402exclusiones y pendientes
preservados. Respaldo:backups/home-preparation-reuse/2026-11-01/. Sin commit/push/deploy/producción; V11 pausado.


### Cierre home-preparation-reuse — BLOQUEADO — 2026-11-01

10archivos/39hunks reconstruidos; runtime idéntico,165pruebas/typecheck/lint reutilizados. Build web PASS,
API pública/epoch2/index/sw/JS-WASM lector precacheado verificados. Chromium/OPFS reales con API simulada:
tres reentradas sin nuevo run; control de tres+foreground con R2/cola0; concurrencia independiente conserva
pasada posterior/R5; cierre/reapertura offline conserva datos y current complete, latest parcial, integridadok.

No aprobar:en ensayo adicional de cuatro entradas STATE_UPDATE+foreground/R1→R2 apareció ráfaga hasta942GET acumulados
y cola23, después1889GET acumulados tras reconectar y cola66 durante retención. Global runs no se duplicaron
así:se repiten lecturas del workflow. HEAD equivalente no mostró la ráfaga en el control observado; fuente
exacta todavía no aislada. Intentos iniciales con metadata incompleta/contraste R2 no igualado se preservan
como no concluyentes. No se corrigió ni amplió implementación. Detalle/números/límites en STATE_UPDATE y
backups/home-preparation-reuse-close/2026-11-01/. Cobertura y frescura siguen distintas, sin TTL/polling.
Core/402exclusiones/pendientes/recuperación publicada intactos. Sin commit/push/deploy/producción; V11 pausado.


### Investigación de ráfaga home-preparation-reuse — CORRECCIÓN LOCAL, NO PUBLICAR — 2026-11-01

Causa reproducida: telemetría intercalada alterna syncRunId; ese dato observacional cambiaba el callback
de errores de STATE_UPDATE y realimentaba sus efectos de lectura. El refresco nuevo sin pendientes expuso
el acoplamiento previo. No eran cientos de runs ni se demuestra duplicación de listeners. Corrección mínima:
ref diagnóstica vigente, callback estable; invalidaciones reales/búsqueda/scope intactos. Regresión real de
callback/efectos12vs2y3vs1RED→GREEN, sin alterar preparador/queries/outbox/recuperación publicada.

Misma cadencia/fixture, ventana5s foreground: HEAD0lecturasSTATE_UPDATE/cola0/R1(no refrescó); original311/
cola44; corregido4/cola0/R2. Detalle por endpoint/AppView/disparador/runId en respaldo. Reentrada durante
preparación e invalidación posterior conservadas;243API se estabilizan, cola0, R5. Cierre completo y reapertura
offline Chromium/OPFS reales conservan lista/current3/3/latest parcial2/3 e integridadok. API simulada, no Core
real/Safari/cámara nuevos. No extrapolar a producción ni generalizar offline.

44pruebas focalizadas cubiertas; primer43/44con fallo SQLite a5268,8ms/STACK_TRACE_ERROR conservado, luego
archivo13/13 estándar sin aumentar timeout; causa de esa pasada no atribuida. Typecheck/lint/build/artefacto
PASS; no suite completa. Límites y cuatro fallos preexistentes/11/13 independientes en STATE_UPDATE.
Respaldo reconstruible:backups/home-preparation-read-storm/2026-11-01/. Inventario combinado actualizado;
publicación mantiene bloqueo hasta revisión posterior.402exclusiones/prefijos ajenos/Core/respaldos intactos.
Sin producción, commit/push/deploy; no TTL/polling ni cambios adicionales de política. V11 pausado.

Inventario combinado de esta investigación:12archivos/43hunks;delta separado sobre el candidato archivado.


### Cierre combinado home-preparation-reuse + read-storm — LISTO PARA PUSH, SIN PUBLICAR — 2026-11-01

12archivos/43hunks reconstruidos sobre2d00e933, parche/hashes/árbol y diff-check verificados. Una única
pasada conjunta de los5archivos focalizados:44/44PASS, un worker, timeout estándar5s,13,974s de proceso;
no aumentos de timeout ni repeticiones hastaPASS. El43/44anterior queda documentado: falloSQLite a5268,8ms
conSTACK_TRACE_ERROR, causa no demostrada. No se declara explicada ni corregida esa falla histórica.

306archivos del candidato inicial idénticos al árbol usado para build/typecheck/lint/Chromium-OPFS;
sólo se añaden estas secciones de cierre. Se reutiliza evidencia:foregroundR1→R2con4lecturasSTATE_UPDATE
frente a311, terminación/cola0, invalidación posteriorR5y cierre/reapertura offline del mismo perfil,
current3/3,latest parcial2/3e integridadok. API sintética, Chromium/OPFS reales; no Core/Safari físico.

No queda bloqueo técnico reproducible de este lote. El bloqueo previo era la revisión del runtime
corregido y la falta de una pasada conjunta limpia; cierre completado. Commit/push requieren autorización
separada y comprobar el remoto entonces. Evidencia permitida: resultados JSON estructurados, hashes,
comparativas/capturas sintéticas ya archivadas; logs rechazados no copiados ni convertidos por otra vía.
Respaldo final:backups/home-preparation-reuse-read-storm-close/2026-11-01/.402exclusiones, recuperación
publicada, Core y pendientes ajenos intactos. Cobertura≠frescura;11/13y cuatro fallos preexistentes siguen
independientes. Sin estabilidad offline general, suite/build/navegador nuevos, producción o publicación.
V11 pausado.


## Lectura RECORDS: recuperación y modo offline — IMPLEMENTADA LOCALMENTE, SIN PUBLICAR — 01-11-2026

Sobre eda6753. Cada intento tiene una generación por usuario/contrato/AppView/entidad/búsqueda/sesión.
Los resultados y errores retirados no actualizan pantalla ni diagnóstico, tampoco tras esperar SQLite.
Incluye paginación y la lectura posterior a sync; no cambia el envío de pendientes. Los helpers de
lectura admiten un guard opcional antes de persistir respuestas tardías; sus consumidores anteriores
conservan el comportamiento por defecto.

RECORDS, con offline conocido, sólo lee SQLite: definición, filas y recibo de full refresh. Sin recibo
no acredita colección completa: muestra ausencia o datos parciales con aviso; una colección preparada
vacía es válida y un fallo de lectura es distinto. Un refresh remoto fallido conserva datos y mantiene
el fallo visible. La cabecera de la lista no inventa total ni frescura a partir de metadata: usa último
full refresh, conserva acciones y feedback local de cargar más. Actividad cuenta un intento lógico;
resultado parcial terminal sin error actual reemplaza el error anterior, respetando reporter/scope.

92 pruebas afectadas PASS (1 worker/timeout estándar); regresión archivada RED→GREEN, SQLite real con
reapertura, búsqueda/páginas/scopes/pendientes/conflictos y respuestas tardías. Typecheck/lint PASS.
Build web habitual final PASS. Chromium153/OPFS reales: preparación de metadata→offline no preparado
sin GET de entidad/registros→reconexión/3filas→cierre completo→reapertura offline mismo perfil, API de
RECORDS=0, cola0 e integridadok. API sintética; no Core/Safari físico ni causa productiva acreditados.
El bootstrap compartido puede intentar /views y usar su lista cacheada: no se modificó en este lote.

Inicio sigue preparando sólo metadata de RECORDS. Propuesta opt-in de colección completa, con límites,
paginación/verificación y señales de actualización: OFFLINE_FIRST_GUIDE, sección separada NO IMPLEMENTADA.
Respaldo e inventario: backups/records-offline-read-fix/2026-11-01/. Sólo cambios propios; 402exclusiones,
Core, recuperación publicada y pendientes ajenos preservados. Sin configuración/datos productivos,
commit/push/deploy. V11 pausado; incidente histórico de Protocolos sigue sin correlación suficiente.


### Cierre acotado records-offline-read-fix — LISTO PARA PUSH, SIN PUBLICAR — 01-11-2026

12 archivos/65 hunks reconstruidos exactamente desde el respaldo. Hashes por archivo/parche/árbol y
diff-check PASS; 307 archivos coinciden con el candidato de implementación. Se reutilizan92pruebas,
RED→GREEN, typecheck/lint/build y Chromium/OPFS: no hubo ejecuciones nuevas de esos checks. Sólo cambia
documentación de cierre; runtime y pruebas finales son byte a byte idénticos.

Artefacto existente revalidado por lectura: entry-07a9a53427c00c0d3fc7370a2e87998a.js, API efectiva
https://web.opco.cl, epoch2, index/sw coincidentes y lector JS/WASM3.1.6 local/33recursos precacheados.
Cache anterior sin recibo de full refresh: filas→parcial; sin filas→no preparada, nunca vacía/completa
por inferencia. Definición y recibo válidos admiten colección completa vacía; fallos de lectura siguen
siendo error. No se reescriben filas, identidades, intenciones o metadata para fabricar cobertura.

Sin bloqueo técnico demostrado para este lote. Listo para push bajo autorización posterior y verificación
del remoto entonces; no se publica aquí. Inicio sólo prepara metadata y la preparación automática de
colecciones continúa NO IMPLEMENTADA en su propuesta separada de OFFLINE_FIRST_GUIDE. Bootstrap /views,
diagnóstico besteffort y límites de API sintética/Chromium frente a Core/Safari físico se conservan.
Respaldo final: backups/records-offline-read-fix-close/2026-11-01/. Core, recuperación publicada,402exclusiones
y pendientes ajenos intactos. Sin producción, commit/push/deploy ni ampliación funcional. V11 pausado.


### PANEL — lectura offline y snapshots vigentes — CORRECCIÓN LOCAL, SIN PUBLICAR — 02-11-2026

Offline conocido (conectividad/sesión): datasets, metadata de filtros y catálogos sólo leen SQLite.
Snapshot ausente muestra PANEL_SNAPSHOT_MISSING con limitación de esa consulta; error local usa
PANEL_LOCAL_READ_FAILED sin SQL/valores. Vacío guardado y página disponible conservan respuesta y
paginación; no acreditan una colección completa. Clave usuario/organización+contrato+AppView+dataset+
revisión+filtros+búsqueda+página/tamaño intacta. Guards de pantalla/actividad también verifican scope.

Persistencia comprueba vigencia dentro de una transacción del coordinador compartido y después del
INSERT; retiro durante ejecución causa rollback. Respuestas viejas no sobrescriben R2, incluidos
intentos encolados y alias discovery. Sin cambios a esquema, namespace, Core, guardados o outbox.
Online conserva solicitud/fallback y el atajo de consulta ya cargada: no promete nueva frescura ni
redefine su política de actualización. Inicio sigue sin descargar datasets PANEL automáticamente.

95pruebas afectadas PASS,1worker/timeout5s; dos RED del renderer anterior→GREEN. SQLite con reapertura,
intercalado antes/durante INSERT, rollback, scopes, vacío/paginación/ausencia, error local y pendientes/
conflictos intactos. Typecheck/lint afectados/diff-check PASS. Build final aislado PASS: API pública,
epoch2, index/sw y lectorJS/WASM local precacheado. Primer artefacto con API local rechazado; causa
interna no demostrada. Export con TMPDIR propio correcto; no se cambió configuración del proyecto.

Chromium153/OPFS reales, API sintética y destinos productivos bloqueados: A→B→A con R1 tardío conserva
R2; escritor retirado durante INSERT hace rollback; cierre completo/reapertura offline mismo perfil
conserva R2 y sus25IDs,0API de PANEL/entidades, cola0 e integridadok. Vacío, filtro/página no visitados
y móvil390 comprobados con renderer real. Sin Safari físico, Core real ni correlación del incidente
J-152. Arranque compartido puede intentar /views; queda fuera del lector PANEL y usa su caché.

Respaldo/inventario reproducible: backups/panel-offline-read-fix/2026-11-02/. Sólo código/pruebas y
estas secciones documentales propias; diagnóstico anterior,402exclusiones,Core y pendientes ajenos
preservados. Sin producción, commit/push/deploy. Preparación automática separada; V11 pausado.


### Cierre acotado PANEL offline — LISTO PARA PUSH, SIN PUBLICAR — 02-11-2026

6archivos/31hunks reconstruidos desde el respaldo validado; hashes/parche/árbol y diff-check PASS.
Runtime y pruebas idénticos: se reutilizan95pruebas, typecheck, lint, build y Chromium/OPFS; no hubo
ejecuciones nuevas. Sólo se añade este cierre documental. Artefacto existente entry-ada13a1b7fda36efe21d69f099b20e1b.js
verificado: API https://web.opco.cl, epoch2, index/sw y33recursos precacheados, incluido lectorJS/WASM.
Lectura/clave/formato/migración de snapshots y coordinador compartido intactos; sólo se modifica
la función de persistencia PANEL para comprobar vigencia en transacción. Funciones de guardado
RECORDS/STATE_UPDATE y outbox no cambian; sus regresiones y conservación de pendientes se reutilizan.
Sin migraciones, configuración ni Core. Consultas exactas previamente guardadas; preparación
automática NO IMPLEMENTADA, Safari físico y causa J-152 sin acreditar. Artefacto inicial rechazado
y limitaciones del transporte sintético se conservan. Respaldo final: backups/panel-offline-read-fix-close/2026-11-02/.
402exclusiones, Core, prefijos documentales y pendientes ajenos preservados. V11 pausado.


### PANEL — reconciliación local de definición y snapshot — 02-11-2026

Implementado sobre 9dec0c9, sin publicar. Una respuesta R2 no se presenta con una definición R1:
se relee /views una sola vez si difiere la revisión y se exige la definición asignada R2. Si conserva
el significado de datasets/filtros, se adopta sin perder selección, búsqueda ni página y sin otra
petición PANEL. Cambios incompatibles o una revisión no confirmada terminan con error explícito;
la respuesta queda bajo su revisión real y no se acredita como consulta coherente.

Snapshot y recibo de definición coherente se guardan atómicamente en SQLite mediante el coordinador
existente. La reapertura cacheada usa ese recibo sólo para una AppView ya asignada y con snapshot
persistido de esa revisión. Las consultas siguen siendo exactas; R1/R2 permanecen separadas. Sin
migraciones ni cambios de namespace, permisos, outbox o preparación automática.

Diagnóstico existente, pantalla y copia: revisión esperada/recibida, fingerprints de scope/clave/dataset,
readId correlacionado con la petición y fases de lectura/escritura con fecha de persistencia. Sin
valores de filtros/búsqueda, registros, payloads ni credenciales; historial acotado y aislado por scope.

Regresión contra HEAD RED y candidato GREEN. 122 pruebas afectadas únicas PASS (1 worker, 5s),
typecheck, lint afectado, build y diff-check PASS. Chromium153/OPFS real y API sintética: consulta R2
persistida, cierre completo y reapertura offline con navegación R1, resultado R2 encontrado y cero
API PANEL; R1/R2 conservados, integridad ok. Revisión no reconciliable: terminal, cola drenada, sin
bucle. Pantalla/copia del diagnóstico y desktop/móvil emulado revisados; sin Safari físico/Core real.

La causa histórica de CN-099 continúa sin confirmar. Preparación automática PANEL fuera de alcance.
Respaldo reproducible: backups/panel-revision-reconciliation/2026-11-02/. Core, 402 exclusiones y
pendientes ajenos preservados. Sin commit/push/deploy ni producción. V11 permanece pausado.


### Attendance — contexto RELATION simple — implementación local, sin publicar — 03-11-2026

Editor/Core y Client admiten contexto SELECT + RELATION ONE, sin condiciones de negocio específicas.
Selector antes del buscador; obligatorio al confirmar. Selección recordada entre personas, relación
real al editar y payload extraValues por ID. Reutiliza controles/catálogos/SQLite/outbox STATE_UPDATE;
conserva persona+fecha, confirmaciones y guardas de borrador. Sin migraciones ni configuración real.

Validación: regresiones HEAD RED→candidato GREEN, pruebas afectadas Core/Client, PostgreSQL local
con fixtures propios y limpieza, SQLite real con cierre/reapertura, controles reales SSR a390/1440,
typecheck/lint/build de ambos. Detalle exacto en backups/attendance-relation-context/2026-11-03/.
Client lint mantiene dos advertencias previas en records-sync.local-db-regression.test.ts; sin errores.
No hubo navegador, OPFS ni Safari físico nuevos: SSR no acredita esos recorridos. Catálogo offline
sólo cacheado, sin cobertura total certificada. Core→Client; activar RELATION requiere runtime nuevo.
402 exclusiones/prefijos documentales/pendientes preservados; sin producción, commit/push/deploy.


### Attendance RELATION — validación integrada / NO-GO unicidad diaria — 03-11-2026

Candidato funcional anterior intacto. Chromium153/OPFS real + rutas HTTP reales Core/PostgreSQL local:
Lote antes de búsqueda RUT, A/B, trabajadores consecutivos, cambio de lote, reload, cierre completo y
reapertura offline con mismo comando, reconexión/ACK y nueva apertura offline PASS. Asistencia SELECT
crea/edita/confirma y reabre offline PASS; Client publicado + Core nuevo con RELATION desactivado PASS.
Core anterior rechaza RELATION; Client anterior muestra error de renderizado al activarlo, sin POST.

Bloqueo demostrado: dos peticiones concurrentes con requestId distintos, misma persona/fecha/contenido,
crean dos filas. Reproducido también con SELECT/Core HEAD, motor de escritura idéntico. Doble clic UI
produce un envío; repetición idéntica secuencial UNCHANGED; cambio explícitamente confirmado UPDATED
sobre la misma fila. No se modificó esta lógica. NO-GO para retiros productivos con garantía única diaria;
corrección recomendada: exclusión/claim transaccional por identidad declarada persona+fecha en Core,
independiente de idempotencia y respetada por otras puertas de escritura. No añadir lote/turno a identidad.

Checks anteriores266Core/166Client, typecheck/lint/build se reutilizan por contenido funcional idéntico.
Dos warnings Client previos, sin nuevos. Informe/inventario: backups/attendance-relation-validation/2026-11-03/.
Sin producción/configuración real/publicación; fixtures locales propios retirados. Safari físico pendiente.

### Attendance — carrera corregida localmente / identidad genérica propuesta — 03-11-2026

Se integra explícitamente el candidato RELATION 03-11 y se corrige sólo Core: transacción+lock por
identidad declarada para legacy update-current; Attendance es consumidor. Carrera reproducida RED
(4 filas)→GREEN (1 fila/CREATED+3UNCHANGED), conflictos/corrección por versión y replay conservados.
Duplicados históricos se rechazan sin editar/borrar. No hay cambio funcional Client ni migración.
La garantía cubre los escritores Attendance/STATE_UPDATE participantes; el editor genérico aún puede
crear otra fila. GO técnico para revisión/publicación del lote acotado, con activación controlada
condicionada a Core nuevo, preflight de duplicados y captura exclusiva por workflow. NO-GO universal.

Sin modelo DAILY en código; se documenta identidad configurable v2 sin imponer sujeto/fecha ni añadir
módulo/editor. Propuesta canónica Core STATE_UPDATE; revisión/evidencia/parches reconstruibles:
backups/attendance-uniqueness-identity-review/2026-11-03/. Core→Client; sin producción, configuración,
commit/push/deploy.402 exclusiones, pendientes ajenos y respaldos RELATION preservados. V11 pausado.

### Attendance + RELATION — guardas optativas de escritores y comando — local 04-11-2026

Lote separado sobre el candidato validado, sin activar ni publicar. Política por destino en JSON
AppView, allowlist validada y locks transaccionales: editor/importador/API genérica/borrado/cascadas/purga
rechazados; workflows autorizados requieren capacidad relation-context-v1, huella y contextos explícitos.
El editor conserva política omitida por formularios antiguos; pausa/desarme explícitos y auditados.
Client captura/persiste/envía la capacidad con la intención, conserva base/clave/autorización y rechaza
upgrade automático de pendientes antiguos. ACK, conflicto, respuesta tardía y reapertura verificados.
Sin política se conserva legacy; no esquema/migración ni cambio SQLite v10/epoch2.

GO técnico local condicionado a revisión de este lote separado; NO-GO activación hoy: soporte sin publicar,
Lote real aún pendiente de simple/required/contexto, runtimes y pendientes del piloto por comprobar.
Core→Client, política inicialmente pausada, configuración por editor y activación autorizada separadamente.
Rollback sólo compatible; no borrar outbox ni datos. Evidencia/inventarios y límites detallados en
backups/workflow-write-guards/2026-11-04/REVIEW.md. Los cuatro fallos históricos ajenos quedan separados;
no suite completa ni nueva acreditación de Safari/OPFS/productivo.402 exclusiones y candidato previo intactos.


## Cardinalidad RELATION — candidato local 05-11-2026

Core/editor y Client preparados localmente con kind canónico ONE/MANY; checkbox `multiple` derivado/bloqueado y guardas de creación/edición/reducción. Históricos e intenciones conservados sin reparación automática. Inventario READ ONLY 10/20 campos contradictorios; ninguno modificado. Core 450 pruebas (14 PostgreSQL) y Client 130; typecheck/lint/build habituales verificados. Sin nuevo navegador físico, activación, commit/push/deploy ni migraciones. Informe/inventario/parches: backups/relation-cardinality-fix/2026-11-05/. Los 402 pendientes excluidos, V11 y demás trabajos permanecen separados. Véase STATE_UPDATE, Cardinalidad RELATION.


### Restauración Attendance / ONE histórico — candidato local 06-11-2026

Corrección incremental sobre relation-cardinality-fix: interpretación de arreglos unitarios por metadata, ID/etiqueta conservados y revisión explícita para valores incompatibles. No se regularizaron los diez campos ni se reescribió outbox; MANY, SELECT, guardas y comandos existentes conservados. Evidencia/parches combinados y límites: backups/attendance-relation-context-restoration/2026-11-06/REVIEW.md. Ver STATE_UPDATE, Restauración. Publicación/activación no autorizadas en esta ejecución; respaldo operativo actualizado pendiente. 402 exclusiones, pendientes ajenos y V11 preservados.

### UX/UI integral — auditoría y propuesta, NO IMPLEMENTADA — 07-11-2026

[Propuesta canónica UX/UI](UX_UI_REDESIGN.md): inventario de rutas/renderers/controles, hallazgos estáticos con referencias al código, navegación teléfono/tablet/desktop, tokens claro/oscuro, reutilización, bocetos y plan por lotes. Primera mejora recomendada: títulos configurados, etiquetas/semántica y contenido de confirmación; después shell, campos y consultas adaptables. No se modifican reglas, handlers, API, almacenamiento ni preparación. Sin aplicación/navegador, pruebas, build ni producción; accesibilidad y dispositivos quedan por validar. Se preservan los pendientes y cierres anteriores; V11 no se reabre.


### UX/UI — etapa 1 implementada localmente, SIN PUBLICAR — 08-11-2026

Títulos por AppView, etiquetas y errores asociados, booleanos accesibles, foco y confirmación Attendance que explica observación/contextos además del estado. Handlers de negocio comparados sin cambios; sin Core/API/esquema/SQLite/outbox/sincronización/configuración. [Alcance y límites canónicos](UX_UI_REDESIGN.md#etapa-1--claridad-y-accesibilidad-implementación-local-08-11-2026); revisión, checks, inventario/parche y capturas: backups/ux-ui-stage1/2026-11-08/. Navegador Chromium real con datos/API sintéticos, no Safari/iPhone físico ni validación productiva. Errores de lint global y arneses históricos contrastados con HEAD quedan identificados, sin ocultarlos como PASS. Cabecera/navegación/tema global pertenecen a etapas posteriores. 402 exclusiones, pendientes ajenos, Core e índices preservados; sin commit/push/deploy. V11 pausado.

## UX/UI etapa 2 — navegación/organización local — 08-11-2026

Continuación separable de Etapa 1 (23 archivos/82 hunks), sin publicar. Cabecera común compacta, contexto y título AppView, menú existente con navegación/cuenta/contexto/Diagnóstico; categorías móviles y grid tablet. Indicador neutral cuando no hay actividad, con envío/error/conflicto legibles a partir de señales existentes; RECORDS conserva además sus controles locales. Sin cambios en Core, API, renderers, preparación, guardados, persistencia o motor de sync.

Inventario/parche, checks y comparaciones reales en `backups/ux-ui-stage2/2026-11-08/REVIEW.md`; documentación de alcance en UX_UI_REDESIGN y DESKTOP_INTERFACE. Regresiones focalizadas, typecheck, lint afectado, export web y diff-check; lint global conserva sus dos errores previos de Buffer en un arnés ajeno. Chrome Linux 390/768/1024/1440 con API sintética y OPFS; reapertura offline conserva un pendiente íntegro y su identidad, ACK simulado único. Los ensayos y limitaciones permanecen documentados, sin atribuir cambios de red a resize sin evidencia. Safari físico/native/lectores de pantalla y revisión humana del diseño pendientes.

402 exclusiones, demás pendientes y respaldo Etapa 1 conservados. Sin producción, commit, push o deploy; V11 pausado. Recomendación para continuar: revisar capturas y abordar primitivas/formularios en lote independiente; no autoriza publicación ni cambios de negocio.

### UX/UI — revisión visual y preparación de Etapa 3 — 08-11-2026

Inspeccionadas las 52 capturas de Etapa 2 y las 19 de Etapa 1 (71/71), con hashes de respaldo verificados. [Evaluación y plan canónicos](UX_UI_REDESIGN.md#revision-visual-etapa3): mejoras de orientación/confirmación acreditadas visualmente; persisten tarjetas por campo, contexto Attendance fragmentado, BOOLEAN con aspecto de acción, duplicación de conflicto y búsqueda/paginación PANEL poco claras. El alto del módulo PANEL tiene origen configurado y no se propone ignorarlo. REPORT/MATRIX y filtros extensos sólo tienen evidencia estática en esta revisión.

Recomendado un único siguiente lote 3A: presentación optativa de campos/grilla/acciones en RecordFormScreen, preservando defaults de otros consumidores; después workflows, lectura y consultas por separado. **Etapa 3 NO IMPLEMENTADA**, requiere autorización. Sin código funcional, nuevas pruebas/build/navegador, Core, API, almacenamiento, configuración o publicación. Etapas 1/2, respaldos, 402 exclusiones y demás pendientes preservados; V11 pausado.

### UX/UI Etapa 3A — formulario RECORDS local, sin publicar — 08-11-2026

FormLayout/FormGrid, FieldFrame y acciones compartidas, adoptados sólo por RecordFormScreen mediante variante optativa RecordFieldInput; default legacy conserva los demás consumidores. Una sección, grilla útil en tablet/desktop, checkbox reconocible y acciones agrupadas. Handlers/efectos/atributos controlados idénticos por AST, valores canónicos antes/después iguales; sin API/Core/esquema/SQLite/outbox/sync ni configuración productiva.

212/212 focalizadas; consumidores 37/39 con dos asserts de shell heredados de la base local, reproducidos aislados. Typecheck/lint afectado/build/diff-check PASS; lint global conserva los dos Buffer previos y seis warnings. Chromium153 a390/768/1024/1440 y límites responsive, sin pérdida de nodos/valores/foco al resize. OPFS real, cierre/reapertura offline, formulario restaurado y ACK simulado único. Primer ensayo de huella fallido y límites expresos en el [alcance canónico](UX_UI_REDESIGN.md#etapa-3a-formularios), sin ocultarlo ni atribuir causa única. Informe/inventario/parche/capturas en `backups/ux-ui-stage3a/2026-11-08/`. Etapas1/2, 402 exclusiones y pendientes conservados; Safari físico/native/accesibilidad completa pendientes. Sin commit/push/deploy; 3B requiere lote separado. V11 pausado.

#### Remate visual dentro de 3A — 08-11-2026, local sin publicar

RELATION form distingue Buscar opciones/Selección actual y MULTISELECT alinea flecha a la derecha; default legacy intacto. 242/242 afectadas, typecheck/lint afectado/build/diff-check PASS. Capturas comparables 390/768/1024/1440, pie móvil completo y detalle estabilizado; OPFS real con reapertura/payload conservado, API/ACK sintéticos. Primer control de orden de etiquetas MANY fallido conservado, sin pérdida del payload. Detalle no migrado aún muestra IDs, sin cambios en este lote. [Alcance y límites](UX_UI_REDESIGN.md#ajustes-finales-de-3a--relation-e-indicadores-08-11-2026); inventario/parches 3A combinado y delta en backups/ux-ui-stage3a-final-adjustments/2026-11-08/. Core, etapas1/2, respaldo 3A original, 402 exclusiones y pendientes preservados. Safari/native/lectores de pantalla pendientes; sin 3B, commit/push/deploy ni producción.

### UX/UI Etapa3B — contextos Attendance locales, SIN PUBLICAR — 08-11-2026

Grilla/frames3A en contexto antes del buscador; SELECT/RELATION ONE, búsqueda/selección claras, columnas por ancho y sin tarjetas individuales. FormGrid plain optativo, default RECORDS intacto. Handlers/efectos/36props de negocio idénticos; cámara/fecha/identidad/confirmación sin cambios. [Alcance canónico](UX_UI_REDESIGN.md#etapa-3b-attendance); respaldo/parche/inventario incremental en backups/ux-ui-stage3b/2026-11-08/.

Navegador Chromium/OPFS390/768/1024/1440, A/B, contextos consecutivos/cambio/edición, cancelar/confirmar, payload íntegro tras cierre/reapertura offline y ACK simulado único. Misma huella de comandos antes/después; teclado/resize sin escrituras o pérdida de estado. API remota sintética, no Core real ni cobertura completa del día. Ampliada196/218:22fallos coincidentes con control HEAD histórico, sin nuevos; contextos4/4 y servicios4/4 PASS, typecheck/build/diff-check PASS; lint afectado0errores/1warning previo. Safari/native/lector de pantalla/cámara pendientes; MANY y adopción STATE_UPDATE fuera del lote. Core, etapas1/2/3A, 402 exclusiones y pendientes preservados; sin commit/push/deploy ni producción. V11 pausado.


### UX/UI Etapa3C — STATE_UPDATE local, SIN PUBLICAR — 08-11-2026

Revisión previa de18 capturas3B sin bloqueo visual importante en el fixture. Contexto/editor STATE_UPDATE usan grilla/frames/acciones3A; extras form y BOOLEAN reconocible, sin tarjetas por campo. Mismos valores/handlers/118sentencias de negocio, optionId de estados y valores canónicos de extras; Core/API/SQLite/OPFS/outbox/namespace intactos. [Alcance canónico](UX_UI_REDESIGN.md#etapa-3c-state-update); lote incremental reconstruible y capturas en backups/ux-ui-stage3c/2026-11-08/.

Chrome153/OPFS real a390/768/1024/1440: simple/compuesto/append sin fecha, crear/corregir/cancelar, dos pendientes tras cierre/reapertura offline y exactamente dos ACK sintéticos al reconectar; huellas de comandos antes/después iguales. Resize/teclado conservan estado y no añaden lecturas.62/62 controles PASS; ampliada222/229 conserva siete RED preexistentes de HEAD archivado. Typecheck/lint afectado/build/diff-check PASS. API/epoch2/index/sw/lector local verificados. Modal de conflicto RELATION aún muestra IDs/JSON previos; Safari/native/Core real/lector de pantalla pendientes, sin cobertura universal. Etapas1/2/3A/3B,402 exclusiones, Core y demás pendientes conservados. Sin commit/push/deploy ni producción. Próxima adopción requiere lote separado; V11 pausado.


### Revisión3C + conflictos STATE_UPDATE — local SIN PUBLICAR, 08-11-2026

42capturas3C inspeccionadas (28previas por hash+14completadas), hallazgos documentados antes del código. Modal/lista durable usan proyección visual de servidor/cambio local propuesto, labels RELATIONONE/MANY y SELECT, ausentes explícitos y trazas secundarias, sin JSON principal. Nota única y columnas en tablet; comparadores/118sentencias/61props controladas y todos los handlers intactos. [Alcance](UX_UI_REDESIGN.md#state-update-conflictos-legibles); respaldo separado backups/ux-ui-conflict-presentation/2026-11-08/.

21/21presentación final; dos regresiones reales RED→GREEN. Ampliada145/147 conserva dos caracterizaciones schema-v10 fallidas también en base3C aislada; siete RED de3C siguen documentados, no se reejecutaron. Typecheck/lint afectado/build/diff-check PASS. Chromium153/OPFS real, transporte sintético: crear/actualizar/corregir/cancelar, teclado, cuatro anchos, conflicto tras replay y reapertura offline con payload/clientRequestId/base/versiones intactos. Servidor es la versión recibida; catálogo cargado puede ser parcial. Safari/Core real/accesibilidad física pendientes. Core, etapas1–3C,402exclusiones y ajenos preservados; sin producción, commit/push/deploy, almacenamiento/sync ni tablas/filtros. V11 pausado.


### UX/UI3D — diagnóstico de lectura, SIN IMPLEMENTACIÓN — 08-11-2026

[Diagnóstico y plan canónicos](UX_UI_REDESIGN.md#etapa-3d-diagnostico).14capturas archivadas inspeccionadas (PANEL/RECORDS/detalle en4anchos + reapertura/reconexión); fuentes principales contrastadas con código actual. Acreditados: detalle con tarjetas/IDs MANY, buscador PANEL poco reconocible y paginación alejada por altura configurada. Truncamiento/tablas anchas REPORT/MATRIX son riesgos estáticos pendientes de fixture extenso, no validación visual nueva. Vacío de colección0 no se clasifica como fallo.

Único siguiente lote propuesto3D.1: RECORDS/lista/detalle, con primitivas visuales optativas; luego3D.2 REPORT/PANEL/filtros y3D.3 MATRIX por separado. No cambiar formatter global: MATRIX usa texto formateado para Sets/resúmenes/orden. Conservar Cargar más25 de RECORDS, pagina/dataset de PANEL y ausencia de paginación REPORT; layout PANEL y snapshots exactos intactos. Etiquetas sólo desde fuentes autorizadas disponibles, sin descarga/N+1 ni falsa cobertura. Implementación aún no autorizada en este encargo.

Sólo docs/UX_UI_REDESIGN.md y STATUS, prefijos previos conservados; sin código, pruebas/build/navegador nuevos ni producción. Diff-check y verificación por hashes; checks funcionales figuran como aceptación futura. Respaldo documental en backups/ux-ui-stage3d-review/2026-11-08/. Core, etapas1–3C/conflictos,402exclusiones y pendientes preservados; sin commit/push/deploy. V11 pausado.


## UX/UI 3D.1 RECORDS — local, sin publicar — 08-11-2026

Lista con valores completos y buscador máximo560; detalle agrupado máximo960, lectura móvil apilada/dos columnas cuando cabe. Reutiliza FormLayout/FormGrid/FormActions; ReadFieldList y proyección RECORDS distinguen vacío/no disponible y etiquetas SELECT/RELATION de trazas secundarias. Sin nuevas descargas de etiquetas ni cambios en API, negocio o almacenamiento.

176/176 focalizadas, typecheck/lint afectado/build/diff-check; renderer Chrome153/OPFS antes/después390/768/1024/1440, edición/teclado/resize, cierre/reapertura offline y PATCH/ACK sintético equivalente. Regresión propia de estilos Link corregida y archivada; controles del arnés y fallos históricos ajenos explícitos. Safari físico/native/Core real pendientes. [Alcance y límites canónicos](UX_UI_REDESIGN.md#etapa-3d1-records), inventario/parche y capturas en backups/ux-ui-stage3d1/2026-11-08/. Etapas previas,402exclusiones, Core y pendientes conservados. Revisar3D.1 antes de3D.2 REPORT/PANEL; MATRIX sigue separado. V11 pausado.


### Revisión visual3D.1 y plan3D.2 — 08-11-2026, sin implementación

42/42capturas3D.1 inspeccionadas directamente, más4PANEL archivadas; hashes originales verificados. Detalle agrupado apto; lista necesita remate menor de cabecera390 (Crear estrecha metadatos) y espaciado/densidad sin volver a truncar. No bloqueo de acceso demostrado. Aviso rojo offline coexistente con copia local es previo y queda separado. No se aplican ajustes ni se modifica el respaldo3D.1.

[Hallazgos y plan canónicos](UX_UI_REDESIGN.md#revision-3d1-plan-3d2): primero PANEL TABLE/filtros y revisión; después REPORT TABLE/current, sin MATRIX/KPI. Pie próximo al resultado dentro del tamaño configurado, controles existentes estables, proyección aditiva sin cambiar formatter/MATRIX ni SELECT de consultas; BOOLEAN conserva vacío/true/false. No nuevas consultas/snapshots/preparación. Evidencia REPORT/filtros extensos pendiente de implementación autorizada. Sólo2documentos, sin pruebas/build/navegador nuevos; diff-check y preservación por hashes. Core, fuentes3D.1/etapas anteriores,402exclusiones y ajenos intactos. Respaldo documental: backups/ux-ui-stage3d1-review/2026-11-08/. Sin commit/push/deploy ni producción; V11 pausado.


### Cierre visual3D.1 RECORDS — local, 08-11-2026

Cabecera compacta envuelve Crear sin estrechar metadatos; lista reduce espacios sin elipsis ni pérdida de campos y Cargar más usa azul/rol button, manteniendo46px/estados/handler. Detalle y estilos Link flatten conservados. [Evidencia/mediciones y límites](UX_UI_REDESIGN.md#cierre-visual-3d1):176/176 afectadas, typecheck/lint/build/diff-check PASS; Chromium153/OPFS4anchos, teclado, reapertura offline y PATCH sintético equivalente. Dos controles fallidos del arnés extra archivados; no nuevos fallos funcionales acreditados. Safari físico/Core real pendientes; aviso offline previo separado.

Delta y combinado3D.1 en backups/ux-ui-stage3d1-final/2026-11-08/. Etapas previas, revisión/plan3D.2, Core,402exclusiones y ajenos preservados. Sin producción/publicación ni implementación3D.2. V11 pausado.


## UX/UI3D.2A PANEL TABLE — local, sin publicar, 09-11-2026

Filtros compartidos sin tarjetas, buscador etiquetado, tabla adaptable por ancho interior con textos/relaciones completos y pie junto a resultados. Mismos queries/dataset/page; módulos acotados por su tamaño configurado con scroll interior. KPI/REPORT/MATRIX intactos.159 afectadas PASS,60 repetidas sobre contenido final; typecheck/lint/build/diff-check PASS. Chromium153/OPFS antes/después en 4 anchos:23 consultas idénticas, resize0 solicitudes, reapertura offline13 snapshots iguales/0 API PANEL/integridadOK. API sintética; Safari físico y lector de pantalla pendientes. No preparación automática nueva; paginación vacía conserva límite previo.

[Alcance canónico, evidencia y límites](UX_UI_REDESIGN.md#etapa-3d2a-panel-table); inventario/parche/capturas en backups/ux-ui-stage3d2a/2026-11-09/. Etapas previas/Core/402 exclusiones/ajenos preservados; delta sobre baseline local archivada, sin stage de archivos completos.3D.2B requiere su propio lote. Sin commit/push/deploy/producción; V11 pausado.


### Revisión visual 3D.2A y preparación 3D.2B — 09-11-2026, sólo documentación

56/56 capturas PANEL inspeccionadas directamente; hashes originales verificados. Mejoran filtros, búsqueda y lectura completa; permanecen pérdida de densidad con nueve campos apilados, pie oculto durante scroll largo y controles apilados en módulos mínimos. Recomendado remate visual PANEL antes de consolidarlo, separado de REPORT; no bloqueo de acceso a datos demostrado. Filtros RELATION poblados y etiquetas no disponibles necesitan evidencia visual complementaria.

[Hallazgos y propuesta canónicos](UX_UI_REDESIGN.md#revision-3d2a-plan-3d2b): primer lote 3D.2B sólo REPORT TABLE, período/acciones existentes, geometría compartida, texto completo y proyección visual por field.key/metadata por ID; no nuevo buscador o paginación. No tocar formatter/modelos/MATRIX/consolidación ni loader/snapshots. CURRENT_STATUS/LATEST_BY_RELATION quedan como incremento posterior explícito. Sin nuevas pruebas, builds, navegador ni implementación. Código/etapas previas/Core/402 exclusiones/ajenos preservados; respaldo documental ux-ui-stage3d2a-review/2026-11-09/. Sin producción/commit/push/deploy; V11 pausado.


### Cierre PANEL3D.2A — local, 09-11-2026

Fila apilada distribuye campos breves en dos columnas cuando caben; pie sticky web accesible durante scroll y botones compactos44px en módulos estrechos. Misma grilla/scroll/queries.110/110 afectadas, typecheck/lint/build/diff-check PASS; Chrome153/OPFS,23consultas idénticas,13snapshots iguales tras reapertura offline y0API PANEL. Capturas RELATION con búsqueda/selección y etiquetas ausentes. [Alcance/límites](UX_UI_REDESIGN.md#cierre-panel-3d2a); respaldo ux-ui-stage3d2a-final/2026-11-09/. Sin bloqueo local para REPORT TABLE. Core/402exclusiones/ajenos preservados; Safari físico/native pendientes, API sintética. Sin producción/publicación; V11 pausado.


### REPORT TABLE3D.2B — local, 09-11-2026

Período/Actualizar agrupados, tabla adaptada por ancho interior y proyección de labels SELECT/RELATION por field.key, sin cambiar modelo/formatter. Sin búsqueda ni paginación nuevas.23sentencias previas al render y CurrentStatus/Matrix/PeriodControl/DateInput/estilos legacy idénticos.33/33afectadas y12/12finales, typecheck/lint/build/diff-check PASS. Chrome153/OPFS:16consultas/resultados idénticos,10snapshots iguales tras reapertura offline, integridadOK; API sintética,0escrituras. [Alcance y límites](UX_UI_REDESIGN.md#etapa-3d2b-report-table); respaldo ux-ui-stage3d2b/2026-11-09/. Control previo de bloqueo OPFS tras navegación dura base documentado sin causa atribuida; navegación SPA y cierre/reapertura reales pasan. Core/402exclusiones/ajenos y PANEL final preservados. Sin producción/publicación; V11 pausado. MATRIX3D.3 requiere diagnóstico y autorización propios.


### UX/UI 3D.3 MATRIX — local, sin publicar — 09-11-2026

Diagnóstico visual previo y lote independiente: matriz con viewport web 2D, primera columna/cabecera fijas, textos completos y foco/teclado. Conserva todas las celdas, Sets, frecuencias de resumen y formato original; sin sumas nuevas ni cambios en TABLE/otros modos. Más ancho y altura para etiquetas/resúmenes extensos son costes explícitos. [Alcance, evidencia y límites](UX_UI_REDESIGN.md#etapa-3d3-matrix); inventario/parche/capturas en backups/ux-ui-stage3d3/2026-11-09/.

27/27 afectadas, 6/6 finales; typecheck/lint/build/diff-check PASS. Chrome153/OPFS real a 390/768/1024/1440, teclado/rueda/resize; 3 consultas visuales y 13 del recorrido idénticas con sus respuestas, celdas iguales. Ocho snapshots tras cierre/reapertura offline, huella igual e integridad OK; pendientes vacíos/0 escrituras, sin nueva cobertura de sincronización. Loader remoto primero/fallback y snapshots exactos intactos. API sintética; Safari físico/native/tacto/lector de pantalla/Core real pendientes. Solapamiento propio de resumen móvil corregido; selector de ruta oculta corregido sólo en arnés, sin atribuirlo al motor. Etapas previas, Core, 402 exclusiones/ajenos preservados. Sin producción/commit/push/deploy; V11 pausado.


### Identidad visual y temas — propuesta, SIN APLICACIÓN — 09-11-2026

54capturas MATRIX revisadas en9láminas, más originales representativas de otras etapas. Persisten familias turquesa/azul/negro, superficies y pintura de controles separadas. [Propuesta canónica](UX_UI_REDESIGN.md#identidad-visual-temas-propuesta): paletas light/dark explícitas, tokens semánticos y escalas, adopción por primitivas/shell/renderers, oscuro global sólo al completar superficies. Preferencia sistema propuesta, fallback claro, sin nueva preferencia persistida ni cambio de motores.

Galería estática y tokens en design/proposals/visual-identity-2026-11-09/:12capturas Chromium4anchos,98pares de contraste PASS, foco/hover/pressed y resize sólo del ejemplo, sin red. No tema aplicado, pruebas de workflows/offline nuevas ni builds/suites. Safari/native/lector de pantalla y cierre OPFS del futuro tema pendientes de implementación aprobada. Código/Core/etapasprevias/402exclusiones/ajenos intactos; diff-check y preservación por hashes. Respaldo ux-ui-visual-identity-proposal/2026-11-09/. Sin producción/commit/push/deploy;V11 pausado.


### Identidad visual — fase1 local, SIN PUBLICAR — 09-11-2026

Tokens tipados light/dark aprobados y tema claro fijo; sin proveedor/listener de sistema, almacenamiento o activación oscura. FormLayout/Grid,FieldFrame,FormActions,CompactSelect,RecordFieldInput,temporales web/native,foco y carga usan tokens semánticos. Mismos handlers/controlados, IDs/valores y validadores; componentes legacy no migrados mantienen sus estilos. [Alcance y límites](UX_UI_REDESIGN.md#identidad-visual-fase1); respaldo visual-tokens-phase1/2026-11-09/.

110/110 focalizadas,16/16 finales,98pares contraste; typecheck/lint/build/diff-check PASS. Chrome153/OPFS a4anchos, SELECT/RELATIONONE/MANY/BOOLEAN/temporales, teclado y preferencia oscura con controles aún claros. Resize0requests y nodos/valores/foco conservados. Un pendiente RECORDS sintético sobrevive cierre/reapertura offline con identidad/payload idénticos e integridadOK;1ACK simulado único al reconectar.101atributos/effects/handlers intactos por AST. API sintética; no Core real ni nueva cobertura universal de workflows/Safari/native/lector de pantalla.

Grupo inicial109/110 con un fallo a5033ms, causa no cerrada; controles aislados base/candidatoPASS y grupo1worker finalPASS, sin subirtimeout. No se declara defecto preexistente ni resuelto. Ajuste de altura propio de MULTISELECT y helper faltante del arnés separados del motor. Oscuro global/badges/shell pendientes de siguientes fases. Etapasanteriores,402exclusiones/Core/ajenos intactos; sin producción/commit/push/deploy;V11pausado.

## Identidad visual Fase 2 — local, sin publicar — 2026-11-09

Navegación/cabeceras/menús, diálogos y estados adoptan tokens aprobados, preservando handlers y runtime. Claro activo; oscuro sólo fábricas y muestras aisladas. [Contrato y límites](UX_UI_REDESIGN.md#identidad-visual-fase2). Entrega reconstruible independiente: backups/visual-tokens-phase2/2026-11-09/. No preparar diffs completos: los archivos contienen etapas UX anteriores.

259/265 pruebas focalizadas: seis fallos del arnés de handlers STATE_UPDATE iguales en control previo (no corregidos). Typecheck/lint afectado/build/diff-check PASS; lint global mantiene dos errores Buffer ajenos. Chromium153/CDP cuatro anchos, navegación/menús, confirmación/cancelación y conflictos; OPFS real y cierre/reapertura offline con intención/identidad/versiones conservadas, ACK sintético. Claro/oscuro: muestras aisladas, 26 pares adicionales >=4.5:1; no app oscura completa. Fallo5033ms de Fase1 no reproducido en controles pareados con timeout original; causa histórica desconocida. Intentos y límites del arnés conservados en el informe. Safari/native/tacto físico/lector de pantalla pendientes; sin validación productiva. Core, las 402 exclusiones, pendientes e índices Git intactos fuera del incremento. Sin producción, commit, push o deploy; V11 pausado.

## Identidad visual Fase 3 — local, sin publicar — 2026-11-09

[Contrato y límites](UX_UI_REDESIGN.md#identidad-visual-fase3). Revisadas las108 capturas de Fase2; ninguna regresión nueva demostrada requiere parche allí. Incremento Fase3 independiente para RECORDS, Attendance, STATE_UPDATE, PANEL, REPORT TABLE y MATRIX; reutiliza lectura/formularios compartidos y paleta aprobada. Claro activo; oscuro sólo fábricas/muestras, sin habilitación global.

440/446 focalizadas (seis fallos preexistentes iguales); control final de contraste/foco4/4, con tres casos solapados y uno nuevo. Typecheck/lint afectado/build/diff-check PASS; un warning Attendance anterior. Chromium153/CDP cuatro anchos; SELECT/RELATION, texto completo, scroll y ejes fijos. Consultas/respuestas REPORT y MATRIX idénticas antes/después; PANEL conserva marcos y13 snapshots. OPFS y cierre/reapertura reales con pendiente/conflicto/versiones conservados; ACK/API sintéticos, sin aceptación Core/productiva. 56 pares reales de pintura >=4.5:1. 201 atributos controlados/hooks y57 funciones sin pintura idénticos. Safari/native/cámara/lector de pantalla y app oscura completa no acreditados. Intentos iniciales del arnés y colisiones de PNG documentados; no defectos productivos inferidos. Entrega: backups/visual-tokens-phase3/2026-11-09/. Preservadas las402 exclusiones, Core, Fases1/2 y pendientes fuera del incremento. No commit/push/deploy; V11 pausado.

## Integración de temas y revisión visual final — 10-11-2026, LOCAL

Ver [UX_UI_REDESIGN: integración final](UX_UI_REDESIGN.md#integracion-temas-final). Selector web Automático/Claro/Oscuro y preferencia local fuera de SQLite; bootstrap/precache local antes de React. Corrección CSS de foco STATE_UPDATE separada del lote de integración. Revisión de263 capturas Fase3 y56 capturas finales claro/oscuro en cuatro anchos. Reapertura real Chrome/OPFS conserva preferencia y conflicto/intención; API sintética.16/16 finales de temas, typecheck/lint afectado/build PASS; seis fallos focalizados preexistentes y lint global ajeno permanecen explícitos. Comparación con código HEAD publicado es local, no verificación productiva; parte de la evidencia temporal inicial no se conserva. Informe/inventarios/parches: backups/visual-theme-integration/2026-11-10/. GO para preparar revisión de publicación; no publicado. Safari/native/pickers físicos y validación humana del rediseño pendientes. Core,402exclusiones y demás lotes conservados; V11 pausado. Sin commit/push/deploy.

## Cierre integral UX/UI — 10-11-2026, SIN PUBLICAR

[Conclusión y límites](UX_UI_REDESIGN.md#cierre-integral-publicacion): NO LISTO para publicar. Referencia pública descargada y vinculada por hashes a ecbf18a;88 capturas equivalentes/22 hojas inspeccionadas, seis renderers, cuatro anchos,62 claves de respuesta iguales y0escrituras. API real Core publicado+PostgreSQL16 aislado: seis lecturas200, JWT/401, cancelar/corregir misma fila, contexto SELECT/RELATION, pendiente OPFS frío/ACK real y conflicto remoto explícito. No producción ni Next desplegado; refresh de bootstrap sintético. Dos ajustes de arnés separados: dependencia importada omitida (seis fallos anteriores) y mock web de AppIcon (suite no compilada que el conteo anterior omitía).453/453 y0suites fallidas; typecheck/lint afectado PASS; build idéntico reutilizado.17 lotes auditados, consolidación sobre HEAD sin incluir la documentación histórica ajena; pruebas experimentales excluidas preservadas. Informe/inventario:backups/ux-ui-integral-close/2026-11-10/. Safari/native/lector de pantalla/cámara físicos pendientes; lint global ajeno permanece explícito. Core/402exclusiones/pendientes intactos; sin commit/push/deploy/configuración;V11 pausado.


Gate final UX integral: la suite global del candidato aislado falla1699/1738,39casos/19suites en12archivos.30casos también fallan enHEAD;7casos SQLite adicionales sin causa acreditada. Nuevas brechas:2asserts de cabecera antigua, mock Platform incompleto y JSON de paleta omitido del paquete. Inventario91/399 provisional/no publicable.453focalizadas PASS no sustituyen este gate. Se detiene el cierre sin modificar runtime/Core/SQLite. [Detalle y siguiente lote acotado](UX_UI_REDESIGN.md#cierre-integral-publicacion).


## Resolución de bloqueos UX/UI — 10-11-2026, LOCAL, SIN PUBLICAR

[Conclusión vigente](UX_UI_REDESIGN.md#resolucion-bloqueos-ux-20261110): GO técnico local para consolidar Client web; no aprobación multiplataforma ni autorización de publicación. Los39fallos originales se reprodujeron y clasificaron individualmente;37de arnés/fixture/entorno y2aserciones obsoletas. Se repararon2brechas adicionales de mock/JSON. Sin cambios de runtime: controles seriales pareados43/47sin timeouts y157/157de los arneses corregidos sobre HEAD; candidato nuevo1749/1749,0suites fallidas. Typecheck/lint global(0errores/7warnings)/build limpio/diff-check PASS. Chromium153/CDP/OPFS real y API sintética: confirmaciones, pendiente/conflicto frío, idempotencia y temas light/dark/auto;27capturas. Safari/iPhone/native/lector de pantalla real pendientes en matriz específica. Inventario/parches y evidencia:backups/ux-ui-blockers-resolution/2026-11-10/. No Core/producción/API/motores de persistencia/sync, commit/push/deploy.402exclusiones/ajenos y respaldos anteriores preservados. V11 pausado.


## Candidato único UX/UI — consolidación local, 10-11-2026

[Handoff](UX_UI_REDESIGN.md#consolidacion-candidato-ux-20261110):101archivos/418hunks de Client, baseecbf18a1061c1eab2a31e028bfedb7e20da3c557, sin cambios funcionales adicionales. Reconstrucción,17referencias históricas y hashes verificados; preparación Git mediante índice/objetos alternativos, sin modificar el índice habitual ni crear commit. Resultados nuevos de suite1749/typecheck/lint/build limpio y Chromium/OPFS/temas, inventario definitivo, árbol, rollback y plan de API real en backups/ux-ui-consolidated-candidate/2026-11-10/. No asumir validación física ni aceptación Core a partir de transporte sintético. Core/402exclusiones/pendientes y respaldos preservados; sin producción/commit/push/deploy. V11 pausado.


## Attendance — carrera de confirmación corregida localmente, 10-11-2026

[Informe e inventario](../../backups/attendance-confirmation-race-fix/2026-11-10/REVIEW.md): lote independiente sobre bf789c6. Generación propia de confirmación; búsquedas no la retiran, mientras scope/revisión/base/autorización reales sí la invalidan. Sin cambios de motores/API/Core ni reintentos automáticos. RED19casos sobre el commit anterior;142focalizadas PASS, typecheck/lint(7warnings previos)/build/diff-check PASS. Bundle final entry-dacb262f8dda5f2f89f260fd702f27f8.js. Core real aislado+Chromium/OPFS: cinco intervalos con intención/ACK sin duplicados, cancelación, modal previo a desconexión, idempotencia, conflicto/reapertura y rechazo de intentos obsoletos. Cambio conocido de base del renderer simulado, separado del conflicto remoto real. GO técnico local para revisar publicación; Safari físico/native/Next desplegado pendientes. Commit UX/Core/402exclusiones/ajenos/índices intactos; sin producción, commit/push/deploy.


## Cabecera: conexión y sincronización independientes — local, 11-11-2026

[Contrato visual y límites](UX_UI_REDESIGN.md#conexión-y-sincronización-separadas--11-11-2026-local-sin-publicar). Dos estados visibles y una sola acción Diagnóstico; Online exige evidencia existente de Core en la época de conectividad actual. Preparación/lecturas no se presentan como envío. Cola vacía significa Sin pendientes, no ACK ni frescura. Sincronizado requiere feedback confirmado de la experiencia visible; estados no comprobados permanecen explícitos. Sin pulso repetitivo ni nuevos probes/timers. Sólo presentación, tokens y accesibilidad; motores/Core/API/SQLite/OPFS/outbox/namespace intactos. Evidencia, parche e inventario independientes: backups/connectivity-sync-presentation/2026-11-11/. No producción, commit, push ni deploy. Índices habituales, 402 exclusiones y demás pendientes preservados.


## Preparación offline repetitiva: optimización local — 11-11-2026

Lote Client independiente sobre `2e836c9`: handoff `/views` de un mismo evento lifecycle→Inicio,
catálogo completo compartido dentro de cada pasada compatible, y estados visuales Comprobando /
Preparando separados. Continúan la revalidación remota al regresar online, las invalidaciones y
la recuperación publicada. Sin TTL ni modificaciones de Core, API, persistencia, outbox o envío.

Se conservan las 402 exclusiones, índices habituales y demás pendientes. Sin commit/push/deploy.
Pruebas focalizadas (202), typecheck, lint y build web; Chromium/OPFS con API sintética y SQLite
con reapertura. Evidencia y delta reconstruible en `backups/offline-preparation-dedup/2026-11-11/`.
No demuestra latencias productivas ni frescura continua sin señales. Safari/iPhone/native pendientes.
La política de preparación global en foreground/reapertura no se elimina en este lote.


## Revisión incremental — recibos Client en sombra, etapa 3 local 11-11-2026

Implementación [independiente de recibos](REVISION_RECEIPTS_SHADOW.md), sobre las etapas Core
1/2 locales. APIs negociadas nuevas y prueba durable de materialización existente; preparación
automática y métodos ordinarios intactos. Sin activación de reutilización, commit, push, deploy
o producción. No es un certificado global de experiencia ni de frescura offline. Evidencia,
inventario/parche y límites: backups/offline-revision-receipts/2026-11-11/.


## Revisión incremental — etapa 4 Client, integración local 11-11-2026

[Recibos de preparación ordinaria](PREPARATION_REVISION_RECEIPTS.md): integración observacional,
sin omitir descargas ni cambiar política automática. Composición durable de metadata/origen/fechas/
current cuando sus contenidos están verificados; metadata-only y context-required permanecen explícitos.
Incompatibilidad Attendance/Observación demostrada: se rechaza su acreditación, sin ampliar Core.
NO-GO para activar reutilización. Lote/evidencia: backups/offline-revision-receipt-integration/2026-11-11/.
Sin producción, commit/push/deploy; Core, índices habituales, 402 exclusiones y demás pendientes preservados.


## 12-11-2026 — Observación en preparación Attendance (local)

Se corrige la omisión de latest en Core mediante proyección aditiva versionada y vinculada
al observationFieldId. Client conserva texto/null/vacío explícitos en el runtime compartido
y sólo acredita recibos tras verificación local completa. items=[] por falta de búsqueda
no significa día vacío. latest>10 sigue parcial; Core anterior sin proyección no se acredita.
No se activa reutilización ni omisión, no cambia otro workflow ni el motor offline.
Contrato, compatibilidad y límites: docs/ATTENDANCE_OBSERVATION_COVERAGE.md.


## 12-11-2026 — Attendance: descarga diaria completa (local)

[Contrato y límites](ATTENDANCE_DAY_COVERAGE.md): lista reciente legacy=10 conservada; snapshot
optativo paginado v1 (hasta100 por página), revisiones comunes, conteo/IDs/campos verificados y
persistencia sólo tras reunir el día completo. Los recibos mensuales incluyen todos los sellos;
HTTP409/interrupción/scope retirado conservan la copia previa y no acreditan lo incompleto.
Sin omisión/reutilización, cambios de escritores o de motores offline. Core anterior mantiene
la limitación legacy explícita; requiere Core nuevo antes de Client para ampliar cobertura.


## 12-11-2026 — Recibos de contextos y catálogos (local)

Se inventarían opciones SELECT y catálogos RELATION directos de RECORDS, Attendance y
STATE_UPDATE. Descargas completas compartidas por ejecución, páginas vinculadas a revisión,
verificación local transaccional y recibos separados versionados; vacío confirmado distinto
de ausencia/incompletitud. Pendientes/conflictos se conservan e impiden acreditar su colección.
No certifica registros de todas las combinaciones de contexto ni colecciones transitivas;
no activa reutilización/omisión ni cambia disparadores, comandos o sincronización. Core intacto.
Contrato, compatibilidad y límites: [CATALOG_REVISION_RECEIPTS.md](CATALOG_REVISION_RECEIPTS.md).


## 12-11-2026 — Datos RECORDS vinculados a revisiones (local)

[Contrato y límites](RECORDS_REVISION_COVERAGE.md): el refresco completo existente al abrir
RECORDS sin búsqueda obtiene una prueba durable sólo tras descargar/persistir/verificar todas
las páginas con revisión consistente. Búsquedas/páginas/ordenamientos específicos siguen parciales;
Inicio conserva metadata y no descarga colecciones nuevas. Cero confirmado, parcial y no preparado
se distinguen; datos anteriores, pendientes y conflictos se conservan. Namespace de recibos
aditivo, catálogos separados y reutilización/omisión deshabilitadas. Core y motores offline intactos.


## 12-11-2026 — PANEL y REPORT/MATRIX: consultas vinculadas (local)

[Contrato](CONSULTATION_REVISION_COVERAGE.md): recibos de ventanas exactas, nunca por metadata.
PANEL sólo completa un dataset al verificar todas sus páginas bajo la misma revisión; TABLE/MATRIX
acreditan su consulta completa sin modificar cálculos/orden. REPORT añade guard transaccional
opcional y lectura sólo SQLite con offline conocido. Copias anteriores, R1/R2 PANEL y pendientes
se conservan. Sin preparación automática nueva, omisión/reutilización, cambios Core o motores sync.


## 12-11-2026 — Primera selección de contrato

Se elimina la hidratación duplicada que publicaba null tardío tras una elección explícita.
Login/loadContext/restauración conservan la lectura de preferencia. Contrato y límites en
[CONTRACT_SELECTION_HYDRATION.md](CONTRACT_SELECTION_HYDRATION.md). Sin producción ni publicación.


## 13-11-2026 — Client: negociación Core V2 en sombra, local

[Contrato y límites](REVISION_NEGOTIATION_CLIENT.md): validación de nonce, petición, scope, versiones,
revisión/epoch/definiciones y respuestas retiradas. V1-only explícito conserva descargas sin acreditar
V2. Un observador vincula recibos verificados al handle/runtime actual; reapertura o restauración
requiere descarga ordinaria antes de nueva acreditación. reuse=false/skipDownloads=false; sin cambios
Core, motores SQLite/OPFS, outbox o sincronización. Sin producción, commit, push ni deploy.


## 13-11-2026 — Gate selectivo local de Attendance

[Contrato y límites](SELECTIVE_OFFLINE_REUSE.md): policy2 optativa Core/Client, apagada por defecto;
recibo mensual íntegro del mismo handle/sesión y consumo dentro de su transacción de inspección.
Rechazo conserva descarga normal; retirada final provoca una sola pasada ordinaria localizada.
Catálogos y otros workflows continúan descargándose. Sin nueva migración, motores offline,
comandos o sincronización; sin producción, commit/push/deploy.


## Calendario operativo opcional — local 2026-11-19

Definición Attendance opcional, DATE automático/manual, franjas SELECT sin sustitución y
PANEL vinculado: [OPERATIONAL_CALENDAR.md](./OPERATIONAL_CALENDAR.md). Transporte único
eventOccurredAt y ruta versionada; pendientes conservados. Sin migración, publicación ni
configuración productiva. Activación captureTime sigue pendiente.

## Attendance: Revisar cambio de sólo lectura — 19-11-2026, local sin publicar

Parche independiente sobre Client `77391f72406abac83429cd26337f394d77a4d2af`:
la navegación de pendientes/fallidos abre su identidad local exacta y muestra captura, DATE,
estado/contextos y sincronización sin montar el formulario de alta. Se preservan rutas de
conflicto y consumidores STATE_UPDATE/RECORDS. Diagnóstico local optativo contrasta fila,
operación activa, lectores por sujeto/día, página reciente e historial de lecturas en memoria.
Mensajes por el canal único existente; sin nuevos guardados, reintentos o descartes.

Contrato y límites en la sección «Attendance: revisión exacta del pendiente y diagnóstico local»
de STATE_UPDATE.md. La omisión del grupo en el dispositivo real continúa pendiente de diagnóstico:
no se da por resuelta con el laboratorio. Misceláneos y su transición permanecen sin cambios.
Sin Core, producción, commit, push o deploy. Índices habituales y pendientes ajenos preservados.


## Attendance: visibilidad local y grupo diario — 20-11-2026 (sin publicar)

La lista agrupada lee toda la colección local de la fecha seleccionada mediante el lector
existente, en lugar de su página predeterminada de 20. El SQL ya reunía las filas antes del
corte en memoria; no se cambia su scope, filtros, reconciliación, persistencia ni outbox.
La reproducción SQLite acredita una alta antigua fuera de la primera página y conservada
tras reabrir; no demuestra que ésa sea la causa del dispositivo del usuario, con dos filas
visibles. La agrupación sigue por ID de sujeto y la deduplicación por identidad/alias, nunca
por igualdad de fecha, hora, estado o contextos.

La lectura del día es independiente del éxito de la metadata. Una definición/contexto
incompleto no oculta filas locales existentes ni concede permiso para buscar/confirmar:
se mantiene el motivo en el canal único, la obligatoriedad y el pendiente original. Tener
filas disponibles permite mostrarlas; no certifica cobertura remota ni marca hidratación.
El resumen y los grupos distinguen registros disponibles de una preparación completa.
Los errores de lectura/presentación de las listas se comunican en el sector único existente.

El diagnóstico de sólo lectura distingue ahora `dayListing` (colección local usada en el
grupo), `recent` (primera página de 20), `daily`/`personSelection` y las etapas de presentación,
incluido el detalle expandido. No exporta las identidades de otras personas desde dayListing.
Un ACK durante la inspección mantiene la advertencia de comparación no atómica.

No se recupera, reconstruye, sustituye ni modifica el pendiente real: fila y outbox ya estaban
acreditados. La omisión de su grupo sigue sin causa demostrada hasta contar con evidencia del
runtime afectado. El lector exacto de «Revisar cambio» conserva el lote local independiente.
Actualizar el dispositivo requiere reconexión y puede disparar sincronización automática,
cambiando el estado de la operación y la evidencia antes de consultarla. No hay pausa soportada
ni garantía de que siga pending. El respaldo del perfil de Chrome está cancelado; no reanudar,
limpiar, restaurar ni alterar el original o las copias parciales.

Misceláneos y su transición siguen pendientes. Sin Core, producción, commit, push o deploy.
Safari/native no acreditados. La suite completa anterior tenía un timeout reproducido en base;
las pruebas nuevas se registran por separado y no convierten esa ejecución anterior en verde.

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


## Confirmación offline según evidencia disponible — 21-11-2026 (local)

En MULTIPLE_WITH_WARNING, el diálogo de confirmación existente usa «Confirmar registro»
como título y acción cuando no hay registros locales y no se comprobó el servidor. Explica
que cero en el dispositivo no acredita ausencia remota y que sin conexión no se puede
comprobar si existen otros registros en el servidor. Con registros locales disponibles
conserva la cantidad conocida y la confirmación de uno adicional. Los conteos local y
remoto se mantienen separados cuando hay respuesta autenticada de Core.

Es una proyección de texto: no cambia cuándo se requiere confirmar ni las tres políticas.
La captura automática sigue fijándose en la confirmación definitiva, con los contextos y
DATE existentes. Cancelar no crea intención ni captura; invalida una confirmación anterior.
La edición conserva la captura y las identidades originales. Se reutiliza el único diálogo
de confirmación de esta acción, sin banners, toast, avisos por fila ni réplica del mensaje
en la cabecera. El sector de comunicaciones conserva sus estados y errores existentes.

Sin Core, API, persistencia, outbox, sincronización, migraciones o configuración productiva.
Misceláneos continúa sin activar. C-01 sigue separado y sin implementar. Sin commit/push/deploy.


## Aviso de transición configurable — 21-11-2026 (local sin publicar)

[TRANSITION_NOTICES.md](./TRANSITION_NOTICES.md): texto y vigencia por AppView Attendance/PANEL,
conservados en el JSON/caché existente y mostrados en el sector único de comunicaciones.
Sin cambios en negocio, calendario o pendientes. No activa Misceláneos ni certifica las
comprobaciones operativas pendientes de sus dispositivos.


## Búsqueda manual y escaneo en móvil — ajuste local — 2026-11-22

Attendance y STATE_UPDATE comparten una disposición de ancho explícito para el campo manual
y el lector opcional. Sin cambios en handlers, normalización, permisos, contexto obligatorio,
consultas, captura o persistencia. La base permite escribir a 390 px en Chromium; se comprobó
la compresión en espacios estrechos, sin atribuirle todavía el fallo de teclado del iPhone
físico. Ver [alcance y comprobación por plataforma](MANUAL_SEARCH_AND_SCAN.md).

Pruebas: 2307 aprobadas y 100 opt-in omitidas en la suite final; 80 focalizadas y 21 de
presentación/contraste. El vencimiento inicial de una prueba prewarm no modificada no se
reprodujo en las ejecuciones dirigidas de base/candidato; causa de esa latencia sin demostrar.
Chromium/Expo Web con API ficticia y OPFS real: toque, texto, pegado, búsqueda/selección,
cámara ficticia/cancelación y búsqueda offline; 320/360/390/768/1024/1440 px. Sin escrituras
de negocio ni nuevas intenciones. La recarga totalmente offline adicional no completó el
arranque en el plazo del arnés; no se declara aprobada ni corregida aquí. Safari/iPhone,
Android y native físicos siguen pendientes; viewport/UA móvil no equivale a dispositivo.

Sólo parche local independiente, sin commit/push/deploy ni acceso productivo. Core y
configuraciones de Misceláneos intactos; su activación continúa separada y pendiente.


C-10 — cierre local de revisión: recuperación vinculada a evaluación/pasada y
scope/generación, publicaciones lifecycle protegidas según C-08 y Diagnóstico
manual STATE_UPDATE por el coordinador existente. No implica mutex HTTP global ni
cierre completo de C-11. Contrato y límites: [SYNC_RECOVERY.md](SYNC_RECOVERY.md).
Sin cambio de comandos, clientRequestId, almacenamiento o políticas de negocio.


Catálogo Attendance, continuación local 13/12/2026: fuentes publicadas históricas recuperadas y readiness atómico integrado; Chromium inicial/unchanged pasan, delta compartido entre AppViews bloqueado por CATALOG_BASE_CHANGED. No KPI ni publicación. Ver [ATTENDANCE_CATALOG_DELTA.md](ATTENDANCE_CATALOG_DELTA.md).

Catálogo compartido entre AppViews: corrección local 13/12/2026 con revisión canónica de la colección y acreditación por vista, aplicación única transaccional y protección de full obsoleto. Regresiones secuenciales/concurrentes y control Chromium del delta aprobados; control adicional offline del arnés bloqueado, sin KPI. Ver ATTENDANCE_CATALOG_DELTA.md y runs/shared-catalog-20261213/REPORT.md del laboratorio.


## Cierre local de las correcciones — 13/12/2026
Regresiones nuevas: Client 34 PASS; Core 12 + 2 lifecycle + 8 shared PASS. Suites: Client 3144 PASS/100 omitidas; Core 1533 PASS/266 omitidas; typecheck, lint y build pasan. Los fallos previos se conservan. Build nuevo bc4981be87d7f6cb8ec108522894b6d2d28fe42427020c2abbc94bfa1e98b1a2.
Controles Chromium/OPFS: 1–4 PASS; 5 búsqueda offline previa al cierre PASS, reapertura FAILED por Observation 20000ms; 6 final pendiente. El recibo físico preliminar sí pasó, pero no sustituye el control final. No hay validación integral ni KPI. PostgreSQL, Core, proxy y Chromium propios quedaron apagados. La captura al vencer el plazo muestra sesión/conectividad offline correctas: no demuestra que las comprobaciones restantes hayan pasado ni identifica la causa. Evidencia: runs/catalog-review-fixes-20261213/REPORT.md.
Coste sintético sin poda: 10000 personas modificadas, 40000 filas históricas, 100 páginas de 100. La selección actual vuelve a obtener los 10000 IDs por página (1000000 IDs acumulados, 40000100 bytes de arrays JSON, no bytes de red PostgreSQL). p50/p95 de selección+materialización SQL: 16,52/19,89 ms por página. Es una única ejecución ordenada; excluye autorización, HTTP, SQLite y pintura y no acredita capacidad ilimitada. No se implementa retención ni poda sin política aprobada.


## Nota final vigente — catálogo Attendance — 13/12/2026

Esta nota supera, para el estado actual de validación del catálogo, los handoffs y cierres anteriores que dicen «en validación», «control 5 FAILED» o «control 6 pendiente». Se conservan íntegros como evidencia histórica; no se convierten retroactivamente en PASS.

Los seis controles funcionales tienen PASS para el mismo build de manifiesto SHA-256 **bc4981be87d7f6cb8ec108522894b6d2d28fe42427020c2abbc94bfa1e98b1a2**, en ejecuciones distintas, con código/build sin cambios:

| Control | Evidencia PASS |
|---|---|
| 1. Full inicial e identidad directa | [Resultado](../../runs/catalog-review-fixes-20261213/evidence/control-01-result.json) |
| 2. Sesión nueva unchanged y reutilización cálida | [Resultado](../../runs/catalog-review-fixes-20261213/evidence/scenario-02-result.json) |
| 3. Alta/modificación/baja y AppViews compartidas | [Resultado](../../runs/catalog-review-fixes-20261213/evidence/control-03-result.json) |
| 4. Interrupción, copia anterior y recuperación | [Resultado](../../runs/catalog-review-fixes-20261213/evidence/control-04-result.json) |
| 5. Offline, cierre/reapertura OPFS y reconexión | [Resultado](../../runs/catalog-reopen-ready-20261213/evidence/control-05-result.json) |
| 6. UI → SQLite → recibo/ACK → Core | [Resultado](../../runs/catalog-control06-provenance-20261213/evidence/control-06-result.json) |

El control 6 usa la captura HTTP histórica verificada por SHA-256 y clientRequestId exacto; no repite el POST ni debilita identidad. Su FAILED anterior se conserva. La reapertura cubre datos persistidos con outbox vacío, no replay de una nueva intención pendiente; la interrupción Chromium es full y no acredita delta multipágina interrumpido en navegador.

El KPI anterior fue no confirmatorio, usó otro build (8ea6bcf9…) y **no demuestra reducción del tiempo entre retiros ni rendimiento de este build**. No se ejecutó un nuevo KPI. Historial sin poda: cada página del delta vuelve a seleccionar todos los IDs cambiados; no se afirma capacidad ilimitada.

Las bases b9e092f9… /7d457546… son últimas publicaciones archivadas verificadas, no una afirmación de despliegue vigente. El cierre documental no integra ni publica: las ramas destino y el orden compatible Core/migraciones antes del Client se detallan en el [paquete actualizado](../../integration-review-handoff-20261213/REVIEW.md).

## R4 — cierre A1/B1/C1 e historial bajo demanda (2026-12-29)

Candidato local en `fix/attendance-local-first-20261228`, base `b633d7d`.
A1 conserva resolución versionada de alias; B1 conserva registro local preparado;
C1 consolida indicadores y elimina reconstrucciones de historial cerrado.
Sólo AttendanceWorkflow sin calendario cambia a consulta explícita. Calendarios,
STATE_UPDATE genérico y RECORDS mantienen los recorridos operativos existentes.
La prueba RED anterior se preservó fuera del candidato y su expectativa visual
se adaptó expresamente al contrato nuevo: consulta explícita independiente de
la siguiente búsqueda, con retiro seguro al cerrar/cambiar ámbito o sesión.
Suite nueva: 3404 aprobadas, 100 opt-in omitidas; typecheck aprobado. Lint sin
errores y 25 advertencias preexistentes. Build local aprobado, sin instrumentación
experimental en el artefacto. Resultados integrados y decisión final en el
respaldo R4; no interpretar las cifras históricas de R3 como validación R4.
Sin nueva versión, commit, push, publicación ni cambios de Core/producción.

Cierre integrado R4: **GO técnico para retomar preparación de liberación**, sin
publicación.80 capturas comparativas +30 de disponibilidad +10 originales recuperadas;
recibos/identidades verificados, cero pendientes finales. Historial cerrado: cero
lecturas/reconstrucciones exclusivas de su lista; apertura local offline comprobada.
Incidente original: persona y Registrar habilitado en la misma trama en online,
offline y GET+2000ms; clic operativo sin esperar Core. Ver tablas, límites y
fundamentos en `HISTORY_ON_DEMAND_R4_20261229.md`. Las decisiones NO-GO de R3
permanecen como antecedente histórico preservado, no como estado vigente de R4.

## C2 — R5 aislado — 29-12-2026

Continuación acotada desde R4 verificado, en `fix/local-first-c2-r5-20261229`.
R4 permanece intacto y candidato independiente. Ver `LOCAL_FIRST_C2_R5_20261229.md`.
El nuevo guardado usa persistencia local existente cuando es compatible, libera
sin esperar sync/resumen, y conserva base, errores, conflictos y autorización.
Sin Core, migraciones, versión nueva, commit o publicación. Resultado de validación
y recomendación definitivos se documentan al cierre del candidato, no por antigüedad.

Cierre C2/R5: resultado **B**, se recomienda conservar R4 para preparar liberación.
R5:3417PASS/0FAIL/100opt-in omitidas, typecheck/lint/build/diff-check aprobados;
STATE_UPDATE simple y compuesto integrados en PostgreSQL/Chromium/OPFS con offline,
reapertura, ediciones y cero pendientes. Queda completar la validación integrada
Attendance de edición y control R5; el instrumento falló al localizar Observación
sobre R4, sin demostrar defecto de R5. No repetir bancos/suites aprobados sin motivo.
Ver `LOCAL_FIRST_C2_R5_20261229.md` y evidencia externa final. R4 intacto; sin publicación.
