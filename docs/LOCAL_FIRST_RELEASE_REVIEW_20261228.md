# Revisión final C2 e incidente de Registrar — NO-GO

Inicio01:38:16UTC29/12 (22:38:16Chile28/12); límite02:08:16UTC. C2 fue seleccionado sólo para revisión. Identidad verificada contra `~/.local/share/opco/evidence/opco-attendance-local-first-secondary-20261228-final/MANIFEST.json`:41 archivos de evidencia y29 hashes de fuente. Base de trabajo b633d7deb6fbbd88d25e21973d1f588050d24874; LBO funcional9157839fd0a42b7510290373df36c8a43d2165d5/2026.12.27.1; Coreb94ff9ea433cee4fdf50c94904314f1e50fd994e. main/origin0/0 tras fetch, Core sin cambios.

## Bloqueante confirmado — P1

La invariante de usar el último estado sincronizado falla en el lector acotado por persona. En SQLite real se construyeron dos alias físicos permitidos para un mismo ID remoto, propietario/contrato/experiencia/sujeto/fecha:

| Alias | Orden físico | cached_at/versión remota | Estado |
|---|---:|---|---|
| Caché actual | primero |14:00 |present |
| Recibo inmutable conservado, server_id NULL y vínculo remoto |segundo |13:00 |absent |

El lector completo y la implementación exacta de LBO devuelven14:00/present. El lector seleccionado de C2 devuelve13:00/absent. La prueba RED se mantiene con expectativa de la versión reciente; no se cambió código funcional para aprobarla. El control LBO ejecutó el módulo de almacenamiento9157839 transpilado, con los helpers funcionalmente inalterados, sobre la misma SQLite. Su comparación pasó; falló después la comparación del lector acotado.

Causa: `state-update-v10-storage.ts:308–311` agrega `ORDER BY rowid`. El ensamblado de filas físicas sincronizadas (`:329–332`) usa el último alias encontrado para cada ID, sin resolver su versión primero. La consulta completa puede recorrer el índice `entity_records_scope(...,cached_at)`; no equivale al orden de creación. Un recibo anterior conservado puede así desplazar una copia actual. La rama que compara frescura de envelopes posteriores sólo compensa el problema si dispone de un envelope suficientemente reciente. El esquema permite ese recibo con server_id NULL y `persistStateUpdateReceipt` conserva ese formato deliberadamente.

Impacto acreditado: lectura local obsoleta. Puede afectar presentación, validaciones y decisiones del operador, online u offline cuando se usa la copia preparada. La prueba es de lectura y no demuestra pérdida, duplicación o sobrescritura; no se afirma que Core haya dejado de proteger versiones. Frecuencia productiva no medida. El caso de alias divergentes no estaba cubierto por los bancos previos, mayormente respaldados por envelopes actuales.

Por instrucción del propietario, la preparación se detuvo al confirmar el bloqueante. No se implementó corrección, nueva optimización ni refactorización. La corrección pendiente debe resolver los alias por frescura/compatibilidad sin depender del orden físico, preservando recibos, overlays, conflictos y la lectura acotada.

## Alcance de la revisión acumulada

Se leyó el diff funcional completo y los nuevos archivos respecto de LBO: interacción preparada Attendance sin GET crítico; lectores y scheduler compartidos; ventana transaccional/indexado del snapshot; fence transitorio frente a GET anterior a un ACK; reutilización condicionada de preparación. Los dos commits ya integrados entre9157839 ymain sólo afectan AGENTS.md/METODO_DE_TRABAJO.md y no se reintroducirían en una liberación. No hay instrumentación de laboratorio en las entradas de aplicación; los scripts/puentes del navegador están en copias temporales. No se modifican Core/API wire, esquemas, formatos, FACT/STATE, claves idempotentes o políticas de repetición.

Se conservan estructuralmente autorización explícita401/403, guardas de preparación/contextos, validación y advertencias, transacciones atómicas, overlays y equidad de tres adelantamientos. La compatibilidad previa con Coreb94 no requiere cambios de servidor, pero el nuevo defecto Client impide certificar integridad de lectura y emisión de GO de publicación. No se repiten suites/benchmarks generales. No se afirma conversión universal local-first de todas las experiencias: el cambio de interacción es Attendance preparado; RECORDS y STATE_UPDATE genérico conservan sus rutas previas, además del motor compartido. La universalización queda fuera de esta intervención.

## Medición adicional solicitada del incidente original

Se reutilizó el build diagnóstico exacto C2 (sin modificación funcional), Coreb94 local, Chromium/SQLite-OPFS reales y bancos sintéticos nuevos de500 personas/150 hechos/30 días. Se observaron30 capturas online,30 offline y10 online con GET de Core+2000ms (POST+250ms en el banco). Cada captura tuvo precarga y sync solicitados, pendientes durables y trabajo real del coordinador; se registró su estado efectivo, no se fingió actividad.

Inicio principal: primera trama rAF con la persona seleccionada visible dentro del viewport. Se registra aparte cuándo aparece en resultados, porque seleccionar a la persona es una acción necesaria. Fin: botón visible y realmente habilitado; después se envía ratón CDP confiable y se verifica entrada real al manejador y aparición de la confirmación de negocio. Sin autoespera de Playwright para decidir habilitación/clic; se excluye tiempo humano. La precisión visual es de una trama y la muestra local no certifica todos los dispositivos/redes de mina.

Cada celda es mediana / p95 / máximo en ms (rango más próximo):

