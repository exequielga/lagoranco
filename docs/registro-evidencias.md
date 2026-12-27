# Evidencias · P00

**LR-01** · Lago_Ranco_3D_Datos_Reales.zip, recopilación declarada 23-12-2026. SHA-256 del ZIP calculado localmente

`4ba6991c7b7e1ec975ba4a309b1e3543921ffb64737481d634a45b314da10669`

Rutas relativas a Lago_Ranco_3D/. README.md y 00_resumen_datos.json describen el recorte urbano [-72.500, -40.340, -72.460, -40.307]. FUENTES.md conserva URL y consultas. SHA256SUMS.txt identifica cada archivo. Se verificaron copias locales, sin comprobar enlaces remotos ni autenticar al proveedor.

## Control por scripts Python

40 archivos sin nombres duplicados. CRC del ZIP correcto y 39/39 SHA-256 coincidentes (el manifiesto se excluye). JSON, XML y dos OSM legibles. Tres CSV con columnas uniformes. Rasterio leyó tres GeoTIFF, dos PNG y cuatro JPEG. Cinco PDF con cabecera y cierre válidos, sin revisión de contenido.

Shapely verificó 4 132 geometrías no vacías y válidas en diez GeoJSON. Esto no acredita exactitud sobre el terreno. SQLite integrity_check correcto en 01_cartografia/lago_ranco_utm18s.gpkg, diez capas EPSG:32718. Nueve recuentos coinciden. puntos_osm tiene 297 frente a 298 en puntos_de_interes.geojson. Falta el nodo 1692351281, resalto vial. Conservar ambas versiones y contrastar con lago_ranco.osm antes de usar esa capa.

## Inventario y condiciones declaradas en el paquete

| ID | Evidencia local | Uso y límites |
|---|---|---|
| OSM | 01_cartografia y 02_edificios. 263 tramos, 17 líneas adicionales, 67 áreas, 298 puntos, lago relación 109651 y 53 edificios | © OpenStreetMap contributors, ODbL. Revisar atribución y obligaciones sobre bases adaptadas. |
| OVT | 02_edificios/overture_building.geojson e inventario CSV, edición 2026-12-16.0, 3 408 huellas | Overture Maps Foundation y contribuyentes, ODbL 1.0 según paquete. Preservar procedencia por registro. Sin alturas individuales acreditadas. |
| INST | 01_cartografia, lago DGA, 10 vías MOP y 14 zonas PRC MINVU/SMA. 04_documentos contiene planos, ordenanza e informes | Referencia y contraste. Permisos de reutilización pendientes por organismo. No publicar PDF. |
| DEM | 03_terreno, Copernicus GLO-30, dos recortes 4326 y ráster urbano 32718 de 117 × 126. PNG de 16 bits | Modelo de superficie de unos 30 m, insuficiente para el muelle. Revisar licencia Copernicus DEM y créditos DLR/Airbus. |
| FOTO | 05_fotos/CREDITOS.md y commons_georreferenciadas.json | Muelle y costanera de Cris.tbl, CC BY 4.0. Estación de Jackripper11 y panorama de Ivotoledo45, CC BY-SA 4.0. Conservar autor, URL, licencia y cambios. La posición de la cámara no define la planta. |

## Sector inicial

OSM man_made=pier en otras_lineas.geojson (184516326 y 184516328) y calles_caminos.geojson (184516327, peatonal). Ninguna línea intersecta directamente otra de las tres ni los cinco tramos llamados Acceso Muelle. Esto no descarta conexiones indirectas. Parque Costanera Lago Ranco figura en areas_naturales_uso_suelo.geojson, vía 125224317. No asignar prioridad por nombre ni prolongar líneas.

Para cada futuro derivado registrar ID de fuente, ruta, hash de entrada, ID original, fecha, CRS, operaciones y versiones, hash de salida, sector, licencia, atribución y decisión de publicación.

## P01 · muelle-costanera · revisión privada

LR-01, versiones y licencias anteriores. La cámara de Muelle_de_la_comuna_de_Lago_Ranco.jpg (Cris.tbl, 2022) queda a 5,86 m del eje 184516327 frente a 51,57 y 187,03 m de las alternativas. Se observan tablero elevado, apoyos y muro, sin escala de detalle. El trazado 184516327 se une a 1175111768 y este a 125224314. Identificación probable, sin denominación oficial comprobada. La foto Costanera queda al oeste del recorte.

