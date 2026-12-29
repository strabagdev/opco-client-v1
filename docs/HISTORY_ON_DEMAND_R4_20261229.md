# R4 — historial complementario bajo demanda

Base: b633d7deb6fbbd88d25e21973d1f588050d24874. LBO Client:
9157839fd0a42b7510290373df36c8a43d2165d5, versión2026.12.27.1.
Core compatible sin cambios: b94ff9ea433cee4fdf50c94904314f1e50fd994e.
Sin nueva versión ni publicación. R0/R1/R2/R3 conservados externamente.

## Separación funcional

- Operación: identificación preparada y registro sobre SQLite+pendientes; advertencias
  operativas actuales al clic. Ninguna decisión depende del historial visual.
- Mantenimiento: sincronización, recepción de novedades, snapshots, recibos,
  indicadores de pendientes y conflictos permanecen activos sin historial.
- Consulta: Ver historial / Actualizar historial lee SQLite actual; cerrar desmonta
  la lista y retira sólo su resultado visual. La fotografía abierta conserva aviso
  explícito y no se reconstruye por cada captura, ACK o sincronización.

Se aplica por capacidad a AttendanceWorkflow sin calendario. No se aplican nombres,
IDs o contratos particulares. Calendario operativo conserva lista inmediata;
STATE_UPDATE genérico y RECORDS conservan su recorrido indispensable. Filtros,
detalle, edición y sus validaciones originales se conservan en la consulta abierta.
Conflictos y recuperación no dependen de abrirla. No hay migraciones ni protocolo nuevo.

## Cobertura técnica exacta

3404 pruebas aprobadas /100 opt-in omitidas; typecheck aprobado; lint sin errores,
25 advertencias preexistentes; build de producción y diff-check aprobados.
Primera suite:3401 aprobadas,2 fallos de fixture AST por dependencias nuevas no
inyectadas; se añadieron sólo las constantes del contexto, sin cambiar expectativas.
La suite final incluye la nueva cobertura de tickets, resultados tardíos, montaje
cerrado, consulta local con pendientes, indicadores y guardas de ámbito/sesión.

La RED de R3 se conserva externamente. Se adaptó su expectativa de presentación
al contrato autorizado: una consulta explícita válida sobrevive a una nueva búsqueda;
no publica si se cierra, sustituye o retira el ámbito/sesión. Integridad e identidades
no cambiaron. Los archivos originales anteriores a la adaptación están preservados.

## Recuperación integrada

Perfil original reservado:253 hashes sin cambios. Se utilizó copia separada,
mismo origen y SQLite/OPFS; Core bloqueado hasta comprobar las diez claves y filas.
R4 consultó los pendientes offline; abrir/actualizar/cerrar/reabrir conservó datos
 y búsqueda. Reconexión automática:10 recibos únicos,160 registros remotos totales,
cero pendientes y PRAGMA integrity_check=ok. No se generaron capturas sustitutas.
La adopción diagnóstica de esa copia bloqueó SW para servir el binario nuevo;
no equivale a validar una actualización PWA productiva. Los recorridos limpios
utilizan el service worker normal. Primeros intentos de instrumento preservados:
referencia temprana a función y contador no inicializado; no eran errores del producto.

## Fundamentos (sólo alcance comprobado)

|Punto|Estado|Evidencia / límite|
|---|---|---|
|0.1 Local-first|Aplicado en captura preparada|SQLite+pendientes y consulta offline; no certificación universal de otros renderers|
|0.2 Independencia|Aplicado|Historial cerrado no ejecuta su lectura; mantenimiento operativo sigue activo|
|0.3 Separación|Aplicado|Identificación, habilitación, reglas y consulta tienen recorridos separados|
|0.4 Consistencia|A1 conservado|Versiones de alias y pendientes comprobados en SQLite; tickets evitan publicación retirada|
|0.5 Genérico|Aplicado por capacidad|Sin nombres/IDs particulares; excepciones operativas explícitas|
|0.6 Continuidad|Aplicado en recorrido preparado|Persistencia precede a foco/primer carácter; métricas integradas en respaldo|

C1 conserva consolidación de indicadores/equivalentes y elimina directamente la
necesidad de reconstruir el historial cerrado. Esto no suprime el trabajo necesario
de almacenamiento, conciliación o sincronización ni asegura que todo ACK sea sin cambios.
C2 de evolución arquitectónica queda fuera. No se declara cumplimiento universal.

## Preparación posterior y retorno

Reanudar preparación sólo tras revisar la evidencia final del respaldo R4. Seleccionar
archivos funcionales, pruebas y documentos del manifiesto, excluyendo laboratorio,
credenciales, perfiles, dist e instrumentación. La versión visible sigue sin cambios.
No se autoriza commit/publicación en esta intervención.
Sin cambios de esquema/protocolo, el retorno conserva SQLite, outbox y recibos;
no limpiar almacenamiento ni restaurar PostgreSQL. Una actualización binaria/PWA
requiere el procedimiento seguro A01.1 y aprobación posterior. En terreno comprobar
habilitación, advertencia legítima, dos capturas y primer carácter/foco, consulta
histórica offline y sincronización posterior, sin pruebas masivas productivas.

## Comparación integrada nueva

Banco idéntico:500 personas sintéticas,150 retiros/30 días/5 por día; estrés
600 registros con455 en fecha actual. R3 y R4 secuenciales, Chromium+SQLite OPFS
real y PostgreSQL16 local, Core b94 ya construido. Diez capturas por celda,
sin esperar ACK previo; primer carácter real mediante CDP y foco automático.

