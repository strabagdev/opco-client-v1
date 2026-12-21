# R1/V3 — cierre de validación del flujo continuo

Cuantiles con interpolación lineal; milisegundos. Las ausencias de medición no equivalen a cero.

## Mediana: Registrar → primer carácter nativo aceptado

| Escenario | V0 | V2 | V3 | Mejora vs V0 | Mejora vs V2 |
|---|---:|---:|---:|---:|---:|
| Online normal | 622.7 | 643.6 | 239.4 | 61.6% | 62.8% |
| Offline | 106.2 | 108.4 | 83.4 | 21.5% | 23.1% |
| POST +2000 ms (envío) | 113.1 | 117.7 | 72.0 | 36.4% | 38.8% |
| Red degradada GET +250 ms | 1548.1 | 1654.9 | 138.3 | 91.1% | 91.6% |
| Sincronización con pendientes | 89.2 | 98.2 | 49.5 | 44.5% | 49.6% |
| Reconexión | 118.6 | 119.3 | 54.9 | 53.7% | 54.0% |
| Actualización real catálogo concurrente | 1460.7 | 1241.3 | 312.6 | 78.6% | 74.8% |
| Refresco de registros concurrente | 3230.1 | 2158.3 | 308.7 | 90.4% | 85.7% |
| Consecutivas | 1689.9 | 1497.0 | 311.2 | 81.6% | 79.2% |
| ACK anterior tardío +2000 ms | 1104.3 | 1238.2 | 68.4 | 93.8% | 94.5% |
| Pérdida temporal de conexión | 3111.7 | 4015.7 | 149.9 | 95.2% | 96.3% |
| Reapertura con pendientes | 5325.4 | 4786.7 | 106.4 | 98.0% | 97.8% |
| 100 online | — | — | 322.2 | — | — |
| 100 offline | — | — | 106.3 | — | — |
| 100 sincronización activa | — | — | 73.3 | — | — |

## p95: Registrar → primer carácter nativo aceptado

| Escenario | V0 | V2 | V3 | Mejora vs V0 | Mejora vs V2 |
|---|---:|---:|---:|---:|---:|
| Online normal | 772.4 | 942.2 | 511.5 | 33.8% | 45.7% |
| Offline | 126.8 | 310.0 | 103.1 | 18.7% | 66.7% |
| POST +2000 ms (envío) | 379.2 | 595.8 | 748.8 | -97.5% | -25.7% |
| Red degradada GET +250 ms | 2364.1 | 2051.7 | 796.1 | 66.3% | 61.2% |
| Sincronización con pendientes | 221.5 | 115.8 | 66.5 | 70.0% | 42.6% |
| Reconexión | 198.2 | 327.6 | 188.2 | 5.1% | 42.6% |
| Actualización real catálogo concurrente | 3614.6 | 2975.9 | 930.1 | 74.3% | 68.7% |
| Refresco de registros concurrente | 4325.7 | 3663.6 | 1112.3 | 74.3% | 69.6% |
| Consecutivas | 5526.0 | 4152.5 | 1602.0 | 71.0% | 61.4% |
| ACK anterior tardío +2000 ms | 4562.2 | 2506.3 | 847.9 | 81.4% | 66.2% |
| Pérdida temporal de conexión | 5476.2 | 5957.3 | 917.0 | 83.3% | 84.6% |
| Reapertura con pendientes | 8125.1 | 6664.9 | 131.3 | 98.4% | 98.0% |
| 100 online | — | — | 956.7 | — | — |
| 100 offline | — | — | 127.4 | — | — |
| 100 sincronización activa | — | — | 373.4 | — | — |

## Máximo: Registrar → primer carácter nativo aceptado