Scripts locales con versiones de entorno.md. GeoJSON original → pyproj 32718 → intersecciones Shapely. Ida y vuelta inferior a 1 cm en vértices del muelle y ribera seleccionada. En datos/p01/capas.json, geom cubre el entorno completo y sector contiene el segundo recorte o null. Coordenadas E,N en metros, formato JSON interno. El CSV conserva archivo e índice original. El borde se obtuvo antes de recortar el lago, sin incluir lados artificiales del rectángulo.

Rasterio recortó 03_terreno/lago_ranco_urbano_utm18s.tif por ventanas exteriores de píxeles completos, sin interpolar. sector.tif 15 × 11 y entorno.tif 19 × 15, a 30 m. No usar el DSM para asignar cotas al muelle. Mapa generado con Pillow 13.0.0. Hashes de salida en datos/p01/SHA256SUMS.txt. Distribución no autorizada todavía.

## P03 · Comparación y evidencias arquitectónicas

LR-01 y recortes P01. scripts/p03.py coteja los 127 registros con las fuentes proyectadas, verifica sus intersecciones y conserva coordenadas locales con cuatro decimales y retorno al origen con error inferior a 1 mm. El manifiesto registra hashes y procedencia. DGA NUM 1056 y MOP OBJECTID 7587 y 7589 conservan además el índice de P01. No publicar los derivados hasta revisar atribuciones y permisos.

La distancia mínima desde cada uno de 401 puntos de la ribera OSM (cada metro, ambos extremos incluidos) a la orilla DGA completa varía entre 100,055 y 142,600 m, mediana 121,437 m. Es una medida dirigida, sin bordes artificiales del recorte. Propuesta provisional OSM por continuidad con la ribera aprobada y la cartografía de accesos, parque y muelles. La diferencia no permite atribuir precisión absoluta a ninguna fuente. No desplazar ni fusionar orillas sin control de campo.

### Muelle principal probable y balneario

En datos/referencias/muelle, archivos «Captura de pantalla 2026-12-23 HHMMSS.png». Sufijos y prefijos SHA-256 tras revisión visual. Fecha de captura de pantalla según nombre, sin fecha comprobada de la toma original.

| Sufijo | SHA-256 abreviado | Indicio visual |
|---|---|---|
| 201342 | a6ee3d4ae1df98ea | Entablado y barandas rojas |
| 201401 | 1062cbae02acfcbe | Orilla de rocas y franja de playa del posible balneario |
| 201435 | 143d8e1fd607755b | Acceso con pasamanos y jardinera |
| 201457 | 6190a82f1d62173f | Explanada de tablas y árbol junto al borde |
| 201519 | ca68af00b4bc2dba | Pasarela lateral, luminarias y apoyos |
| 201537 | 55ae2290451eeb1d | Superficie con juntas y postes laterales |
| 201555 | a525dab628cc4d0c | Apoyos vistos desde el agua y kayaks |
| 201614 | ca6b5ac525a76e38 | Entablado y baranda oscura |

Contrastar con la foto del muelle de Cris.tbl de 2022 descrita en P01. Las capturas carecen de autor, licencia y posición confirmados. No asumir que las vistas describen el mismo tramo o época ni asignar dimensiones. Solo consulta privada, sin texturas ni incorporación a recursos.

## P05 · Asignación de superficies

LR-01, OSM y DEM de P03. Los cinco ejes 125224314 y 1175111763–1766 tienen etiquetas de dos carriles y hormigón en calles_caminos.geojson. Son vías de acceso, sin acreditación de uso peatonal exclusivo. Los tres ejes peatonales 1175111768–1770 no declaran material. Se diferencian por color. La madera en 184516327 y 184516326 es una hipótesis basada en 201342, 201519 y 201614. La captura 201537 también muestra pavimento con juntas. No se conoce la transición. El tercer muelle 184516328 queda fuera del sector jugable y permanece solo en diagnóstico.

Parque 125224317, plaza 448308260 y playa 335614617 según OSM. La referencia 201401 justifica mostrar roca como símbolo gris en el borde sin playa. El trazo gráfico de 1,5 m no acredita su extensión ni la posición de rocas individuales. Ninguna imagen se usa como textura.

scripts/p05.py y src/paving.ts conservan los ejes y usan operaciones métricas sobre P03. runtime/p05.json SHA-256 `f914b87c62d2f4c83d9a63aa0567aacb40c6ab4ab046c523510de6cf3878d2b8`. Fuentes y atribuciones del manifiesto P03. Sin autorización de publicación.

## P07 · Muelle junto al balneario · hipótesis para aprobación

