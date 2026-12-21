# R1/V3 — mediciones comparables

Cuantiles con interpolación lineal; milisegundos. Las ausencias de medición no equivalen a cero.

## Mediana: Registrar → primer carácter nativo aceptado

| Escenario | V0 | V2 | V3 | Mejora vs V0 | Mejora vs V2 |
|---|---:|---:|---:|---:|---:|
| Online normal | 622.7 | 643.6 | 239.4 | 61.6% | 62.8% |
| Offline | 106.2 | 108.4 | 83.4 | 21.5% | 23.1% |
| POST +2000 ms (envío) | 113.1 | 117.7 | 72.0 | 36.4% | 38.8% |
| Red degradada GET +250 ms | 1548.1 | 1654.9 | 138.3 | 91.1% | 91.6% |
| Sincronización con pendientes | 89.2 | 98.2 | 49.5 | 44.5% | 49.6% |
| Reconexión | 118.6 | 119.3 | 54.9 | 53.7% | 54.0% |
| Actualización real catálogo concurrente | 1460.7 | 1241.3 | 312.6 | 78.6% | 74.8% |
| Refresco de registros concurrente | 3230.1 | 2158.3 | 308.7 | 90.4% | 85.7% |
| Consecutivas | 1689.9 | 1497.0 | 311.2 | 81.6% | 79.2% |
| ACK anterior tardío +2000 ms | 1104.3 | 1238.2 | 68.4 | 93.8% | 94.5% |
| Pérdida temporal de conexión | 3111.7 | 4015.7 | 149.9 | 95.2% | 96.3% |
| Reapertura con pendientes | 5325.4 | 4786.7 | 106.4 | 98.0% | 97.8% |
| 100 online | — | — | 322.2 | — | — |
| 100 offline | — | — | 106.3 | — | — |
| 100 sincronización activa | — | — | 73.3 | — | — |

## p95: Registrar → primer carácter nativo aceptado

| Escenario | V0 | V2 | V3 | Mejora vs V0 | Mejora vs V2 |
|---|---:|---:|---:|---:|---:|
| Online normal | 772.4 | 942.2 | 511.5 | 33.8% | 45.7% |
| Offline | 126.8 | 310.0 | 103.1 | 18.7% | 66.7% |
| POST +2000 ms (envío) | 379.2 | 595.8 | 748.8 | -97.5% | -25.7% |
| Red degradada GET +250 ms | 2364.1 | 2051.7 | 796.1 | 66.3% | 61.2% |
| Sincronización con pendientes | 221.5 | 115.8 | 66.5 | 70.0% | 42.6% |
| Reconexión | 198.2 | 327.6 | 188.2 | 5.1% | 42.6% |
| Actualización real catálogo concurrente | 3614.6 | 2975.9 | 930.1 | 74.3% | 68.7% |
| Refresco de registros concurrente | 4325.7 | 3663.6 | 1112.3 | 74.3% | 69.6% |
| Consecutivas | 5526.0 | 4152.5 | 1602.0 | 71.0% | 61.4% |
| ACK anterior tardío +2000 ms | 4562.2 | 2506.3 | 847.9 | 81.4% | 66.2% |
| Pérdida temporal de conexión | 5476.2 | 5957.3 | 917.0 | 83.3% | 84.6% |
| Reapertura con pendientes | 8125.1 | 6664.9 | 131.3 | 98.4% | 98.0% |
| 100 online | — | — | 956.7 | — | — |
| 100 offline | — | — | 127.4 | — | — |
| 100 sincronización activa | — | — | 373.4 | — | — |

## Máximo: Registrar → primer carácter nativo aceptado

| Escenario | V0 | V2 | V3 | Mejora vs V0 | Mejora vs V2 |
|---|---:|---:|---:|---:|---:|
| Online normal | 795.7 | 1023.5 | 1039.6 | -30.7% | -1.6% |
| Offline | 135.7 | 355.1 | 507.2 | -273.8% | -42.8% |
| POST +2000 ms (envío) | 698.9 | 680.7 | 943.3 | -35.0% | -38.6% |
| Red degradada GET +250 ms | 3123.3 | 3378.3 | 812.1 | 74.0% | 76.0% |
| Sincronización con pendientes | 270.6 | 126.3 | 70.4 | 74.0% | 44.2% |
| Reconexión | 907.3 | 5057.1 | 639.1 | 29.6% | 87.4% |
| Actualización real catálogo concurrente | 3997.9 | 3560.4 | 954.0 | 76.1% | 73.2% |
| Refresco de registros concurrente | 4508.3 | 3749.9 | 1146.8 | 74.6% | 69.4% |
| Consecutivas | 5919.2 | 4455.3 | 1725.7 | 70.8% | 61.3% |
| ACK anterior tardío +2000 ms | 4838.2 | 4088.9 | 1264.8 | 73.9% | 69.1% |
| Pérdida temporal de conexión | 6260.7 | 9431.7 | 1419.3 | 77.3% | 85.0% |
| Reapertura con pendientes | 9053.8 | 7555.8 | 252.4 | 97.2% | 96.7% |
| 100 online | — | — | 2126.2 | — | — |
| 100 offline | — | — | 198.1 | — | — |
| 100 sincronización activa | — | — | 631.7 | — | — |