| Modo | n | Resultado visible → habilitado | Persona seleccionada visible → habilitado | Persona seleccionada visible → manejador del clic | Persona seleccionada visible → respuesta visible |
|---|---:|---:|---:|---:|---:|
| Online, preparación/sync | 30 | 64.6 / 177.6 / 220.6 | 36.2 / 133.7 / 182.8 | 45.6 / 147.3 / 192.6 | 113.8 / 356.7 / 464.2 |
| Offline, pendientes/trabajo local | 30 | 48.1 / 51.2 / 80.7 | 26.0 / 33.5 / 62.4 | 34.8 / 51.9 / 70.2 | 66.4 / 113.6 / 115.3 |
| Online, GET Core+2000ms | 10 | 37.3 / 63.3 / 63.3 | 19.1 / 29.2 / 29.2 | 27.2 / 41.6 / 41.6 | 58.9 / 85.0 / 85.0 |

Online hubo21/30 muestras con ambos jobs efectivamente `running` cuando apareció la persona, y hasta17 trabajos SQLite en espera; en el modo GET lento9/10. En el subgrupo online21: persona→habilitado30.0/82.8/182.8ms, persona→manejador43.9/93.3/192.6ms y persona→respuesta97.5/335.4/356.7ms. No se excluyen las otras9 de la tabla general. Offline el navegador estuvo realmente sin conexión en30/30; hubo hasta9 trabajos SQLite en espera. Precarga/sync remotos no pueden progresar offline: son intentos/pending local, no transferencia de red. No se afirma que ambos jobs estén activos en las30 muestras offline.

Cero GET de búsqueda o por persona en las tres series completas. Todas las70 pulsaciones fueron confiables y aceptadas; la respuesta visible fue la confirmación explícita MULTIPLE_WITH_WARNING. Los GET de preparación sí continuaron en segundo plano, incluso demorados2000ms. En este recorrido preparado no se observó espera por Core ni un botón indefinidamente bloqueado por trabajo secundario. Hay esperas locales medidas, no una garantía universal de latencia cero. No se reprodujo una preparación de170s ni se declara equivalencia exacta con el hardware productivo original.

Restricciones legítimas: selección de persona; Servicio/Turno obligatorios; guardas cuando falta preparación compatible; comprobaciones/autorización; confirmación de repetición con conteo central no acreditado. El placeholder vacío de Turno está deshabilitado una vez elegido. Un control negativo inicial intentó seleccionarlo y el instrumento agotó su espera: no fue un timeout de Registrar ni una captura fallida. Se conserva ese log y se corrigió sólo el control del instrumento; las30 mediciones online no se repitieron.

Las70 intenciones fueron durables y terminaron con recibo único y persona remota correcta; conteos exactos215 hechos en cada banco online/offline y175 en el de GET lento (incluyen150 históricos y operaciones de carga adicionales). Cero pendientes finales, también tras reconexión; PRAGMA integrity_check aprobado y cero errores de página. Estas comprobaciones de latencia no resuelven el P1 de alias.

## Preparación de liberación detenida

No se asignó una nueva versión, no se generó build final de liberación, no se creó commit/tag ni se inició publicación. `release-version.json` sigue2026.12.27.1. Para fecha local28/12, la convención correspondería a2026.12.28.1, pero no queda reservada: al reanudar debe usarse la fecha efectiva y el script oficial con la identidad productiva verificada. No se inventa un SHA de liberación para código sin commit. C2 y sus builds/evidencia previos permanecen reproducibles; el código funcional conserva sus hashes, con sólo la prueba RED y documentación añadidas durante esta revisión.

Antes de autorizar publicación: corregir el P1 en alcance separado, pasar esta prueba y los controles afectados, repetir revisión del candidato exacto, cerrar inventario/versionado/build/preflight y confirmar rollback. Después de autorización: respaldo preventivo según procedimiento vigente; commit/integración/push sólo Client; RailwaySUCCESS ySHA efectivos; versión/bundle/SW concordantes; Core permaneceb94. No ejecutar estos pasos con C2 bloqueado.

Retorno previsto: artefacto Client9157839/2026.12.27.1 con Coreb94, conservando mismo origen/perfil SQLite/OPFS/outbox/recibos/sesión y PostgreSQL; sin borrar caché de datos, reset de SQLite, limpieza de pendientes ni restauración de DB. Se verificó antes la conservación de un pendiente al retornar en el mismo perfil; no se repite aquí. El binario anterior recupera también sus limitaciones de caché: verificar sincronización y refresco completo tranquilo después del retorno, sin limpieza destructiva. La disponibilidad efectiva del artefacto en Railway debe confirmarse cuando se autorice publicar.

Pauta posterior con operador, sólo tras corregir/autorizar y usando contrato Pruebas/datos sintéticos: comprobar versión; seleccionar persona con precarga/sync activos y medir estas mismas marcas; capturas consecutivas y foco; desconectar con preparación completa, registrar y verificar el pendiente; reconectar sin botón sync y contrastar una sola confirmación central; comprobar advertencia de repetición y preservación de texto/pendientes ante actualización PWA. Si aparece estado obsoleto, pérdida, duplicado o bloqueo sostenido, detener y aplicar el retorno preservando datos.

**Conclusión: NO-GO de publicación por P1 confirmado.** El incidente de disponibilidad de Registrar pasa en los casos medidos, pero no compensa la lectura obsoleta. Pendientes de autorización: intervención correctiva del lector y, sólo después de un nuevo GO, publicación. Ningún cambio funcional, Core o producción fue modificado en esta revisión.