**Identificación.** En trazados.json de P03, la vía peatonal OSM 184516327 une el nodo de 1175111768 en X 654,7437 y Z 412,2767 con el giro (598,0766, 432,7930) y el extremo (585,2091, 421,7609). El polígono de playa 335614617 está al este. La continuidad con Acceso Muelle, la forma acodada y la proximidad de la cámara de Cris.tbl (5,86 m frente a 51,57 y 187,03 m) sustentan la selección. No hay identificador oficial ni posición de las ocho cámaras. Se mantiene el otro muelle jugable sin cambios.

### Contraste de las vistas

| Captura del modelo | Evidencia privada por sufijo | Interpretación y diferencias |
|---|---|---|
| [Acceso](p07-entrada.png) | [201342](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20201342.png), [201435](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20201435.png), [201457](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20201457.png) | Terraza de tablones, tubos rojos y apoyos esbeltos junto al acceso. Se propone en el costado del parque. La extensión de la explanada y su unión con el paseo no están levantadas. Sin jardineras, banco, árbol o edificios. |
| [Tablero](p07-tablero.png) | [201537](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20201537.png) | Paños de hormigón, juntas, zócalo, postes, dos tubos rojizos y luminarias de cruceta con brazo corto. Cantidad y separación aproximadas. |
| [Balneario](p07-balneario.png) | [201401](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20201401.png), [201555](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20201555.png) | La primera mira hacia playa y rocas. La segunda muestra vigas, cartelas, pilas y arriostramiento desde el agua. La cámara de revisión está en el polígono de playa, no en el agua. El recorte costero oculta parte de los apoyos. Sin embarcaciones. |
| [Pasarela](p07-pasarela.png) | [201519](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20201519.png), [201614](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20201614.png) | Entablado transversal con barrotes negros y vista al tablero elevado. El ensanche en el extremo representa el mirador. El quiebre OSM orienta la pasarela, sin confirmar la planta ni la posición exacta del cambio de material. |

### Dimensiones en metros

- **Cartografía verificada.** Eje de 60,27 + 16,95 = 77,22 m en EPSG:32718. Son longitudes en planta de la polilínea OSM. No hay dimensiones arquitectónicas medidas en terreno.
- **Estimaciones del modelo.** Tablero de 7,80 de ancho y 0,34 de espesor, pasarela de 3,30, mirador de 4 × 5 y terraza de 11 × 4,40. Tablero a +3,02 respecto al cero visual P04, con transición transversal de 6 m al acceso. El nivel de 62,5 m del agua continúa provisional. El cruce de la ribera queda aproximadamente a 25,1 m del arranque.
- **Estimaciones de detalle.** Postes de 1,04, baranda negra de 1,06, seis mástiles de 5,85, doce líneas principales de apoyos a unos 3,1 m y pilas de sección 0,48 × 0,48. Inicio de barandas a 0,80 del arranque para despejar la llegada oblicua. Las terminaciones bajo el agua solo cierran el modelo visual.
- **Por confirmar.** Cotas de obra y agua, perfiles y cimentaciones, ancho y pendiente, conteos, vanos, configuración del mirador y terraza, dimensiones de luminarias y distribución de materiales. Las fotos no determinan cargas ni aptitud estructural.

Procedimiento en scripts/p07.py con NumPy y Shapely de P03. Texturas propias de generación determinista, sin extraer imágenes de las referencias. Ocho materiales PBR con humedad en la línea de agua. Fuente de ubicación © OpenStreetMap contributors, ODbL. GLB SHA-256 `b4511be43475a45c8d372090d33dcb3e196fa03170d322f1bf9847bc7e5b7768`. Solo revisión interna.
## P08A · Alcance de la interpretación

- P03 y P05, OSM bajo ODbL. Se mantienen 335614617, 125224317 y 448308260, los ejes y los anchos provisionales. Hormigón en senderos como hipótesis visual del acceso según 201435 y 201537. La foto 201457 muestra más entablado del que permite localizar el mapa. Se conserva la madera de los muelles.
- 201401 muestra rocas antes del arenal. Se interpreta el segmento OSM (634,0398; 430,9111) a (663,5681; 433,3124) como posible emplazamiento. Extensión, pendiente, tamaños, humedad y mezcla de arena y grava son aproximaciones visuales. El corte P04 no representa un muro levantado en terreno.
- 201342, 201435, 201457 y 201614 no fijan el perímetro de la explanada, muros, jardineras o barandas terrestres. Faltan trazados y cotas de rampas y escaleras. Sin nuevas obras inferidas. 201519 y 201555 corroboran el muelle conservado. Texturas propias deterministas sin extracción fotográfica. Referencias privadas fuera de dist.
## P08B · Evidencia vegetal

