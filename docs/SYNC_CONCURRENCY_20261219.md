# S01–S03: diagnóstico y corrección de concurrencia — 19-12-2026

Estado: **NO-GO**. Lote de rendimiento independiente sobre el candidato reconstruido;
sin commit, push, merge, despliegue ni acceso productivo. Respaldo productivo fuera
de esta etapa. Core no se modifica. Los resultados históricos de cierre no se
presentan como nuevas ejecuciones.

## Escenarios y causa

A y B proceden de `state-update-prewarm-current-investigation.test.ts`, cuyo hash
SHA-256 sigue siendo `c1b86274ec888d2255337d7880e0e687be0386ca25a1b4ffeeed6b8ef7e92b03`.
Ambos preparan dos veces 130 sujetos con 217 eventos sintéticos: 100 eventos para
un sujeto, 115 distribuidos entre otros sujetos y dos con empate. Se materializan
136 eventos únicos; la historia latest parcial no certifica el current completo.
Cada preparación recorre dos páginas de sujetos y 131 consultas workflow (una
latest y 130 current individuales), con un máximo de cuatro peticiones lógicas.

A añade 2 ms a cada petición lógica, verifica concurrencia 2–4, ausencia de
duplicados, separación de cobertura parcial/latest y current, y aislamiento de
ámbito. B crea dos intenciones append independientes, marca una como conflicto,
verifica filas/outbox byte por byte tras preparar nuevamente y reabre el archivo
SQLite. No son dos escrituras concurrentes al mismo registro ni dos dispositivos.
La condición concurrente significa que corren además typecheck y lint como cargas
independientes; la propia preparación sí coordina llamadas dentro del cliente.

Estas pruebas usan SQLite real mediante Python, pero **no abren TCP ni PostgreSQL**.
La API es un fetch sintético a través del adaptador real. Por tanto no existe un
bloqueo PostgreSQL ni latencia de red que pueda explicar sus cinco segundos.
A no ejecuta CREATE; B persiste dos intenciones locales, pero tampoco las envía a
Core. Sus timeouts miden preparación de caché bajo carga, no la duración de una
confirmación de registro en PostgreSQL.

La causa real en aplicación era releer/deserializar todos los sobres de snapshot
antes y después de cada upsert parcial. A hacía 534 lecturas completas, devolviendo
58.140 filas y 123.578.238 bytes sólo en esas lecturas. B tenía el mismo patrón.
En total se transferían aproximadamente 125 MB por caso, con miles de RPC al
worker SQLite. El transporte Python/JSON y la carga de CPU amplificaban el costo.
No se observó deadlock; las transacciones finalizaban al medir sin censura.

## Corrección y límites

Sólo cambian dos archivos de runtime: `local-db.ts` y
`state-update-v10-storage.ts`. Se seleccionan los eventos implicados antes de
transferir sus valores desde SQLite; se mantienen todos los codificados de
configuración compatibles y las comprobaciones existentes. No cambian schema,
formatos, transacciones, coordinator, escrituras, outbox, recibos, claves,
negociación de capacidades ni limpieza destructiva. Más de 200 IDs y las lecturas
completas conservan el camino original. Se siguen filtrando claves del ámbito;
no se afirma complejidad lineal total ni se eliminan las miles de llamadas SQL.

El R1 separado se revisó: su selección de clave actual + alias NULL podía omitir
una codificación antigua compatible con componentes adicionales. Se adaptó la
lectura, sin incorporar ese supuesto. R2 (persistencia por lotes) continúa
excluido: modificar agrupaciones transaccionales no está justificado por esta
causa. No se incorporan S04–S06 ni otras optimizaciones.

Doce pruebas nuevas con SQLite real cubren selección, aislamiento compuesto,
configuración legacy, NULL, orden/frescura, claves/valores malformados, caracteres
literales en IDs, contenido no verificable, límite de parámetros y outbox intacta.
Las 84 pruebas focalizadas y typecheck aprobaron.

## Medición sin censura

Benchmark independiente, extracción AST de los cuerpos originales y sus
aserciones, archivo SQLite fresco por caso, calentamiento cero. No sustituye las
pruebas originales ni modifica su timeout. Percentiles de rango más próximo;
con 30 muestras p99 coincide con máximo. Milisegundos:

