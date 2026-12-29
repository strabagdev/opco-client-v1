# Corrección local-first Attendance — 28-12-2026

Candidato local en `fix/attendance-local-first-20261228`, sin commit/push/despliegue. Base Client main `b633d7deb6fbbd88d25e21973d1f588050d24874` (código productivo `9157839fd0a42b7510290373df36c8a43d2165d5`, versión2026.12.27.1); Core main `8c18787869fd70c9c2a76730363453fff9654435` (código productivo `b94ff9ea433cee4fdf50c94904314f1e50fd994e`). Railway consultado en lectura: mismos deployments SUCCESS, sin publicaciones duplicadas ni modificación productiva.

## Alcance

Se elimina el GET obligatorio de búsqueda/selección/comprobación normal cuando existe contenido local preparado y compatible. Se liberan controles antes de resumen/historial secundarios; 401/403 y errores reales de SQLite conservan protección. Se usa la misma caché/outbox y el commit durable precede foco y siguiente entrada. Se distinguen copia local y conteo central no acreditado, sin cambiar política de repetición. La advertencia conservadora puede pedir confirmación online cuando sólo existe información local.

El motor compartido acota materialización por sujeto e IDs relacionados y resuelve frescura antes de filtrar el día; conserva el fallback de más de200IDs y las reglas de overlays/recibos/conflictos. La cola puede adelantar lecturas de caché revisadas sin atravesar barreras ni interrumpir transacciones; equidad de tres adelantamientos. La preparación reusa pruebas vigentes después de revalidar sesión/asignaciones en vez de invalidar todas las experiencias por cada pase sin pendientes. Core/API, formatos, SQLite/OPFS, FACT/STATE y claves permanecen intactos.

## Evidencia y método

RED preservado: guardado preparado todavía hacía GET; lecturas revisadas bloqueaban prioridad; lectura de persona materializaba151 snapshots frente a su contenido; filtro acotado inicial podía revivir un snapshot antiguo frente a un recibo más reciente de otro sujeto. GREEN dirigido posterior conserva esas expectativas y las guardas anteriores.

La primera ejecución amplia registró3341 aprobadas,17 fallos,110 omitidas (100 opt-in y10 bloqueadas por EPERM en beforeAll) y un error secundario: fixtures AST sin las dependencias nuevas, expectativas de terminología antigua y dos restricciones ambientales EPERM (socket loopback y spawnSync Python). Se conservaron los resultados y se revalidaron sólo los archivos afectados, con permisos locales adecuados; no se aumentaron timeouts ni se eliminaron comprobaciones. No se presenta esa ejecución amplia inicial como suite completa verde.

Comparación reutiliza banco/instrumentos existentes:500 personas,150 registros históricos totales,5/día durante30días, esquemas/perfiles independientes por variante/escenario, Chromium, SQLite/OPFS y PostgreSQL locales reales. Variantes secuenciales; ningún build/suite durante las muestras. Un intento inicial se interrumpió antes de medir (0 capturas;150 filas remotas intactas) para terminar los builds; se conserva aparte. La política del fixture es MULTIPLE_WITH_WARNING/STATE/append en ambos lados, con advertencias confirmadas explícitamente por el driver; no se incluyen tiempos humanos.

Los eventos de puntero/teclado se envían por CDP; MutationObserver y eventos input acreditan primer carácter real y su conservación, sin usar el autoesperado de Playwright como marca final. Se conserva cada muestra y los valores desfavorables. Métricas separadas: selección→Registrar habilitado, Registrar→commit durable, Registrar→primer carácter y envío/ACK/recibo de sincronización. Offline no tiene ACK durante desconexión. Precarga activa debe terminar además de permitir capturas. Estrés de historial añade450 registros a los150 iniciales, declarado por separado.

## Carrera de snapshot/recibo encontrada durante la validación

El control LBO offline y el candidato previo a la barrera registraron diez operaciones y recibos propios, cero outbox pendiente y todas las filas durables. Sin embargo, una consulta lógica devolvía14 registros del día frente a15 centrales: un snapshot completo iniciado antes de un ACK se aplicó después y retiró una proyección nueva. Se conservaron las muestras, bancos, perfiles y artefacto previo; no se contabiliza como aprobado ese control de caché.

La corrección reutiliza el escritor y verificador compartidos: barrera de lectura en memoria por contrato/experiencia/día, ligada privadamente al DTO real por WeakMap y propagada a la respuesta paginada. Captura y recibo la invalidan dentro de su transacción. El snapshot la revalida al ejecutar su propia transacción y, si fue superada, no aplica ni reconcilia datos ni certifica frescura. Los demás días siguen progresando y un snapshot fresco mantiene la limpieza autorizada. Sin propiedades nuevas en JSON, migraciones, formatos persistidos, protocolo o claves. RED/GREEN de esta carrera y180 pruebas dirigidas aprobadas antes del nuevo banco.

