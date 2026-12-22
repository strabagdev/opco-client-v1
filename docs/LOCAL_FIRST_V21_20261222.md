# Local-first V2.1 — admisión de comandos nuevos — 22-12-2026

**Corrección funcional implementada y validada en el alcance dirigido. No se emite GO de publicación.** Permanecen máximos de captura desfavorables que necesitan evaluación focalizada y suites HTTP opt-in no ejecutadas; no se inicia otra iteración. Trabajo limitado a30minutos desde13:39:41UTC. Sin commit, push, merge, despliegue, Core, migración o producción. S07 y Local-first V3 experimental excluidos.

## Causa y corrección

`runPendingWorkAfterReadiness` absorbía demandas en `reevaluationRequested` durante un ticket activo. Después de un pase exitoso, el hallazgo de pendientes acababa en `scheduleReadinessRecovery`, mezclando primeros intentos nuevos con reintentos fallidos. Las capturas continuadas mantenían pendiente el contador de5/15/30/60s. No era un límite de siete registros ni un bloqueo permanente de SQLite.

Ahora el mismo ticket reevalúa elegibilidad usando los stores existentes y las identidades durables (tipo de operación, ID de outbox y clientRequestId). Una identidad no observada tras un pase sin resultados recuperables abre el siguiente pase serial inmediato. Demandas concurrentes se coalescen y las que llegan durante la lectura final provocan una nueva lectura. Cada pase tiene su identificador de diagnóstico. La misma identidad sin progreso no causa un bucle inmediato: utiliza recuperación. No se usa attempts=0 como autorización, no se regeneran claves y no cambian los motores de persistencia, versiones, conflictos o recibos.

Los resultados realmente recuperables y los bloqueos de disponibilidad/auth mantienen la recuperación progresiva. Retry-After de429/503 se interpreta como segundos o fecha HTTP, limita admisión/temporizador y detiene un snapshot activo cuando hay espera explícita.429 se conserva como recuperable. La restricción es de sesión/proceso y se retira al cambiar la generación de autenticación; no se persiste entre cierres completos. No se afirma una garantía nueva de cooldown persistente ni sobre versiones anteriores. Una restricción global explícita no es permiso para un primer POST nuevo.

El scheduler V1 y la preparación/lectura agrupada V2 están intactos. Continúan comprobándose sesión, owner, contrato, conectividad y actividad antes de continuar. Un cambio de ámbito retira el relevo; no cancela el ACK durable de la operación previa. Sin esquemas, cuerpos HTTP ni nuevas colas/Workers.

## RED y GREEN

RED determinista sobre V2:3 fallos y2 controles aprobados; las identidades RECORDS/STATE_UPDATE son distintas. Esos mismos casos pasan sin relajar sus condiciones. Los controles originales C11 que exigían esperar5s después de éxito se actualizaron para exigir el segundo pase **antes** de avanzar el reloj y cero temporizadores; no se retiraron las guardas de aislamiento, no-progreso o errores reales.

98 pruebas dirigidas finales aprobadas, incluidos ambos motores, Retry-After, sesión/contrato, reloj de recuperación y SQLite real. La suite general nueva pasó3313, falló0 y omitió100 opt-in HTTP. No sumar recuentos solapados como cobertura única. La diferencia con el cierre anterior incluye los11 tests nuevos, los6 fallos cerrados y10 pruebas de recuperación SQLite que ahora ejecutan al disponer de Python fuera de la restricción EPERM.

## Tabla principal: espera de admisión

Milisegundos. Se compara liberación del pase anterior→primer POST, **descontando únicamente la pausa posterior del propio comando causada por la siguiente barrera diagnóstica medida**. No se oculta la pausa: tiempos brutos, COMMIT→POST, dependencia previa, hold posterior y POST→ACK están por clave en `admission-comparison.json`. No sumar medianas independientes.

