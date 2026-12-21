# Etapa 2 — R1: cierre de rendimiento y concurrencia

Fecha: 20-12-2026. **GO TÉCNICO para R1. Etapa 2 cerrada dentro de su alcance**. Esta etapa no autoriza publicación. No se realizaron commit, push, merge, despliegue ni modificaciones de producción/Railway.

## Identidad y alcance

Client publicado/base: `6de201a6e0ccb5d31c82eb2d25561be573e88531`. Core publicado/base: `4fa0fa578e2844e2988a4ea471d9891991e5279e`. Rama aislada: `perf/sync-concurrency-r1-20261220`. El candidato sigue sin commit: se identifica por hashes de archivos y el paquete de respaldo, no por un SHA Git nuevo. Los worktrees antiguos y sus modificaciones se preservan.

V0 es el código publicado; V1 es V0 más R1 original verificado; V2 es el candidato final. Los 23 archivos del respaldo original verificaron sus hashes. Parche original SHA-256: `7be37eeee6f774c98cb3f8ecfc919994ac2446de231c467378c35ad6ee384c77`. V1 coincide byte a byte en sus dos archivos runtime con el respaldo. Las tres variantes comparten dependencias físicas y lockfile, máquina, datos y condiciones. Se alternan las seis permutaciones de orden. Durante las mediciones no se ejecutan builds ni suites pesadas ajenas; sólo la carga tsc+lint fija V0 cuando el escenario la exige.

Sólo cambian dos archivos de aplicación: `src/lib/local-db.ts` y `src/lib/state-update-v10-storage.ts`. Se recupera `src/lib/state-update-snapshot-selection.sqlite.test.ts` con 12 pruebas originales y 11 nuevas; se añaden cinco herramientas diagnósticas aisladas en `scripts/diagnostics/`. Documentación: este informe, su JSON agregado, `docs/STATUS.md` y `docs/STATE_UPDATE.md`. No cambia Core, package/lock, timeout/configuración de Vitest, esquema, índices, formato de outbox, protocolo, política de negocio ni UI. No R2, S04–S07 ni optimizaciones de búsqueda/debounce/interfaz.

Todas las celdas temporales comparativas muestran p50 / p95 / p99 / máximo, en ms, salvo indicación contraria. Las tasas de fallo se refieren al conjunto y condición identificados; no se mezclan antecedentes ni series diagnósticas con aceptación.

## Causa y corrección

Cada upsert leía/deserializaba el historial completo del scope, aunque recibiera un solo evento. Bajo CPU concurrente se amplificaban la selección SQLite, JSON y transporte del puente de pruebas. A/B no utilizan PostgreSQL ni red real: una petición sintética no equivale a una espera de Internet. A prepara dos veces 130 sujetos/217 eventos; usa dos páginas de sujetos, 131 consultas workflow por preparación, hasta cuatro activas y latencia sintética de 2 ms. Comprueba cobertura, selección, aislamiento y ausencia de duplicados. B prepara dos veces y conserva dos intenciones append, un conflicto y la outbox byte a byte, incluida reapertura SQLite. Hay 136 proyecciones únicas de eventos en la selección pertinente. No equivalen a dos dispositivos sobre una misma fila.

R1/V1 limita las lecturas previa/posterior a los IDs implicados, mantiene todas las configuraciones compatibles y conserva la lectura completa cuando corresponde. V2 reduce además llamadas redundantes: una ventana de lectura append pertenece exclusivamente al objeto de transacción y scope exactos; conserva los valores raw canónicos, alias y existencia/ausencia de marcadores. Cada prueba se consume una sola vez. Omite únicamente un INSERT ON CONFLICT DO NOTHING ya conocido y un DELETE de alias cuya ausencia está probada. Relecturas posteriores, escrituras efectivas, autoridades/checkpoints, COMMIT y limpieza completa permanecen. Update-current y completadores de ACK no reutilizan esa ventana. Más de 200 IDs usa el fallback anterior.