| Escenario | V0 | V2 | V3 | Mejora vs V0 | Mejora vs V2 |
|---|---:|---:|---:|---:|---:|
| Online normal | 795.7 | 1023.5 | 1039.6 | -30.7% | -1.6% |
| Offline | 135.7 | 355.1 | 507.2 | -273.8% | -42.8% |
| POST +2000 ms (envío) | 698.9 | 680.7 | 943.3 | -35.0% | -38.6% |
| Red degradada GET +250 ms | 3123.3 | 3378.3 | 812.1 | 74.0% | 76.0% |
| Sincronización con pendientes | 270.6 | 126.3 | 70.4 | 74.0% | 44.2% |
| Reconexión | 907.3 | 5057.1 | 639.1 | 29.6% | 87.4% |
| Actualización real catálogo concurrente | 3997.9 | 3560.4 | 954.0 | 76.1% | 73.2% |
| Refresco de registros concurrente | 4508.3 | 3749.9 | 1146.8 | 74.6% | 69.4% |
| Consecutivas | 5919.2 | 4455.3 | 1725.7 | 70.8% | 61.3% |
| ACK anterior tardío +2000 ms | 4838.2 | 4088.9 | 1264.8 | 73.9% | 69.1% |
| Pérdida temporal de conexión | 6260.7 | 9431.7 | 1419.3 | 77.3% | 85.0% |
| Reapertura con pendientes | 9053.8 | 7555.8 | 252.4 | 97.2% | 96.7% |
| 100 online | — | — | 2126.2 | — | — |
| 100 offline | — | — | 198.1 | — | — |
| 100 sincronización activa | — | — | 631.7 | — | — |

**Recomendación: GO TÉCNICO para solicitar autorización de publicación controlada.** Sin commit, push, merge, despliegue ni cambios productivos. Las metas numéricas son de ingeniería, según el alcance autorizado; su incumplimiento se detalla y no se oculta. Esta recomendación no constituye autorización de despliegue.

## Respuestas operacionales

1. **Espera para el siguiente RUT.** Online normal: mediana 239.4 ms, p95 511.5 ms, máximo 1039.6 ms. Offline: 83.4 / 103.1 / 507.2 ms. En 30 consecutivas: 311.2 / 1602.0 / 1725.7 ms. Son tiempos observados en este equipo y carga sintética, sin reacción/digitación humanas; incluyen el despacho nativo automatizado que se desglosa en el anexo.
2. **Volver a tocar el buscador.** V3 recuperó el foco en las capturas exitosas elegibles medidas, sin click mecánico. Una intervención posterior del operador, otro ámbito/sesión o un diálogo retiran esa autorización. Los controles comprueban que no se robe el foco.
3. **Escribir antes del ACK.** Sí: la liberación depende del COMMIT local, no del ACK. Las series con POST/ACK demorados y offline lo comprueban. El procesamiento local de respuestas puede competir por SQLite; ausencia de dependencia directa no significa ausencia de contención indirecta.
4. **Diferencia online/offline.** Online añade persistencia de respuestas, snapshots, refrescos, presentación y procesamiento de ACK que compiten con el escritor interactivo. En V3 normal, cola SQLite mediana 146,1 ms/p95 401,0 ms, frente a ejecución de captura 10,5/22,3 ms. Offline no tuvo esa cola en la serie medida.
5. **Esperas de más de dos segundos.** En las líneas base se observaron colas de trabajo local y reconstrucciones repetidas del historial. La lectura agrupada y las generaciones independientes reducen ese trabajo; permanece la transacción completa de snapshot. Una captura V3 con latencia tuvo 835,7 ms de cola, coincidiendo con un snapshot de 643,6 ms y trabajo de presentación; su guardado ejecutó unos 14 ms. No se dividió la atomicidad ni se retiraron verificaciones para alcanzar la meta.
6. **Búsquedas de más de 30 segundos.** Se confirmó y corrigió la carrera entre el contador de búsqueda y el de refresco del día, además de separar la publicación de resultados del procesamiento completo del historial. En el nuevo estrés de historial, V2 tuvo 13 incompletas con HTTP de búsqueda 200 y máximo 61 ms; V3, cero. No existe evidencia suficiente para atribuir individualmente las diez incidencias históricas a una única causa; la coincidencia histórica con 401/JSON inválido permanece sin explicación causal concluyente.
7. **Fluidez después de 100.** Véase la tabla siguiente: conserva primeras/últimas diez, todos los atípicos, integridad y continuidad. Completar cien sin interrupciones no implica latencia constante ni cumplimiento automático de la meta.
8. **Caracteres y foco.** Los eventos de teclado son nativos y el primer carácter se comprueba hasta la siguiente captura legítima. Los resultados y controles de foco no se extrapolan a un teclado virtual de un teléfono físico: móvil se probó en Chromium con viewport y touch emulados.
9. **Integridad.** Se contrastaron 1.380 intenciones de rendimiento con SQLite, outbox, versiones y recibos, y se efectuó una lectura cruzada final de PostgreSQL por sus claves. No se detectaron pérdidas, duplicados técnicos por intención ni sobrescrituras silenciosas en esas verificaciones. Esto no resuelve la duplicación operacional preexistente S07, que continúa ALTA y fuera de alcance.
10. **Regresión frente a V2.** No se detectó una regresión funcional o de integridad en las comprobaciones terminadas. Sí hay empeoramientos muestrales en algunas colas de latencia: aparecen con signo negativo en las tablas. No se afirma mejora universal ni se atribuye causalidad exclusiva al parche sin un experimento de ablación.
11. **Metas alcanzadas.** La tabla de metas distingue continuidad/integridad de latencia. Las metas de 150/300/500 ms no se tratan como alcanzadas cuando los resultados las superan.
12. **Preparación de publicación.** GO TÉCNICO para solicitar autorización de publicación controlada. Los límites de rendimiento y medición permanecen explícitos; V2 y el retorno publicado se preservan. El alcance excluye S04–S07 y no cambia Core.

