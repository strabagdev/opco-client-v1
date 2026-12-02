# Informe descargable de PANEL — implementación local

Client Web, exclusivamente online. Configuración opcional `reporting` en el PANEL; sin configuración, no aparece la acción. No se cambia SQLite, outbox, service worker, protocolo de versión ni las experiencias operativas. Las configuraciones productivas no se modifican.

## Configuración y consulta

El filtro DATE puede tener `temporal: {modes:["DAY","PERIOD"],initialMode:"DAY"}`. Todos sus enlaces usan `DATE_RANGE`. El valor de Día es YYYY-MM-DD y el de Período es `{from,to}`, con extremos incluidos. Se valida la fecha civil (incluidos meses/bisiestos), el orden de límites y el modo permitido. Se compara exclusivamente el DATE almacenado. Hoy reutiliza la zona/calendario de su default existente; no se deriva de creación, recepción ni captura.

`reporting: {enabled:true,formats:["XLSX","PDF"],timeFilterId:"<filtro DATE requerido>",presentationTimeZone:"<IANA opcional>",moduleIds:["<módulos existentes>"]}` selecciona los TABLE/KPI existentes. Sin zona explícita se usa la presentación del contrato. Cada columna captureTime conserva su zona. El editor de Core incorpora estos controles; la configuración nueva exige la capacidad `range-v1` de Client, mediante la negociación existente.

El orden es el de `dataset.sort`, ahora con TODOS sus criterios tipados antes de paginar, tanto RECORDS como después de elegir LATEST_BY_RELATION. Nulos al final en ambas direcciones y desempate ID ASC. Números se comparan numéricamente con Decimal; DATE/DATETIME no son textos formateados. El default del listado de entidad no se hereda. Los grupos conservan su orden y sus recordIds; el informe y su preview aplanan los mismos grupos/miembros sin duplicar IDs. Una relación MANY sigue siendo una celda, no varias filas.

## Endpoint y corte

POST `/api/v1/contracts/:contractId/panels/:appViewId/export`, Bearer y contrato/experiencia autorizados. Body `{filters,searchByDataset?,expectedRevision}`; límite de entrada 64 KiB. Devuelve el envelope JSON habitual con `{report,files}`; files contiene formato, nombre, MIME, base64 y SHA256. Se eligió JSON en vez de multipart para reutilizar íntegramente el pipeline de autenticación, refresh, generación y timeout existente. Su sobrecoste base64 se incluye en la medición y el tope de respuesta. No hay otro fetch, cola, almacén de snapshots o motor de exportación. El diagnóstico de la solicitud registra la plantilla de ruta, sin IDs de contrato/experiencia.

Core usa un único READ ONLY / REPEATABLE READ existente para autorización, definición, consultas completas de datasets, métricas, composiciones, agrupaciones y etiquetas. Reutiliza el ejecutor de PANEL; `complete` es una opción interna que nunca se acepta desde parámetros del GET. Se comprueba el total antes de materializar fuentes y se comprueba la salida, no se recorren páginas HTTP. Los archivos se serializan después de liberar la transacción, desde el mismo DTO autorizado. Después se revalida metadata/autorización mediante el manifiesto y el snapshot existentes; un cambio impide entregar el paquete. El guard de relaciones entre contratos del lector revisionado se comparte, no se duplica.

La hora de corte procede de Core y se presenta con su zona y UTC en el archivo. Es un snapshot de datos confirmados y visibles en Core; **no certifica que todos los dispositivos hayan sincronizado**, ni equivale a captura, commit local o ACK recibido. Una recepción posterior aparece en un informe nuevo. No se recalculan DATE, turnos, captura ni históricos.

Las columnas/etiquetas, KPI, grupos y orden vienen de la definición. Sólo se proyectan columnas del TABLE y las etiquetas del grupo; no se exporta una observación o ID técnico por estar presente en el dataset. COUNT conserva registros; personas distintas es una métrica independiente. COUNT_DISTINCT MANY conserva la semántica actual de combinaciones, no se redefine como miembros únicos.

Los datasets sin el filtro temporal se señalan como acumulados al corte. En particular, Control histórico por lote no se recorta al período ni se interpreta como un saldo del período; ocupa su propia tabla/hoja/anexo. Los filtros aplicados a cada KPI conservan sus filterIds. Las etiquetas de filtros de relación se resuelven por identidad en un lote autorizado dentro del snapshot, incluso si el detalle está vacío; una referencia ajena o ausente bloquea la descarga con una explicación.

## UI y archivos

Día/Período alimenta la misma normalización de filtros que la pantalla. Descargar prepara ambos formatos habilitados y muestra una vista previa al corte, sustituyendo visualmente la grilla viva mientras se consulta el informe. La preview usa exactamente celdas/filas/KPI del DTO y pagina sólo su presentación; Excel/PDF contienen todo. Los formatos son descargas explícitas, verificadas por SHA256. Cada cambio efectivo de consulta retira el paquete y jubila el ticket existente antes de pintar; volver a la misma fecha/filtros exige una preparación nueva y no permite aceptar una respuesta anterior. El foco de Expo Router retira también paquete/ticket al dejar la experiencia aunque Stack conserve su pantalla montada; no se genera desde una pantalla inactiva. Mientras el paquete permanece vigente, el rótulo «corte fijo» identifica su preview y la acción explícita «Regenerar informe» reemplaza conjuntamente preview y ambos archivos; una llegada posterior por sí sola no modifica el paquete ni dispara su generación. No se anuncia que el navegador guardó el archivo.