En una muestra diagnóstica A/V1 con carga: cuerpo 4189,5 ms; CPU Node 2419,8 ms; unión de espera RPC 3442,1 ms (82,2%). JSON Node del harness 177,7 ms, JSON Python 253,6 ms y JSON de aplicación 182,6 ms. Son medidas solapadas: no se suman como partición exhaustiva. La unión incluye motor, puente y planificación. La muestra V0 materializa 58.140 filas/123.578.238 bytes en 534 scans completos; V1/V2 conservan ocho scans completos necesarios, 544 filas/1.156.605 bytes. V1→V2: 3934→3245 llamadas (-17,5%), con los mismos 275 COMMIT explícitos. El observador navegador añade una llamada de control: 3935→3246.

Un contrafactual nativo independiente (cinco A/B, mismas aserciones) baja las medianas Python V1 con carga 3983/4260 ms a 1180/1002 ms. También cambia binding/versión de SQLite: no identifica por sí solo un porcentaje causal exclusivo del harness. El muestreo limpio V8 V2 aislado, diez cuerpos y reloj validado (cobertura 99,96%), observa 15,303% aplicación, 13,484% fixture/harness, 63,992% idle/espera, 5,774% Node/V8 no atribuido, 1,024% GC y 0,423% Vitest/dependencias. No incluye toda la CPU Python, disco ni otros procesos. En la muestra A/V1 con carga antes citada, los intervalos execute/fetch SQLite del worker suman 1434,9 ms y 460,2 ms de CPU del worker; incluyen su frontera Python, no sólo instrucciones del motor. No existe un porcentaje universal exacto aplicación/harness/infraestructura deducible de estos datos.

## Aceptación original: 30 por variante, caso y condición

Celdas: **p50 / p95 / p99 / máximo, ms**, nearest-rank. Sólo duraciones aprobadas; los fallos V0 bajo carga quedan censurados. Timeout original **5000 ms intacto**. Las cifras publicadas por Vitest incluyen beforeEach/afterEach; no equivalen al tiempo exclusivo del callback.

| Escenario | V0 publicada | V1 original | V2 final |
| --- | --- | --- | --- |
| A aislado | 3491.0 / 4327.5 / 4763.3 / 4763.3; 30/30 aprobados; 0 timeouts | 1382.3 / 2504.7 / 2932.7 / 2932.7; 30/30 aprobados; 0 timeouts | 1333.5 / 1803.4 / 1973.2 / 1973.2; 30/30 aprobados; 0 timeouts |
| B aislado | 3497.3 / 4506.0 / 4599.9 / 4599.9; 30/30 aprobados; 0 timeouts | 1248.4 / 2032.9 / 2470.8 / 2470.8; 30/30 aprobados; 0 timeouts | 1251.8 / 1887.0 / 1943.9 / 1943.9; 30/30 aprobados; 0 timeouts |
| A con carga | Censurados; 0/30 aprobados; 30 timeouts | 3432.4 / 4535.8 / 4786.7 / 4786.7; 30/30 aprobados; 0 timeouts | 3505.0 / 4477.0 / 5050.5 / 5050.5; 30/30 aprobados; 0 timeouts |
| B con carga | Censurados; 0/30 aprobados; 30 timeouts | 3498.0 / 4348.4 / 4914.7 / 4914.7; 30/30 aprobados; 0 timeouts | 3349.5 / 4325.0 / 4502.6 / 4502.6; 30/30 aprobados; 0 timeouts |

La primera serie independiente reprodujo el residual A/V1: 1/30 timeouts; B/V1 0/30. No se borra por el resultado posterior. En la tríada, V2/A tuvo un resultado **aprobado** de 5050,49 ms incluyendo hooks; margen conservador total −50,49 ms. No hay traza retrospectiva para reconstruir el margen del callback. V1 márgenes conservadores mínimos A/B: 213/85 ms; V2/B: 497 ms. Frente a V1, V2/A con carga empeora mediana 2,1% y p99 5,5%, aunque mejora p95 1,3%; V2/B mejora 4,2%, 0,5% y 8,4%. No se afirma mejora uniforme.

### Confirmación adicional: 100 A + 100 B con carga

| Caso | p50 / p95 / p99 / máximo (ms) | Aprobados | Margen conservador mínimo (ms) |
| --- | --- | --- | --- |
| A | 3239.2 / 4046.3 / 4420.0 / 4690.4 | 100/100 | 309.6 |
| B | 3108.1 / 3896.9 / 4545.4 / 4721.2 | 100/100 | 278.8 |

