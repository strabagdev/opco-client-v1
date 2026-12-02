# PANEL: feedback de lectura en el cuerpo

Base publicada: ea8ecd7c, Client2026.12.01.3. Cambio local sin incremento de versión.

El feedback existente dentro de los módulos no era visible cuando la política de
Análisis retiraba toda la grilla durante una lectura. PanelReadFeedback proyecta
los estados reales por dataset fuera de esa grilla, sin otro lifecycle/coordinador.
Incluye los datasets en espera del lector secuencial, validaciones sin petición,
fallos retenidos, recuperación activa y vacío confirmado (respuesta válida con
cero filas, total cero y sin otra página). Una página incompleta o ausente nunca
certifica cero. Los títulos proceden de los módulos configurados, sin reglas por
experiencia. El éxito de un dataset no oculta otro estado/error.

La actualización explícita de la misma consulta conserva los datos compatibles
con la conexión continua y sesión actuales. Un readContextKey efímero en el estado
existente delimita propietario/contrato/experiencia/revisión, generación de sesión
y versión de conexión. No se persiste. No se reutilizan datos tras desconectar,
reconectar, cambiar filtros/página/búsqueda, ámbito o sesión; se exige respuesta
vigente. Los errores analíticos no usan copia guardada como éxito. Permanecen las
guardas de secuencia, sesión y readScope; el transporte/reintento no se modifica.
Los módulos conservados durante refresh no se duplican ni desmontan por el estado.

Una fila de feedback por dataset reserva espacio; el contenedor conserva la altura
mínima del layout configurado mientras no se puede mostrar la grilla. Filtros y
acciones permanecen fuera. Se evita repetir el indicador de actualización dentro
de cada módulo cuando el renderer ya presenta el feedback por dataset.

ReadLoadingState conserva por defecto el comportamiento estático de los demás
consumidores. PANEL opta por texto accesible y ActivityIndicator de la paleta actual.
En Web se respeta prefers-reduced-motion mediante CSS, sin observer de movimiento
adicional; en native se reutiliza useReducedMotion existente. No se declara native
validado. No añade otro indicador de conexión. Los mensajes de error y la acción
Reintentar vigentes siguen fuera de la grilla analítica y su diagnóstico no cambia.

El paquete de exportación sigue siendo un corte fijo, separado de la grilla viva.
Conservar datos durante refresh de la misma consulta no altera ni regenera el paquete.
Cambiar consulta/ámbito/configuración retira paquete/ticket mediante las guardas ya
existentes; ni la carga visual ni resize solicitan datos o generan informes.

Rollback de código a ea8ecd7c restaura la presentación previa, incluyendo el blanco
durante carga de Análisis y el retiro de datos durante refresh. No hay migración,
cambio de formato/namespace ni modificación de registros, pendientes o configuración.
Los resultados de validación y sus límites se conservan en el backup de este lote;
los timeouts históricos y el143 anterior permanecen sin causa demostrada.