| Caso / condición | n antes/después | p50 antes → después | p95 antes → después | p99/máx antes → después |
|---|---:|---:|---:|---:|
| A aislado | 30/30 | 3679 → 1137 | 4644 → 1449 | 4768 → 1475 |
| B aislado | 30/30 | 3639 → 1089 | 3955 → 1194 | 3994 → 1363 |
| A con typecheck+lint | 30/30 | 8579 → 3150 | 11594 → 4210 | 11662 → 4575 |
| B con typecheck+lint | 30/30 | 8824 → 3266 | 11053 → 4122 | 11593 → 4305 |

Todos finalizaron con sus aserciones; antes 60/60 muestras bajo carga superaban
5000 ms y después 0/60. Son excedencias diagnósticas, **no aprobaciones de Vitest**.
La mejora de mediana bajo carga es 63,3% A / 63,0% B.

## Pruebas originales, timeout intacto

El antecedente comunicado era A aislado 1/30, B 0/30; ambos bajo carga 30/30 fallos.
No se inventan percentiles anteriores a partir de duraciones censuradas.
Nuevas repeticiones sobre el parche, 30 por combinación:

| Caso / condición | aprobadas | timeouts | tasa fallo | p50 | p95 | p99/máx |
|---|---:|---:|---:|---:|---:|---:|
| A aislado | 30/30 | 0 | 0% | 1229 | 1657 | 1828 |
| B aislado | 30/30 | 0 | 0% | 1090 | 1368 | 1439 |
| A con typecheck+lint | 29/30 | 1 | 3,33% | 3236 | 5081 | 5143* |
| B con typecheck+lint | 30/30 | 0 | 0% | 2970 | 4076 | 4859 |

\* El fallo está censurado por el límite de 5000 ms; 5143 es el momento observado
del callback, no el tiempo completo que necesitaba la operación. Hubo además una
finalización de A a 5081 ms aceptada por el runner bajo contención del event loop;
no constituye margen suficiente. El residual sigue siendo bloqueo real de esta
validación. Vitest JSON entregó `STACK_TRACE_ERROR` sin el mensaje del timeout;
el resumen se corrigió contrastando su reporter textual. Los informes originales
se preservan. La herramienta `summarize-original-concurrency.mjs` evita clasificar
ese fallo como cero timeouts.

## Atribución de costos y recursos

Se miden SQL en Python (wall/CPU), JSON del transporte en ambos extremos,
JSON de aplicación, fixtures/assertions, unión temporal de RPC, coordinator por
operación, CPU/RSS/heap/event loop y procesos de carga. No se suman esperas de
operaciones concurrentes como si fueran tiempo de pared.

Medianas A aislado antes → después: JSON de aplicación 1011 → 37 ms; codecs del
harness 554 → 130 ms; SQL total 754 → 426 ms; unión de RPC 2283 → 945 ms.
B: 1012 → 42 ms; 551 → 132 ms; 752 → 423 ms; RPC 2265 → 925 ms.
Bajo carga A: JSON aplicación 2173 → 86 ms, harness 1317 → 348 ms, SQL
1709 → 1281 ms; B: 2324 → 92, 1389 → 361, 1681 → 1356 ms.
Los tiempos SQL incluyen las transacciones durables, no sólo SELECT.

Control contrafactual con `better-sqlite3` y las mismas operaciones/aserciones,
10 muestras por combinación: medianas aisladas antes A1971/B1751 ms, después
A532/B435; bajo carga antes A3991/B3461, después A1083/B786. Python usa SQLite
3.45.1; el control nativo utiliza SQLite 3.49.2 y registra su versión por muestra. La diferencia Python/native
representa aproximadamente 46–52% del tiempo aislado previo y 53–61% bajo carga.
Es una estimación experimental del transporte+harness+binding, no un porcentaje
exacto transferible a OPFS: cambia el binding y puede cambiar la versión SQLite.
Los codecs directamente observados son aproximadamente 15% del wall previo;
JSON de aplicación aproximadamente 27%, SQL aproximadamente 20%, con residuo
no identificable exclusivamente como aplicación o harness. Async, scheduler, GC,
transporte y esperas se solapan; prometer una partición exacta sumando esos
contadores sería incorrecto.