## Métricas A–I por serie

A commit; B commit→buscador; C foco automático; D primer carácter; E resultado; F selección→Registrar; G ACK; H ACK→visible; I siguiente Registrar. Cada celda: mediana / p95 / p99 / máximo (n).

### Online normal — V0
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 599.5 / 746.2 / 767.3 / 774.2 (30) | 10.5 / 12.5 / 12.8 / 12.8 (30) | N/A / no observado | 622.7 / 772.4 / 790.7 / 795.7 (30) | 3309.4 / 6181.5 / 6838.9 / 6963.8 (30) | 1221.7 / 2719.3 / 3408.1 / 3662.7 (30) | 7239.6 / 13525.7 / 13709.2 / 13758.6 (30) | N/A / no observado | 6247.7 / 8336.1 / 9228.0 / 9356.2 (30) |

### Online normal — V2
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 616.0 / 906.8 / 974.4 / 997.2 (30) | 11.1 / 13.8 / 16.3 / 17.1 (30) | N/A / no observado | 643.6 / 942.2 / 1004.5 / 1023.5 (30) | 3423.2 / 6658.7 / 6748.4 / 6781.5 (30) | 1314.3 / 3081.6 / 3471.6 / 3586.5 (30) | 7720.7 / 15782.0 / 51758.2 / 66325.6 (30) | N/A / no observado | 6533.3 / 8778.9 / 9045.3 / 9119.2 (30) |

### Online normal — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 186.1 / 437.7 / 838.0 / 992.7 (30) | 12.9 / 34.7 / 35.7 / 36.0 (30) | 204.4 / 466.2 / 857.7 / 1008.4 (30) | 239.4 / 511.5 / 891.3 / 1039.6 (30) | 379.3 / 856.2 / 969.2 / 999.9 (30) | 604.0 / 1218.2 / 1624.2 / 1718.8 (30) | 1256.1 / 4166.9 / 5197.0 / 5408.0 (30) | N/A / no observado | 1822.4 / 2581.0 / 2985.0 / 3106.1 (30) |

### Offline — V0
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 55.2 / 64.3 / 68.7 / 69.4 (30) | 27.5 / 31.9 / 38.0 / 40.5 (30) | N/A / no observado | 106.2 / 126.8 / 134.1 / 135.7 (30) | 353.8 / 363.3 / 367.9 / 369.5 (30) | 2378.1 / 3001.1 / 3052.7 / 3060.7 (30) | N/A / no observado | N/A / no observado | 3383.5 / 4000.0 / 4061.0 / 4068.7 (30) |

### Offline — V2
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 56.2 / 257.4 / 287.2 / 298.8 (30) | 28.0 / 35.9 / 37.3 / 37.5 (30) | N/A / no observado | 108.4 / 310.0 / 343.1 / 355.1 (30) | 356.6 / 382.7 / 391.5 / 392.2 (30) | 2442.8 / 3153.1 / 3390.1 / 3420.4 (30) | N/A / no observado | N/A / no observado | 3481.5 / 4258.2 / 4515.4 / 4520.2 (30) |

### Offline — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 46.7 / 62.9 / 354.5 / 473.4 (30) | 25.0 / 28.7 / 28.8 / 28.8 (30) | 67.2 / 85.7 / 375.1 / 492.9 (30) | 83.4 / 103.1 / 390.8 / 507.2 (30) | 351.9 / 365.4 / 367.9 / 368.6 (30) | 62.1 / 68.1 / 69.7 / 70.0 (30) | N/A / no observado | N/A / no observado | 1032.2 / 1065.5 / 1335.0 / 1444.4 (30) |

### POST +2000 ms (envío) — V0
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 86.6 / 350.0 / 617.4 / 673.0 (30) | 10.4 / 11.7 / 12.1 / 12.3 (30) | N/A / no observado | 113.1 / 379.2 / 644.2 / 698.9 (30) | 888.8 / 1958.2 / 2025.0 / 2027.3 (30) | 387.9 / 4188.0 / 4412.8 / 4452.9 (30) | 17833.6 / 30446.6 / 55052.3 / 64894.0 (30) | N/A / no observado | 1854.0 / 5900.7 / 6296.2 / 6422.8 (30) |