| Escenario | Espera V2 | Espera V2.1 final | Resultado |
|---|---:|---:|---|
| B, primera demanda durante un pase |5569|464|Sin backoff heredado|
| B, segunda demanda encadenada |15524|552|Sin backoff heredado|
| B, tercera demanda encadenada |30404|461|Sin backoff heredado|
| B, cuarta demanda encadenada |60422|562|Sin backoff heredado|
| C, demanda durante lectura final antigua |Recuperación diferida5s|Reevaluación inmediata|Control determinista del hook; no medición HTTP independiente|
| D, después de terminar el pase |POST213ms desde Registrar|Confirmada en la serie final|Sin pendiente final|
| E/F, nueva durante recuperación anterior |Nueva POST1391ms; anterior503 controlado|Ambas confirmadas,0pendientes|Recuperación legítima conservada; sin sync manual|
| G, nueva durante reconexión |Claim6145ms después de liberar|Claim731ms después de liberar|Sin backoff heredado observado|
| H, sin entradas después de Registrar |ACK342,8ms|ACK281,4ms|Automático;0eventos input posteriores|

A:15 capturas consecutivas distintas, sin esperar ACK anterior, todas guardadas y confirmadas. Las seis de B/D y las cinco de E/F/G terminan confirmadas sin intervención. No hubo un límite especial después de la séptima. La misma barrera en la fuente publicada R1/V3 a5f2c97 (no Local-first V3 experimental) reprodujo5445ms hasta claim, con2 operaciones y posterior confirmación: el mecanismo ya existía en producción replicada. No se ejecutó una matriz productiva ni se hicieron escrituras fuera de PostgreSQL sintético.

Las barreras detienen el resultado de un claim ya durable y no mantienen una transacción SQLite abierta. Se excluye el tiempo de pausa impuesto por el harness al evaluar admisión; el tiempo bruto permanece disponible. La sincronización sigue single-flight. No se convierte una llamada manual en recuperación automática aprobada. La recuperación manual sólo se usó en el ensayo explícito de respuesta perdida.

## Cinco timeouts y EPERM

Los cinco timeouts no eran una prueba de pérdida o bloqueo SQLite real: el fixture activaba timers simulados antes de `upsertRemoteRecords`, y la cesión física `setTimeout(0)` del nuevo scheduler quedaba congelada. La corrección del fixture inyecta únicamente un yield nativo para el scheduler; el reloj de recuperación continúa simulado. No se aumentaron testTimeout ni hookTimeout. Las barreras de cancelación se colocan después del COMMIT de A y antes del primer intento de B, avanzando el debounce original300ms. Se mantienen las aserciones de claves originales, versiones, orden de red, ausencia de envío offline/background/logout/contrato y conservación de la outbox.

Los5 tests pasan en la suite nueva. El sexto fallo previo era spawnSync Python EPERM; el control fuera del sandbox y la suite final pasan. No se corrigió código de negocio para ese EPERM. Se preservan los resultados iniciales fallidos y las revisiones del fixture, sin presentarlas como aprobaciones.

## Rendimiento acotado, sin optimizaciones nuevas

Métrica: Registrar→primer carácter confiable del siguiente RUT aceptado y conservado. Mismo instrumento y banco lógico500personas,150retiros históricos/30días,5 diarios totales; Chromium/SQLite OPFS/PostgreSQL reales. Fecha lógica22 en vez de21; UUID/credenciales nuevos. No se mezclan muestras entre esquemas o revisiones de código. El banco de datos no es una copia byte a byte del anterior.

| Escenario | V2 mediana / máximo | V2.1 mediana / máximo | Muestras |
|---|---:|---:|---|
| Online normal |315,6 /721,7|259,6 /905,0|10 frente a10|
| Consecutivas, primeras10 |263,7 /986,0|172,3 /659,4|10 frente a10|
| Serie continua completa |260,1 /747,5|184,8 /1471,0|15 frente a15; V2 reutilizado de su validación final|