V2 acumula 130 ejecuciones con carga por caso sin timeouts; la confirmación de 100 permanece separada para los percentiles. No se presenta cero fallos observados como garantía absoluta ni margen garantizado en otros equipos.

Recursos del proceso completo A+B (startup, hooks y descendientes incluidos), medianas de 30: CPU aislado V0/V1/V2 9,28/4,55/4,47 s; con carga 14,16/10,06/9,98 s. RSS máximo aislado 294,1/296,3/295,2 MiB; con carga 295,7/293,4/295,9 MiB. Los tiempos V0 con carga están interrumpidos; no son coste de completar la operación. No se observó swap/fallo mayor ni evidencia de deadlock como causa del residual. Los originales no tienen bloqueos PostgreSQL posibles. En la fase HTTP/PostgreSQL, 876 muestras a un segundo no observaron locks/sesiones esperando bloqueo (máximo cero); esperas más cortas pueden escapar al muestreo.

## Chromium y SQLite OPFS reales

Chromium 161, Expo SDK 57, perfiles persistentes independientes, una pestaña por perfil y singleton SQLite real. Los 360 cuerpos A/B con todas sus aserciones se ejecutan sin censura como diagnóstico: **no son aprobaciones de Vitest ni sustituyen su timeout**. Son dos preparaciones por cuerpo, no una captura. API sintética en esta fase; las siguientes utilizan HTTP/Core/PostgreSQL reales.

| Cuerpo / condición | V0: tiempos; completos | V1: tiempos; completos | V2: tiempos; completos |
| --- | --- | --- | --- |
| A isolated | 5680.7 / 7187.2 / 7638.8 / 7638.8; 30/30 | 4375.3 / 6609.4 / 6891.8 / 6891.8; 30/30 | 4151.9 / 5273.4 / 5416.9 / 5416.9; 30/30 |
| B isolated | 5666.2 / 6975.8 / 7549.8 / 7549.8; 30/30 | 4499.5 / 5930.3 / 6183.6 / 6183.6; 30/30 | 4293.3 / 5202.2 / 5432.2 / 5432.2; 30/30 |
| A concurrent | 14437.3 / 17526.9 / 18134.0 / 18134.0; 30/30 | 12324.5 / 14768.5 / 15253.6 / 15253.6; 30/30 | 11054.5 / 13121.2 / 13242.9 / 13242.9; 30/30 |
| B concurrent | 14641.7 / 16689.5 / 17294.1 / 17294.1; 30/30 | 12208.1 / 14195.4 / 15065.8 / 15065.8; 30/30 | 11427.3 / 14028.9 / 14918.2 / 14918.2; 30/30 |

Estrés 1000 sujetos/217 eventos, una muestra por variante con carga: V0 81.087 ms, V1 55.348 ms, V2 55.841 ms. Los tres completaron con integridad y una intención pendiente preservada; no son percentiles ni son timeouts. V2 es 0,9% más lento que V1 en esta muestra, y 31,1% más rápido que V0. Preparar datos sigue pudiendo tardar decenas de segundos.

El tiempo de consulta medido incluye preparar, ejecutar, leer, finalizar y transporte worker; no es CPU exclusiva SQLite. Transacciones/consultas se solapan. La espera acumulada de varios callers tampoco equivale a tiempo de pared. El JSON agregado conserva esperas máximas, conteos, heap JS y CPU de tareas del hilo principal por variante; RSS y heap son magnitudes diferentes.

## Captura operacional, HTTP y PostgreSQL sintético

Core local corresponde a 471 archivos runtime/source byte idénticos a 4fa; cinco archivos ausentes son explícitamente no runtime. Bases/esquemas/puertos/roles propios y comprobados antes de escribir; datos sintéticos exclusivamente. Se comparte API, token, propietario, definiciones y store de la sesión UI efectiva. No hay segundo login técnico ni conexión SQLite alternativa.

Primer bloque válido: 30 capturas por variante/condición con HTTP retenido, preparación simultánea y offline. Registrar→COMMIT local:

