# Trabajo secundario de snapshots — cierre dirigido 28-12-2026

Inicio00:21:45UTC del29/12 (21:21:45Chile28/12); límite00:51:45UTC. Sin publicación, Core/configuración productiva intactos. Client main/origin `b633d7deb6fbbd88d25e21973d1f588050d24874`,0/0 tras fetch. Se mantienen ambos candidatos anteriores: original en `opco-attendance-local-first-20261228-final` y parcial de lectura transaccional en `opco-attendance-local-first-regressions-20261228-final`, bajo `~/.local/share/opco/evidence/`. Se verificaron los43 hashes y27 archivos del segundo antes de cambiarlo. Artefactos diagnósticos separados: `apps/original` conserva el primero, `apps/preserved` el segundo, `apps/new` este ajuste. LBO es9157839/Coreb94ff9e.

## Causa acreditada y cambio

Las trazas anteriores situaban la espera de captura con historial600 delante del guardado:1186.8ms de cola frente a20.3ms de ejecución. Los snapshots secundarios ocupaban1601.5ms medios de cada ventana de captura. No se cambió la prioridad ni se interrumpió una transacción activa.

Dos pruebas RED localizaron trabajo redundante dentro de ese snapshot:

1. La ventana de pruebas transaccionales sólo precargaba claves exactas/ausencias/marcadores para hasta200 IDs. Con455 entregas visibles, el camino grande repetía consultas e inserciones `ON CONFLICT DO NOTHING` de marcadores por evento. La misma lectura completa de envelopes compatibles se conserva, agregando los marcadores exactos en un único SELECT con `json_each(?)`; no se introduce un límite de variables SQLite ni se cambia el formato. Las pruebas se consumen una sola vez y sólo en el mismo handle/ámbito/transacción. Ausencia o dato desconocido conserva la escritura durable original. No se omiten proyecciones, autoridades, timestamps ni reconciliación necesarios.

2. Tres búsquedas lineales por ID volvían a decodificar el conjunto anterior por cada evento. RED midió318045 decodificaciones para455 eventos. Un Map temporal conserva el primer envelope del lector, que ya resuelve uno por ID remoto, y reutiliza ese resultado inmutable sólo dentro de la transacción. GREEN exige menos de9100 decodificaciones y conserva los455 registros. No se agrupa por persona/fecha ni se confunde una intención con un reintento.

Se consolida el trabajo redundante de los refrescos, manteniendo sus disparadores y transacciones atómicas. No hay otros cambios funcionales: se conserva la lectura interactiva previa, equidad de tres adelantamientos, barreras, progreso de fondo, permisos, integridad, idempotencia y MULTIPLE_WITH_WARNING/STATE/append. No se añaden protocolos, formatos persistidos, migraciones, colas, timers ni Workers.

## Banco y medición

Normal,20 pendientes iniciales e historial600; tres variantes secuenciales LBO/preservado/nuevo,10 capturas por serie (90 completadas).500 personas,150 registros/30 días/5 diarios; estrés añade450 hasta600 con455 en el día visible28/12. Se comprueban fecha del formulario y volumen. Misma instrumentación DOM/CDP y coordinador, calentamiento, OPFS y PostgreSQL reales, perfiles/esquemas nuevos por serie, sin pruebas/builds durante medición. Se reutiliza el CPU diagnóstico anterior; no se repite perfilado CPU. Los tres lados del banco actual usan el mismo instrumento, sin afirmar igualdad de sus números absolutos con las pasadas perfiladas anteriores.

Cada muestra guarda el instante de selección de su persona y el primer carácter real del siguiente RUT. El ciclo completo se calcula individualmente; no es suma de medianas ni empareja la selección de otra captura. Incluye la automatización idéntica de observación/confirmación del formulario, sin espera humana, búsqueda o digitación del siguiente trabajador. No se espera el ACK anterior. Se mantienen las muestras desfavorables.