El payload SQL total baja de 124,9/125,1 MB a 3,39/4,15 MB para A/B. La mediana
CPU Node aislada pasa de 2422/2412 a 559/524 ms. RSS Node no mejora de forma
material (aprox. 126–132 MiB); el worker Python puede subir de 16 a 20–22 MiB.
No se afirma una reducción de memoria no observada. Espera máxima del coordinator
por muestra (mediana) baja de 49 ms a 14–15 ms aislado y de 142–145 a 41–42 ms
bajo carga. La espera acumulada puede superar la duración del caso porque las
cuatro llamadas se superponen. El grupo de procesos observado alcanza unos 440 MiB aislado y 2,8 GiB con las
cargas; el pico es agregado y no equivale al RSS individual anterior. No se
observaron major page faults ni swap en el fallo original. Cgroup sin cuota
CPU/memoria explícita no implica host dedicado ni ausencia de contención.
El profiling tiene costo propio y el control sustituye el spy de escrituras del
harness por el adaptador diagnóstico; por eso se contrasta también con las
repeticiones originales sin observadores.

## Chromium / OPFS real

`before` significa el mismo candidato S01–S03 + compatibilidad, antes de este
lote de rendimiento. **No significa Client productivo anterior.** `after` sólo
cambia la lectura de snapshots. Ambos se construyen en copias temporales con
Expo/Metro limpio; el puente diagnóstico no está en el entrypoint publicable.
Se conserva una pestaña por perfil persistente independiente.

Chromium161 / Playwright1.66.1 / SQLite3.50.3 sobre OPFS, COOP same-origin y COEP
credentialless. Quince muestras por caso/condición/artefacto: 120 casos completos,
todos con las aserciones A/B y PRAGMA integrity_check aprobadas. API sintética
igual a los originales; no se presentan como integración HTTP/PostgreSQL.
Percentiles en ms; con n15 p95 y p99 coinciden con máximo:

| Caso / condición | n antes/después | p50 antes → después | p95/p99/máx antes → después |
|---|---:|---:|---:|
| A aislado | 15/15 | 5621 → 5798 | 6579 → 6580 |
| B aislado | 15/15 | 6393 → 4597 | 8474 → 5951 |
| A con typecheck+lint | 15/15 | 13815 → 11681 | 18321 → 14851 |
| B con typecheck+lint | 15/15 | 14038 → 12265 | 18500 → 16422 |

**A aislado no mejora en duración total: su mediana empeora 3,1%.** B aislado
mejora 28,1%; bajo carga A15,4% / B12,6%. No se transfiere la mejora de 63% de
Python al usuario de Chromium. La variación de escrituras/dispatch del entorno
impide atribuir todo ese 3,1% al SELECT; tampoco se descarta como si no existiera.
Las tareas CDP del hilo principal disminuyen, pero `TaskDuration` no equivale a
CPU total del navegador ni mide por sí solo el worker SQLite. Heap inicial/final
no es RSS máximo de todo Chromium. Los datos de recursos completos están en el
[resumen medido](validation/SYNC_CONCURRENCY_20261219.json).

Estrés independiente, todavía bajo las dos cargas: 1000 sujetos, 217 eventos,
dos preparaciones y una intención local, preservada byte por byte al preparar
nuevamente. Antes 81068 ms; después 56655 ms (30,1% menos), integridad OK. No es
un censo productivo ni una aprobación de rendimiento a cinco segundos. El costo
sigue siendo alto. La referencia130/217 reproduce exactamente los casos
reportados; sin consultar producción no se inventa una distribución real de OPCO.

Se añadieron tres trazas por caso/artefacto, separadas de los percentiles previos,
observando prepare/execute/read/finalize, JSON, coordinator y el manejador real
del worker de Expo (incluido postMessage, sin SQL/argumentos persistidos).
Para A: JSON.parse baja de 466054 a 11438 llamadas y de 630 a31 ms; B de466462
a14138 y de708 a33 ms. El protocolo SDK sigue efectuando aproximadamente
13333→12841 mensajes en A y13698→13206 en B. Reducir bytes no elimina sus miles
de llamadas ni los commits durables.