### POST +2000 ms (envío) — V2
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 89.2 / 567.8 / 642.6 / 650.1 (30) | 10.6 / 12.6 / 12.9 / 13.0 (30) | N/A / no observado | 117.7 / 595.8 / 672.9 / 680.7 (30) | 1113.9 / 2291.1 / 2436.5 / 2440.3 (30) | 449.9 / 4283.0 / 4402.0 / 4424.0 (30) | 24138.6 / 71306.9 / 74818.0 / 75187.7 (30) | N/A / no observado | 2452.1 / 5880.0 / 6092.5 / 6173.0 (30) |

### POST +2000 ms (envío) — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 51.1 / 685.7 / 813.9 / 863.8 (30) | 12.4 / 29.5 / 36.9 / 38.4 (30) | 60.2 / 709.2 / 843.0 / 896.2 (30) | 72.0 / 748.8 / 887.4 / 943.3 (30) | 352.5 / 502.9 / 606.0 / 618.8 (30) | 86.0 / 1344.9 / 1387.7 / 1390.8 (30) | 17934.2 / 70399.8 / 71242.8 / 71464.0 (30) | N/A / no observado | 1022.7 / 2264.8 / 2993.2 / 3265.7 (30) |

### Red degradada GET +250 ms — V0
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 1519.8 / 2325.5 / 2869.2 / 3087.9 (30) | 12.3 / 16.6 / 19.8 / 20.3 (30) | N/A / no observado | 1548.1 / 2364.1 / 2906.9 / 3123.3 (30) | 6668.6 / 17156.7 / 21163.1 / 21984.2 (30) | 3289.2 / 8134.8 / 8372.3 / 8453.6 (30) | 16031.5 / 30669.3 / 67392.9 / 82224.6 (30) | N/A / no observado | 13676.2 / 22322.2 / 27028.2 / 28304.6 (30) |

### Red degradada GET +250 ms — V2
Capturas: 30; incompletos: 1; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 1624.1 / 2018.8 / 2980.6 / 3352.7 (30) | 11.7 / 14.9 / 28.1 / 33.4 (30) | N/A / no observado | 1654.9 / 2051.7 / 3009.3 / 3378.3 (30) | 8191.1 / 16539.2 / 24708.5 / 27685.8 (29) | 3060.6 / 7004.9 / 8082.4 / 8418.7 (29) | 17515.8 / 28922.8 / 60623.3 / 73429.0 (30) | N/A / no observado | 14398.3 / 21381.0 / 31052.1 / 34576.2 (29) |

### Red degradada GET +250 ms — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 113.8 / 750.6 / 782.1 / 786.0 (30) | 12.9 / 31.8 / 32.8 / 33.1 (30) | 123.2 / 765.8 / 790.1 / 793.8 (30) | 138.3 / 796.1 / 808.7 / 812.1 (30) | 606.7 / 760.7 / 866.1 / 880.5 (30) | 1153.0 / 2071.1 / 2213.2 / 2251.1 (30) | 2992.7 / 6110.3 / 7125.8 / 7290.0 (30) | N/A / no observado | 2357.3 / 3340.5 / 3391.3 / 3410.8 (30) |

### Sincronización con pendientes — V0
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 60.2 / 165.8 / 192.8 / 201.3 (30) | 11.3 / 25.3 / 30.1 / 32.0 (30) | N/A / no observado | 89.2 / 221.5 / 257.4 / 270.6 (30) | 2214.4 / 2649.2 / 2725.8 / 2754.2 (30) | 5140.5 / 6897.9 / 7033.3 / 7067.4 (30) | 146628.5 / 214352.9 / 217770.7 / 218068.8 (30) | N/A / no observado | 8065.9 / 9315.2 / 9491.2 / 9560.2 (30) |

### Sincronización con pendientes — V2
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 72.0 / 87.1 / 89.2 / 90.1 (30) | 10.6 / 11.7 / 12.5 / 12.8 (30) | N/A / no observado | 98.2 / 115.8 / 123.6 / 126.3 (30) | 2370.2 / 2604.2 / 2667.9 / 2688.6 (30) | 5092.6 / 6892.2 / 7511.6 / 7761.7 (30) | 147719.9 / 231951.0 / 235353.3 / 235642.4 (30) | N/A / no observado | 7751.9 / 9438.5 / 10060.9 / 10291.5 (30) |

### Sincronización con pendientes — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 31.6 / 46.7 / 48.8 / 49.4 (30) | 10.4 / 12.0 / 12.4 / 12.5 (30) | 38.4 / 54.2 / 56.2 / 56.8 (30) | 49.5 / 66.5 / 69.4 / 70.4 (30) | 347.4 / 358.4 / 363.8 / 365.3 (30) | 87.4 / 114.3 / 161.1 / 177.5 (30) | 20667.6 / 34301.7 / 35448.5 / 35734.5 (30) | N/A / no observado | 975.2 / 1024.0 / 1057.1 / 1070.6 (30) |