Los escenarios candidatos se ejecutan sobre esquemas/perfiles nuevos equivalentes con sufijo `_fence`; los bancos fallidos permanecen intactos. Los controles LBO válidos ya completados se reutilizan; las discrepancias de caché del control se mantienen como fallidas con integridad durable diferenciada de presentación.

## Resultados finales del banco

Cada celda: mediana / p95 / máximo en ms;10 muestras por variante/escenario. p95 es el máximo por el tamaño de muestra; no permite estimar colas de producción. No se usan los resultados del candidato anterior a la barrera como candidato final.

| Escenario | Variante | Selección → Registrar | Registrar → commit durable | Registrar → siguiente carácter | Registrar → ACK |
|---|---|---:|---:|---:|---:|
| Online normal | LBO1.0 | 585.5 / 794.5 / 794.5 | 463.8 / 1409.5 / 1409.5 | 493.9 / 1446.7 / 1446.7 | 1110.4 / 2454.1 / 2454.1 |
| Online normal | Candidato | 238.0 / 592.8 / 592.8 | 232.8 / 1265.9 / 1265.9 | 260.6 / 1294.5 / 1294.5 | 824.3 / 2357.0 / 2357.0 |
| Offline | LBO1.0 | 28.8 / 42.6 / 42.6 | 111.1 / 143.8 / 143.8 | 129.4 / 171.8 / 171.8 | No corresponde |
| Offline | Candidato | 24.3 / 25.8 / 25.8 | 94.4 / 119.0 / 119.0 | 111.7 / 139.4 / 139.4 | No corresponde |
| Consecutivas | LBO1.0 | 523.7 / 904.9 / 904.9 | 496.6 / 2055.6 / 2055.6 | 526.1 / 2090.9 / 2090.9 | 1085.8 / 2820.6 / 2820.6 |
| Consecutivas | Candidato | 96.3 / 1682.7 / 1682.7 | 182.4 / 942.9 / 942.9 | 208.7 / 978.9 / 978.9 | 619.2 / 1861.1 / 1861.1 |
| 20 pendientes + sync | LBO1.0 | 468.8 / 754.4 / 754.4 | 375.8 / 770.8 / 770.8 | 404.4 / 802.9 / 802.9 | 4337.7 / 11878.0 / 11878.0 |
| 20 pendientes + sync | Candidato | 439.1 / 1962.2 / 1962.2 | 533.7 / 1761.6 / 1761.6 | 582.8 / 1850.7 / 1850.7 | 4012.5 / 12931.4 / 12931.4 |
| Reconexión +20 pendientes | LBO1.0 | 476.3 / 1315.5 / 1315.5 | 596.6 / 828.6 / 828.6 | 627.0 / 879.3 / 879.3 | 7122.2 / 15054.8 / 15054.8 |
| Reconexión +20 pendientes | Candidato | 282.7 / 1233.8 / 1233.8 | 400.9 / 687.3 / 687.3 | 440.8 / 722.7 / 722.7 | 3650.6 / 9113.0 / 9113.0 |
| Preparación activa | LBO1.0 | 567.9 / 1583.1 / 1583.1 | 831.4 / 1187.1 / 1187.1 | 881.6 / 1216.8 / 1216.8 | 1790.0 / 3328.6 / 3328.6 |
| Preparación activa | Candidato | 228.8 / 731.9 / 731.9 | 280.1 / 1015.6 / 1015.6 | 308.7 / 1050.0 / 1050.0 | 870.0 / 3041.0 / 3041.0 |
| Core +2000ms | LBO1.0 | 2790.1 / 3105.9 / 3105.9 | 2173.7 / 2507.7 / 2507.7 | 2200.7 / 2532.9 / 2532.9 | 7197.0 / 8252.3 / 8252.3 |
| Core +2000ms | Candidato | 24.8 / 42.9 / 42.9 | 93.8 / 521.2 / 521.2 | 112.2 / 538.2 / 538.2 | 12732.4 / 18098.7 / 18098.7 |
| Historial600 | LBO1.0 | 3230.5 / 4542.4 / 4542.4 | 3050.8 / 8463.1 / 8463.1 | 3132.3 / 8586.7 / 8586.7 | 8955.3 / 14087.8 / 14087.8 |
| Historial600 | Candidato | 5027.6 / 6678.0 / 6678.0 | 1538.1 / 2165.1 / 2165.1 | 1657.8 / 2285.7 / 2285.7 | 2954.3 / 4328.8 / 4328.8 |

## Decisión y límites