La verificación espera vaciado automático de outbox sin lanzar `sync` diagnóstico. Contrasta filas, IDs, versiones, recibos, caché lógica y PostgreSQL; PRAGMA integrity_check, foco y conservación del primer carácter. Se verifican además los conteos totales exactos de hechos/recibos de cada banco. Las transacciones de snapshot deben completar durante la actividad y los pendientes progresar; no se mejora el resultado desactivando el trabajo de fondo.

## Resultados

Todas las cifras son mediana / p95 / máximo, en ms;10 muestras por variante/escenario. p95 por rango más próximo coincide con máximo; no es una estimación robusta de la cola de producción. Los90 ciclos individuales quedan en `secondary-samples.csv`, además del JSON íntegro.

| Carga | Variante | Ciclo selección → primer carácter siguiente | Registrar → durable | Registrar → primer carácter siguiente | Cola del guardado | Registrar → ACK |
|---|---|---:|---:|---:|---:|---:|
| Normal | LBO | 2258.0 / 4622.2 / 4622.2 | 1141.9 / 2871.2 / 2871.2 | 1186.7 / 2921.0 / 2921.0 | 197.2 / 467.7 / 467.7 | 2484.2 / 5611.3 / 5611.3 |
| Normal | Preservado C1 | 463.2 / 1429.2 / 1429.2 | 199.2 / 1013.3 / 1013.3 | 245.1 / 1062.3 / 1062.3 | 24.2 / 197.0 / 197.0 | 734.5 / 2712.8 / 2712.8 |
| Normal | Nuevo C2 | 430.9 / 717.1 / 717.1 | 197.6 / 456.4 / 456.4 | 220.2 / 489.7 / 489.7 | 40.3 / 205.5 / 205.5 | 804.9 / 2835.6 / 2835.6 |
| 20 pendientes iniciales | LBO | 1124.6 / 1368.7 / 1368.7 | 418.7 / 974.5 / 974.5 | 445.6 / 1000.9 / 1000.9 | 33.8 / 141.7 / 141.7 | 4714.8 / 10750.1 / 10750.1 |
| 20 pendientes iniciales | Preservado C1 | 399.3 / 1436.2 / 1436.2 | 165.2 / 461.4 / 461.4 | 190.7 / 494.5 / 494.5 | 24.4 / 116.1 / 116.1 | 5732.9 / 10548.9 / 10548.9 |
| 20 pendientes iniciales | Nuevo C2 | 357.6 / 841.5 / 841.5 | 169.3 / 621.7 / 621.7 | 193.8 / 640.6 / 640.6 | 42.2 / 504.3 / 504.3 | 4973.0 / 10606.1 / 10606.1 |
| Historial600 | LBO | 4916.5 / 7844.4 / 7844.4 | 2363.5 / 4937.3 / 4937.3 | 2399.2 / 5058.9 / 5058.9 | 227.3 / 753.3 / 753.3 | 7301.7 / 9269.1 / 9269.1 |
| Historial600 | Preservado C1 | 3690.0 / 4854.6 / 4854.6 | 2709.2 / 3582.2 / 3582.2 | 2820.9 / 3693.0 / 3693.0 | 576.9 / 1745.7 / 1745.7 | 5417.6 / 6868.3 / 6868.3 |
| Historial600 | Nuevo C2 | 2734.3 / 3088.0 / 3088.0 | 1714.0 / 1946.2 / 1946.2 | 1855.2 / 2058.7 / 2058.7 | 578.3 / 715.4 / 715.4 | 4231.0 / 5293.9 / 5293.9 |

## Interpretación y decisión

**GO técnico del ajuste acotado.** En historial600 mejoran simultáneamente la captura y el ciclo real: Registrar→carácter2820.9→1855.2ms de mediana, máximo3693.0→2058.7ms; ciclo3690.0→2734.3ms, máximo4854.6→3088.0ms. La cola mediana del guardado no desaparece (576.9→578.3ms), pero su máximo baja1745.7→715.4ms. No se presenta una reducción ficticia de cola mediana: se redujo el trabajo secundario, el extremo de espera y la duración global.