### Reconexión — V0
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 91.0 / 156.5 / 670.0 / 876.6 (30) | 11.0 / 14.0 / 17.6 / 18.8 (30) | N/A / no observado | 118.6 / 198.2 / 702.7 / 907.3 (30) | 2012.5 / 2501.5 / 2700.2 / 2779.0 (30) | 6551.7 / 8629.6 / 8798.3 / 8861.8 (30) | 163159.2 / 229584.8 / 230990.7 / 231354.0 (30) | N/A / no observado | 9187.8 / 11249.3 / 11569.5 / 11620.5 (30) |

### Reconexión — V2
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 87.3 / 231.6 / 3652.8 / 5029.5 (30) | 11.4 / 15.3 / 48.7 / 61.9 (30) | N/A / no observado | 119.3 / 327.6 / 3714.1 / 5057.1 (30) | 2238.5 / 2565.0 / 3715.7 / 4182.7 (30) | 6488.0 / 9354.0 / 10411.8 / 10413.7 (30) | 161885.4 / 264366.6 / 266216.2 / 266769.5 (30) | N/A / no observado | 9196.5 / 12015.8 / 12936.6 / 12951.5 (30) |

### Reconexión — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 37.2 / 173.0 / 476.5 / 586.3 (30) | 8.6 / 14.4 / 30.2 / 36.4 (30) | 44.1 / 178.8 / 500.6 / 617.6 (30) | 54.9 / 188.2 / 518.9 / 639.1 (30) | 342.0 / 373.6 / 407.5 / 414.4 (30) | 57.5 / 114.5 / 490.5 / 639.3 (30) | 19186.6 / 32305.3 / 34504.5 / 35176.2 (30) | N/A / no observado | 947.2 / 1112.0 / 1960.6 / 2275.2 (30) |

### Actualización real catálogo concurrente — V0
Capturas: 30; incompletos: 1; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 1425.8 / 3580.7 / 3853.3 / 3952.3 (30) | 13.7 / 17.6 / 18.4 / 18.6 (30) | N/A / no observado | 1460.7 / 3614.6 / 3897.8 / 3997.9 (30) | 14602.9 / 21399.1 / 22394.7 / 22687.5 (29) | 7467.7 / 16681.4 / 18021.2 / 18523.7 (29) | 33524.1 / 55318.7 / 65485.1 / 69488.5 (30) | N/A / no observado | 25789.2 / 32554.7 / 34355.2 / 34882.6 (29) |

### Actualización real catálogo concurrente — V2
Capturas: 30; incompletos: 2; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 1218.5 / 2936.8 / 3379.3 / 3530.9 (30) | 11.3 / 14.8 / 16.0 / 16.3 (30) | N/A / no observado | 1241.3 / 2975.9 / 3412.9 / 3560.4 (30) | 11686.8 / 17659.2 / 21706.0 / 23049.6 (28) | 5107.6 / 14521.3 / 14856.8 / 14972.8 (28) | 27655.6 / 48839.2 / 67557.7 / 75196.3 (30) | N/A / no observado | 20675.5 / 27161.0 / 27448.3 / 27524.9 (28) |

### Actualización real catálogo concurrente — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 262.8 / 904.1 / 926.5 / 932.7 (30) | 27.7 / 34.4 / 37.2 / 37.7 (30) | 288.4 / 912.4 / 933.2 / 939.4 (30) | 312.6 / 930.1 / 947.9 / 954.0 (30) | 389.2 / 990.2 / 1095.7 / 1126.5 (30) | 1355.1 / 1745.0 / 2322.0 / 2546.5 (30) | 3273.8 / 6353.1 / 45600.8 / 61466.9 (30) | N/A / no observado | 2604.4 / 3111.3 / 3575.0 / 3727.6 (30) |

### Refresco de registros concurrente — V0
Capturas: 30; incompletos: 26; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 3192.3 / 4282.7 / 4436.3 / 4455.8 (30) | 11.9 / 15.8 / 16.5 / 16.6 (30) | N/A / no observado | 3230.1 / 4325.7 / 4486.7 / 4508.3 (30) | 22197.4 / 27819.1 / 28181.4 / 28271.9 (4) | 12243.1 / 14253.8 / 14369.3 / 14398.2 (4) | 23730.0 / 33264.7 / 34543.2 / 34862.7 (30) | N/A / no observado | 37043.8 / 44446.9 / 45036.5 / 45183.9 (4) |