| Condición | V0 (ms) | V1 (ms) | V2 (ms) |
| --- | --- | --- | --- |
| held-online | 38.3 / 88.5 / 379.0 / 379.0 | 35.3 / 83.6 / 236.1 / 236.1 | 35.6 / 54.7 / 117.3 / 117.3 |
| prepare-concurrent | 47.9 / 80.8 / 86.5 / 86.5 | 46.7 / 124.1 / 187.1 / 187.1 | 47.5 / 76.1 / 98.9 / 98.9 |
| offline | 25.9 / 70.4 / 70.9 / 70.9 | 26.9 / 51.0 / 55.7 / 55.7 | 26.6 / 55.8 / 58.5 / 58.5 |

Retener HTTP produce timeouts de transporte deliberados al límite de red original de 12 s; no se cuentan como los timeouts Vitest de 5 s ni como latencia online normal. Las tres variantes conservaron 190 pendientes (90 retiros + 100 RECORDS) tras cierre completo y reapertura offline; la comparación byte a byte aprobó antes del incidente posterior de refresco. Las capturas nuevas durante sync conservaron sus identidades. La auditoría posterior contrasta todos los 299 retiros del laboratorio conservado y 300 RECORDS con versiones/recibos/valores/relaciones PostgreSQL. Los fallos posteriores de observación no se convierten en capturas perdidas ni en mediciones terminadas.

### Capturas online controladas, historial superior a 100

Treinta capturas por variante, orden alternado. Volumen inicial idéntico: 130 personas, 217 eventos STATE_UPDATE y 142 retiros del día por esquema; termina con 172 retiros. Los 100 registros sintéticos de ampliación son datos iniciales de servidor sin comando/outbox fabricados. También existe una serie separada de 30 por variante con 12 retiros iniciales, conservada en el JSON; no se mezcla con ésta.

| Intervalo | V0 (ms) | V1 (ms) | V2 (ms) |
| --- | --- | --- | --- |
| RUT→resultado | 424.1 / 1931.5 / 2046.3 / 2046.3 | 417.8 / 1951.0 / 1979.1 / 1979.1 | 414.1 / 436.4 / 475.6 / 475.6 |
| Selección→Registrar habilitado | 86.1 / 364.0 / 499.2 / 499.2 | 87.2 / 322.6 / 614.5 / 614.5 | 85.6 / 113.7 / 167.6 / 167.6 |
| Registrar→COMMIT local | 35.9 / 67.9 / 77.3 / 77.3 | 36.8 / 48.9 / 51.0 / 51.0 | 37.4 / 56.3 / 57.9 / 57.9 |
| COMMIT→siguiente captura | 10.9 / 12.6 / 14.5 / 14.5 | 10.6 / 13.1 / 14.6 / 14.6 | 10.6 / 13.6 / 16.8 / 16.8 |
| Registrar→ACK | 601.1 / 728.1 / 788.4 / 788.4 | 614.5 / 827.1 / 1025.5 / 1025.5 | 608.2 / 810.5 / 920.7 / 920.7 |
| ACK→fila confirmada renderizada (DOM) | 6821.0 / 7866.9 / 8566.3 / 8566.3 | 6802.6 / 7705.2 / 10914.6 / 10914.6 | 6519.3 / 7757.8 / 9557.1 / 9557.1 |

La interacción automática entre selección y pulsación se conserva por separado; no representa tiempo humano. Siguiente captura se mide después de COMMIT exitoso, sin esperar ACK. ACK→DOM incluye abrir el grupo real si está contraído y consultar su detalle técnico: **no equivale a visibilidad en pantalla ni a un toast automático por fila**. El observador inicial usaba checkVisibility (CSS) y su flag de viewport podía actualizarse después de registrar el primer tiempo; no acredita el instante de visibilidad. La tabla anterior se limita deliberadamente a renderizado. Se exige nota/identidad correspondiente, desaparición de estado pendiente y última modificación remota posterior al ACK, contrastadas con SQLite, recibo y PostgreSQL. La consulta del historial puede tardar segundos; no se confunde con continuar capturando. No se optimizó búsqueda, debounce ni UI.

### Confirmación realmente comprobada dentro del viewport

