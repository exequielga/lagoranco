# Lago Ranco 3D · Auditoría gráfica

## Decisión recomendada

Corregir primero la caché de sombras en bajo. En la vista fija de la costanera consume 122 de las 273 llamadas de dibujo por cuadro (44,7 %). Después conviene limitar qué se refleja y compartir imágenes entre edificios. La migración a WebGPU puede esperar a disponer de perfiles físicos. Esta revisión solo cambia documentación.

## Mediciones reproducibles

Babylon.js 9.40.0, servidor local Vite en desarrollo, Edge sin interfaz, ANGLE SwiftShader por software, WebGL 2. Cámara diagnóstica fija revisionPie, sin desplazamiento ni menú de selección. DPR 1. Se midió el búfer de dibujo efectivo, menor que la ventana por la interfaz de diagnóstico. Teléfono y tablet simulan tamaño y entrada táctil en el mismo PC. Las cifras caracterizan esta escena bajo software y no permiten pronosticar el rendimiento de una GPU física.

| Perfil | Ventana y búfer en px | FPS | ms/cuadro | ms dentro del cuadro | Dibujos/cuadro | Triángulos/cuadro |
|---|---|---:|---:|---:|---:|---:|
| PC bajo | 640×360 → 640×190 | 2,04 | 489,3 | 6,3 | 273 | 652 527 |
| PC medio | 640×360 → 640×190 | 1,79 | 559,7 | 5,8 | 151 | 505 227 |
| PC alto | 640×360 → 640×190 | 1,28 | 779,0 | 7,2 | 336 | 1 314 906 |
| Teléfono bajo | 390×844 → 390×655 | 1,53 | 654,2 | 6,3 | 265 | 641 844 |
| Tablet medio | 820×600 → 820×430 | 1,56 | 642,7 | 6,2 | 151 | 504 887 |

Instrumentación temporal externa por CDP, sin editar la aplicación. Primera serie de 14 intervalos tras descartar siete, segunda de diez tras nueve cuadros de calentamiento para medio y comprobación de sombras. FPS calculados como 1 000 dividido por el intervalo medio entre inicios. La columna interior mide tiempo de reloj entre eventos de inicio y fin del motor, incluido envío WebGL. No mide uso total de CPU ni espera posterior. Dibujos por diferencia del contador del motor e índices activos divididos entre tres, con instancias y pasadas, sin descontar oclusión. En bajo se repitieron 273 dibujos y 488,2 ms. En teléfono hubo un intervalo de 1 315,6 ms. La muestra es corta para percentiles o estabilidad térmica.

**CPU, GPU y memoria.** CDP registró durante la primera ventana de PC bajo 0,24 s de script y 3,64 s de tareas en 12,32 s, incluido calentamiento. El tiempo restante puede incluir espera, composición y rasterización por software. No se midieron tiempo GPU físico, VRAM ni consumo del proceso completo. El heap JS de CDP terminó en 73,6 MB en bajo y 137,1 MB en alto. Son navegaciones sucesivas sin forzar recolección, no una diferencia atribuible solo al preset. La caché de texturas sumó 29,17 y 51,26 millones de texeles base, incluidos destinos de render. Formatos, profundidad, mipmaps, muestras y compresión impiden convertir esa cuenta directamente en VRAM.

## Hallazgos y prioridades