### Refresco de registros concurrente — V2
Capturas: 30; incompletos: 13; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 2119.7 / 3621.8 / 3682.9 / 3704.6 (30) | 12.5 / 16.2 / 17.0 / 17.2 (30) | N/A / no observado | 2158.3 / 3663.6 / 3727.3 / 3749.9 (30) | 17973.6 / 22346.1 / 26115.8 / 27058.3 (17) | 2833.5 / 7859.5 / 12753.1 / 13976.5 (17) | 11759.5 / 29081.5 / 29778.4 / 29897.8 (30) | N/A / no observado | 22975.9 / 29292.3 / 40760.5 / 43627.5 (17) |

### Refresco de registros concurrente — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 273.2 / 1091.9 / 1114.8 / 1123.4 (30) | 12.2 / 34.8 / 37.0 / 37.1 (30) | 290.7 / 1098.0 / 1121.4 / 1130.4 (30) | 308.7 / 1112.3 / 1137.1 / 1146.8 (30) | 367.4 / 509.6 / 652.4 / 687.2 (30) | 1955.8 / 3265.4 / 4461.0 / 4902.2 (30) | 3217.1 / 8288.7 / 9327.9 / 9645.6 (30) | N/A / no observado | 3429.5 / 4464.6 / 5819.4 / 6290.2 (30) |

### Consecutivas — V0
Capturas: 30; incompletos: 5; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 1658.2 / 5494.3 / 5868.1 / 5882.9 (30) | 13.4 / 21.2 / 24.4 / 24.9 (30) | N/A / no observado | 1689.9 / 5526.0 / 5900.7 / 5919.2 (30) | 18305.3 / 27074.8 / 27547.1 / 27589.5 (25) | 7549.5 / 23204.2 / 26736.1 / 27804.6 (25) | 45095.6 / 77437.9 / 89051.4 / 93027.5 (30) | N/A / no observado | 30350.6 / 41931.1 / 46304.5 / 47672.9 (25) |

### Consecutivas — V2
Capturas: 30; incompletos: 1; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 1471.5 / 4120.4 / 4384.6 / 4417.9 (30) | 12.0 / 14.8 / 15.8 / 16.2 (30) | N/A / no observado | 1497.0 / 4152.5 / 4420.0 / 4455.3 (30) | 14929.7 / 23851.3 / 24355.3 / 24447.4 (29) | 3156.7 / 21561.0 / 22025.4 / 22178.5 (29) | 36339.8 / 63034.7 / 67647.0 / 69484.0 (30) | N/A / no observado | 24829.3 / 39192.2 / 39350.6 / 39410.1 (29) |

### Consecutivas — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 280.9 / 1577.2 / 1666.0 / 1689.0 (30) | 16.3 / 40.6 / 48.5 / 51.1 (30) | 295.8 / 1585.0 / 1676.6 / 1701.1 (30) | 311.2 / 1602.0 / 1698.6 / 1725.7 (30) | 397.0 / 548.7 / 1057.7 / 1250.5 (30) | 1549.6 / 2838.3 / 3191.6 / 3251.4 (30) | 4157.2 / 8008.7 / 46205.0 / 61696.1 (30) | N/A / no observado | 3156.2 / 4227.2 / 4556.1 / 4583.3 (30) |

### ACK anterior tardío +2000 ms — V0
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 1072.1 / 4522.9 / 4732.0 / 4804.6 (30) | 10.0 / 12.4 / 19.2 / 21.9 (30) | N/A / no observado | 1104.3 / 4562.2 / 4764.9 / 4838.2 (30) | 12308.0 / 19872.5 / 24162.4 / 25223.9 (30) | 4080.9 / 21332.1 / 22988.7 / 23629.1 (30) | 47648.9 / 88224.5 / 95494.0 / 98097.0 (30) | N/A / no observado | 18849.4 / 42392.9 / 42733.4 / 42824.2 (30) |

### ACK anterior tardío +2000 ms — V2
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 1202.9 / 2482.5 / 3759.2 / 4056.4 (30) | 10.1 / 12.7 / 15.1 / 16.0 (30) | N/A / no observado | 1238.2 / 2506.3 / 3788.9 / 4088.9 (30) | 10905.2 / 15851.7 / 16111.3 / 16216.2 (30) | 3298.9 / 13480.5 / 16333.6 / 17408.0 (30) | 35984.6 / 47869.7 / 78916.8 / 91570.0 (30) | N/A / no observado | 15405.6 / 30823.9 / 30926.0 / 30951.6 (30) |

### ACK anterior tardío +2000 ms — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 48.1 / 812.8 / 1203.7 / 1226.7 (30) | 10.7 / 16.0 / 27.9 / 32.6 (30) | 55.7 / 830.9 / 1215.2 / 1238.9 (30) | 68.4 / 847.9 / 1239.2 / 1264.8 (30) | 350.9 / 488.8 / 539.6 / 546.1 (30) | 95.1 / 1701.3 / 2427.1 / 2709.3 (30) | 20722.1 / 71907.6 / 74161.6 / 74601.3 (30) | N/A / no observado | 1050.2 / 2983.7 / 3427.5 / 3608.0 (30) |