## Series adicionales de cien

| Serie | n | D mediana/p95/p99/máximo ms | Primeras diez mediana/p95 | Últimas diez mediana/p95 | Continua | Pendientes finales |
|---|---:|---:|---:|---:|---|---:|
| online-100 | 100 | 322.2 / 956.7 / 2022.5 / 2126.2 | 323.7 / 1652.7 | 322.2 / 563.1 | sí | 0 |
| offline-100 | 100 | 106.3 / 127.4 / 163.1 / 198.1 | 116.3 / 133.4 | 106.2 / 113.7 | sí | 0 |
| active-100 | 100 | 73.3 / 373.4 / 614.8 / 631.7 | 70.0 / 80.3 | 77.9 / 351.9 | sí | 0 |

## Metas

| Indicador | Meta | V3 observado | Resultado |
|---|---:|---:|---|
| Mediana online normal | ≤150 ms | 239.4 ms | no cumple; +89.4 ms |
| p95 online normal | ≤300 ms | 511.5 ms | no cumple; +211.5 ms |
| p95 30 consecutivas | ≤500 ms | 1602.0 ms | no cumple; +1102.0 ms |
| Mediana por serie V3 | ≤150 ms | 10/15 series | no cumple en normal, catalog, history, consecutive, online-100 |
| Foco automático elegible | 100 % | 660/660 | cumple |
| Fallos de texto | 0 | 0 | cumple |
| Ciclos de búsqueda incompletos | 0 | 0 | cumple |
| Correspondencia PostgreSQL/recibos/versiones | completa | 1.380 claves auditadas | cumple |
| Outbox final por serie | 0 | 0 | cumple |

## Interpretación operacional y causas verificadas

El foco se recupera después del COMMIT, nunca antes. La devolución requiere una activación real de Registrar y se cancela si el operador elige otro control, cambia de ámbito/sesión o abre un diálogo. No se libera ni limpia un borrador cuyo guardado falla. V0 y V2 necesitan reenfoque mecánico; su coste medido excluye la reacción humana, por lo que la espera real de un operador puede ser mayor.