En la traza A previa, el worker ocupa aproximadamente3241 ms de5334 ms (61%);
postMessage409 ms está **incluido**, no se suma otra vez. JSON en el hilo
principal ocupa aproximadamente630 ms (12%). El residuo incluye dispatch/IPC,
código de aplicación, fixture y observación; no es legítimo etiquetarlo entero
como harness. El worker es parte del runtime real de la aplicación. Prepare,
run, getColumnNames, step, finalize, exec y getAll se registran individualmente.
Las escrituras y BEGIN/COMMIT continúan dominando parte importante del costo;
no se cambian ni se omiten para mejorar un número. La traza observa wall,
incluyendo descheduling, no CPU pura del motor WASM.

Incidentes del laboratorio excluidos de la medición válida y conservados como
evidencia: socket localhost prohibido por sandbox (ejecución local autorizada
fuera del sandbox), ruta raíz403, recursión del primer observador sobre el proxy
SQLite y selector de URL de worker incompatible con el blob de Metro. Se
corrigieron el servidor/observador/selectores y se usaron perfiles nuevos. No
fueron fallos de persistencia de la aplicación ni se contaron como aprobaciones.

También se exploró reemplazar el transporte del fixture por un worker Node con
SQLite nativo. El proceso experimental terminó antes de responder en el sandbox;
un caso fuera de él aprobó, pero no hay equivalencia validada. **No se incorpora**
ese reemplazo ni una dependencia nativa, y no se sustituyen los tests de cierre
real de worker/stdio. El control nativo en proceso anterior sigue siendo sólo
contrafactual, no una autorización para ocultar el timeout original.

## Captura real, HTTP/PostgreSQL y verificación final

PostgreSQL16 aislado, migraciones completas, datos sintéticos y Core local en
modo producción. Antes y después: cada perfil conservó160 operaciones completas
tras cerrar Chromium y reabrir offline; la reconexión creó exactamente100 RECORDS
y60 retiros por perfil, con160 recibos completados. Los IDs y versiones de los
100 RECORDS coincidieron entre SQLite y PostgreSQL, sin pendientes remanentes
para esos comandos. Service worker controlador activo y uso real de fileSystem
OPFS (~5,2 MB por perfil operacional), PRAGMA integrity_check OK. Dos perfiles
adicionales produjeron un conflicto explícito: intención B y su clave se retienen;
PostgreSQL conserva la edición confirmada A. Una pestaña por perfil.

No se ocultan errores de refresco: el refresco lanzado durante la sincronización
fue rechazado con RECORDS_COVERAGE_DEGRADED en ambos candidatos; la copia anterior
y las intenciones se conservaron y el refresco estable posterior aprobó. En el
primer recorrido hubo además cuatro GET409 de registros de personas. La segunda
ruta degradada ocurrió sin errores HTTP. Son rechazos de cobertura verificable,
no confirmaciones exitosas; se documentan y no se relajan sus guardas. El sync
manual reportó0 RECORDS porque el motor compartido de UI los completó; no se usa
ese contador como evidencia de ausencia de envío: se verificaron los100 efectos
y sus claves/recibos reales. 6141 muestras de pg_locks/pg_stat_activity, cada
~100ms, no detectaron esperas de lock durante ese recorrido; no descartan esperas
más cortas. Las pruebas A/B originales nunca consultan PostgreSQL.

Se retuvieron POST antes de reenviarlos como inyección de fallo. Sus esperas y
abortos no se presentan como latencia normal de Core. Los GET y sus estados se
registraron sin headers, cuerpos, tokens ni contraseñas. No se probó en esta etapa
otra pérdida de respuesta después del commit: ese caso pertenece a la evidencia
previa y no se cuenta como nueva ejecución.

La comparación de captura inicial es exploratoria: el segundo recorrido ve los
60 retiros/100 RECORDS creados por el primero, y hubo actividad diagnóstica
adicional. No permite atribuir una diferencia al parche. La comparación causal
se repite en closure_fair_before/closure_fair_after, con servidores separados y
volúmenes/representaciones idénticos.

Incidentes de fixture detectados y corregidos, sin tocar el runtime:

- Los217 eventos STATE_UPDATE inicialmente tenían referencias guardadas como
  EntityValue; Core usa EntityRelation. Se corrigieron sólo esos eventos de la
  semilla, conservando los registros creados por UI y todos los perfiles/outboxes.