### Pérdida temporal de conexión — V0
Capturas: 30; incompletos: 6; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 3080.9 / 5446.4 / 6050.9 / 6238.7 (30) | 24.9 / 43.6 / 47.0 / 47.8 (30) | N/A / no observado | 3111.7 / 5476.2 / 6077.0 / 6260.7 (30) | 4338.2 / 18636.4 / 20017.6 / 20403.7 (24) | 7496.6 / 11568.7 / 18375.1 / 20367.8 (24) | 53894.7 / 94087.3 / 105526.9 / 108386.7 (15) | N/A / no observado | 16245.1 / 33704.0 / 41211.0 / 43418.3 (24) |

### Pérdida temporal de conexión — V2
Capturas: 30; incompletos: 6; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: False.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 3959.2 / 5933.0 / 8461.5 / 9400.7 (30) | 22.2 / 41.0 / 42.0 / 42.1 (30) | N/A / no observado | 4015.7 / 5957.3 / 8490.4 / 9431.7 (30) | 4006.8 / 16851.9 / 18188.8 / 18388.4 (24) | 7227.9 / 10529.3 / 12194.0 / 12682.0 (24) | 53498.6 / 91563.9 / 96165.5 / 97315.9 (15) | N/A / no observado | 15054.7 / 31664.7 / 33952.6 / 34266.0 (24) |

### Pérdida temporal de conexión — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 107.8 / 892.6 / 1328.1 / 1336.8 (30) | 30.5 / 41.2 / 44.3 / 45.1 (30) | 129.1 / 902.5 / 1353.2 / 1369.1 (30) | 149.9 / 917.0 / 1393.9 / 1419.3 (30) | 373.2 / 400.0 / 406.7 / 407.1 (30) | 147.7 / 2757.5 / 4416.0 / 4903.3 (30) | 5049.0 / 10837.9 / 11147.0 / 11224.3 (15) | N/A / no observado | 1216.6 / 4123.4 / 5685.2 / 6192.7 (30) |

### Reapertura con pendientes — V0
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 5266.7 / 8065.2 / 8810.7 / 9001.6 (30) | 35.8 / 42.3 / 46.2 / 47.8 (30) | N/A / no observado | 5325.4 / 8125.1 / 8866.8 / 9053.8 (30) | 7036.1 / 10605.7 / 19847.5 / 23565.0 (30) | 8427.7 / 14559.3 / 15907.4 / 16049.8 (30) | N/A / no observado | N/A / no observado | 21116.3 / 32802.8 / 33242.3 / 33341.4 (30) |

### Reapertura con pendientes — V2
Capturas: 30; incompletos: 0; reenfoque mecánico: 30; foco automático: 0; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 4728.6 / 6607.4 / 7248.0 / 7503.3 (30) | 38.2 / 43.3 / 43.5 / 43.6 (30) | N/A / no observado | 4786.7 / 6664.9 / 7302.9 / 7555.8 (30) | 6277.5 / 14384.7 / 18087.7 / 18290.5 (30) | 8568.2 / 16404.8 / 18038.6 / 18693.3 (30) | N/A / no observado | N/A / no observado | 20796.6 / 30432.2 / 33416.2 / 34471.7 (30) |

### Reapertura con pendientes — V3
Capturas: 30; incompletos: 0; reenfoque mecánico: 0; foco automático: 30; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 61.3 / 83.4 / 175.7 / 210.1 (30) | 31.3 / 36.9 / 38.1 / 38.5 (30) | 89.7 / 112.4 / 202.6 / 235.4 (30) | 106.4 / 131.3 / 220.6 / 252.4 (30) | 388.4 / 426.4 / 430.0 / 431.3 (30) | 95.1 / 128.2 / 159.3 / 170.6 (30) | N/A / no observado | N/A / no observado | 1111.5 / 1139.6 / 1229.0 / 1265.5 (30) |

### 100 online — V3
Capturas: 100; incompletos: 0; reenfoque mecánico: 0; foco automático: 100; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 286.0 / 870.1 / 1997.6 / 2104.2 (100) | 17.4 / 42.8 / 46.1 / 47.4 (100) | 304.1 / 903.7 / 2004.5 / 2111.1 (100) | 322.2 / 956.7 / 2022.5 / 2126.2 (100) | 385.7 / 1322.9 / 1412.4 / 1563.3 (100) | 2116.4 / 3992.8 / 5086.0 / 5740.5 (100) | 4634.0 / 9179.5 / 11275.7 / 11929.7 (100) | N/A / no observado | 3656.2 / 5290.7 / 6263.9 / 7197.0 (100) |

