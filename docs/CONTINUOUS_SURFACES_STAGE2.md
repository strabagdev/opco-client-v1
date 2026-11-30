# Superficies continuas — Attendance, etapa 2

Candidato local compuesto sobre la etapa 1 `f9b44bb894ed6559b1e2d4241d882e0109cd1ec5`.
El candidato de etapa 1, R1/R2 y los índices del workspace original se conservan.
No es una publicación ni cambia la versión humana.

## Presentación e identidad

Attendance conserva un ScrollView, un formulario, una lista del día y el historial
existente de la persona. El ancho sólo elige estilos. La geometría descuenta el
lateral existente antes de permitir dos columnas; si no caben formulario, registros
y separación, se apilan. Tablet conserva nombres completos. La acción sigue junto
a observación/campos, dentro del flujo desplazable: no hay una barra superpuesta,
posición fija ni un botón duplicado por tamaño.

Los bloques envolventes dejan paso a espacio y tipografía. Se mantienen campos
suaves, foco, selección, colores semánticos y tema oscuro mediante tokens existentes.
La variante de formulario ya existente de RecordFieldInput aplica surfaceSubtle al
buscador de catálogo y a sus entradas; legacy conserva su pintura. Se verifica esta
primitiva compartida sin cambiar filtros, validación, selección o eventos de campo.
Los registros de la persona usan la variante compacta del presentador existente,
sin repetir su nombre en cada fila ni quitar datos, identidad o acceso de edición.
La lista del día deja de ocultarse al buscar o seleccionar a una persona.

En móvil, «Registros del día · cantidad» es desplegable. Su contenido sigue montado
cuando se pliega. La apertura no se reinicia por conteos, actividad, conexión o
breakpoints; una interacción de foco dentro de los registros en desktop conserva
su visibilidad al pasar a móvil. En ancho amplio siempre se muestran. Una cantidad
parcial se identifica como disponible; una cantidad desconocida no se muestra como
cero ni como cobertura completa. Un cambio real de consulta conserva las reglas de
retirada y carga existentes, sin mantener filas del día anterior como vigentes.

## Fechas y acciones

La fecha de consulta vive junto a los registros. El día operativo de una nueva alta
y la franja provienen del cálculo/configuración existentes. La edición muestra la
fecha del registro, no una promesa de reclasificación al día actual. Los textos DATE
se presentan en español sin convertir un DATE en instante UTC; el selector nativo
puede conservar el formato numérico propio del navegador/sistema. La captura sigue
mostrándose por su presentador y zona configurada, independiente de consulta y DATE.

No existe un nuevo paso «Revisar». Las acciones llaman a los mismos handlers:
registro directo o confirmación condicional por repetición/conflicto, edición,
cancelación, búsqueda manual y escaneo. El contexto obligatorio sigue exigiéndose
antes de buscar o escanear. Los mensajes operativos existentes están después de
los campos/acción; un error accionable conserva su explicación y reintento sin
insertar una barra de progreso sobre el formulario. Los errores de campo siguen
junto al campo. El estado global y Diagnóstico permanecen en el shell de etapa 1.

## Garantías y validación

La comparación canónica de etapa 1 se conserva. No cambia su criterio ni se omiten
invalidaciones reales por usuario, sesión, contrato, experiencia, autorización,
definición o retirada de un registro. El desplegable sólo retiene un booleano visual,
no contiene una copia de datos o una autorización de lectura/escritura.

No se agregan lecturas, suscripciones de datos, temporizadores, preparaciones,
sincronizadores o persistencia. El contexto de área segura ya existente únicamente
aporta espacio inferior al ScrollView. Cambiar tema utiliza CSS/tokens y no reemplaza
entradas. Navegar voluntariamente sigue siendo distinto de resize, menú o actividad;
se conservan los límites previos de protección del borrador, sin una guarda global
nueva ni persistencia de borradores.

La entrega identifica pruebas dirigidas, controles, suite general del compuesto y
recorridos del build con caché aislada. Los informes externos documentan resultados
exactos, fallos originales y precondiciones corregidas del arnés. Chromium y OPFS
son reales; Core, autenticación y el ACK del servidor local se identifican como
simulados cuando corresponda. Un teclado simulado por viewport reducido no acredita
teclado iPhone/Android físico, Safari o native. El timeout histórico no se declara
resuelto por una ejecución posterior.

El contraste del formulario transparente se comprueba contra el fondo opaco real
de su Screen. La adaptación de la prueba conserva los 28 pares, ambos temas y el
umbral 4.5; no interpreta `transparent` como un color hexadecimal ni omite ese par.

## Reversión

Revertir sólo etapa 2 hacia el árbol de etapa 1 devuelve la composición interior
anterior, conservando shell, navegación, tema y corrección canónica del detalle.
Revertir el compuesto a `2fe6ba2b1741f58dd7bceec880f52827fda0e91a` retira ambas etapas
y reintroduce el cierre de detalle por orden de propiedades. No hay migración ni
cambio de formato/namespace, registros, outbox, payload o clientRequestId. Ninguna
reversión requiere borrar almacenamiento, reinstalar o reenviar pendientes.

C-14, recepción diferida, preparaciones repetidas, «6/7», los vencimientos anteriores
y la comprobación del dispositivo del operador permanecen fuera de este lote.