| Orden | Acción propuesta | Beneficio esperado | Coste | Cómo aceptarla |
|---|---|---|---|---|
| 1 | Fijar resolución antes de registrar la caché de sombras | Alto en trabajo de dibujo móvil | Bajo | Cero repintados estáticos en 60 cuadros quietos, con sombras completas y contacto del jugador activo |
| 2 | Filtrar el espejo por visibilidad desde el agua, distancia y tamaño proyectado | Alto en costanera y muelles | Medio | Comparar giros y travesías, sin desapariciones ni saltos en el agua |
| 3 | Compartir imágenes y materiales idénticos de los GLB | Alto en descarga, memoria por verificar | Medio | Medir bytes en frío y caché interna, mantener UV, color y rugosidad |
| 4 | Sectorizar relieve y vegetación, revisar LOD por cobertura | Alto en vistas abiertas | Medio | Menos índices enviados en vista peatonal sin grietas ni cambios bruscos |
| 5 | Corregir juntas y unificar respuesta de luz, pasto y agua | Alto en primeros planos | Medio | Comparar vistas de playa, mirador y muelle en movimiento |
| 6 | Evaluar resolución adaptativa y posprocesado selectivo | Condicional al margen de GPU | Medio | Medir en equipos reales antes de activar efectos adicionales |

### Sombras, luz y reflejos

- En bajo, durante 11 cuadros tras calentamiento, Sol costanera hizo 11 pasadas y 1 232 dibujos. Luz muelle hizo 11 y 110. En medio ambas hicieron cero pasadas en los mismos 11 cuadros. Esos 122 dibujos explican la diferencia de llamadas entre bajo y medio en esta cámara. Menos llamadas no garantizan menos tiempo por cuadro.
- En src/pier.ts se congela el mapa y en src/vegetation.ts se programa la congelación tras seis usos. Después src/environment.ts redimensiona ambos a 1 024 en bajo. En Babylon instalado, shadowGenerator.js recrea el destino al redimensionarlo. Se observó frecuencia 1 en bajo y 0 en medio y alto. Definir 1 024 o 2 048 desde la creación o reinstalar la política sobre el destino definitivo. Invalidar al cambiar luz o geometría y comprobar follaje animado. Mantener la sombra de contacto independiente del personaje.
- El espejo de 384 en medio tiene 433 candidatos y no se actualizó en la prueba inmóvil. Su invalidación compara cadenas de matrices exactas. Medir en movimiento y probar umbrales de desplazamiento con actualización inmediata al cambiar de cámara. Alto usa 768, 453 candidatos y frecuencia 1. La lista inicial puede incluir el relieve y el agua exterior y quedar obsoleta tras cargar o cambiar personaje. Verificar ese ciclo y excluir elementos sin contribución. Bajo ya usa cielo procedural sin espejo.

### Geometría, culling y vegetación

- PC bajo registró 849 mallas al finalizar, 365 activas, 606 geometrías y 338 698 triángulos de geometría antes de multiplicar por instancias y pasadas. Había 235 instancias clásicas, 3 373 ligeras y 41 mallas con niveles de detalle o desaparición por distancia. En alto fueron 15 888 ligeras y 42 con LOD. Una malla activa no equivale a un dibujo.
- src/region.ts carga el relieve en una sola malla de 142 430 triángulos y el lago exterior en otra de 10 435. El descarte por volumen de la primera es poco selectivo. Reutilizar los datos simplificados y dividir por sectores con límites compartidos y LOD en el horizonte. Mantener exacta la junta del corredor del parque. Evaluar primero el coste de las llamadas adicionales.
- Reutilizar las matrices congeladas, instancias de mobiliario y árboles, piedras y barandas con instancias ligeras y LOD forestal de 40/65/88 m. En medio se contaron 2 398 matas de 30 triángulos en el lote de césped. El lote se reconstruye por celdas de 10 m con radios 1/2/3 y una matriz nueva por instancia al cambiar de celda. Medir asignaciones al cruzar límites. Preferir bloques reutilizables si aparecen pausas. El viento de hojas actualiza posiciones desde CPU bajo control temporal y de distancia. Probar desplazamiento en vértices solo si domina el perfil. El pasto emisivo sin iluminación puede destacar en sombra. Modular su intensidad con luz ambiental y contacto.

### Texturas, materiales y composición

