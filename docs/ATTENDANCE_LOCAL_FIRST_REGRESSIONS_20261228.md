# Cierre dirigido de dos regresiones local-first — 28-12-2026

Inicio verificable22:53:47UTC; límite absoluto23:23:47UTC. Sin publicación ni cambios de Core/producción. Base Client main/origin `b633d7deb6fbbd88d25e21973d1f588050d24874`, divergencia0/0 tras fetch. Se conserva el candidato anterior con48 hashes verificados en `~/.local/share/opco/evidence/opco-attendance-local-first-20261228-final/`; su artefacto diagnóstico se sirve como `preserved`, separado del corregido `new`. LBO conserva el artefacto Client9157839/Coreb94ff9e.

## Cambio mínimo

Sólo cambia la coordinación de la lectura compartida `getAttendanceDailyRecords`: definición y lector acotado existente en una transacción de lectura, con el handle recibido; prioridad interactiva sujeta al mismo límite de tres adelantamientos. No hay resultados reutilizados entre transacciones, barreras atravesadas, interrupciones de transacciones activas, parámetros persistidos o cambios de negocio. Se reutiliza `getAppViewDefinition` con handle opcional para no volver a encolar una lectura dentro de la transacción. No se modifica UI, motor de sync, escrituras/outbox, claves, recibos, FACT/STATE o protocolo.

Las dos pruebas RED se conservaron: prioridad exigida y lectura atómica por persona. GREEN posterior77 pruebas en4 archivos reales de SQLite/cola/presentación/idle. Typecheck aprobado; lint0 errores/25 advertencias anteriores; build de producción y build diagnóstico aprobados. El resto de la evidencia anterior se reutiliza sólo donde el código no cambia; los componentes compartidos justifican una suite final ampliada.

## Banco y límites

Tres variantes secuenciales,10 capturas por escenario/variante (60 en total),500 personas,150 hechos históricos/30 días/5 diarios. `sync` empieza con20 operaciones pendientes adicionales y POST+250ms, que progresan automáticamente; no se mantienen artificialmente20 operaciones constantes. `history` añade450 hechos hasta600, de los cuales455 pertenecen al día visible28/12. Se exige igualdad de fecha UI/fixture y volumen del día antes de medir. Sin tests/builds durante capturas; mismo proxy, OPFS y PostgreSQL, política MULTIPLE_WITH_WARNING/STATE/append, driver y perfiles nuevos independientes. Advertencias confirmadas explícitamente; primer carácter real por CDP y conservación de texto/foco/commit durable.

Se preserva una pasada inicial inválida: el fixture recuperado omitió fijar28/12 y usó21/12. Aunque sus comprobaciones durables pasaron, no se usa como comparación de estas regresiones: el formulario consultaba otro día y el historial no representaba la misma carga visible. Se crearon otros esquemas/perfiles, sin borrar ni sobrescribir los anteriores y sin reiniciar el presupuesto.

Se añaden trazas sólo diagnósticas: cada trabajo del coordinador aporta encolado/inicio/fin; cada lector de persona/resumen/historial tiene inicio/fin; observadores DOM cronometrados y CPU Chromium muestreado cada1000µs. Esa observación es común a las tres variantes finales. El perfil CPU permite distinguir trabajo JS de almacenamiento, reconstrucción/presentación, interfaz y harness; es una estimación de muestreo, no un reloj de CPU por consulta SQLite. No se confunde tiempo de pared de un await con CPU puro ni se suman ventanas solapadas. Las medianas de componentes tampoco tienen por qué sumar la mediana total.

## Resultados finales

Cada celda es mediana / p95 / máximo en milisegundos.10 muestras por celda; p95 por rango más próximo coincide con máximo. No acredita colas extremas de producción.

| Carga | Variante | Selección → Registrar | Registrar → durable | Registrar → siguiente carácter | Registrar → ACK |
|---|---|---:|---:|---:|---:|
| 20 pendientes iniciales | LBO | 405.6 / 906.7 / 906.7 | 450.9 / 1071.3 / 1071.3 | 481.2 / 1104.9 / 1104.9 | 4429.3 / 12519.5 / 12519.5 |
| 20 pendientes iniciales | Preservado | 282.0 / 768.4 / 768.4 | 549.3 / 2425.7 / 2425.7 | 581.7 / 2459.8 / 2459.8 | 4175.8 / 11743.1 / 11743.1 |
| 20 pendientes iniciales | Corregido | 49.6 / 196.3 / 196.3 | 247.6 / 902.0 / 902.0 | 272.2 / 922.4 / 922.4 | 4788.3 / 10585.6 / 10585.6 |
| Historial600 | LBO | 2082.6 / 2904.6 / 2904.6 | 2885.6 / 5045.8 / 5045.8 | 2918.7 / 5074.6 / 5074.6 | 6589.6 / 8676.0 / 8676.0 |
| Historial600 | Preservado | 4349.4 / 5217.9 / 5217.9 | 1879.8 / 4968.9 / 4968.9 | 1991.2 / 5072.3 / 5072.3 | 3451.9 / 7087.7 / 7087.7 |
| Historial600 | Corregido | 378.4 / 1572.5 / 1572.5 | 2565.2 / 4378.0 / 4378.0 | 2702.5 / 4412.0 / 4412.0 | 5820.0 / 8392.0 / 8392.0 |

