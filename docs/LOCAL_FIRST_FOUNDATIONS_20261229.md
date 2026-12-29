> Antecedente histórico R3. Su decisión NO-GO y expectativa de refresco automático fueron sustituidas para R4 por la consulta explícita autorizada. Ver `HISTORY_ON_DEMAND_R4_20261229.md` para el estado vigente; la prueba y el perfil originales permanecen preservados.

# A1 + B1 + C1 — cierre parcial / NO-GO integrado — 29-12-2026

## Decisión

**NO-GO del candidato integrado.** A1 está cerrado. B1 y su integración con C1 no conservan todavía la actualización visible del historial durante capturas offline continuas. El último punto independiente funcionalmente validado es **R1: C2+A1**; no se autoriza ni inicia una liberación parcial automáticamente.

Base de trabajo `b633d7deb6fbbd88d25e21973d1f588050d24874`, LBO Client `9157839fd0a42b7510290373df36c8a43d2165d5`/2026.12.27.1 y Core `b94ff9ea433cee4fdf50c94904314f1e50fd994e`. No cambia Core, producción, protocolo, esquema, políticas FACT/STATE, claves, outbox ni versión visible.

## Tiempo y condición de cierre

Inicio registrado03:41:38UTC; última prueba RED01:39:57Chile/04:39:57UTC, terminada04:39:58. Entre herramientas se observó después11:32:51UTC, confirmado por reloj11:33:06UTC. El límite absoluto05:11:38UTC ya estaba vencido. No se presume que ese salto haya sido trabajo activo ni se reinicia el presupuesto: se detienen las correcciones y se preserva el avance. Sólo se completan documentación, conservación y cierre del laboratorio.

## Resultado de implementación

- **A1 cerrado:** las representaciones físicas del mismo ID remoto se comparan por versión remota válida dentro del ámbito compatible. El empate prefiere la representación canónica y una identidad local estable; nunca el orden de inserción. Los envelopes y la elección del registro lógico actual conservan su semántica; pendientes y eventos FACT distintos no se fusionan. RED original reproducida y GREEN;85 pruebas dirigidas iniciales y typecheck aprobados. R1 preservado y recuperación/hash verificados.
- **B1 parcial:** nuevas altas preparadas MULTIPLE/MULTIPLE_WITH_WARNING sin calendario ya no consultan el historial completo al seleccionar. La información visible reutiliza la proyección del día; MULTIPLE no evalúa repeticiones; WITH_WARNING mantiene una lectura acotada vigente al registrar, incluye pendientes, falla de forma segura y exige confirmación. Edición/calendario/no preparado conservan recorridos anteriores. Falta cerrar la vigencia de la proyección informativa usada por esta reutilización.
- **C1 acotado implementado, cierre integrado pendiente:** consolida solicitudes locales sobre idéntica historia de escrituras de la misma conexión SQLite. El token `total_changes()` no certifica permiso, cobertura o frescura remota, no persiste registros ni crea otra fuente de verdad. Escrituras, metadatos, reapertura e invalidaciones obligan a releer; solicitudes de versiones distintas se serializan. No se suprimen sincronización, GET, recibos ni controles. Control comprobado:8 solicitudes equivalentes,8 reconstrucciones/99 lecturas en R2 frente a0 reconstrucciones adicionales/8 consultas pequeñas de prueba en R3 después de una proyección vigente; sin escrituras de contenido en ese control. No significa cero trabajo tras cualquier ACK: IDs/versiones/estados/cobertura pueden exigir actualización.

## Bloqueante único restante y corrección mínima

La primera comparación completó80 capturas y30 de disponibilidad con persistencia/recibos correctos, pero el examen de la publicación del día detectó una guarda asociada al borrador. Se añadió una RED que exige conservar la elegibilidad del refresco después de empezar el siguiente borrador; se cambió sólo esa guarda a sesión/ámbito y pasó la regresión (45 pruebas dirigidas). Mensajes/feedback conservan la guarda del borrador.