- P03 puntos.json, © colaboradores de OpenStreetMap, ODbL. Nodos 10920130558 a 10920130562 dentro de Parque Costanera 125224317. Separación mínima de sendero P05 de 6,35 m. Sin especie ni porte registrados. Se comparte una copa ancha de referencia, altura visual 9,77 m. Las vistas 201342 y 201435 solo permiten contrastar tipos de copa y césped. No individualizan estos cinco árboles.
- 201457 muestra un tronco grueso a la derecha mirando desde el acceso hacia el lago. 201435 muestra ramas colgantes. Hipótesis de baja confianza desde el ancla P07, media anchura del tablero hacia el lago y una anchura hacia la derecha, X 653,732 y Z 420,938. El ancho de 7,8 m ya era provisional. Altura visual 11,72 m. Copa con hojas más densa que en 201457. Sin identificación botánica ni triangulación.
- Palmeras visibles en 201342 y 201435 y vegetación al fondo de 201401 sin anclas individuales. No se acredita un polígono de arbustos en el parque ni el límite de la arboleda de playa. Faltan ortofoto fechada o coordenadas de campo. Sin asignación artificial de especies a los nodos.
- GLB, corteza, máscaras de hojas y pasto originales del proyecto, generados localmente sin activos externos ni píxeles fotográficos. Uso interno en LagoRanco3D, sin licencia pública independiente declarada. Inventario derivado de OSM sujeto a ODbL. Comparador y fotos privados, fuera de dist.
## P08C · Mobiliario urbano

Se revisaron doce capturas privadas de datos/referencias/muelle. Las cuatro adicionales no tienen georreferencia ni licencia de publicación acreditada. Prefijos SHA-256 y observaciones.

- 214010 (33e1da5a8595f661) muestra bancas al borde verde y baranda rojiza. 214027 (8e5ed700cfdef3fa) muestra bancas alternadas con luminarias de horquilla y dos muelles. El orden permite proponer el tramo al SO del 184516326. Se usó la tangente de ribera OSM anterior a X 584,094 y Z 354,6745. Retrocesos visuales de 10, 19 y 28 m para bancas y de 14 y 26 m para faroles. No se dispone de rectificación fotográfica. El paseo pavimentado junto al agua de la foto no coincide con el eje P05. Los objetos descansan en suelo existente.
- 214048 (68c0e175bf77e53a) sustenta las tablas rojizas y tres soportes grises. La aplicación de esta tipología a la banca de 201457 junto al árbol es tentativa. 201435 y 201342 muestran maceteros troncopiramidales rosados y flores anaranjadas. Se proponen dos a los lados del acceso, con referencia al arranque P07. No se reconstruyó la explanada faltante.
- 214112 (c1e05028fe7ba2bb), 201519 y 201537 confirman la tipología de luminaria ya incluida en P07. Se inventariaron los seis mástiles del GLB sin duplicarlos. No se deduce su cantidad real.
- P03, © colaboradores de OpenStreetMap, ODbL. Hidrante 4947810474 y ceda el paso 11033306898 solo en inventario por falta de referencia visual y orientación. Sin identificación y ancla suficientes para papeleros, bolardos, bicicleteros o señalética turística. No se añadieron textos.
- Todas las posiciones nuevas, dimensiones, acabados y rumbos son hipótesis visuales en metros locales. Y se obtiene del DSM P04. Geometría propia y texturas procedurales del proyecto reutilizadas desde P07.1, sin material fotográfico en dist ni licencias externas de modelos. GLB SHA-256 493da20f92cd7334… sin licencia pública independiente declarada.
## P08D.1 · Edificio rojizo del balneario

Se contrastaron las 23 huellas jugables de P03 con el acceso al muelle 184516327. Tres polígonos a menos de 40 m del arranque. Medidas de las geometrías en EPSG:32718 local, no de las fachadas. Distancias mínimas a la ribera OSM provisional. [Plano](p08d1-huellas.svg).