- El workflow versionado anunciaba dateFieldId sin publicar esa DATE entre sus
  estados, y el catálogo de servicios no tenía definición tipada. Client rechazó
  certificar currents cuya fecha no podía verificar. Se completó la fixture con
  DATE como stateField y un campo de nombre en servicios. **No se alteró el
  verificador ni se dedujo una fecha remota a partir de la fecha solicitada.**
- Los retiros UI y RECORDS de la prueba funcional eran válidos; sus efectos y
  persistencia se conservan como evidencia de esos casos. Las primeras muestras
  con historial STATE_UPDATE mal enlazado no se usan como medición representativa
  de217 eventos válidos. El rechazo inicial de preparación también se conserva.
- El primer auditor leyó la persona en EntityValue; se corrigió la consulta del
  auditor para leer EntityRelation. Un error del auditor no se cuenta como pérdida
  de la aplicación. El contraste individual final se ejecuta nuevamente.

La fixture corregida verificó136 proyecciones para130 sujetos/217 eventos y un
hash semántico idéntico en ambos esquemas:
`fef0b3140a1630d16c7b739f4b601631d38d14da4c3f8c8ce259c872dfea5ba0`.
En la comprobación directa, Core resolvió100 sujetos con historial en78ms;
esa observación no es un percentil ni una certificación de capacidad del servidor.

### Captura comparable y presión SQL

Treinta capturas por candidato, con preparación todavía activa al persistir cada
intención, mismos datos remotos (130 sujetos,217 eventos,0 retiros,0 RECORDS) y
mismo contenido SQLite inicial. Cierre y reapertura offline conservan exactamente
las30 operaciones de cada perfil. Los POST se retienen antes de Core; esos
pendientes sintéticos quedan conservados en OPFS, no se eliminan para cerrar la
prueba. No se mezclan con los160 confirmados del recorrido operacional.

| Captura durante preparación | n | p50 | p95 | p99 / máximo | pérdidas/duplicados observados |
|---|---:|---:|---:|---:|---:|
| Antes | 30 | 155ms | 233ms | 245ms | 0 |
| Después | 30 | 147ms | 257ms | 281ms | 0 |

La mediana mejora8ms; **p95 empeora24ms y máximo36ms**. Son tiempos desde la
orden de click de Playwright hasta observar la intención durable, incluyendo
sobrecarga de automatización/polling. No se afirma equivalencia estadística ni
una mejora uniforme, ni se atribuye toda diferencia al código con n30 y un host
compartido. Se conserva como riesgo residual la confirmación de la cola.

Se añadieron tres capturas por fase/candidato, esperando transacciones reales y
registrando el ámbito SQL y el gesto pointerdown confiable de Chromium. En los
12 casos la fase era la solicitada al gesto: catálogo de personas o snapshot
GENERIC STATE_UPDATE, no un snapshot vacío de Attendance. Se observaron también
intentos previos que perdían la fase antes del click; no se contaron como cobertura
de esa fase. El primer registrador basado en el texto del click perdió un evento
cuando el formulario se liberó; se corrigió a pointerdown, manteniendo la
comprobación de intención durable. No se alargó ninguna transacción para forzar
el resultado.

| Fase realmente activa | n por candidato | Antes p50 / máximo | Después p50 / máximo |
|---|---:|---:|---:|
| Reconciliación de catálogo | 3 | 284 /495ms | 252 /307ms |
| Snapshot STATE_UPDATE | 3 | 130 /145ms (mín112) | 103 /111ms (mín97) |

Estas últimas medidas van del gesto real a la observación durable y no se mezclan
con la serie anterior. Todas las intenciones persistieron y PRAGMA integrity_check
fue OK. Tres muestras por fase no caracterizan una cola poblacional ni un equipo
móvil de interior mina.

El auditor final contrastó individualmente los120 retiros realmente enviados
(60 por candidato): UUID de comando UI/outbox, intención SQLite, persona y servicio
por EntityRelation, nota, estado remoto PRESENTE y optionId local att_present,
fecha, ID remoto de la vinculación, versión exacta y recibo completado.120/120
coinciden; cero pendientes para esas claves. La identidad local SELECT es
optionId: no se exigió un `value` que es opcional en el modelo local; el valor
PRESENTE sí se verificó en PostgreSQL. Ambos contratos se preservan.

### Checks de cierre y procedencia