La comprobación UI offline del siguiente banco siguió fallando: no apareció la nueva entrega en «Registros de esta persona» antes de reconectar. Existe otra guarda en `refreshLocalDayState`: captura `requestSequenceRef` antes de sus lecturas y rechaza el resultado cuando escribir el siguiente RUT incrementa ese contador. Una nueva RED SQLite confirma que un refresco local válido del mismo ámbito no publica si cambia únicamente esa generación de búsqueda. **Esta segunda corrección no se implementó.**

Corrección mínima pendiente: separar la publicación de la proyección puramente local del contador de búsqueda/borrador, preservando sesión/autorización, propietario, contrato, experiencia, configuración y fecha, y manteniendo el rechazo de respuestas remotas/requests explícitos retirados. No quitar globalmente las guardas ni cambiar políticas. Convertir esta RED en GREEN y repetir la comprobación visual offline y los controles/ciclos afectados; no hace falta otra auditoría general.

## Validación y sus límites

- Corrida integral anterior:3395/0/100 opt-in; tras la primera guarda: **3396 aprobadas,0 fallos,100 opt-in omitidas**. Después se añadió la nueva RED, que falla; no se presenta3396 como aprobación del estado final.
- R2 independiente: typecheck y64 pruebas dirigidas aprobados antes del hallazgo UI. R2 no se recomienda como candidato integrado porque comparte esa publicación retirada por búsquedas.
- Typecheck, lint0 errores/25 advertencias previas, build de producción y diff-check aprobados antes de añadir la última RED. El código funcional posterior no cambió; la nueva prueba demuestra un defecto no cubierto.
- La primera ejecución restringida registró EPERM en listen/spawnSync y dependencias faltantes en fixtures de callback; se conservaron los logs y se corrigieron permisos/fixtures sin debilitar expectativas. Las corridas completas posteriores aprobaron.
- Primera pasada:80 comparativas verificadas y30 de disponibilidad,0 pendientes finales/duplicados técnicos, OPFS/SQLite y PostgreSQL reales. Incluyó reapertura, repetición independiente del mismo sujeto y cambios remotos. Es evidencia de esa pasada, no una certificación del candidato final.
- Segunda pasada:60 capturas online verificadas en los seis grupos normal/20 pendientes/historial600. Diez capturas offline R2 fueron durables, pero falló la comprobación UI antes de reconectar; R3 offline y nueva serie de disponibilidad no se ejecutaron. El perfil y sus operaciones no se borran ni se sustituyen.
- Sin nuevas matrices generales de compatibilidad: formatos/protocolo permanecen iguales y se reutiliza evidencia previa aplicable; Coreb94 se usó en los bancos reales. No se certifica el cierre integrado de recuperación/rollback de esta variante pendiente.

## Rendimiento de la segunda pasada

Misma configuración sintética500personas/150 históricos/30días/5 diarios; estrés600 con455 en el día visible29/12. Chromium, una pestaña por perfil, SQLite/OPFS/PostgreSQL reales. Diez muestras por grupo: p95 por rango más próximo coincide con máximo; no es una estimación robusta de producción. Ciclo medido individualmente selección→primer carácter, con confirmación automatizada equivalente, sin tiempo humano ni esperar ACK anterior.

| Variante/carga | n | Mediana / p95 / máximo ms | Integridad y reconciliación final |
|---|---:|---:|---|
| R2/normal | 10 | 507.2 / 973.6 / 973.6 | Sí |
| R3/normal | 10 | 406.9 / 485.0 / 485.0 | Sí |
| R2/sync | 10 | 445.2 / 1616.5 / 1616.5 | Sí |
| R3/sync | 10 | 351.0 / 1388.5 / 1388.5 | Sí |
| R2/history | 10 | 2272.6 / 2792.5 / 2792.5 | Sí |
| R3/history | 10 | 1995.8 / 2431.9 / 2431.9 | Sí |
| R2/offline | 10 | 251.0 / 329.1 / 329.1 | No: capturas durables; validación visual interrumpida |

Referencias históricas, no corridas nuevas emparejadas: LBO normal2258/4622/4622,20pendientes1125/1369/1369,historial6004917/7844/7844; C2 normal431/717/717,20pendientes358/842/842,historial6002734/3088/3088. Las muestras individuales y resultados desfavorables de ambas pasadas se conservan. No se emite GO de rendimiento integrado mientras falle la preservación de antecedentes.