| Clave e ID Overture | Centro X,Z en m | Lados en m | Área m² | Eje largo desde norte | Ribera m |
|---|---|---|---|---|---|
| A · 6e8ea551-baf0-4f43-93dd-867572b9111d | 673,76 / 394,33 | 14,17 × 8,16 | 115,74 | 12,8° | 32,07 |
| B · 6b0f1473-860d-4178-bab5-34b475cd8f1e | 632,89 / 407,63 | 7,39 × 7,25 | 53,62 | 77,2° | 0,30 |
| C · cc6f2a5a-ff16-43d1-a01e-b2d4b74dd725 | 665,31 / 402,44 | 4,09 × 2,66 | 10,88 | 61,8° | 28,88 |

OVT del paquete, Google Open Buildings para A y C, Microsoft ML Buildings para B, ODbL. El nodo OSM 5180969021 «Costanera» está dentro de A, sin prueba de que corresponda al edificio fotografiado. B se acerca al borde visible en 201614 y 214112 pero su planta es casi cuadrada. C es pequeña para el frente aparente. Ninguna coincidencia resulta concluyente. 201435 y 214112 muestran revestimiento horizontal rojizo, acceso central, aleros bajos y cubierta gris inclinada. La vista oblicua 214027 y la panorámica del ZIP no resuelven el perímetro del techo. No hay ortofoto local de detalle. Altura, pendientes, planta y caras ocultas pendientes. Solicitar marca sobre cubierta y acceso en imagen cenital.
## P08D.1R · Contraste de identidad

[Mapa ampliado](p08d1r-mapa.svg). Solo observación de las imágenes externas, sin copia en el proyecto ni licencia de reutilización presumida.