Una búsqueda y el refresco del día compartían un contador de solicitudes: el refresco podía invalidar una respuesta de búsqueda todavía válida. La prueba permanente ejecuta los callbacks reales y falla sobre V2; V3 separa las generaciones. Además, V3 publica una respuesta parcial sin esperar ni preparar el historial completo. El catálogo local solo sirve de adelanto cuando su cobertura, firma y ámbito están acreditados. El adelanto se etiqueta expresamente como pendiente de comprobación; la selección online conserva la validación de Opco. Un error de autorización no habilita Registrar con datos no verificados. Esta guarda adicional tiene prueba negativa antes del arreglo y positiva después, más control Chromium con 403 real.

El historial generaba trabajo cuadrático: resolver cada fila reconstruía snapshots e índices y numerosas consultas competían por el mismo coordinador SQLite. Limitar únicamente la concurrencia no resolvía la reconstrucción. La vista de presentación de V3 lee una vez por lote, reutiliza el resolver y sus guardas en una transacción de solo lectura y no se conserva para escrituras ni ACK. Para 143 filas hay tres exploraciones de prefijos y menos de diez lecturas, en vez de reconstrucciones por fila. Las etiquetas se procesan de cuatro en cuatro y se deja de programar trabajo al retirar la vista. No se abre otra conexión ni se cambia la atomicidad del escritor.

Las diferencias online/offline son indirectas: respuestas, persistencia de catálogo, refrescos, presentación y ACK compiten por SQLite y el hilo principal. No hay una espera obligatoria del ACK antes del siguiente RUT ni se retiene una transacción de captura durante una petición HTTP. El guardado durable y su preparación de snapshot siguen teniendo coste: no se han dividido transacciones para perseguir una meta de latencia.

En el escenario nuevo de historial, V2 tuvo 13 búsquedas incompletas con RUT completo ingresado y sin resultado. Las 77 solicitudes HTTP de búsqueda del bloque terminaron en 200: mediana 31 ms y máximo 61 ms. Esto localiza esa espera en Client, no en una respuesta de red lenta o un bloqueo PostgreSQL prolongado. V3 completó las 30 capturas del mismo escenario sin búsquedas incompletas. Las tasas del escenario de estrés no son una estimación de prevalencia productiva.

Las diez búsquedas históricas incompletas (nueve V0, una V2) no quedan explicadas individualmente por una única causa demostrada. Está confirmada la carrera del contador; una traza histórica coincidió con 401/renovación y un JSON inválido, cuya causalidad exacta permanece sin acreditar. El control actual de renovación no convierte esa correlación histórica en diagnóstico probado. Las mejoras individuales se acreditan con pruebas dirigidas, conteos de lecturas y el foco observado; la comparación global no permite asignar porcentajes causales a cada cambio sin un experimento de ablación.

## Metodología y límites de las mediciones

Chromium, eventos nativos de ratón/teclado mediante CDP, SQLite real en OPFS y PostgreSQL 16 local con datos sintéticos. Una pestaña por perfil. Inicio: `timeStamp` de la activación nativa de Registrar, validado en el mismo reloj que los eventos de persistencia y escritura. El retardo hasta el listener también se conserva. Fin prioritario: recepción del primer carácter real y conservación del texto hasta la siguiente captura legítima. No se asigna `value` ni estado React para producir ese carácter. Las esperas de Playwright observan el resultado, no definen la disponibilidad.