### 100 offline — V3
Capturas: 100; incompletos: 0; reenfoque mecánico: 0; foco automático: 100; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 60.7 / 74.8 / 117.3 / 150.7 (100) | 33.1 / 38.8 / 43.1 / 48.3 (100) | 91.2 / 108.2 / 146.7 / 182.9 (100) | 106.3 / 127.4 / 163.1 / 198.1 (100) | 417.0 / 460.2 / 532.0 / 560.5 (100) | 120.1 / 155.9 / 331.0 / 343.6 (100) | N/A / no observado | N/A / no observado | 1158.4 / 1262.4 / 1282.9 / 1307.9 (100) |

### 100 sincronización activa — V3
Capturas: 100; incompletos: 0; reenfoque mecánico: 0; foco automático: 100; fallos de texto: 0; rechazos de validación antes de persistir: 0; serie continua: True.

| A | B | C | D | E | F | G | H | I |
|---|---|---|---|---|---|---|---|---|
| 56.1 / 314.8 / 514.6 / 560.9 (100) | 10.5 / 45.7 / 53.3 / 61.8 (100) | 62.7 / 354.1 / 555.4 / 606.7 (100) | 73.3 / 373.4 / 614.8 / 631.7 (100) | 358.2 / 456.1 / 880.3 / 1051.1 (100) | 98.0 / 3079.1 / 3842.8 / 3861.4 (100) | 13558.2 / 40976.9 / 44810.4 / 45720.5 (100) | N/A / no observado | 1024.8 / 4663.4 / 5373.1 / 5566.8 (100) |


# Recursos y etapas

Datos de Chromium por serie. TaskDuration incluye trabajo solapado con script/layout/style: no se suma a ellos. Heap antes/después puede disminuir por GC. No representa RSS del dispositivo. En series reanudadas, recursos del último segmento; los tiempos de cada captura conservan su reloj original.