Serie adicional independiente, seis por variante, con 172 retiros iniciales idénticos (termina en 178), 130 personas y 217 eventos STATE_UPDATE. Después de ACK se abre el grupo/detalle existente y se verifica directamente el rectángulo de «Última modificación» dentro del viewport, nota correspondiente, ausencia de pendientes y recibo/versión PostgreSQL. Es el primer instante **comprobado durante esa inspección**, no una medida retrospectiva ni un aviso automático. Mantiene el límite diagnóstico de 30 s; no cambia la aplicación ni reconstruye los tiempos de las series anteriores. Con n=6, p95/p99 son el máximo y no estiman una cola poblacional precisa.

| Variante | Comprobadas | ACK→confirmación inspeccionada en viewport: p50 / p95 / p99 / máximo (ms) |
| --- | --- | --- |
| v0 | 6/6 | 8062.5 / 10079.0 / 10079.0 / 10079.0 |
| v1 | 6/6 | 7821.1 / 12327.6 / 12327.6 / 12327.6 |
| v2 | 6/6 | 7734.5 / 11783.2 / 11783.2 / 11783.2 |

El observador permanente de diagnóstico se corrigió para separar renderedAckAt/visibleAckAt, exigir viewport y observar scroll/resize sin reescribir el primer instante visible. Un control independiente verifica DOM fuera de pantalla, entrada por scroll, conservación de la primera evidencia y rechazo de estado pendiente. Las series anteriores se etiquetan DOM; no se reciclan como tiempos de viewport. Los bundles temporales conservan su instrumentación anterior; esta serie verifica geometría explícita en el driver. El build normal no contiene ninguno de esos puentes.

### Comparación operacional y diferencias negativas

Respecto de V0, V2/142 retiros mejora el COMMIT local p95 67,89→56,34 ms (−17,0%) y p99 77,25→57,93 ms (−25,0%), aunque la mediana empeora 35,90→37,37 ms (+4,1%, 1,48 ms). COMMIT→siguiente captura p95 empeora 12,60→13,59 ms (+0,99 ms), máximo 14,54→16,82 ms (+2,28 ms). No observo una regresión material del flujo local en esas diferencias de milisegundos; no se ocultan sus signos.

La cola de RUT→resultado mejora p95 1931,5→436,4 ms y p99 2046,3→475,6 ms, sin modificar el buscador; selección→Registrar p95 mejora 364,0→113,7 ms. Son resultados del flujo bajo las condiciones medidas, no una optimización nueva de UI.

Registrar→ACK empeora p95 728,09→810,54 ms (+11,3%) y p99 788,45→920,71 ms (+16,8%). ACK→DOM mejora p95 7866,94→7757,81 ms (−1,4%), pero empeora p99 8566,28→9557,08 ms (+11,6%). En la muestra viewport n=6, máximo V0/V1/V2 10079/12328/11783 ms: V2 sigue peor que V0 en esa cola. No se atribuye exclusivamente a ruido ni se promete acelerar el ACK o la consulta. Esa inspección implica red, lecturas de grupo y trabajo de UI cuyo contrato no cambia; no es espera para persistir o continuar capturando. Se considera riesgo residual de latencia de consulta, junto a la variabilidad de una máquina y las colas iniciales. R1 se recomienda por la reducción reproducible de preparación y las colas locales, no por una mejora universal de tiempos.

### Captura pulsada durante una transacción comprobada

Se verificó el coordinador y entityType objetivo en pointerdown real; no basta que un job siga ejecutándose. Seis muestras por fase/variante, sin retardos SQLite artificiales, misses ocultos ni otra conexión. Los 36 retiros terminaron con registro/versión/recibo correspondientes y outbox cero.

| Fase | Variante | Registrar→COMMIT (ms) | Espera save (ms) | Ejecución save (ms) | n |
| --- | --- | --- | --- | --- | --- |
| catalog | v0 | 294.0 / 611.8 / 611.8 / 611.8 | 265.4 / 575.6 / 575.6 / 575.6 | 14.2 / 21.3 / 21.3 / 21.3 | 6 |
| catalog | v1 | 273.3 / 685.0 / 685.0 / 685.0 | 247.7 / 632.4 / 632.4 / 632.4 | 13.2 / 29.3 / 29.3 / 29.3 | 6 |
| catalog | v2 | 280.6 / 340.4 / 340.4 / 340.4 | 253.5 / 316.8 / 316.8 / 316.8 | 12.8 / 17.0 / 17.0 / 17.0 | 6 |
| state | v0 | 110.2 / 169.6 / 169.6 / 169.6 | 90.0 / 136.8 / 136.8 / 136.8 | 10.2 / 16.7 / 16.7 / 16.7 | 6 |
| state | v1 | 108.8 / 166.6 / 166.6 / 166.6 | 83.5 / 139.0 / 139.0 / 139.0 | 11.7 / 16.2 / 16.2 / 16.2 | 6 |
| state | v2 | 81.5 / 106.2 / 106.2 / 106.2 | 59.4 / 73.9 / 73.9 / 73.9 | 11.8 / 18.5 / 18.5 / 18.5 | 6 |

