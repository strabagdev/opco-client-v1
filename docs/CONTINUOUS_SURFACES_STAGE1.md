# Superficies continuas — integración, etapa 1

Candidato local sobre Client `2fe6ba2b1741f58dd7bceec880f52827fda0e91a`.
R1 y R2 permanecen intactos. No sustituye la revisión ni la publicación autorizada
por separado. No se cambia versión humana ni protocolo C-15 en este lote visual.

## Alcance

Una cabecera muestra experiencia asignada y contrato. Un contexto estable retira
sólo los títulos redundantes de los renderers bajo el shell; utilizados por separado
conservan sus títulos. El Stack y el proveedor de navegación mantienen su posición
sin claves por ancho ni ramas con instancias alternativas de contenido.

La proyección de navegación asignada se comparte entre el lateral (desde 1200 px)
y el menú plegado. El punto de corte de los contenidos permanece en 900 px. Nombres
completos, contrato, cuenta, salida, preferencias de tema, versión y Diagnóstico
siguen accesibles. Inicio retira sus tarjetas sólo cuando el catálogo completo
coincide con el de navegación; mantiene la recuperación y errores existentes.
Análisis conserva la política online y sus guardas de rutas; offline sus enlaces
son visibles, deshabilitados y sin href, con la indicación de conexión requerida.

El estado global usa el modelo existente de conexión y actividad: espacio fijo
para el círculo, sin barra de progreso ni textos transitorios que cambien la altura.
Un marcador persistido running sin actividad del runtime no anima el indicador.
Pendientes, conflictos y fallos conservan una entrada a Diagnóstico. Online describe
conexión; no acredita commit ni ACK. El diagnóstico conserva el detalle completo.
No se agregan consultas, suscripciones de datos, temporizadores o disparadores de
preparación. El efecto nuevo únicamente devuelve el foco al cerrar el menú web;
Modal conserva su captura de foco y manejo de Escape. SafeAreaInsetsContext utiliza
el proveedor existente, sin observadores adicionales.

## Paleta y alcance visual

La precisión visual del 30/11 reutiliza los roles existentes: canvas/cabecera blanco,
surfaceAlternate de navegación #F8FAFC, surfaceSubtle de campos #F1F5F9, texto
#0F172A/#475569, acción #2457D6, selección #E9EFFD y separador #E2E8F0. Se conservan
los pares semánticos y la paleta oscura; siguen las comprobaciones de contraste.
No se añaden degradados ni sombras decorativas. Se ajusta pintura de controles
compartidos y campos de Attendance sin moverlos ni alterar handlers o geometría.
Los marcos interiores previos de Attendance no se rediseñan en esta etapa.

## Estado e interacción

Attendance conserva su estructura interior, formularios, handlers, reglas de
confirmación, calendario, selección y diálogo. Sólo se oculta su encabezado repetido.
Redimensionar no navega ni cambia la identidad del renderer. Abrir el menú transfiere
el foco al modal; al cerrarlo vuelve al control que lo abrió, o al contrato si aquél
ya no es visible. No se pretende mantener el foco simultáneamente en el formulario
y en un menú modal. La selección y el borrador del formulario permanecen montados.

Se mantienen los mecanismos existentes de cambio de contrato/navegación y C-15.
Limitación previa: no existe una guarda global de borrador para toda navegación o
cambio de contrato. No se añade una dentro de este lote visual. Una navegación real
puede abandonar el formulario; no debe confundirse con abrir/cerrar menú o cambiar
ancho. Las confirmaciones de actualización/recarga C-15 permanecen intactas.

## Validación y límites

La entrega incluye inventario exacto, controles de código y escenarios de Chromium
sobre el artefacto compilado con caché aislada y SQLite/OPFS real. API y autenticación
sintéticas se identifican por separado: no certifican integración Core/PostgreSQL,
ACK productivo, dispositivo físico, Safari ni comportamiento native. Los escenarios
incompletos del arnés se conservan y no se contabilizan como aprobados.

Al bloquear Análisis offline, el contenido utiliza el aviso existente en el lugar
de la acción bloqueada; la cabecera compacta no lo reemplaza por sólo un estado.
El título de la experiencia no se repite dentro de ese bloqueo.

La reducción visual no altera observadores de sesión, sincronización, permisos,
almacenamiento, API, recursos del service worker ni el protocolo de actualización.
Las comprobaciones de versión al abrir el menú siguen siendo las de C-15 existentes.

## Continuación: detalle y evidencia conservada