Disponibilidad anterior a la última guarda:30 muestras,10 online/offline/GET+2000ms. Persona y botón habilitado aparecieron en la misma trama (diferencia visual0ms, no ejecución de coste cero). Manejador tras clic mediana0,145/0,108/0,103ms; respuesta visible42,1/28,9/28,8ms; siguiente carácter149,5/76,0/77,8ms. Cero GET de búsqueda/identidad dentro de selección→siguiente carácter; fuera hubo12 intentos/lecturas de protocolo de sincronización y1 búsqueda parcial. No se afirma cero GET en toda la sesión ni se reutiliza esta disponibilidad como medición exacta de la variante actual.

## Fundamentos y respuestas operacionales

| Punto | Antes | Cierre | Evidencia/brecha |
|---|---|---|---|
|0.1 Local-first|Parcial|Parcial|Captura/advertencia leen SQLite+pendientes, pero la proyección visible puede quedar atrasada.|
|0.2 Independencia|Parcial|Parcial|Registrar preparado no espera antecedentes/Core; búsquedas todavía retiran una actualización necesaria del día.|
|0.3 Responsabilidades|Parcial|Parcial|Primera guarda separada; contador de búsqueda sigue indebidamente ligado a proyección local.|
|0.4 Consistencia|No cumple por alias|Parcial global; A1 cumple|Alias resuelto; falta coherencia de publicación visible.|
|0.5 Genérico|Cumple|Cumple|Corrección en lectores/infraestructura y políticas, sin casos por nombre de servicio.|
|0.6 Continuidad|Parcial|Parcial|Commit precede al primer carácter; los antecedentes del siguiente registro no quedan acreditados.|

Identificación preparada consume catálogo local y conserva el estado actual que muestra junto al sujeto; no necesita otra consulta anticipada del historial completo. Los antecedentes informativos se reutilizan desde la proyección existente, cuya guarda queda pendiente. Registrar puede iniciar sin esa lectura, pero la advertencia usa una lectura SQLite actual, no supone cero ante errores ni omite pendientes. Esa consulta al clic ya existía: se elimina la anterior, no se añade otra. La operación durable queda en SQLite/outbox antes de devolver foco; ni ACK ni reconciliación son requisito de esa liberación. No se certifica todavía la información visible de la siguiente captura.

Sin escrituras/invalidaciones nuevas pueden consolidarse solicitudes equivalentes; outbox vacía no prueba ausencia de novedades remotas. Una confirmación equivalente conserva recibo, ID, versión y estado; si esos datos cambian debe actualizarse la proyección. No hay un número universal de reconstrucciones por ACK y no se afirma haber evitado cada UPDATE equivalente. Cambios reales invalidan la prueba; el problema restante es publicar su resultado cuando cambia sólo la búsqueda. La homogenización de otros recorridos online (intervención C2 de evolución) sigue expresamente postergada.

## Recuperación y estado final

R0 original preservado (NO-GO por alias); R1 C2+A1 es el último punto independiente validado. R2 y R3 intermedios se conservan como avances no aprobados integralmente; sus etiquetas técnicas anteriores no sustituyen el hallazgo UI. La recuperación deR0/R1/R2-final-guard se comprobó aplicando el parche desdeb633 y verificando hashes de todos los archivos. El avance final conserva la nueva RED sin cambiar su expectativa.

El respaldo externo contiene manifiestos, archivos/patches reproducibles, pruebas y métricas. No incluye node_modules,dist,.env,credenciales ni copias redundantes de PostgreSQL/perfiles. El perfil sintético pendiente permanece reservado en `/tmp/opco-a1b1c1-final-lab-20261229/profiles/final-secondary-v3-offline`; no se reconectó para ocultar el fallo ni se crearon capturas sustitutas.

Sin commit,push,tag,despliegue o nueva versión; Core y producción intactos. No iniciar otra investigación. **Próximo paso único: corregir y validar la guarda local del día descrita, previa continuación autorizada.**