Cada serie mantiene el formulario y sus pendientes; no hay pausas entre capturas para esperar ACK ni auditorías SQL por captura. La auditoría exhaustiva se hace al final. Los perfiles nuevos se usan entre escenarios, no entre capturas de una serie; reapertura y rollback usan exactamente el mismo perfil. Se registran consultas, espera y ejecución del coordinador, etapas de persistencia y UI, tareas largas, huecos entre frames, memoria y métricas CDP. Estas duraciones pueden solaparse: no deben sumarse como porcentajes exclusivos de CPU. La instrumentación común tiene coste; su despacho se registra aparte y no se asigna un porcentaje causal exacto al harness sin una ablación. No se ha medido un teclado físico humano ni el teclado virtual de un teléfono real; la comprobación móvil usa viewport/touch Chromium.

A=Registrar→COMMIT; B=COMMIT→buscador limpio/habilitado; C=Registrar→foco automático; D=Registrar→primer carácter aceptado; E=RUT completo→resultado; F=selección→Registrar habilitado; G=Registrar→ACK; H=ACK→actualización visible; I=Registrar→siguiente Registrar habilitado. I incluye búsqueda y validación automatizadas, excluye reacción y digitación humanas. C no existe en V0/V2. G no corresponde offline; una confirmación tras reconectar no se presenta como latencia online. H queda sin observar cuando la fila está fuera de pantalla o el historial contraído; no se sustituye por cero. Cuantiles con interpolación lineal, sin excluir atípicos. Los ciclos incompletos se cuentan y sus extremos censurados no se inventan. Los percentiles E/F/I con ciclos censurados describen solo los extremos observados, no la distribución completa del tiempo operacional.

Se conservaron ejecuciones descartadas del comparativo: preparación inicial duplicada del instrumento; una serie de latencia solapada accidentalmente con build/pruebas; recuperación de búsqueda V2 que no cambiaba el texto y no disparaba consulta; y preparación integral de todos los AppViews que puso Servicio en verificación y fue rechazada correctamente antes de persistir. Se preservaron sus entregas válidas y se igualaron volúmenes mediante capturas reales, sin borrar ni resetear datos. El escenario definitivo de catálogo cambia una persona sintética no seleccionada y ejecuta el servicio real de preparación del catálogo de personas; comprueba el nuevo valor en SQLite. No invalida artificialmente Servicio.

La primera instrumentación de catálogo omitía revalidación y reutilizaba la revisión de sesión: sus tres series se excluyeron y se repitieron con revalidación explícita y comprobación de la última revisión en SQLite. Una recuperación de línea base también reutilizó por error la última muestra cuando el intento siguiente no había comenzado: el contraste probó seis claves reales y seis recibos, no nueve entregas ni tres pérdidas. Se corrigió la asociación por identidad y se verificaron todas las series aceptadas. El observador dejaba además abierta una muestra incompleta; se corrigió su cierre sin cambiar el producto. Las series posteriores conservan los fallos de búsqueda reales, las recuperaciones y sus segmentos. Al cruzar medianoche se cerró un navegador diagnóstico nuevo antes de cualquier captura y se fijó el día sintético mediante el selector de fecha, sin falsificar relojes. Estas incidencias del instrumento y sus evidencias se conservan aparte.

Las series antiguas segmentadas y sus esperas de ACK no se mezclan con el comparativo continuo actual. El benchmark no sustituye ni amplía los timeouts de las pruebas originales.

## Calidad e integridad

Client completo final: 3.288 aprobadas, cero fallos, 100 opt-in omitidas por defecto. Se ejecutaron aparte las 74 opt-in pertinentes sobre PostgreSQL/SQLite reales: catálogo, preparación, día Attendance, recibos y RECORDS. Son 112 ejecuciones totales en esos cinco archivos, incluyendo 38 pruebas ordinarias repetidas; no son 112 nuevas opt-in. Quedan 26 opt-in de repetición de API Core anterior (6) y consulta REPORT/PANEL (20), cuyos módulos y contratos no cambian en V3. No se repitió una auditoría general de Core sin cambios.