Ciclo selección→primer carácter siguiente, milisegundos, mediana/p95/máximo:

|Escenario|R3 preservado|R4|
|---|---|---|
|Normal|346/571/571|258/999/999|
|20 pendientes|329/452/452|247/589/589|
|Historial600|2384/2944/2944|358/1126/1126|

Todos los valores, incluidos los desfavorables, se conservan. N=10: p95 equivale
al máximo por rango más próximo; no demuestra distribución poblacional ni una
regresión estadística del extremo normal. Máximo normal R4:731ms en cola de
save y10ms ejecutando save, coincidente con transacción de presentación de sujetos
de fondo (772ms), sin lectura del historial visual. Subsiste contención legítima
de mantenimiento atómico; no se promete latencia constante ni cero cola SQLite.
Las seis fases, muestras individuales, recursos y trazas quedan en el respaldo.
El tiempo hasta siguiente Registrar incluye búsqueda/selección automatizada del
siguiente sujeto; no debe confundirse con el instante de aceptar el primer carácter.

Trazas desde su instalación, incluyendo mantenimiento hasta reconciliación:
R3 normal/20pendientes/history600 invocó79/45/40 veces listStateUpdateLatest;
R4 invocó0/0/0. No es un conteo universal por captura ni incluye toda la sesión.
En offline R4, cero mientras cerrado y una consulta explícita de lista (71,59ms
al método; no es latencia total de pantalla). Pendientes, conflictos y lecturas
operativas/sincronización siguen siendo necesarios y no se cuentan como trabajo
exclusivamente visual. Cero reconstrucciones de lista cerrada está cubierto por
no invocar su lector y no montar su componente.

## Disponibilidad efectiva e incidente original

30 capturas adicionales,10 online/10 offline/10 GET Core+2000ms, precarga y
sincronización activas al preparar el recorrido; desconexión real en offline.
El botón se pulsa por CDP al detectar la primera trama habilitada, sin usar la
espera automática del click de Playwright para medir disponibilidad. La persona
no se retrasa artificialmente. Contexto obligatorio preparado y válido.

Mediana/p95/máximo (ms):

|Etapa|Online|Offline|GET+2000ms|
|---|---|---|---|
|Selección→persona visible|11,75/14,07/14,07|12,96/14,18/14,18|13,17/25,84/25,84|
|Persona visible→Registrar habilitado|0/0/0|0/0/0|0/0/0|
|Clic→lector operativo|0,16/1,25/1,25|0,13/0,97/0,97|0,12/2,91/2,91|
|Clic→respuesta de negocio|39,56/89,46/89,46|30,27/39,91/39,91|29,61/75,75/75,75|
|Clic→primer carácter siguiente|144,85/180,59/180,59|84,60/486,69/486,69|117,23/598,59/598,59|
|Ciclo selección→primer carácter|164,59/202,50/202,50|100,98/505,59/505,59|134,44/617,81/617,81|

Cero indica misma trama visual, no trabajo computacional nulo. Persona→lector
incluyendo la entrega del clic por CDP fue8,15/11,65/11,65ms online,
6,56/10,03/10,03 offline y5,91/18,88/18,88 con GET demorado.
No hubo dependencia del GET/ACK para habilitar ni completar persistencia local;
esto no equivale a ausencia de actividad de red de fondo.

Repetición de la misma persona incluida en cada serie: el segundo intento leyó
la entrega anterior, incluso pendiente offline, y solicitó confirmación legítima.
La espera por completar contexto requerido, autorización/preparación suficiente,
confirmación de advertencia, conflicto o edición válida conserva su semántica.
No se autorizan entregas incorrectas para cumplir metas visuales. Cancelación y
validaciones/edición están cubiertas por la regresión automatizada existente.
Novedades remotas reales incorporadas a SQLite en las dos series conectadas,
aunque el historial permaneció cerrado.30 recibos únicos,175 registros por
banco tras capturas y trabajo de fondo, cero pendientes e integridad SQLite ok.

Serie comparativa offline R3:243.96/914.58/914.58ms de ciclo (ver valores exactos en
metrics.json); R4:212/242/242ms. No se toma la prueba visual automática fallida de
R3 como aprobación: sólo el almacenamiento/recibos y sus tiempos comparativos.

## Decisión

GO técnico para retomar preparación de liberación de R4, acotado al recorrido
comprobado, sin autorizar publicación. A1/B1/C1 y consulta bajo demanda integrados.
No se encontró defecto funcional bloqueante dentro del alcance. Riesgos residuales:
colas puntuales de mantenimiento atómico, muestras pequeñas,100 opt-in no ejecutadas,
y ausencia de una jornada real completa o actualización PWA productiva en este banco.
El rendimiento extremo normal/20pendientes tiene máximos mayores que R3, pese a
menores medianas; no se ocultan ni se convierte esa muestra aislada en garantía
estadística. El caso600 mejora marcadamente y el incidente de habilitación no
reaparece. C2 arquitectónico universal queda fuera, no bloquea este cierre acotado.

Pendiente de autorización posterior: seleccionar versión, preparación final de
liberación, respaldo operacional, commit/integración/push, despliegue y smoke en
terreno. Ninguna de esas acciones se ejecutó aquí.