Filtros, contrato, experiencia, definición, generación de sesión o conectividad distintos invalidan la entrega. Las respuestas/error/finally tardíos no modifican el ámbito nuevo. Cancelar descarta el resultado de esa solicitud, sin tocar filtros ni intenciones; no presume cancelar el trabajo ya iniciado en Core. Una desconexión bloquea contenido y archivos mediante la política Análisis. Core inaccesible no se sustituye por caché. Los errores se comunican en el sector común existente.

Excel tiene resumen, detalle por TABLE y anexos. Identificadores/etiquetas son texto; DATE y DATETIME usan fechas de Excel, con zona en encabezado y UTC original en nota del DATETIME. Excel no representa zonas en el serial. Decimales con más de 15 dígitos significativos se conservan como texto. Se neutralizan =,+,-,@ tras espacios/controles; no se crean fórmulas/vínculos. Se rechazan textos que excedan la capacidad de una celda.

PDF usa fuentes Unicode incluidas con su licencia, ≥9 pt, todos los anchos, encabezados repetidos y Página X de Y. Una fila/encabezado que no quepa de forma legible produce error, no recorte. La primera entrega es Web; no acredita descarga nativa o Safari físico.

## Límites y medición

No se fija el límite propuesto de 31 días: el coste depende del conjunto, y se ensayó un intervalo representativo anual en los serializadores. Los topes elegidos tras medición son 2.000 filas lógicas entre TABLE, 10.000 filas fuente por consulta/dependencia, 250 páginas PDF, 10 columnas por tabla PDF y 20 MiB para el paquete JSON completo. Se mantienen los 15 s del snapshot; sólo esta descarga utiliza 60 s del pipeline HTTP. Client muestra los límites devueltos por Core antes de generar. Cada límite se revalida en servidor; no hay truncamiento ni archivo parcial completo. Si se excede, se conserva la selección y se explica cómo reducir período/filtros o revisar el diseño PDF.

Las mediciones exactas, metodología, tamaños, RSS/heap y resultados fallidos están en la evidencia externa del candidato. Son ensayos locales sintéticos, no una promesa de capacidad universal ni de memoria máxima para textos arbitrarios. Se conserva el fallo de 5.000 filas por el tope PDF provisional, y el error inicial del arnés por cwd de fuentes. No se aumentaron timeouts para hacerlos pasar.

## Compatibilidad y reversión

Orden eventual: Core compatible → Client → configuración desde editor. Sin publicación autorizada aquí. Viejo Client recibe incompatibilidad controlada para DATE_RANGE; Core anterior no comprende la configuración nueva. Antes de revertir Core se debe restaurar la configuración anterior del PANEL o mantener un lector compatible; no eliminar columnas, registros ni pendientes. Revertir Client retira selector/descarga y el soporte del rango; no cambia formato local ni namespace. La reanudación de preparaciones y C-14/recepción diferida son alcances separados.

## Validación

Ver informe externo del candidato para suite final, controles, integraciones reales, límites y archivos generados por la implementación. Los primeros bocetos sintéticos no se presentan como integración. No se accedió a perfiles/pendientes reales ni se modificaron configuraciones productivas.

## Vista previa minimalista — candidato local

Se conserva el paquete inmutable y su ticket: la modificación es de presentación. El resumen usa indicadores adaptables con alcance común una sola vez, el día no repite extremos y el período muestra Desde/Hasta. Las capturas conservan fecha/hora/milisegundos y zona común por sección; el orden técnico permanece en el DTO y no en la vista. Se aceptan también los textos de paquetes anteriores mediante presentación compatible, sin modificar su contenido ni las descargas.

El motor no oculta módulos históricos por nombre ni por tipo: muestra exactamente los módulos que Core seleccionó con reporting.moduleIds. La propuesta de excluir el histórico es externa y no está aplicada. No se cambian guardas de sesión, consulta, foco, respuestas tardías, SHA de descarga, sincronización o almacenamiento.

Revertir sólo este ajuste visual a la base publicada conserva el exportador y la configuración válida de módulos/columnas; recupera la presentación anterior. No hay migración, cambios de DTO, formato local ni namespace. La definición propuesta se revierte restaurando exclusivamente los tres valores documentados, sin tocar registros.

## Filter and report control layout — local, 2026-12-01

PANEL reuses opt-in FormRow/FormControl composition: mode and DATE/TIME controls
keep a content-sized width, while text/catalog controls may grow. Flex wrapping
uses available space without viewport state, duplicate controls or resize effects.
The existing refresh/report actions share the filter row when they fit; complete
controls wrap when they do not. Labels, native date inputs, field validation,
query values, generation guards and the fixed report packet remain caller-owned.
Other FormGrid/FormLayout consumers retain their existing layout. No Core,
configuration, export format, query, permission, storage or release protocol changes.