Foco automático y primer carácter conservados en las25 capturas de rendimiento; COMMIT anterior a liberación. La muestra15 conserva un caso de1471ms en la captura15, frente a747,5ms máximo en las15 capturas V2 de la validación final anterior. Esa serie V2 también fue sin espera de ACK y mantiene el mismo banco lógico; cambian las identidades y el nombre diagnóstico del escenario. No se atribuye causalidad sólo por medianas ni se elimina ese dato al presentar las primeras10. Mejores medianas no certifican ausencia de regresión perceptible en colas. No se realizaron nuevas optimizaciones ni se repitieron las otras matrices offline/sync/reconexión de rendimiento. La meta online150ms no se alcanza; no se promete una mejora universal ni se declara cumplida una meta estable de consecutivas con esta muestra pequeña.

## Integridad, RECORDS y retorno

En el código final se contrastaron38 comandos STATE_UPDATE entre OPFS cerrado, outbox, persona/valores, recordId, versión y un recibo completado. Los2 CREATE RECORDS mantienen recibo/registro únicos, incluso después de perder una respuesta. Se conserva deliberadamente1 UPDATE RECORDS en conflicto explícito frente a una modificación remota; no es pérdida ni pendiente oculto. Las demás outboxes terminan vacías. Los5 perfiles extraídos de OPFS pasan integrity_check.

Publicada→V2.1→publicada con pendientes STATE_UPDATE y RECORDS conservó claves, IDs y operaciones en el mismo perfil/OPFS. Se verificaron bundles y service workers por hash, actualización, retorno y restauración de V2.1, con Core publicado4fa0fa5. La restauración offline mantiene pendientes y el replay no duplica. No se borraron caches, datos, recibos o sesiones para pasar la prueba. Los builds diagnósticos se distinguen de un paquete productivo comprometido;4101 identifica la fuente final y los ensayos anteriores se preservan como revisiones intermedias.

S01–S03, R1/V3, conflictos, recibos, bases de edición y cobertura no se debilitan en el diseño ni en estas pruebas. Eso no es una demostración universal de todos los intercalados o fallos de dispositivo. Scheduler V1 idéntico a V2; preparación V2 intacta; sin Local-first V3 experimental.

## Diez respuestas y cierre

1. Causa exacta: el relevo de identidades nuevas después de éxito acababa en recuperación progresiva del ticket compartido.
2. Sí existe también en la versión publicada replicada: una barrera, dos comandos,5445ms hasta claim; no se prueba frecuencia productiva.
3. No se heredó el backoff en las cuatro carreras finales, G o la serie15; el control de no-progreso evita un bucle sobre el mismo comando.
4. Se conservan los reintentos legítimos y se valida Retry-After explícito en API, hook y ambos motores. El cooldown es de sesión/proceso; no se inventa persistencia entre cierres.
5. Sí, progresa sin interacción adicional: caso H y recuperación automática de las series; sin recarga o reconexión artificial para aprobar admisión.
6. Sí:5/5 lifecycle pasan con el reloj del fixture separado y con las aserciones funcionales conservadas; EPERM se diferencia como restricción del sandbox.
7. Medianas favorables, pero máximo online desfavorable y una captura15 de1471ms: no certificar ausencia de regresión de colas sin comprobación focalizada posterior.
8. Las comprobaciones individuales y regresiones no encontraron pérdida, duplicación o sobrescritura silenciosa; el conflicto de prueba permanece explícito.
9. S07 queda intacto, sin integración, rebuild o suites.
10. Falta cerrar la evaluación focalizada de colas y las validaciones HTTP opt-in pertinentes antes de autorizar publicación. No se emite GO ni se publica. La corrección y su respaldo quedan revisables; no se abre otra etapa automáticamente.

Fuentes exactas en `fix/local-first-v21-admission-20261222`, worktree independiente basado en a5f2c97 más V2 verificado. Core4fa0fa5 sin cambios. Documento actualizado junto con STATE_UPDATE, CLIENT_ARCHITECTURE y STATUS. Evidencia resumida en [JSON](validation/LOCAL_FIRST_V21_20261222.json); artefactos privados de ambos ensayos, RED/GREEN, general, clocks, barreras y timings conservados fuera del producto. Respaldo fuente/delta V2→V2.1 con manifiesto; excluye credenciales, entornos, DB, perfiles, logs, dependencias y builds. No restaurar DB productiva. Laboratorio se detiene conservando sus datos sintéticos y el conflicto esperado.
