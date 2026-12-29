# R5 — C2 acotado: uniformidad operativa

R4 es el candidato aprobado e independiente; su manifiesto SHA256 es
3c6cdd2f55f2263b9bfeb639693d3cd524aa013d1de2b9c04ccf3bf1b2b5ac1a.
R5 se construye por replay de su parche desde b633d7d en worktree aislado,
sin commits ni nueva versión. Core b94ff9e permanece intacto.

## Recorridos y clasificación

|Recorrido|R4 online/offline|R5|Clase / dependencia conservada|
|---|---|---|---|
|STATE_UPDATE compuesto: alta/edición admitida|SQLite en ambos; online espera resumen+sync+GET con isSaving|Mismo escritor; libera después de commit+publicación local; sync/lifecycle existente en fondo|A: espera secundaria eliminada|
|STATE_UPDATE simple preparado|POST directo online /SQLite offline|SQLite+outbox en ambos si definición ready, mismo owner/contrato/vista/config|B: sin doble POST/outbox; base original preservada|
|Consulta STATE_UPDATE preparada|GET online /lector local offline|Lector local primero; mantiene GET existente para novedades y cache, vuelve a proyectar SQLite+pendientes|B: GET deja de condicionar interacción local suficiente|
|Attendance: edición preparada sin calendario|GET adicional online incluso con copia sincronizada /local offline|Copia local exacta y misma base en ambos; Core conserva conflicto optimista al sincronizar|B: no se adopta una versión remota posterior silenciosamente|
|Attendance: alta preparada múltiple|SQLite y continuidad R4|Sin cambio funcional|Evidencia R4 reutilizable, control de regresión dirigido|
|Identidad compuesta incompleta/ausencia no acreditada|Requiere contexto/prueba|Mismos campos, definición, opciones, cobertura; sin inventar identidad|C: preparar contexto cuando falta prueba; cobertura existente habilita al completar|
|Sin definición local compatible|Comprobación remota /preparación requerida|Se conserva fallback remoto; no se inventa soporte offline|C/D: información insuficiente|
|401/403 explícito|Error de autorización|Retira interacción local del ámbito/generación; sólo respuesta remota válida la rehabilita|C: no es evidencia de protocolo antiguo ni permiso offline|
|Calendario operativo Attendance|Contrato de fecha/horario y revisión existentes|Excluido de la nueva preferencia de edición local; recorrido anterior intacto|C/fuera de cambio: no se sustituye revisión temporal indispensable|
|Resolución explícita de conflictos/horarios|Decisión y feedback de resultado|Mecanismos originales conservados|Fuera del guardado ordinario intervenido; no se cambia política de resolución|
|RECORDS|Motor propio|Sin cambios|Fuera de alcance|

## Garantías

- isSaving y el ticket de doble envío cubren validación y commit local, nunca una
  promesa optimista sin persistencia. Error SQLite conserva editor y no comunica éxito.
- Guardado local y aceptación de Core son diferentes; feedback local-saved y
  diagnósticos/recuperación compartidos conservan la entrega posterior.
- Respuestas antiguas de guardado/lectura no publican en otro ámbito o sesión.
  No se lanza un GET de posguardado propietario del editor anterior: el lifecycle
  existente publica la actualización vigente y admite trabajo nuevo (V2.1).
- El lector compartido expone localExpectedUpdatedAt para todo pendiente STATE,
  no sólo para horario/FACT. Dos RED comprobaron que antes faltaba esa base;
  ahora una creación pendiente conserva null y una edición su versión original.
  Las filas sincronizadas siguen exponiendo su versión remota sin cambio.
- Las ediciones mantienen expectedUpdatedAt/localExpectedUpdatedAt y la identidad;
  no se regenera una clave para eludir una operación enviada o un conflicto.
- No cambian SQLite, migraciones, outbox, recibos, snapshots, permisos del motor,
  FACT/STATE, políticas de repetición ni coordinador/equidad.
- La proyección local no renegocia capacidades. Mantiene la indicación de lote
  compatible y la respuesta remota actualiza esa indicación; Core valida su fingerprint.
- Historial R4 sigue bajo demanda, sin reconstrucción automática cerrada. Calendario
  y listados operativos conservan sus funciones.

## Validación y preservación

R5.0 reproduce40 hashes R4; R5.1 preserva la eliminación de espera poscommit
validada RED/GREEN con20 pruebas dirigidas. R5.2 conserva la uniformidad implementada
con108 pruebas dirigidas iniciales y nueva cobertura de autorización, lectura
local previa al GET, doble clic y base fijada. Los conteos se superponen y no se suman.
Resultados finales, muestras, checks, matriz y decisión en respaldo R5 final.
R4 no se modifica ni se publica. Ningún punto parcial se declara apto únicamente
por ser más reciente. No hay publicación ni asignación de versión en esta intervención.

## Cierre definitivo de esta ejecución

**B — GO técnico de R4; R5 preservado, no recomendado todavía para sustituirlo.**
El código final R5 pasó3417 pruebas, cero fallos,100 opt-in omitidas, typecheck,
lint(0 errores/25 advertencias preexistentes), build y diff-check. Ambos bancos
STATE_UPDATE (simple/compuesto) completaron20 altas por variante, ediciones
confirmadas, conservación de identidad remota, offline/reapertura OPFS y cero
pendientes finales. R5 conservó base null al editar una creación STATE nunca enviada;
la sustitución de clave por cambio explícito del cuerpo antes de dispatch es la
regla existente: clave vieja sin recibo, sucesora con1 recibo, sin duplicación.
No se aplica esa conclusión a FACT ni a envíos ya iniciados.

Con GET/POST+2000ms, Guardar→primer carácter mediana/p95/máximo:
simple R4 2134,09/2164,88/2164,88ms; R5 100,42/120,07/120,07ms.
Compuesto R4 4450,74/5114,56/5114,56ms; R5 72,65/145,95/145,95ms.
N=10 por celda, no garantiza distribución productiva. Commit→liberación compuesto
mediana4396,79ms R4 frente8,81ms R5. La confirmación HTTP y resolución explícita de
conflictos se midieron por separado; no se presenta guardado local como ACK.

Pendiente concreto: completar control de edición Attendance y control normal R5
con el instrumento existente. Diez capturas normales de R4 fueron verificadas;
la apertura del editor R4 llegó a habilitar Actualizar, pero dos intentos del
instrumento no localizaron Observación, por lo que no ejecutaron la edición ni
llegaron a la variante R5. No es evidencia de regresión R5 ni aprobación de esa
ruta. Se preservan fallos y muestras; no repetir las80 altas STATE ni sus suites
sin cambio de código relevante. La cobertura automatizada de edición preparada
Attendance está GREEN; falta la comprobación integrada en navegador.

R4 mantiene sus40 archivos y manifiesto originales intactos, recuperable sin R5.
R5 y puntos intermedios quedan con parches/manifiestos/replay. No se inicia otra
corrección ni publicación. No hay nueva versión, commits, push, tags o cambios de
Core/producción. Datos y perfiles sintéticos se conservan; servicios propios cerrados.