| Escenario | Variante | Heap inicio/fin MiB | Script s | Tareas s | Cola SQLite med/p95/max ms | Transacción med/p95/max ms | RECORDS carga | Segmentos |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| normal | v0 | 55.8/133.2 | 13.18 | 102.56 | 575.6/ 723.0/ 751.8 | 9.2/ 17.6/ 39.3 | 0 | 1 |
| normal | v2 | 61.8/100.2 | 15.66 | 113.03 | 594.0/ 882.8/ 976.2 | 9.6/ 33.2/ 39.6 | 0 | 1 |
| normal | v3 | 45.4/127.0 | 22.22 | 46.10 | 146.1/ 401.0/ 954.4 | 10.5/ 22.3/ 41.6 | 0 | 1 |
| offline | v0 | 42.0/141.6 | 11.45 | 70.88 | 0.0/ 0.0/ 0.0 | 21.0/ 26.0/ 27.6 | 0 | 1 |
| offline | v2 | 68.7/176.6 | 11.80 | 72.58 | 0.0/ 217.0/ 259.4 | 20.6/ 26.8/ 32.6 | 0 | 1 |
| offline | v3 | 50.7/104.6 | 11.04 | 23.68 | 0.0/ 0.0/ 0.0 | 17.8/ 34.1/ 445.7 | 0 | 1 |
| high-latency | v0 | 69.6/95.9 | 12.44 | 71.69 | 60.9/ 327.4/ 649.8 | 11.9/ 20.8/ 24.1 | 0 | 1 |
| high-latency | v2 | 49.7/320.7 | 14.87 | 81.67 | 60.8/ 546.6/ 623.5 | 13.1/ 20.0/ 56.0 | 0 | 1 |
| high-latency | v3 | 68.4/137.2 | 12.93 | 36.06 | 26.7/ 647.2/ 835.7 | 11.9/ 21.7/ 28.0 | 0 | 1 |
| degraded | v0 | 48.7/107.7 | 24.97 | 254.32 | 1486.0/ 2300.7/ 3065.5 | 10.6/ 27.9/ 35.1 | 0 | 1 |
| degraded | v2 | 95.0/233.1 | 21.25 | 209.32 | 1598.7/ 1995.4/ 3329.3 | 9.9/ 12.9/ 16.0 | 0 | 2 |
| degraded | v3 | 69.2/104.8 | 19.49 | 51.69 | 91.0/ 721.2/ 752.4 | 11.0/ 23.4/ 29.7 | 0 | 1 |
| backlog | v0 | 40.7/79.4 | 13.59 | 156.89 | 28.7/ 104.4/ 118.8 | 12.9/ 44.5/ 46.1 | 200 | 1 |
| backlog | v2 | 44.0/121.3 | 16.18 | 177.97 | 42.9/ 51.0/ 52.3 | 11.9/ 14.4/ 19.7 | 200 | 1 |
| backlog | v3 | 57.7/85.3 | 11.16 | 28.60 | 0.0/ 10.3/ 17.2 | 16.4/ 27.9/ 29.6 | 200 | 1 |
| reconnect | v0 | 80.2/112.3 | 14.93 | 183.62 | 56.1/ 98.8/ 847.4 | 13.5/ 19.5/ 47.7 | 200 | 1 |
| reconnect | v2 | 89.9/71.6 | 16.55 | 206.90 | 55.1/ 139.2/ 4978.0 | 13.4/ 21.0/ 61.6 | 200 | 1 |
| reconnect | v3 | 89.5/170.2 | 9.10 | 20.09 | 17.3/ 151.1/ 519.2 | 9.5/ 14.1/ 18.7 | 200 | 1 |
| catalog | v0 | 93.3/586.6 | 28.88 | 385.34 | 1393.1/ 3556.5/ 3916.7 | 12.9/ 27.5/ 43.6 | 0 | 2 |
| catalog | v2 | 77.1/106.0 | 28.87 | 376.28 | 1195.2/ 2917.0/ 3500.8 | 10.1/ 14.8/ 15.4 | 0 | 2 |
| catalog | v3 | 66.7/121.0 | 26.82 | 68.69 | 220.5/ 881.3/ 915.7 | 10.1/ 20.4/ 31.3 | 0 | 1 |
| history | v0 | 90.8/76.4 | 69.57 | 965.10 | 3168.8/ 4257.9/ 4429.8 | 9.6/ 15.2/ 17.7 | 0 | 1 |
| history | v2 | 49.9/50.7 | 57.80 | 765.93 | 2091.0/ 3602.4/ 3675.8 | 10.4/ 16.9/ 20.0 | 0 | 1 |
| history | v3 | 63.1/174.3 | 23.68 | 77.45 | 217.9/ 1068.5/ 1100.3 | 9.1/ 20.6/ 42.7 | 0 | 1 |
| consecutive | v0 | 72.9/37.3 | 44.94 | 610.77 | 1630.7/ 5467.3/ 5856.4 | 12.0/ 23.7/ 42.9 | 0 | 1 |
| consecutive | v2 | 54.9/706.3 | 32.00 | 418.64 | 1447.2/ 4096.6/ 4399.1 | 10.7/ 14.6/ 15.6 | 0 | 1 |
| consecutive | v3 | 61.6/97.8 | 25.96 | 74.51 | 237.2/ 1535.8/ 1650.8 | 14.6/ 45.9/ 46.9 | 0 | 1 |
| late-ack | v0 | 30.7/184.7 | 26.11 | 366.02 | 1049.7/ 4500.5/ 4786.0 | 11.2/ 16.7/ 17.9 | 0 | 1 |
| late-ack | v2 | 30.5/112.4 | 27.16 | 349.28 | 1169.9/ 2459.5/ 4035.7 | 11.3/ 21.6/ 26.6 | 0 | 1 |
| late-ack | v3 | 73.3/132.8 | 15.39 | 48.23 | 23.8/ 784.9/ 1200.5 | 8.7/ 20.7/ 22.4 | 0 | 1 |
| connection-loss | v0 | 108.4/52.9 | 33.31 | 453.91 | 3052.6/ 5425.2/ 6213.9 | 11.6/ 16.6/ 40.4 | 0 | 1 |
| connection-loss | v2 | 100.7/104.9 | 32.92 | 423.88 | 3913.6/ 5908.8/ 9377.3 | 11.5/ 16.9/ 22.4 | 0 | 1 |
| connection-loss | v3 | 56.9/236.3 | 17.61 | 48.42 | 41.1/ 868.4/ 1319.6 | 20.7/ 32.7/ 43.2 | 0 | 1 |
| reopen | v0 | 69.7/59.7 | 32.16 | 434.28 | 5214.2/ 7999.8/ 8933.4 | 13.5/ 18.9/ 22.7 | 3 | 1 |
| reopen | v2 | 53.1/56.9 | 31.97 | 431.85 | 4671.3/ 6547.0/ 7444.1 | 13.1/ 16.7/ 42.8 | 3 | 1 |
| reopen | v3 | 62.8/79.7 | 15.17 | 37.78 | 0.0/ 0.0/ 0.0 | 24.0/ 36.3/ 177.0 | 3 | 1 |
| online-100 | v3 | 39.0/173.0 | 84.83 | 264.83 | 241.6/ 814.6/ 2084.5 | 12.8/ 51.7/ 62.6 | 0 | 1 |
| offline-100 | v3 | 50.8/198.2 | 34.59 | 124.00 | 0.0/ 0.0/ 0.1 | 23.0/ 30.5/ 82.3 | 0 | 1 |
| active-100 | v3 | 132.7/115.1 | 32.09 | 115.38 | 33.4/ 260.2/ 499.7 | 8.0/ 14.3/ 37.3 | 400 | 1 |