- [Camping Monteluz](https://campingmonteluz.cl/media/images/muelle-lago-rango.jpg) no resolvió por DNS, tampoco con www. No se utilizó como prueba.
- [Enlace antiguo de Ranco Explora](https://rancoexplora.cl/project/feria-artesanal/) devolvió 404. En la [galería actual](https://rancoexplora.cl/que-lugares-visitar/ferias/) la [imagen de la feria](https://rancoexplora.cl/wp-content/uploads/2025/11/FERIA-ARTESANAL-500x500.png) muestra letrero, portón de madera con diagonales, zócalo de piedra y picos blancos. El color coincide parcialmente con 201435 y 214112. En estas dos se ven aleros bajos, cubierta gris y acceso central sin una señal legible equivalente. Podrían ser caras o fechas distintas, pero no hay un enlace visual concluyente.
- [Diario Futrono](https://www.diariofutrono.cl/files/62349ea940387_890x533.jpg) distingue junto al muelle una cubierta gris con varios faldones y carpas blancas alineadas aparte. La proximidad de una feria no identifica el edificio. 201614 y 214112 sitúan la fachada hacia el balneario. 201342 y 201457 fijan la explanada y el árbol, 201401 el borde de playa. No hay pares de esquinas homólogas para rectificar la cubierta.
- [SoyChile](https://img.soy-chile.cl/Fotos/2025/11/18/file_20251118182910.jpg) y 214027 permiten contrastar la secuencia de muelles, sin detalle suficiente del techo. 201519, 201537 y 201555 documentan el tablero y los apoyos. 214010 y 214048 muestran otros tramos del paseo. Ninguna de estas vistas fija por sí sola la planta.

Centroides por área en EPSG:32718 con origen del contrato restituido y transformación a WGS84. Se verificó la transformación inversa con error de redondeo inferior a 1 cm. No expresa precisión de levantamiento. Distancias mínimas de cada polígono al arranque del muelle. Ejes de huella, no azimuts de cumbrera.

| Centro y Google Maps | Planta y eje | A favor | En contra |
|---|---|---|---|
| [A · −40.3179487, −72.4735598](https://www.google.com/maps/search/?api=1&query=-40.3179487,-72.4735598) | 14,17 × 8,16 m · 12,8° | SE, a 19,45 m. Frente largo plausible y nodo comercial interior. | El nodo es comida rápida, sin identificación de feria. Planta alargada y 32 m a la ribera OSM, sin coincidencia demostrada con los faldones. |
| [B · −40.3178395, −72.4740448](https://www.google.com/maps/search/?api=1&query=-40.3178395,-72.4740448) | 7,39 × 7,25 m · 77,2° | OSO, a 18,64 m. Planta compacta compatible con techo de varios faldones y cercanía al agua. | Al lado opuesto del arenal respecto del acceso. Frente corto para el conjunto visible. No hay rótulo o correspondencia de esquinas. |
| [C · −40.3178779, −72.4736618](https://www.google.com/maps/search/?api=1&query=-40.3178779,-72.4736618) | 4,09 × 2,66 m · 61,8° | SE, a 12,61 m. Es la más próxima al arranque, en dirección similar a A. | Solo 10,88 m², difícil de conciliar con el acceso y ambos laterales bajo la cubierta. Sin acreditación de uso. |

No se excluye una huella omitida o parcial. El uso como feria y la identidad geométrica siguen abiertos.
## P08D.1F · Patio de comidas confirmado

El usuario confirma A, Overture 6e8ea551-baf0-4f43-93dd-867572b9111d, centro −40,3179487 / −72,4735598. El vínculo sustituye la incertidumbre de P08D.1R. La identificación de la feria artesanal no se traslada a este edificio. Proyecto en EPSG:32718 local, X 673,7597 y Z 394,3337. La orientación cartográfica es 12,8° respecto del norte de cuadrícula. No se utilizaron B ni C.

| Captura privada | SHA-256 inicial | Uso y temporalidad |
|---|---|---|
| [224229](../datos/referencias/patio/224229.png) | 732757535B6685DE | Alfonso Salinas, febrero de 2023 según rótulo. Hastial en punta, celosías trianguladas, poste con mesón, escala y acceso en pendiente. |
| [224246](../datos/referencias/patio/224246.png) | BC6F6FCC3A42C938 | Tamara Berríos, septiembre de 2021 según rótulo. Ventanilla, alero independiente, escalones y piedra. Se excluyen la cuerda temporal, personas y carteles. |
| [224311](../datos/referencias/patio/224311.png) | D20133F2CDCCBA7F | Fecha visible 27/01/2026. Pernos, placas, retícula de techo, mesas y atención abierta. |
| [224333](../datos/referencias/patio/224333.png) | DE9896E1C4995381 | Vista longitudinal desde el muelle, faldón largo y módulos laterales. Las barandas azules difieren del muelle aprobado, que se conserva. |
| [224345](../datos/referencias/patio/224345.png) | 1F2EB7C691442F98 | Entrada oblicua, alas, tablillas, reja y desnivel. Sin fecha de toma confirmada. |
| [214112](../datos/referencias/muelle/Captura%20de%20pantalla%202026-12-23%20214112.png) | C1E05028FE7BA2BB | Coincide con la referencia previa. Silueta desde el balneario. Sin duplicar el archivo. |

Las fotos se usan solo en la revisión privada. Sin redistribución autorizada de estas imágenes. Modelado y mapas PBR propios del proyecto, reutilizados del GLB P07.1 sin fotos incorporadas. Se mantiene la procedencia ODbL de la huella.

### Alcance geométrico y confianza

La huella de 14,17 × 8,16 m y 115,74 m² acredita la ubicación. No determina si Google Open Buildings incluyó los cuerpos bajos. La cubierta central tiene dos faldones y extremos salientes. Los locales y sus aleros externos se distinguen por debajo en 224345 y 224246. Se interpreta A como referencia parcial para el conjunto, sin asignarla exactamente al techo. El sentido del hastial hacia el NNE es una hipótesis basada en el faldón visible desde el muelle y el eje mayor de A.

Se estiman una plataforma de 17,6 × 10,2 m, cumbrera de 12,16 m a 6,18 m sobre el centro, cuatro módulos de unos 2,94 × 3,84 m y cuatro mesas. La simetría, cerramientos posteriores, ventanillas, número de apoyos y separaciones son aproximaciones. Se eligió una configuración de servicio abierto. Sin interiores privados. Los dos escalones tienen una envolvente continua para el jugador. El acabado opalino usa transparencia y emisión tenue, sin simulación óptica. La cota central Y 5,40 m y pendientes locales del pavimento son ajustes al DSM de 30 m, no mediciones. La plataforma estimada evita las demás huellas, sin recortar el terreno.
## P08A.1 · Costanera entre el paseo y el segundo muelle

Las tres capturas aportadas coinciden con las imágenes privadas 214010, 214027 y 214048 registradas en P08C. No añaden fecha de toma ni georreferencia. Se usaron como referencia sin publicar sus píxeles. Base P03, © OpenStreetMap contributors, ODbL. Materiales procedurales propios.

- 214027 muestra dos trazas, césped central y ensanches junto a las bancas. Se tomó el borde OSM desde X 502,8175 y Z 304,3189 hasta el cruce con 184516326, usando el ancho provisional P05 de 3 m. El ramal interior sigue 1175111770. La guía derivada hasta la unión mide 114,53 m en el modelo. La forma de la bifurcación se limita a estos ejes. No consta un levantamiento de las curvas ni se prolonga el paseo hasta el muelle principal por una línea especulativa.
- 214010 y 214048 permiten distinguir árido gris, bandas rojas, retornos claros, solera y bancos con tres apoyos. Se integraron franjas y remates sin superponer caras al DSM. Ancho de banda de 0,28 m, textura táctil en tres remates junto a los bancos, solera de 0,095 m y radios de borde son aproximaciones visuales de escala, no medidas certificadas. Se conservaron los centros de P08C y se corrigió la rotación visual. No hay evidencia nueva suficiente para trasladar las jardineras.
- 214010 y 214027 sustentan la protección vertical rojiza junto al muelle secundario. La longitud de 101,12 m deriva del recorte del modelo. Altura, perfiles y separación son estimaciones. 214048 muestra dos tubos azules sobre postes. Sin marca espacial o temporal para distinguir sustitución de cambio de tramo, se ofrece únicamente como alternativa visual excluyente. Las barandas del muelle principal no cambian.
- Confirmados los prefijos SHA-256 de muelle y patio, 3400f73e85588442 y b443c7076f3a4656. Se mantienen las diferencias con las fotos en el extremo de la franja verde, el muelle secundario provisional y el trazado angular de los ejes cartográficos interiores.
## P08E · Muelle pequeño

Eje OSM 184516326 de P03, © OpenStreetMap contributors, ODbL. Diferente del 184516327. En EPSG:32718 local va de (596,5549 / 347,5860) a (585,2191 / 366,0862), rumbo 328,50°. Los 21,70 m incluyen el acceso. El tablero sobre agua usa el corte P05 en (589,0363 / 359,8564), longitud axial 7,31 m. No hay perímetro levantado. Se conservan el ancho provisional de 3 m y la altura visual de 1,465 m sobre el agua de P04.

- [072320](../datos/referencias/muelle2/072320.png) · SHA-256 FA56656FEA669440… Travesaños, doble nivel de diagonales y enlace de las defensas rojas.
- [072343](../datos/referencias/muelle2/072343.png) · A204EF82518728E0… Apoyos y arriostramiento lateral con fondo expuesto y baranda más fina. Sin fecha verificable para resolver diferencias.
- [072413](../datos/referencias/muelle2/072413.png) · 0A86ABCA4D6B86A5… Postes verticales, pasamanos y estructura metálica oscura. Se priorizó la coincidencia con 072320.

La estructura visible parece más extensa sobre playa y agua que la obtenida con la ribera actual. Sin mover la orilla, se ajustaron cuatro vanos al tramo disponible. Se estiman por proporción 54 tablas, baranda de 1,06 m y perfiles metálicos. Extremo cerrado por continuidad visual, sin detalle cenital. No se conoce la cimentación. La prolongación sumergida solo evita un corte en la línea de agua. Materiales PBR propios de P08C con variación de humedad. Fotos privadas, sin texturas fotográficas ni distribución en dist. Ninguna referencia es aérea o en primera persona.
## P08D.2 · Feria Artesanal

WGS84 −40,3192017 / −72,4757427 corresponde a X 484,296 y Z 260,528 en el marco P03. Una única huella contiene la referencia, Overture 43232c77-6658-472b-8929-202923f5e0d3, 326,9 m². Centroide X 486,654 y Z 255,157. Google Open Buildings, registro 47F9MGJF+8P32, ODbL 1.0, versión 2024-04-16. El atributo de confianza 0,8995 se refiere a detección, no a identidad. Sin nombre en la capa. Los ocho vértices se mantienen. El escalonamiento exterior difiere de la curvatura aparente de las fotos. Identidad probable por posición, pendiente de plano de obra.

[SoyChile, 5 de enero de 2014](https://www.soychile.cl/Valdivia/Sociedad/2014/01/05/223891/Feria-Artesanal-de-Lago-Ranco-ya-esta-abierta-a-la-comunidad.aspx) respalda el recuento histórico de 19. Las dos tomas del interior son encuadres del mismo punto y no muestran todo el anillo. Se dividió el perímetro en 19 módulos de referencia. No está acreditada la distribución ni la ocupación actual. Se estiman dos accesos opuestos, hojas abiertas para circulación, altura de alero de 2,55 m, cuatro columnas y dos picos de lona de unos 6,5 m. La base sigue el DSM como ajuste visual. No hay levantamiento de desniveles ni evidencia suficiente para dibujar conexiones exteriores adicionales.

| Foto privada y prefijo SHA-256 | Observación |
|---|---|
| [073732](../datos/referencias/feria/073732.png) FD65E5F751F72ACA | Acceso abierto, señal de madera y membrana blanca. |
| [073803](../datos/referencias/feria/073803.png) BA79DDD4934C352C | Portones con diagonales, zócalo y cubierta oscura. |
| [073827](../datos/referencias/feria/073827.png) AAB7D90AC84730C0 | Paneles exteriores claros entre listones y picos de cubierta. |
| [073853](../datos/referencias/feria/073853.png) A73A00A3C82CC6EF | Nombre legible, puestos, bancos y postes de acero. |
| [073929](../datos/referencias/feria/073929.png) 6CE31C8972CB6365 | Sendero central con grava a ambos lados, dos árboles pequeños y portón opuesto. |

Sin cronología confirmada de las fotos. Rótulo simplificado con letras vectoriales propias. Materiales PBR locales reutilizados de P08C y grava procedural. Sin fotos ni logotipos incorporados en dist.

## P09B.1 · Relieve regional

GeoTIFF privado lago_ranco_entorno_ampliado_glo30.tif y ficha homónima _fuentes.md aportados por el usuario. SHA-256 verificado cc5b49c8e1e27da593926f210ce21b7ab907b301e248acf25e9ea6e7c3d2b086. [Copernicus DEM GLO-30 Public 2021](https://doi.org/10.5270/ESA-c5d3d65), distribución AWS, teselas S41 W073 y W072, acceso declarado 24/12/2026. DSM EPSG:4326, metros EGM2008. [Licencia COPDEM-30](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM/resources/license/License-COPDEM-30.pdf). Contorno de agua LR-01, relación OSM 109651, © OpenStreetMap contributors, ODbL 1.0. [Atribuciones y avisos](../runtime/atribucion-relieve.txt) incluidos en la compilación. Los tonos de vegetación y roca interpretan pendiente e iluminación. Sin inventario de coberturas ni nieve inferida.

## Ex Estación FFCC
P03, OSM 184516333 y 184516331 (Overture, ODbL), ejes paralelos al trazado ferroviario 24819145. Asignación por tamaño y posición respecto de Viña del Mar y aérea 173037 de P08H. Fotos aportadas 162151 y 162102 para testero, aleros, explanada y cerco. 162123 para puertas, tablazón y ménsulas. Solo referencia visual, sin redistribuir. Alturas, vanos, desgaste, límites de pasto, postes y ramales interiores aproximados. Sin verificación de fachadas ocultas.

## Ajuste de costanera y muelles · 27/12
Referencias del usuario, solo observación. 163442 para pavimento y orientación de bancas, 163317 para muro y humedad, 163408 y 163119 para pasarela y resto inclinado, 163149 para mampostería y 163020 para vialidad y equipamiento. Aérea 173037 registrada en P08H. P03 identifica la continuidad vial como Acceso Muelle. Posición de la ruina, inclinación, vegetación, longitud del estacionamiento, árboles nuevos, señal sin texto y bicicletero son aproximaciones. La atribución al terremoto procede del usuario.

## Corredor oriental y mapa turístico · revisión 1

LR-01, © OpenStreetMap contributors (ODbL 1.0), vías 1175111763 y 448308103 y lago 109651. P03 y Copernicus DEM GLO-30 Public 2021 según P09B.1, mismas licencias y avisos de runtime/atribucion-relieve.txt. scripts/parque.py deriva runtime/parque.json en metros locales EPSG:32718. El empalme (1092,40 / 527,93) orienta el arco. La explanada y el mirador comparten la media del DSM sobre el eje en el empalme y 17 m antes. Se subdividen 24 caras de la malla regional solo para el acabado local. Los índices dependen de la versión de entorno.bin y deben regenerarse con ella.

Fotos aportadas del 27/12/2026, uso visual sin redistribución. 171832, 171912 y 172036 para arco, caseta y cerco. 171957, 172018, 172337 y 172503 para mirador, alcorques, estacionamiento y vereda. 172315, 172358 y 172552 para empalmes y basureros. 172619, 172656 y 172743 para panel frente a la estación, situado por proporción entre bancos en (610,10 / 372,75). Referencias de distintas fechas, 2019–2025. Sin levantamiento de huellas individuales. Dimensiones estimadas por proporciones visibles, incluido frente de arco de 9,6 m, caseta de 3,41 × 4,76 m y mirador de unos 21 m. Vegetación y mobiliario de posición aproximada. Escudo, relieve gráfico superpuesto e iconos reinterpretados, textos ilegibles omitidos.