Client: **3252 pruebas aprobadas,100 opt-in preexistentes omitidas**,265 archivos
aprobados/2 omitidos; se ejecutaron las12 pruebas nuevas, incluida SQLite real.
Typecheck, lint, build de producción y git diff --check aprobaron. El bundle
publicable contiene la API productiva y no contiene ninguno de los hooks del
laboratorio. Los artefactos instrumentados nunca se publicaron.

La primera suite en sandbox dio3241 aprobadas,1 fallo por `spawnSync python3 EPERM`
y110 omitidas. Se conservó ese resultado; fuera del sandbox la suite completa
aprobó, incluyendo los10 casos SQLite omitidos por ese bloqueo y sqlite-script.
No hubo cambios de código ni de timeouts para obtener esa ejecución. Se conservaron
aparte los intentos de checks interrumpidos al ordenar las fases diagnósticas;
no se suman como aprobaciones.

Core no tiene cambios de fuente en este lote. Se usó su build de producción local
y PostgreSQL con migraciones completas; no se repitieron innecesariamente su suite
ni la auditoría general anteriores. git diff --check Core también aprobó.
Fetch final sin prune en ambos repositorios; HEAD,main,origin/main idénticos y
0/0 commits de diferencia: Client2c6971a8f8712f833fb88cfc4d2e5cf46fe0780e;
Core748798fb0691428c8fcfb958ae18b24a88e34bbe. Esos SHA son las bases: los cambios
del candidato siguen sin commit. No se movieron ramas ni se eliminaron respaldos.

## Consecuencia operacional y recomendación

Al preparar datos offline o refrescar catálogos, el cliente transfería y volvía a
parsear repetidamente todo el historial. Eso competía con la captura por CPU y
por la conexión SQLite. En interior mina un usuario podría ver preparación lenta
y confirmaciones remotas demoradas; una captura ya confirmada como durable queda
en la outbox y puede sincronizar después de recuperar red. La duración de esa
preparación no equivale al tiempo de guardar una colación.

El lote reduce materialización/JSON y mejora varias medianas, especialmente el
harness Python. Conserva commits, escrituras, atomicidad y la exclusión del
coordinador: una captura espera una transacción activa, no la interrumpe. En los
casos probados no hubo pérdida, duplicación ni sobrescritura; el conflicto entre
dispositivos conservó la intención y la versión remota. Esto no garantiza todos
los volúmenes, fallos físicos o dispositivos móviles no probados.

**NO-GO mantenido. No está cerrado el objetivo de eliminar los timeouts.**

Bloqueos/riesgos residuales concretos:

1. A original con carga conserva1/30 timeouts al límite intacto5000ms; hubo además
   una terminación tardía aceptada por el runner. El benchmark sin censura y la
   suite aislada aprobada no sustituyen ese gate. Falta eliminar o aislar con
   evidencia reproducible esa cola de CPU/I/O/dispatch; no se afirma una causa
   exclusiva para el único timeout residual.
2. No se acreditó una mejora uniforme sin regresión de latencia: A OPFS aislado
   empeora3,1% de mediana y captura comparable p95 aumenta24ms, pese a mejorar
   medianas y las muestras dirigidas. Hace falta una comprobación de la cola con
   recursos estables y un criterio operacional explícito; no se cambian timeouts
   ni cargas para esconderla.
3. 1000 sujetos todavía exigen56,7s con las dos cargas. Se siguen filtrando claves,
   haciendo miles de RPC y commits. No se demuestra capacidad de los dispositivos
   de mina ni volúmenes productivos superiores con esta muestra sintética.

El respaldo productivo queda para la etapa independiente solicitada; no hubo
consultas Railway ni accesos productivos en esta tarea. No se declara aprobado ni
se usa como explicación para omitir el bloqueo de concurrencia.

La corrección queda como lote candidato separado y medible sobre S01–S03, sin R2,
sin S04–S06 ni cambios de API/esquema. Documentos actualizados: este informe,
STATE_UPDATE,STATUS, resumen JSON y README de diagnósticos. Respaldo de código y
patch exclusivo de rendimiento en el directorio privado
`concurrency-20261219-final` bajo el respaldo de normalización existente; no incluye
bases locales, perfiles, credenciales, logs ni artefactos de build.
Sin commit, push, merge ni despliegue.