### Reconexión nueva con pendientes originales

Por variante: 100 RECORDS + cinco retiros, cierre/reapertura offline byte a byte y sincronización posterior. Una muestra por variante; no se inventan p95 con n=1. El tiempo incluye restauración/autenticación real de la sesión y tiene resolución de polling de 25 ms.

| Variante | Pendientes | Inicio motor (ms) | Primer mark durable (ms) | Todos confirmados (ms) | Recibos/versiones comprobados |
| --- | --- | --- | --- | --- | --- |
| v0 | 105 | 121.8 | 944.9 | 6999.8 | 105 |
| v1 | 105 | 122.0 | 458.3 | 6524.1 | 105 |
| v2 | 105 | 130.5 | 472.4 | 6456.0 | 105 |

No se reconstruyen retrospectivamente los tiempos de la primera reconexión de 190 que quedaron sólo en memoria al fallar su fase posterior. Se conservan las aserciones de persistencia originales y se mide esta nueva reconexión identificada por separado.

## Incidencias conservadas y corrección del harness

1. Serie OPFS parcial cancelada: el observador anterior omitía métodos preparados de la fachada que preserva errores. Se archivaron resultados/perfiles; no se cuentan. Se corrigió sólo el observador. El control independiente verifica conteo sin SQL adicional, error primario/secundarios y BEGIN/COMMIT/ROLLBACK. La serie definitiva 360/360 usa perfiles nuevos.
2. Primer ensayo operacional: refresco RECORDS V1 rechazado por cobertura no verificable mientras se enviaban nuevas creaciones. La subrazón de RevisionReceiptError no quedó capturada por el puente; no se atribuye retrospectivamente un código exacto. La protección conservó datos y pendientes. Un refresco completo durante cambios remotos puede rechazarse sin autorizar limpieza; se requiere repetirlo cuando pueda comprobar cobertura estable, no degradar esa protección. Se repitió sobre la misma base/perfiles: drenaje y refrescos posteriores aprobaron en V0/V1/V2. No se relajó el contrato ni se confirmó snapshot incompleto.
3. Dos series online parciales fallaron al observar la fila (V1 y luego V2). La segunda dejó captura/DOM: el ACK había llegado y el grupo estaba contraído. El runner sólo intentaba abrir una vez antes de ACK. La primera no dejó DOM suficiente para afirmar la misma subcausa. La hipótesis inicial sobre timestamp oculto no basta para diagnosticarla: se conserva como observación incompleta; la segunda sí muestra el grupo contraído. Se conservan ambas como no aprobadas. El runner final consulta después del ACK y reabre el grupo existente si hace falta, sin forzar refrescos, sin aumentar el límite diagnóstico de 30 s y manteniendo la evidencia remota por fila. Las series controladas de 30+30 verifican el renderizado y cada efecto durable; la serie adicional de viewport verifica visibilidad real por separado. No hay cambio de UI o aplicación por estas incidencias.
4. Primer diagnóstico CPU inválido: la extracción omitió el adaptador revision-capable situado al final del archivo; cero muestras válidas. Se conserva separado. El diagnóstico corregido reutiliza ese adaptador exacto, los cuerpos/aserciones originales y completa cinco A + cinco B. No cuenta como aprobación original.

## Calidad y garantías