## Causa y descomposición

Las trazas confirman la fragmentación de la lectura interactiva en varias entradas de la cola. La transacción durable del preservado era pequeña: con pendientes,12.1ms de mediana; con historial,15.4ms. El retraso no estaba en el commit en sí. No se atribuye la misma carga a ambos casos:

- **20 pendientes:** el lector por persona ocupaba406.3ms de mediana durante la captura; coexisten ACK/snapshots, metadata y presentación. Ocupación media por captura: snapshots225.9ms, metadata113.3ms y presentación de sujetos101.8ms. La UI/React consumió181.1ms de CPU muestreado de mediana (incluye handlers, no exclusivamente render); lector/codec26.2ms, reconstrucción de presentación0.6ms, harness8.7ms. El guardado esperaba49.8ms de mediana y ejecutaba12.1ms. La intervención reduce los viajes por la cola; el lector corregido espera39.7ms y ejecuta5.2ms por captura de mediana. El guardado corregido espera32.3ms y ejecuta8.8ms.

- **Historial600:** selección espera la lectura por persona4346.9ms de mediana. En esa ventana el coordinador está ocupado4237.3ms (unión de intervalos); la reconstrucción/lectura de otras proyecciones continúa en segundo plano. Ocupación media de snapshots por selección2164.8ms, metadata288.3ms, presentación285.8ms. CPU muestreado: lector/codec1054.1ms, reconstrucción de presentación44.5ms, UI/React849.4ms, harness62.5ms; idle1495.5ms. La transacción de lectura corregida espera214.4ms y ejecuta33.6ms de mediana por selección; UI/React200.0ms y lector/codec13.2ms de CPU muestreado. No se resolvió mediante un cambio de renderizado.

Estos intervalos son inclusivos: trabajo de fondo y espera de una lectura pueden coincidir. La ejecución del coordinador mide pared incluyendo retornos JS/worker y no CPU puro del motor SQLite. El CPU se atribuye por módulo/stack del bundle con muestreo Chromium; `UI/React` incluye lógica y handlers además del render. GC, código nativo/programa y CPU no atribuible se conservan en el JSON: no se reasignan arbitrariamente. Las medianas de componentes y sus solapamientos no suman la mediana total. Los observadores DOM en conjunto ocuparon2.4ms de mediana en la captura preservada con pendientes y8.6ms en su selección de historial; no explican las esperas de segundos.

## Bloqueo que permanece — NO-GO

**Los dos indicadores objetivo mejoran, pero no se cierra la corrección sin regresiones.** En historial600, Registrar→siguiente carácter pasa de1991.2ms del preservado a2702.5ms del corregido (+35.7%); el máximo baja de5072.3 a4412.0ms. LBO es2918.7/5074.6ms: mejorar frente a LBO no justifica ocultar la pérdida respecto del candidato preservado.

La selección más rápida adelanta el siguiente guardado mientras el trabajo secundario sigue activo. En el corregido, snapshots ocupan en promedio1601.5ms por ventana de captura de historial, la lectura espera979.2ms y ejecuta17.8ms de mediana, y el guardado espera1186.8ms y ejecuta20.3ms. CPU de captura: lector565.6ms, presentación34.2ms, UI/React684.0ms. Es un desplazamiento medido de contención hacia Registrar, no una transacción durable lenta ni evidencia de dependencia del ACK. Transacciones activas/barreras causales no se pueden saltar y la equidad no se debilitó para obtener mejores números.

Punto exacto de reanudación: contención de la captura de historial con los snapshots/presentación/metadata secundarios aún activos, preservando su atomicidad y progreso. No se añade otra corrección sin tiempo para medirla. Se conserva el avance transaccional como candidato parcial, junto al candidato original verificable. No se recomienda publicación.

## Integridad, calidad y conservación

Las60 capturas finales y los pendientes iniciales completaron con commit durable previo al primer carácter, foco automático y texto conservado; correspondencia local/remota de identidad, versiones y recibos; cero pendientes finales, duplicados técnicos o pérdida/sobrescritura y caché lógica igual a PostgreSQL. No se deshabilitó sync ni se esperó el ACK anterior para capturar. Las variantes anteriores se conservan, incluidos sus resultados desfavorables.

No hay formatos nuevos, cambios de claves, protocolos, FACT/STATE ni Core. Se reutiliza evidencia N/N-1/rollback previa para esos contratos y persistencia inalterados, sin repetir su matriz. Los números anteriores de otros escenarios no se presentan como mediciones del código corregido. La ampliación se limita a la suite Client por el cambio compartido.

Suite final:3376 pruebas aprobadas,0 fallos,100 opt-in omitidas;277 archivos aprobados/2 opt-in omitidos,233.61s. No se debilitaron expectativas ni aumentaron timeouts. Diff-check aprobado. El laboratorio quedó cerrado y PostgreSQL sintético detenido. Ambos main permanecen limpios, Client0/0 contra origin/main verificado, Core intacto. Cierre dentro del límite de30min.

Documentos actualizados: este informe, `docs/STATE_UPDATE.md` y `docs/STATUS.md`. Candidato sin commit, en el mismo worktree aislado. Main y producción permanecen intactos. Evidencia final: `~/.local/share/opco/evidence/opco-attendance-local-first-regressions-20261228-final/`.
