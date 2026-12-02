# PANEL: textos compactos y ayudas

Sobre Client c2019d02 /2026.12.02.1. Cambios de presentación, sin nueva versión local.

La selección temporal se llama Consulta. Los controles DATE de PANEL omiten el
sufijo visual «(obligatorio)» mediante showRequiredLabel=false, una opción genérica
cuyo valor predeterminado conserva el comportamiento de otros formularios.
field.required, validadores, IDs accesibles, etiquetas y el atributo nativo required
no se alteran. No se cambia el formato nativo del selector ni los valores DATE.

InlineHelp reutiliza Pressable/Text, colores y foco existentes. Abre al enfocar,
tocar o activar; Escape cierra sin perder foco, y salir del control cierra la ayuda.
Es estado local de presentación, sin efectos, observadores, peticiones ni timers.
Las ayudas sólo despliegan texto a petición. Límites de descarga permanece junto a
Descargar antes de generar; no añade un paso obligatorio ni modifica prepare,
download, límites, errores, paquete/ticket o corte. Datos sincronizados se presenta
neutro e informa el origen; su ayuda aclara la exclusión de pendientes y que no
certifica actualización. No se usa como confirmación de lectura o guardado.

El feedback usa kind de los estados existentes: retira ready, y empty cuando su
resultado ya se muestra en módulos. No compara títulos o texto literal para ocultar
contenido. Sólo muestra carga, refresh, validación, error o ausencia pertinentes;
los datasets activos se identifican por su nombre configurado junto al mensaje,
sin enumerar sus módulos ni dejar una lista permanente previa.
Cargando… usa el círculo y reduced-motion existentes; Actualizando… se conserva.
Las guardas de consulta/ámbito/sesión/conexión y la altura mínima de resultados no
cambian. Los títulos de los módulos siguen procediendo de la definición.

Todos los lotes y Todas las fechas deben definirse en títulos configurados, junto
al total o histórico correspondiente; el motor no infiere ni codifica universos.
La propuesta externa de Retiro Colaciones acorta sólo el título histórico usando
la definición leída en transacción READ ONLY. No se aplica en producción. Conserva
los siete módulos PANEL y cinco exportables; no modifica fórmulas, filtros, calendario,
permisos, registros ni el corte del informe. Releer y exigir coincidencia exacta
antes de una futura aplicación. Evidencias/diferencia están en backups del lote.

Rollback de código a c2019d02 conserva formato, namespace, datos y pendientes;
restaura los textos anteriores. Una eventual configuración se revierte por separado
restaurando el título previo. Este lote no realiza ninguna de esas acciones.