Suite Client completa: **3263 aprobadas, 100 opt-in omitidas**, 267 archivos (265 aprobados/2 omitidos). Typecheck, lint (0 errores/25 advertencias preexistentes), build de producción y diff-check aprobados. El bundle normal no contiene puentes/timing/sesión de diagnóstico; su hash se conserva en el agregado. Las herramientas de medición no forman parte del entrypoint publicado. Tras las mediciones se repitieron lint/diff-check, fetch y build normal. Entry/worker coinciden exactamente con el build anterior y no contienen hooks; se verificaron hashes de fuente; no se simula una nueva suite cuando el runtime no cambió.

Integraciones SQLite real + HTTP/Core/PostgreSQL:

| Grupo | Pruebas aprobadas | Fallidas | Omitidas | Exit |
| --- | --- | --- | --- | --- |
| catalog | 21 | 0 | 0 | 0 |
| preparation | 24 | 0 | 0 | 0 |
| attendance-day | 17 | 0 | 0 | 0 |
| receipts | 22 | 0 | 0 | 0 |
| records | 28 | 0 | 0 | 0 |

Son 112 aprobaciones focalizadas, incluidas 74 pruebas opt-in antes omitidas y 38 ordinarias ya cubiertas; no se suman las 38 dos veces. Restan 26 opt-in: 20 de consulta REPORT/PANEL y seis de repetición histórica con binario anterior, fuera del camino R1 y de esta iniciativa. No están deshabilitadas ni se anuncian aprobadas. El camino completo de lectura fuera de selección append permanece sin cambios; las pruebas de consulta no ejercitan la ventana R1. La repetición histórica corresponde a compatibilidad/política fuera de esta iniciativa, no se usa para certificar S07. Core no cambia: no se repite una auditoría general de su suite; sí se ejercitan sus rutas reales pertinentes.

Las 23 regresiones permanentes cubren lectura acotada/configuraciones compatibles, IDs literales, deduplicación, límite 200/fallback, prior raw, marcador nuevo/existente, alias presente/ausente, consumo único, scope/vista distintos y rollback mediante RAISE(ABORT) SQLite real con outbox intacta. El archivo original A/B conserva SHA-256 `c1b86274ec888d2255337d7880e0e687be0386ca25a1b4ffeeed6b8ef7e92b03`.

S01–S03, bases de edición, conflictos, recibos, clientRequestId y cleanup con cobertura verificada no cambian. Se ejecuta además convivencia de dos perfiles V0/V2 sobre Core vigente: una edición remota y una intención local incompatible producen conflicto explícito; se conserva exactamente una intención legítimamente pendiente, su clave, valor y base original. No se repite la auditoría S07 de dos bodegueros. Ausencia de pérdidas/duplicados/sobrescrituras se refiere a estos escenarios observados, no a una prueba absoluta de todos los usos posibles.

## Retorno y publicación futura

Core permanece en 4fa, con protecciones S01/S02; no volver al binario anterior vulnerable. El retorno de Client es 6de, preservando SQLite/OPFS, claves, comandos congelados, sesiones y recibos. El ensayo PWA V0→V2→V0→V2 exige shell/bundle identificados, un cliente por perfil y cinco pendientes idénticos en intención/clave/comando. Tras restaurar V2, los cinco se confirman con cinco registros y recibos/versiones PostgreSQL, sin duplicación. Bookkeeping de intentos puede cambiar legítimamente; no se promete igualdad byte a byte de campos de reintento durante red activa.

No borrar almacenamiento, desinstalar PWA, usar Clear-Site-Data ni restaurar/sobrescribir PostgreSQL. R1 no añade migración/formato/protocolo. El retorno conserva las protecciones publicadas S01–S03 y la compatibilidad bidireccional existente. Las pruebas usan builds diagnósticos con identidades sintéticas; no son publicaciones ni SHAs nuevos. El build normal sin hooks se valida aparte. Su entry SHA-256 es `6dc9a2aac7acc6771489558757c49779eb0a4e7d4f703bfa3c5319550f85bec7`. No hay prueba física Android/iOS ni equivalencia de latencia con todos los dispositivos de mina: Chromium instrumentado y una máquina son límites explícitos. No se realizó respaldo productivo ni trabajo de estrategia de respaldos.

## Respuestas de cierre