**NO-GO técnico del candidato actual para publicación.** Con historial600, selección→Registrar empeora de3230.5 a5027.6ms de mediana (+55.6%);9 de10 muestras del candidato superan el máximo LBO de4542.4ms. Con20 pendientes activos, Registrar→siguiente carácter empeora de404.4 a582.8ms; el máximo pasa de802.9 a1850.7ms. No se afirma causalidad de un componente sin instrumentación específica de ese intervalo. Las trazas del coordinador durante el guardado no descomponen toda la selección posterior. No se inicia una optimización adicional en este cierre.

Mejoran interacción normal, offline, consecutivas, reconexión, preparación y red degradada. El escenario degradado acumula más ACK pendientes porque las capturas locales progresan rápidamente; no se interpreta como una medición aislada de latencia de cada POST. La espera central sigue siendo independiente. Las advertencias fueron confirmadas explícitamente, sin inventar conteos centrales ni cambiar MULTIPLE_WITH_WARNING/STATE/append.

Todos los80 registros medidos del candidato conservaron commit previo al primer carácter, foco automático y texto posterior; recibos únicos, versiones remotas iguales, outbox final0 y caché lógica igual a PostgreSQL. El control LBO offline conserva su fallo de proyección, sin pérdida de las filas durables ni los recibos. Los escenarios con20 pendientes iniciales verificaron también el vaciado total; no se contabilizan esas operaciones no medidas como muestras de rendimiento.

Sin errores de página en los16 escenarios. Máximo de heap JS observado al cierre: LBO225.6MiB, candidato177.3MiB; son instantáneas CDP, no pico de RSS ni garantía de menor consumo total. El hardware es local y las diez muestras no acreditan rendimiento de todos los dispositivos en mina. El candidato tiene un registro diagnóstico adicional de preparación que LBO no incluye: la instrumentación de los cuatro indicadores y los probes CDP es común; no se sustrae ese coste ni se declara equivalencia absoluta de toda instrumentación.

Core permanece intacto. No se añadieron APIs, migraciones, formatos SQLite/OPFS, claves idempotentes ni configuración. La consulta completa del día en Core sigue existiendo para consumidores anteriores/no preparados; ya no pertenece al camino normal preparado de esta UI.

## Continuidad e integridad adicionales

Chromium y OPFS reales, dos perfiles independientes, misma persona sintética: dos intenciones y dos filas centrales distintas con advertencia explícita, dos recibos y outbox final0. A perdió respuesta después del commit; B progresó independientemente; A reintentó automáticamente con la misma clave y quedó un solo recibo/registro por operación. No se utiliza ese control de respuesta perdida como muestra de rendimiento.

Client nuevo + Core anterior `820f2b1` completó una captura offline/reconexión con recibo y cero pendientes. Con otro pendiente durable se cerró el perfil, se sirvió el bundle LBO anterior, se reabrió el mismo OPFS y se verificaron clave/localId originales antes de habilitar Core. El Client anterior completó automáticamente el pendiente con un solo recibo. El Core vigente y el Client LBO ya participan en todo el banco comparativo. No se afirma que binarios anteriores incorporen la nueva barrera de lectura: el rollback conserva formatos/intenciones pero recupera el comportamiento antiguo de caché; no borrar almacenamiento ni restaurar PostgreSQL.

El control antiguo de respuesta perdida y compatibilidad es funcional, sin inventar una matriz exhaustiva adicional. No hay cambios de Core ni protocolos. No se modificaron FACT/STATE, políticas, permisos ni configuración productiva.

## Calidad y conservación

RED/GREEN dirigido y180 pruebas finales de la barrera aprobadas; typecheck aprobado, lint0 errores/25 advertencias anteriores, build productivo aprobado y diff-check aprobado. Suite Client final:3374 aprobadas,0 fallos,100 opt-in omitidas en2 archivos;277 archivos aprobados,281.16s. Se ejecutó una vez después de la última corrección compartida, sin concurrencia con las mediciones. No se declara cobertura de los100 opt-in omitidos ni una suite Core nueva (Core intacto).

Candidato sin commit en `.worktrees/attendance-local-first-20261228`; documentación actualizada en este archivo, `docs/STATUS.md` y `docs/STATE_UPDATE.md`. Evidencias individuales del banco, intentos fallidos y scripts fuera del repositorio; no incorporar credenciales, perfiles OPFS, PostgreSQL ni dist a Git. Core, los dos main y producción no se modifican. No se autoriza publicación con este resultado.




Evidencia final y manifiesto reproducible: `~/.local/share/opco/evidence/opco-attendance-local-first-20261228-final/`. La carpeta conserva el diff, los archivos nuevos, hashes y muestras. Laboratorio original preservado en `/tmp/opco-localfirst-lab-20261228` con procesos cerrados; sus perfiles son sintéticos y no deben publicarse.