A/B originales: 30 repeticiones aisladas y 130 concurrentes de cada escenario, 320/320 comprobaciones aprobadas, timeout original de 5.000 ms intacto. En concurrencia, máximo A 3.932,9 ms y B 4.016,1 ms. Typecheck, lint, build de producción y diff --check aprobados; lint terminó con 25 advertencias y cero errores. La suite final pasó con carga de navegador accidental, circunstancia registrada; esa serie de rendimiento se excluyó y volvió a medir sin pruebas/build simultáneos.

Pruebas permanentes adicionales: generaciones de búsqueda, guarda de adelanto local, foco, programación de presentación y lote SQLite; también snapshots/alias, aislamiento de propietario/contrato/vista/fecha y no modificación de outbox/comandos congelados. Se actualizaron dependencias de fixtures que extraen callbacks reales, manteniendo sus aserciones. No se deshabilitaron pruebas, subieron timeouts ni debilitaron verificaciones.

Los controles contrastan identificador local/remoto, `clientRequestId`, persona/lote/nota, versión UTC, registro PostgreSQL único, recibo completo, outbox y `PRAGMA integrity_check`. Los RECORDS de carga pasan por la outbox compartida. La carga activa se repone con lotes reales para que cada captura coincida con sincronización; los totales pueden diferir según la duración de cada variante y se registran por serie. El contador de pendientes usado para reponer es una estimación conservadora basada en respuestas completadas; la auditoría final usa las filas reales.

## Progreso de sincronización y límites de carga

El orden compartido permanece RECORDS → STATE_UPDATE; no se alteró la prioridad ni el orden de dependencias. RECORDS toma un lote finito al comenzar su pasada. En los bloques de 30 con pendientes/reconexión, ninguna confirmación STATE_UPDATE llegó antes de la última activación de Registrar en ninguna variante: sus 30 recibos llegaron después, con último ACK V3 a 5.099/5.067 ms del último Registrar. Esto es aplazamiento por el lote de RECORDS, no bloqueo del guardado local ni ausencia de confirmación. En las 100 con sincronización activa se crearon 400 RECORDS de carga y 99 ACK de captura llegaron antes del último Registrar; el último llegó 13.684 ms después. Todas las outbox terminaron vacías, sin bucle de conflictos ni acumulación permanente en estas cargas finitas. No se promete ausencia de inanición con un productor ilimitado: ese experimento no se realizó.

Las cien online conservaron mediana inicial/final prácticamente igual (323,7/322,2 ms); las cien offline, 116,3/106,2 ms. En carga activa, 70,0/77,9 ms y p95 80,3/351,9 ms: existe aumento de cola al final, aunque no interrumpe la serie. El máximo de cien online fue 2.126,2 ms; no se oculta ni se interpreta como latencia uniformemente imperceptible. Heap usado al inicio/final: online 39,0/173,0 MiB, offline 50,8/198,2 MiB, activa 132,7/115,1 MiB. Son muestras de heap sujeto a GC, no prueba de ausencia de fuga ni RSS total. El crecimiento acotado a cien requiere vigilancia en sesiones mucho más largas.

## Estado de los cinco objetivos

| Objetivo | Cierre verificado | Límite residual |
|---|---|---|
| Recuperación automática del foco | 660/660 capturas V3 elegibles, controles de cancelación y diálogo aprobados | Teclado virtual de dispositivo físico no medido |
| Siguiente RUT realmente escribible | Primer carácter nativo conservado; se habilita después del COMMIT sin depender del ACK | Normal mediana 239,4 ms y p95 511,5 ms superan metas 150/300 |
| Contención de sincronización/historial | Lecturas agrupadas y alcance aislado; mejoras comparativas y outbox drenada | Snapshots atómicos y cola compartida siguen produciendo colas |
| Búsqueda bloqueada | Carrera reproducible corregida; 0 ciclos incompletos V3 en 660 capturas | Causalidad individual de diez incidencias históricas no acreditada |
| Capturas continuas | 100 online, 100 offline, 100 activas sin reiniciar ni perder datos | p95 30 consecutivas 1.602 ms supera meta 500; colas y recursos visibles |