- Comparación SHA-256 de las imágenes incrustadas en runtime de forma recursiva. De 108 entradas, 52 contenidos únicos y 8 309 900 bytes repetidos. Solo los siete GLB de escenario en la raíz de runtime contienen 63 entradas, 19 únicas y 7 155 728 bytes repetidos. Tres imágenes aparecen en feria, mobiliario, ambos muelles, patio y yunta. Son coincidencias binarias en disco. No implican que todos los recursos se descarguen juntos ni que estén duplicados en VRAM. Compartir primero esas imágenes respetando espacio de color y sampler, luego evaluar KTX2 según soporte real.
- Se observaron 93 materiales PBR en la primera vista de PC. src/coast.ts ya reutiliza acabados, normales, rugosidad y microdetalle, con exposición 1,04 y contraste 1,055. Conservar esa base. Revisar reflejo ambiental de metales y coherencia de materiales estándar con PBR antes de sumar oclusión de pantalla. El mural dinámico de 4 096 × 256 exige comprobar tamaño máximo de textura en equipos antiguos. Comprobar nitidez de letras y bandas táctiles con filtrado oblicuo.
- src/environment.ts calcula cielo con 3/5/7 octavas, Fresnel, oleaje, brillo solar y transparencia según distancia a costa. El cielo se evalúa también en agua. src/region.ts usa otro sombreado con bruma propia. Inspeccionar la transición en vistas rasantes y el coste por píxel variando solo resolución. Antes de añadir efectos, verificar que PBR y GLSL comparten exposición y transferencia de color. Se solicitaron antialiasing y se leyeron cuatro muestras en el búfer principal WebGL 2. No se encontró cadena explícita de SSAO, FXAA o TAA. Evitar apilar filtros sin comparar bordes de barandas, hojas y texto.

### Profundidad y ciclo de vida

- Profundidad observada de 24 bits. Plano cercano de 0,05 m al jugar y 0,25 m en diagnóstico, lejano de 75 000 m. Con proyección perspectiva convencional, el paso aproximado a 100 m es 12 mm y 2,4 mm respectivamente, calculado como distancia² dividida por cercano × 2²⁴. Hay riesgo de parpadeo en capas separadas por centímetros, especialmente vialidad, unión del parque y pintura del mapa. No se confirmó z-fighting temporal. Priorizar recortar caras ocultas y compartir bordes. Probar el mayor plano cercano tolerable sin cortar manos, cámara u obstáculos antes de evaluar profundidad invertida.
- Tras calentamiento, en 11 cuadros se mantuvieron 849/240/105 mallas, texturas y materiales en bajo y 850/241/105 en medio. La carga inicial sí incorpora el avatar. Una ventana estable no descarta fugas. src/engine.ts cancela peticiones, desconecta el observador y libera el motor. El vestuario usa otro motor temporal y libera la vista previa. Auditar 20 ciclos de selector, cambio de modelo, pausa y regreso, comparando tras recolección los objetos retenidos, destinos, listeners y referencias del espejo. Probar pérdida y restauración de contexto.

## Compatibilidad y siguiente validación

El motor instanciado es WebGL. WebGPU no está habilitado ni validado. La detección por puntero grueso activa calidad baja por defecto y presupuestos de 0,65/1,05/1,60 megapíxeles. Las emulaciones usaron calidad explícita y DPR 1. No estresaron esos límites ni validaron Safari, WebGL 1, alta densidad o temperatura. Verificar equipos híbridos y rotación durante la sesión.

Repetir sobre compilación de producción en PC con GPU integrada y dedicada, Android de gama media e iPad/iPhone. Registrar modelo, navegador, resolución interna, calidad, versión y energía. Separar arranque, cámara fija y recorrido de 60 s tras 15 s de calentamiento, tres repeticiones por caso. Medir p50/p95/p99, CPU principal, GPU mediante consultas válidas sin disjoint, dibujos por pasada y memoria durante diez minutos. Comparar revisionPie, mirador, portal, enlacePlaya y vista aérea. Objetivos de referencia de 16,7 ms en PC y 33,3 ms en móvil. Contrastar cada cambio por separado y conservar capturas equivalentes.