1. **Causa:** materialización repetida del historial y coste de puente/serialización/planificación bajo carga; V1 deja muchas llamadas redundantes y un margen pequeño.
2. **Entorno:** el puente Python/stdin y la carga CPU amplifican el coste. Las medidas anteriores identifican componentes; no autorizan un porcentaje exclusivo universal.
3. **OPCO:** la aplicación solicita datos históricos no necesarios y no-ops repetidos. R1 elimina ese trabajo sin reducir datos efectivos ni fronteras durables.
4. **Corrección:** selección por IDs compatibles y ventana append de una transacción con pruebas consumibles para omitir únicamente no-ops.
5. **Residual:** ningún timeout original en 130 ejecuciones V2 con carga por caso; no garantía absoluta y se declara el margen negativo de duración total de una muestra con hooks.
6. **Concurrencia:** V0 falla 60/60 bajo carga original y V2 aprueba; OPFS y reducción de llamadas permiten evaluar beneficio real, con negativos V2/V1 explícitos.
7. **Operador:** mejora la cola de búsqueda/selección medida y el commit local p95/p99, sin tocar UI; la siguiente captura no espera ACK. ACK y cola de consulta empeoran en algunas comparaciones, como se cuantifica. En interior mina la intención queda durable y el flujo puede continuar offline; no se debe repetir una captura sólo porque su consulta detallada tarde en actualizarse. No se promete un buscador ni un historial instantáneos.
8. **Regresiones:** hay diferencias negativas de ACK, consulta y algunas colas V2/V1; están cuantificadas arriba. No se observó regresión material de captura local ni de integridad. Las incidencias del harness y los rechazos seguros de cobertura quedan conservados, no se anuncian aprobados.
9. **S01–S03:** caminos de protección preservados; pruebas permanentes, suites, integraciones, conflicto y retorno verifican sus condiciones pertinentes.
10. **Producción:** conviene incorporar R1/V2 mediante una publicación controlada posterior: mejora preparación OPFS bajo carga (p95 A −25,1%, B −15,9% frente a V0), elimina el residual en las repeticiones originales observadas y conserva la integridad. No recomendaría desplegar V1 solo, dado su timeout residual reproducido. Esta tarea no autoriza desplegar.
11. **Etapa 2:** técnicamente cerrada para R1, con GO técnico y riesgos residuales documentados. No quedan bloqueos R1 técnicamente abordables pendientes. S07 continúa ALTA/etapa 3 y no se declara resuelto. No se incorpora R2 ni trabajo de respaldos.

## Evidencia reproducible

Agregados seguros: [validation/SYNC_CONCURRENCY_R1_20261220.json](validation/SYNC_CONCURRENCY_R1_20261220.json). Evidencia sintética original en `/tmp/opco-r1-20261220`; respaldo fuente/manifest/paquete fuera de Git, identificado al entregar. Se excluyen credenciales, env, datos productivos, DB, perfiles, logs, dependencias y dist del paquete fuente. El manifiesto identifica el patch y cada fuente; el hash del archivo se entrega por separado para evitar referencias circulares. Los antecedentes históricos del 19/12 se conservan y no se mezclan con los percentiles actuales.


## Identidad final, fuentes y respaldo

Fetch final en ambos repositorios: origin/main no avanzó. Client main/origin/main/HEAD de la rama candidata siguen en 6de201a6e0ccb5d31c82eb2d25561be573e88531 (candidato sin commit); Core main/origin/main/HEAD del worktree publicado siguen en 4fa0fa578e2844e2988a4ea471d9891991e5279e. Ambos main siguen origin/main, pull.ff=only y divergencia 0/0. Los HEAD antiguos de otros worktrees no se movieron.

Runtime final: local-db.ts SHA-256 `9aa4ba2d264d63e4541f69e305d001a4e64eca152166109c14cabf48537bd28b`; state-update-v10-storage.ts SHA-256 `d0c13f76036fd9221cdb4e174e31d2362c86bda6e9c04bd78f6b91645332e487`. Las dos fuentes permanecieron iguales durante los gates finales, suite y build. Package/configuración y A/B originales son idénticos al base. El respaldo fuente/manifest está en `/home/dannysilver/.codex/backups/opco-r1-stage2-20261220-final`; archivo `.tar.gz` y `.sha256` adyacentes. El paquete es de código/evidencia segura, no un respaldo PostgreSQL. No se añade su propio hash al informe incluido para evitar circularidad.