## Alcance y archivos

Siete archivos de ejecución: `src/lib/local-db.ts`, `src/lib/state-update-v10-storage.ts`, `src/renderers/workflows/attendance/AttendanceWorkflow.tsx`, `attendance-record-list.tsx`, `attendance-record-presentation.ts`, `attendance-presentation-work.ts` y `use-capture-search-focus.ts` en el mismo directorio Attendance. Incluyen el escritor R1 heredado de V2 y los cambios V3 descritos. El manifiesto de congelamiento enumera además pruebas, fixtures, instrumentos y documentación.

Core, API, sincronizador, esquema SQLite, formato de outbox, recibos y claves idempotentes no cambian. No se incorpora S07 ni S04–S06 como iniciativas independientes. Se mantienen una sola conexión y el coordinador compartido. S07 sigue pendiente de su etapa separada. Documentación actualizada: este informe, tablas A–I, JSON de validación, STATUS y STATE_UPDATE.

## Rollback operacional

Mantener Core protegido `4fa0fa578e2844e2988a4ea471d9891991e5279e`, con S01/S02. El retorno operativo inmediato es el deployment del Client publicado `6de201a6e0ccb5d31c82eb2d25561be573e88531`, usando el mismo almacenamiento y ámbito de sesión. V2 se conserva como código validado; todavía no es un deployment productivo y necesitaría un build autorizado propio. No limpiar los datos del sitio ni resetear OPFS, SQLite u outbox; no regenerar claves ni restaurar PostgreSQL. El cambio de bundle/service worker sigue el flujo PWA comprobado y conserva el almacenamiento durable. Coordinar una pestaña por perfil y esperar el cambio de bundle mediante el flujo PWA. Si hay una respuesta perdida, conservar el comando congelado y recuperar con su misma identidad; una ambigüedad/conflicto se resuelve explícitamente. Restaurar V3 utiliza los mismos datos, sin migración inversa. La versión de Core anterior vulnerable no es la estrategia de retorno.

Los hashes de V2 y el respaldo de fuentes se preservan; V3 no tiene un nuevo SHA Git porque no se autorizó commit. Su identidad final se expresa mediante SHA-256 del manifiesto de contenido más el SHA base. Publicar requerirá autorización independiente; esta entrega no altera producción.


## Evidencia y congelamiento

Las métricas A–I completas, p99, tamaños muestrales, censuras, recursos y etapas están en [el anexo](CONTINUOUS_CAPTURE_R1_V3_METRICAS_20261220.md) y [el JSON](validation/CONTINUOUS_CAPTURE_R1_V3_20261220.json). H no tiene un evento visible correlacionable en el flujo continuo con el registro fuera de pantalla o contraído: se conserva como no observado, sin reemplazarlo por cero. El contrato sintético usa MULTIPLE; WITH_WARNING tiene controles funcionales separados, sin incluir tiempo humano de confirmación en estas latencias.

Fuentes y scripts de reproducción se preservan en `/home/dannysilver/.codex/backups/opco-r1-v3-20261220-final`, con SHA-256 del manifiesto y tar determinista. Los hashes finales se entregan fuera del árbol para evitar un ciclo de autohash. El respaldo contiene fuentes y agregados revisados; excluye credenciales, bases, perfiles, logs, dist y dependencias. La evidencia cruda sintética y las incidencias del instrumento permanecen privadas en `/tmp/opco-continuous-v3-20261220`; no se incorporan al producto.

Base Client `6de201a6e0ccb5d31c82eb2d25561be573e88531`; Core protegido `4fa0fa578e2844e2988a4ea471d9891991e5279e`. El manifiesto de doce archivos V2 se verifica nuevamente al cerrar. Los apartados históricos de STATUS conservan decisiones anteriores y no sustituyen este informe.