Las transacciones de snapshot que intersectan la ventana de historial siguen progresando (189 en C1,192 en C2; incluyen distintos días y respuestas invalidadas, no sólo snapshots completos del día actual). Su máximo de ejecución coordinada baja1871.2→730.7ms; ocupación media de snapshot por captura1334.6→421.4ms. Es tiempo de pared del coordinador, no CPU puro de SQLite. No se desactivó ni postergó indefinidamente el trabajo de fondo.

Control normal: ciclo463.2→430.9ms y máximo1429.2→717.1ms, captura245.1→220.2ms. Con20 pendientes: ciclo399.3→357.6ms y máximo1436.2→841.5ms; captura prácticamente estable190.7→193.8ms. Se conserva un resultado desfavorable: máximo de captura con pendientes494.5→640.6ms y una de10 muestras nueva supera500ms (ninguna en C1). No se elimina ese valor ni se declara monotonía de todos los componentes. El máximo del ciclo completo sí mejora y no se observa desplazamiento neto en las tres cargas.

La selección mediana de historial sube371.2→427.8ms, aunque su máximo baja879.0→822.2ms. El guardado ejecuta17.6→38.4ms de mediana en este banco, todavía muy por debajo de la espera total; su máximo baja108.5→97.1ms. No se afirma que cada fase disminuya: los ciclos individuales medidos acreditan una reducción global, respaldada por la reducción real de consultas/decodificaciones.

Riesgo residual: el estrés600 aún produce una espera perceptible tras Registrar (mediana1855.2ms; máximo2058.7ms). Se corrige la regresión de desplazamiento, no toda la latencia del motor. Este laboratorio local/Chromium y sus10 muestras no garantizan esas cifras en todos los equipos ni redes de mina. No se amplía el frente para eliminar esa limitación dentro de esta intervención.

## Integridad y calidad

90/90 capturas con commit durable antes del primer carácter, foco y texto conservados. Outbox final0 mediante progreso automático en las9 series, sin sync diagnóstico final. Identidades, versiones, recibos y caché lógica coinciden con PostgreSQL; integridad SQLite aprobada y ningún error de página. Conteos totales:160 hechos/10 recibos por banco normal;180/30 por banco con pendientes;610/10 por banco de historial. Sin pérdidas, duplicados técnicos ni sobrescrituras.

79 pruebas dirigidas aprobadas, incluidos los dos RED/GREEN nuevos. Typecheck, lint0 errores/25 advertencias anteriores y build de producción aprobados. Cobertura final compuesta3378 casos únicos aprobados y100 opt-in omitidos. La corrida ampliada registró3377 aprobados/1 fallo: la expectativa `window.values.size===0` para más de200 IDs, que impone el comportamiento sustituido. Se conserva ese log. Se actualizó sólo esa expectativa, manteniendo igualdad con el lector completo y presupuesto de parámetros; se añadieron comprobaciones de pruebas exactas, ausencia de pruebas para IDs no solicitados y escritura durable de un marcador ausente. Archivo afectado reejecutado23/23. No se presenta la corrida original como `npm test` verde ni se debilitan comprobaciones de integridad. Typecheck final y lint de ese archivo aprobados; no se repiten los276 archivos inalterados. Diff-check aprobado. Laboratorio y PostgreSQL sintético cerrados.

No cambian permisos, validaciones de negocio, idempotencia, outbox, recibos, políticas, formatos o protocolo. Las garantías de compatibilidad/rollback previas aplican a esos contratos inalterados; no se repite su matriz ni pruebas ajenas. No se mantienen como mediciones de C2 otros escenarios anteriores no medidos aquí.

Se preservan C0 y C1; C2 es el mejor candidato de este banco por ciclo completo y espera de captura en historial. Documentación actualizada: este informe, `docs/STATE_UPDATE.md` y `docs/STATUS.md`. Evidencias y manifiesto final: `~/.local/share/opco/evidence/opco-attendance-local-first-secondary-20261228-final/`. Sin commit/push/merge/despliegue ni cambios de producción.