Se conserva intacto el árbol original 412080bd. La traza del bundle compilado
identifica la causa del cierre al reconectar: los mismos estados recibidos de Core
se restauran localmente con otro orden de propiedades del objeto. JSON.stringify
producía claves distintas, descartaba temporalmente las filas compatibles y retiraba
el grupo abierto. No cambió el usuario, contrato, fecha, opción ni definición.

La lista utiliza ahora revisionCanonical, ya existente, para las claves de lectura,
ámbito de presentación, grupo y datos del detalle. Conserva todos los valores y el
orden de los arrays. No cambia la definición persistida, recibos, registro, payload,
identidad ni comando. No se añade caché, estado, observador o mecanismo de lectura.
Un cambio real de campo/opción/ámbito y la retirada de la generación de sesión siguen
invalidando la presentación. El componente de fila y su consumidor de lectura local
no cambian. No se redistribuye el interior de Attendance.

La regresión falla antes y pasa después; también se conserva la prueba de cambio
real de opción que exige retirar filas incompatibles. Se añaden comprobaciones de
registro eliminado o sustituido, autorización retirada y respuestas pendientes que
no pueden restituir filas eliminadas. En el código compilado se retiene el borrador
y la misma confirmación durante reconexión con respuesta retenida; cancelar conserva
el borrador y no crea intenciones. Cerrar explícitamente el detalle mientras su
lectura está pendiente no permite que la respuesta lo abra de nuevo; un resultado de
un contrato anterior tampoco se publica en el nuevo ámbito.

La traza de React distingue el grupo del renderer: base y candidato original
registran desmontajes del grupo, ningún desmontaje de Attendance y ningún clic en
Ocultar detalle. La referencia normalizada del registro es la misma antes y después.
La corrección conserva grupo y apertura hasta terminar tanto lectura como hidratación
visual. La API remota y la caché pueden representar la misma referencia con aliases
distintos; no se interpreta eso como una nueva alta o sustitución. Es una causa
demostrada en entorno sintético, sin atribución al dispositivo del operador.

Se conservan seis capturas del código real (desktop, tablet y móvil en claro/oscuro)
para revisión visual. No se redistribuye el interior de Attendance. Las capturas
muestran datos sintéticos; no son integración Core/autenticación reales.

Primera suite anterior: 2869 aprobadas, una fallida por la ubicación previa del
contrato, 100 omitidas. Segunda: 2868 aprobadas, dos fallidas, 100 omitidas: una
expectativa de paleta anterior y un vencimiento de 5000 ms en
state-update-prewarm-current-investigation.test.ts, caso incomplete authority.
Las dos expectativas visuales se adaptaron con sus aserciones conservadas. Ambos
resultados generales permanecen fallidos; no se vuelven a presentar como aprobados.

El primer contraste dirigido del archivo afectado dio 26/26 en base y candidato,
sin reproducir el vencimiento. Para cubrir el contexto general se define otra
comparación antes de ejecutar: una suite completa por variante, secuencial, un worker,
límites originales, sin reintentos ni build/navegador propios concurrentes. Se registra
cada fase, cola de replies del worker, stdout/stdin y diagnóstico del coordinador,
sin SQL, argumentos o credenciales. La instrumentación queda en copias de pruebas,
fuera del candidato; sus 170 llamadas expect son idénticas al fixture entregado.

Comparación general instrumentada: base 2858 aprobadas / 0 fallidas / 100 omitidas;
candidato 2876 aprobadas / 0 fallidas / 100 omitidas. Ambas terminaron normalmente.
La hipótesis examinada era una espera de reply SQLite, cierre/reapertura o cola del
coordinador dentro del caso incomplete authority. Este caso completa preparación,
comprobación de cobertura y reapertura, sin esperas pendientes. No se reproduce la
hipótesis en estas ejecuciones; la fase y recursos del vencimiento original no quedaron
registrados. Su causa permanece desconocida y las suites previas siguen fallidas.
No se aumenta ningún timeout ni se atribuye el fallo al entorno o a otros incidentes.
Las evidencias nuevas cubren las garantías del ajuste, sin cerrar esa incertidumbre.

## Etapa siguiente y reversión

Pendientes visuales: acción principal junto al formulario desktop; acción móvil sin
superponer contenido/teclado; registros del día desplegables móvil; presentación de
fechas en español sin alterar DATE ni convertir zonas. No se declara terminado el
rediseño completo. El interior actual puede seguir mostrando sus superficies previas.

Rollback del código a la base devuelve cabecera, navegación, títulos y progreso
anteriores. No requiere migración, cambios de configuración, borrar almacenamiento
ni modificar registros/outbox; conserva namespace y formato local publicados.
C-14, recepción diferida, preparaciones repetidas y vencimientos previos siguen
separados. La evidencia aislada no cierra incidentes del dispositivo del operador.
