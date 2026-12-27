# Línea Base Operativa 1.0 — OPCO Client

Establecida **27-12-2026**, identificador **baseline-1.0**. **LÍNEA BASE OPERATIVA 1.0 ESTABLECIDA.** La [ficha compartida canónica en Core](https://github.com/strabagdev/operational-core/blob/docs/baseline-1.0-20261227/docs/LINEA_BASE_OPERATIVA.md) contiene las capacidades, garantías, evidencia reutilizada, compatibilidad, límites y recuperación de ambos componentes. No se mantiene una segunda especificación técnica ni un segundo backlog.

| Referencia | Identidad |
| --- | --- |
| Client funcional productivo / destino exacto del tag | `9157839fd0a42b7510290373df36c8a43d2165d5` |
| Core complementario | `b94ff9ea433cee4fdf50c94904314f1e50fd994e` |
| Versión visible Client | `2026.12.27.1` |
| Deployment Client | `a007797a-3cea-47b8-8a38-b099e569660c` — SUCCESS |
| Deployment Core | `7789ecd1-1d24-451a-98f2-4ab8cfaccae1` — SUCCESS |
| Bundle Client | `entry-c8789c00d81d6d18bd6b557064987521.js` |
| SHA-256 del bundle | `a713a74103dd37b2236fa83805fd8fa4303f113ddef53f64a5e3d83d00a148d9` |

Los commits posteriores de AGENTS.md y METODO_DE_TRABAJO.md son exclusivamente documentales: no son nuevos binarios productivos. Los tags anotados locales y remotos señalan los commits funcionales indicados, no HEAD documental.

Se preservan S01–S03, captura continua/foco R1/V3, prioridad/equidad/lotes/admisión Local-first V2.1, S07/S07.4 según política configurada, actualización segura A01.1 y las tres correcciones del27-12. Core sigue siendo autoridad online. No se cambia FACT/STATE ni configuración operacional alguna. Una pestaña operativa por perfil/origen; los límites de binarios antiguos y casos ambiguos siguen explícitos en [VERSION_COMPATIBILITY.md](VERSION_COMPATIBILITY.md).

Cierre previo acreditado, no repetido: 174 pruebas Client/280 Core dirigidas, PostgreSQL y SQLite real/reapertura, controles técnicos y Chromium/OPFS; recuperación offline de la operación original TEST-CM-001/27-12/turno B, reconexión automática, una fila y un recibo, cero pendientes y turno A intacto. Los dos fallos REPORT son preexistentes, independientes y aceptados expresamente, sin afirmar suite general sin fallos.

Contratos y evidencia técnica Client: [STATE_UPDATE](STATE_UPDATE.md), [S07](S07_INDEPENDENT_OPERATIONS.md), [A01.1](A011_SQLITE_IDLE_20261225.md), [R1/V3](CONTINUOUS_CAPTURE_R1_V3_20261220.md), [V2.1](LOCAL_FIRST_V21_20261222.md), [recuperación RECORDS](RECORDS_CREATE_RECOVERY.md). Los estados históricos de esos informes no sustituyen el cierre productivo posterior ni autorizan iniciar trabajo nuevo.

[Backlog único](BACKLOG.md). Metodología permanente en AGENTS.md y [METODO_DE_TRABAJO.md](METODO_DE_TRABAJO.md), incorporada a main por rutas excluidas de Railway. Esta ficha y STATUS permanecen en la rama documental `docs/baseline-1.0-20261227`, sin integrar rutas que producirían despliegues. No se ejecutaron nuevas pruebas/builds ni se creó otro respaldo o baseline automático.
