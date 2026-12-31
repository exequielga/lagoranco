# Estado de LagoRanco3D

## P00 completada · 23-12-2026

Inicialización documental y diagnóstico local. Se consultó [entorno](entorno.md) y se confirmaron las versiones de Node, npm, Git, Python, sus cuatro bibliotecas, QGIS, GDAL/OGR y Blender. npm ls y pip check correctos. PROJ enumeró sus operaciones. Sin instalaciones ni cambios de configuración.

ZIP localizado en la raíz y validado en memoria. Ver [evidencias](registro-evidencias.md) y [contrato](contrato-mundo.md). No se generaron recursos, aplicación ni despliegue.

## Pendientes antes de representar el sector

1. Confirmar con evidencia georreferenciada cuál de los tres trazados corresponde al muelle principal, sus accesos y el perímetro del sector. Faltan anchos, tablero, apoyos, barandas, cotas y nivel del lago con referencia vertical común.
2. Contrastar las orillas OSM y DGA, obtener topografía de detalle y referencias actuales de la costanera. Faltan alturas y fachadas verificadas. Evitar sumar huellas OSM y Overture sin conciliación.
3. Resolver la diferencia de un punto OSM entre GeoJSON y GeoPackage. Revisar derechos y atribuciones antes de distribuir derivados.

## P01 · Delimitación propuesta para revisión

[Mapa](aoi-v1.png) · [Coordenadas](aoi-v1.json) · [Inventario](../datos/p01/inventario.csv). Sector de 400 × 300 m y entorno de 520 × 420 m. Los límites incluyen agua y no definen transitabilidad. Se conserva el origen de P00. La proyección sobre la ribera OSM del extremo conectado del muelle fija el centro de un tramo de 200 m a cada lado. Sus 400 m caben íntegramente dentro del sector. No equivalen a longitud comprobada de paseo pavimentado.

### Inventario para futura reconstrucción

56 registros del sector, contando recortes parciales y fuentes alternativas. Otros 71 registros solo en el entorno.

- 13 trazados viales, incluido el muelle probable, tres senderos peatonales, cinco tramos de Acceso Muelle, Magallanes, Curicó, Los Ángeles y una vía de tierra o servicio clasificada track. Superficie por verificar.
- Dos líneas adicionales, muelle 184516326 y antiguo trazado ferroviario. No se presume que existan rieles. El muelle 184516328 queda en el entorno.
- 23 huellas Overture. Las tres huellas OSM se superponen con otras tantas de Overture. No sumarlas. Sin alturas, usos completos ni fachadas fiables.
- Cuatro áreas, Parque Costanera, playa y dos zonas residenciales. Dos versiones del lago, OSM como referencia provisional y DGA para contraste.
- Nueve puntos, restaurante Punta Ranco, comida rápida Costanera, hidrante, cinco árboles y un ceda el paso. Confirmar vigencia.

Faltan levantamiento de ribera, nivel del agua, sección del paseo, apoyos, cotas y detalles del muelle. No extrapolar mobiliario de fotos externas. Se conserva la delimitación para P02.

## P02 · Base web ejecutable

Babylon.js con cámara orbital, luz hemisférica, canvas adaptable y diagnóstico de orientación. Escena vacía. En src, main inicia engine, world administra la escena y el sector, assets y data cargan y validan sector.json, input conecta controles y ui muestra el estado. El motor cancela cargas y libera recursos al salir. Solo se incluyen metadatos derivados de P01. Centro local X=669,673 m y Z=375,043 m. Y=0 es una referencia de cámara, H0 sigue pendiente.

Ejecutar npm run dev. Arrastrar para orbitar y usar la rueda para variar el radio. npm run typecheck y npm test correctos (4 pruebas). npm run build genera dist para Cloudflare Pages. npm run preview sirve esa carpeta. Sin despliegue ni nuevas dependencias.

[Captura de producción local](p02.png). Edge sin ventana con WebGL 2 por software inició en desarrollo y producción, en formatos vertical y horizontal. Salida revisada, solo HTML, CSS y JS. Vite informa de un archivo principal de 1 026 kB minificado, unos 246 kB gzip. Sin errores de arranque observados. Falta probar hardware físico móvil.

## P03 · Recursos métricos privados

Desde la raíz ejecutar `.\.venv\Scripts\python.exe scripts/p03.py` con las versiones de requirements.txt. Requiere P01, el ZIP LR-01 para cotejar geometrías, recuperar identificadores institucionales y medir la orilla completa, y src/sector.json para controlar compatibilidad. Luego ejecutar `npm test`. Dos generaciones idénticas byte por byte, siete pruebas aprobadas, tipos y compilación correctos. Sin modificación del visor.

[Manifiesto](../runtime/muelle-costanera/world-manifest.json) y seis JSON relativos, 48 335 bytes en total. No forman parte de dist. El manifiesto admite parseSector de P02. Las geometrías internas usan pares X,Z en metros, sin Y conocida. Cada elemento se almacena una vez para el entorno. sector indica intersección, no truncamiento. Para aislar la zona jugable recortar por jugable.xz. Identificar por capa e id.

| Capa | Sector | Entorno incluido |
|---|---:|---:|
| Huellas Overture | 23 | 68 |
| Vías y senderos OSM | 13 | 20 |
| Otras líneas OSM | 2 | 4 |
| Puntos | 9 | 20 |
| Áreas | 4 | 7 |
| Ejes MOP de contraste | 0 | 2 |
| Polígonos de lago alternativos | 2 | 2 |

Los dos muelles jugables ya están en vías y otras líneas. Cuatro huellas OSM se conservaron como alias, tres en el sector. Cada una coincide en más del 95 % con una sola huella Overture. Ningún par Overture supera el 0,04 % de solape respecto de la menor. Estos controles detectan duplicados cartográficos, sin certificar el número de inmuebles físicos.

La malla conserva el recorte exterior de píxeles completos, incluidos márgenes fuera del entorno. 19 × 15 centros, 30 m, filas hacia el sur, 504 triángulos. El recorte interior de 15 × 11 coincide muestra por muestra. Sin NoData declarado ni muestras enmascaradas. positions almacena X,H,Z con H del DSM, sin interpolación adicional. Antes de usar como posiciones del mundo verificar datum, fijar H0 y restarlo. No inferir nivel lacustre ni cotas de edificios.

## P04 · Terreno y lago en revisión

Ejecutar `npm run dev` o `npm run build` y luego `npm run preview`. [Aérea](p04-aerea.png) y [Comparar](p04-comparar.png) admiten arrastre y rueda. En [Orilla · Libre](p04-libre.png) usar WASD, Q/E y arrastre. Cámara sin colisión. El panel permite alternar malla alámbrica, ambas orillas, límites, vías, huellas y ejes de muelles. Las líneas son diagnósticos proyectados sobre la pantalla, visibles incluso detrás del relieve.

El manifiesto P03 sustituye a sector.json en el visor. Vite resuelve los nombres del manifiesto a recursos locales con hash. Los siete JSON de dist coinciden por SHA-256 con runtime. Se verificaron las tres vistas en desarrollo y compilación estática con WebGL por software en Edge. TypeScript y diez pruebas correctas. Compilación solo para revisión interna, sin publicación. Siguen pendientes los permisos de distribución.

El DSM conserva 285 vértices y 504 caras, metros 1:1 y origen horizontal P00. De 107 centros dentro del lago OSM, 85 quedan a 30 m o más de la ribera. Todos indican 62,5 m. Su mediana define únicamente el cero visual temporal, Y = H del DSM − 62,5 m. El agua se dibuja en Y=0. H0 oficial sigue sin determinar. Las muestras interiores uniformes pueden reflejar aplanamiento del DSM. La resolución de 30 m, las celdas mixtas, la fecha y el datum sin conciliar impiden inferir incertidumbre vertical numérica o nivel actual.

La máscara OSM conserva el área del polígono. Un cierre vertical gráfico une DSM y agua en el corte, sin representar un muro ni una ribera medida. El color del agua no indica profundidad. El horizonte es un fondo de cielo y el lago termina en el recorte. DGA permanece como alternativa naranja frente a OSM turquesa, con separación mediana de 121,437 m. No hay estructuras 3D.

## P05 · Superficies provisionales

[Costanera](p05-costanera.png) · [Acceso](p05-acceso.png) · [Superficies](p05-superficies.png). Se mantienen las vistas y diagnósticos de P04. La cámara libre tiene colisión sin gravedad. El modo malla muestra el DSM de P04 en lugar de los revestimientos.

Regenerar con `.\.venv\Scripts\python.exe scripts/p05.py` después de P03. El script verifica los hashes de las capas utilizadas y genera runtime/p05.json (37 597 bytes). Sin modificar el manifiesto de origen. Dos ejecuciones idénticas. npm run build, TypeScript y 12 pruebas correctas. Vistas verificadas en Edge en desarrollo y desde dist. Revisión privada.

Se recortaron las franjas sobre los triángulos originales, dando prioridad en cruces al hormigón, luego a senderos y madera. Los parques y playa conservan sus límites cartográficos salvo los recortes por esos recorridos. Tierra y agua se separan por OSM. Los ocho grupos de caras sirven también como colisionadores estáticos, sin colisión del DSM oculto. Las 1 111 sondas verticales de Babylon sobre diez ejes, incluidos extremos repetidos, encontraron contacto a intervalos de hasta 1 m. El extremo sur de 1175111766 comparte borde con el suelo. Prueba adicional de agua abierta sin suelo. No se ha ensayado locomoción de un personaje.

Las franjas de 6 m para acceso y 3 m para senderos y plataformas son parámetros de revisión. Los dos ejes de muelle intersectan la ribera. En tierra siguen el DSM. Sobre agua se prolonga la altura del cruce de cada eje, respetando en la junta los vértices de tierra. Sin apoyos, dimensiones definitivas ni levantamiento vertical. Agua provisional de P04. Pendiente comprobar con mediciones los anchos, rasantes, distribución de madera y roca, y nivel del lago.

## P06 · Exploración peatonal

P05 verificada antes de integrar el controlador (12 pruebas). Ejecutar `npm run dev` o servir dist tras `npm run build`. En Explorar, pulsar Iniciar recorrido o hacer clic en la vista para capturar el ratón. WASD desplaza, Shift corre, R restablece posición y orientación. Escape o pérdida de foco detienen la entrada. Un nuevo clic reanuda. Liberar el cursor para elegir cualquiera de las seis vistas de diagnóstico.

src/player/config.ts fija altura ocular de 1,70 m, marcha de 1,6 m/s y carrera de 3,5 m/s. Aparición en el nodo local X=556,3183 y Z=319,2026 de la vía 1175111770. controller.ts indexa las caras estáticas P05 en XZ e interpola la altura del triángulo. Ocho sondas alrededor del centro (radio 0,23 m) exigen apoyo dentro del límite jugable. La plataforma proporciona apoyo sobre el agua. Subpasos de hasta 1/90 s, ajuste al suelo de 0,10 m y gravedad de 9,81 m/s². Se limita el tiempo procesado a 0,25 s por fotograma para evitar saltos tras interrupciones. input.ts gestiona Pointer Lock y pausa.

Evidencias de un recorrido con teclado y ratón automatizados sobre dist en Edge sin ventana, WebGL por software. [Costanera](p06-costanera.png), [acceso](p06-acceso.png) y [muelle principal](p06-muelle.png). Verificados captura y recaptura, giro, carrera, R, Escape, pausa, evento blur simulado y regreso a vista aérea. Typecheck, build y 15 pruebas correctas, incluidas velocidades a 15, 30, 60 y 144 Hz, ambos muelles y límites. Sigue el aviso de tamaño de Vite.

El controlador se limita a superficies estáticas transitables. No simula obstáculos verticales futuros. Siguen vigentes las aproximaciones P04–P05 y la restricción de publicación.

## P06B · Jugador y cámaras

Las 15 pruebas de P06 pasaron antes de la integración. Explorar inicia en tercera persona cuando termina la carga local. C alterna la perspectiva sin cambiar posición ni dirección del controlador. Ratón para orbitar y rueda para ajustar entre 2,1 y 6 m. Distancia inicial de 3,35 m en src/player/config.ts. La cámara de src/player/camera.ts sigue un pivote suavizado, acorta el brazo ante colisionadores y lo recupera gradualmente. El plano de agua limita el descenso. Las vistas de diagnóstico y la primera persona ocultan personaje y sombra.

[Casual Man de vinish.dev](https://vinish.dev/free-3d-models/people), [licencia y hash](../runtime/player/LICENCIA.md). GLB de 890 320 bytes con materiales PBR, 17 huesos y tres clips, conservado sin editar. src/player/model.ts adapta talón y punta al suelo de P05. animations.ts mezcla Idle, Walk y Run por desplazamiento real, con ciclos calibrados a 1,80 y 2,85 m. contact.ts limita la sombra al apoyo disponible. El ajuste de los pies es aproximado, con compensación horizontal máxima de 5,5 cm. Puede haber deslizamiento residual en giros bruscos, cambios de ritmo o desniveles. No es captura de movimiento calibrada en el sitio.

TypeScript, 17 pruebas y compilación estática correctos. La prueba de oclusión usa un obstáculo aislado. El GLB de dist coincide con el original por SHA-256. Sin nuevas dependencias ni cambios geográficos. Sigue el aviso de tamaño de Vite y la revisión pendiente de derechos geográficos antes de publicar.

En Edge sin ventana sobre dist se recorrieron en ambas perspectivas el tramo occidental hasta X 471, Z 268,7 y los accesos a los dos muelles, incluido el extremo principal en X 586,7, Z 423,1. C conservó las coordenadas y en primera persona se ocultó el modelo. Evidencias de [carrera en la costanera](p06b-carrera.png), [reposo en el acceso](p06b-acceso.png) y [caminata sobre el muelle](p06b-muelle.png).

## P07 · Muelle principal en revisión visual

Se verificaron las 17 pruebas de P06B antes de integrar el [modelo](../runtime/muelle.glb). Regenerar con `.\.venv\Scripts\python.exe scripts/p07.py`. La salida contiene 9 456 triángulos en ocho mallas por material, 1 406 572 bytes. Dos generaciones con el mismo SHA-256. El archivo runtime/muelle.json conserva el ancla, 96 triángulos de apoyo y 24 segmentos de colisión. El piso forma un polígono continuo sin huecos.

src/pier.ts reemplaza la plataforma y el acceso provisional del eje 184516327 en memoria. Conserva el otro muelle. El jugador prioriza el piso P07 sobre el terreno y respeta barandas y mástiles. La cota del agua, la ribera OSM y el terreno siguen intactos. Consultar [referencias y dimensiones](registro-evidencias.md) antes de revisar proporciones.

En modo diagnóstico abrir «Vistas del muelle» o utilizar las consultas ?vista=entrada, ?vista=tablero, ?vista=balneario y ?vista=pasarela. [Acceso](p07-entrada.png) · [Lago](p07-tablero.png) · [Balneario](p07-balneario.png) · [Pasarela](p07-pasarela.png).

En Edge se recorrió desde la costanera hasta el mirador en tercera persona y se regresó en primera. C conservó X 585,4 y Z 422. Tras unificar vértices en las juntas se verificaron las cuatro vistas sobre dist y el recorrido automatizado en ambos sentidos y perspectivas. TypeScript, 20 pruebas y build satisfactorios. Sigue el aviso de tamaño del bundle. No se ha publicado.

## P07.1 · Refinamiento para aprobación visual

[Comparación interactiva local](p071-comparacion.html) con ocho referencias privadas y cuatro pares de capturas de Edge sobre dist a 1440 × 940. Arrastrar el control para comparar desde la misma cámara.

| Vista | P07 | P07.1 |
|---|---|---|
| Acceso | [Antes](p071-antes-entrada.png) | [Después](p071-despues-entrada.png) |
| Tablero | [Antes](p071-antes-tablero.png) | [Después](p071-despues-tablero.png) |
| Balneario | [Antes](p071-antes-balneario.png) | [Después](p071-despues-balneario.png) |
| Pasarela | [Antes](p071-antes-pasarela.png) | [Después](p071-despues-pasarela.png) |

Se refinó el generador de P07 sin cambiar ejes, anchos, luces entre apoyos ni posiciones de mástiles. La evidencia sigue sin permitir medirlos. Se revisaron encuentros de pilares y cabezales, se eliminaron postes visuales superpuestos en las uniones y se conservaron las juntas transitables entre madera y hormigón. Biseles interiores de 12 mm como acabado visual estimado. Se mantiene la oclusión parcial de los pilares desde la playa y la diferencia de extensión respecto de la explanada fotografiada.

Los ocho materiales usan doce mapas locales de color, normales y rugosidad generados por scripts/p07.py con semilla fija. Sin fotos incorporadas ni texturas de terceros. src/pier.ts ajusta luz y sombras solo sobre el muelle. [GLB actual](../runtime/muelle.glb) de 3 116 960 bytes y 12 624 triángulos. SHA-256 `3400f73e8558844256007e0470b9e88fbc2967e591146045901cdb75f76bdf16`. La entrada P07 anterior documenta el modelo previo.

Comparación de runtime/muelle.json con P07 idéntica excepto por el hash visual. Se conservan el ancla, 96 triángulos de contacto y 24 segmentos. Typecheck, 20 pruebas y build correctos. Sigue el aviso de tamaño de Vite. **Pendiente aprobación visual. P08 no iniciada.**
## P08A · Costanera y balneario en revisión

[Comparación local](p08a.html) de paseo, ribera y playa. Materiales PBR procedurales, color y normales en src/coast.ts, luz limitada a superficies y enrocado instanciado sin contacto. Mallas transitables originales de P05, muelle P07.1 sin cambios. Vistas disponibles en el selector. Typecheck, 20/20 pruebas y build correctos, aviso de tamaño Vite. Tres vistas de dist revisadas en Edge. Sin recorrido manual nuevo. Persiste el corte vertical del DSM junto a la playa y se distingue el límite entre arena y suelo. Infraestructura sin ubicación pendiente según registro. P08B en espera.
## P08B · Vegetación en revisión

[Inventario](../runtime/vegetacion.json) · [Comparaciones privadas](p08b.html) · [Modelos](../runtime/vegetacion.glb). Cinco nodos de parque, una hipótesis fotográfica junto al acceso y césped en el parque recortado. Sin cambios de terreno, muelle o costa. Regenerar desde la raíz con .venv/Scripts/python.exe scripts/p08b.py. Instancias, dos niveles de detalle a 68 m, hojas con recorte alfa y viento próximo, sombras precalculadas en la escena tras los primeros fotogramas. Colisiones cilíndricas simplificadas.

Typecheck, 20 pruebas y build aprobados con aviso de tamaño Vite. Ambas perspectivas recorrieron el muelle en pruebas con los seis obstáculos. Se verificaron altura DSM, bloqueo central y contacto a un metro al este. Tres vistas de dist en Edge, sin repetición manual del recorrido completo. Pendientes de control de campo las posiciones fotográficas, dimensiones y especies. No se inició P08C.
## P08C · Mobiliario en revisión visual

[Comparación privada](p08c.html) · [Inventario](../runtime/mobiliario.json) · [GLB](../runtime/mobiliario.glb). P08B verificada con su inventario, modelos y pruebas de contacto. Cuatro bancas, dos maceteros y dos faroles propuestos. Tres modelos con materiales compartidos, instancias y cajas de contacto independientes. Regenerar con .venv/Scripts/python.exe scripts/p08c.py. Sin cambios al terreno, vegetación, muelles ni superficies.

El generador comprobó ocho envolventes sobre suelo, disjuntas de rutas, tablero, troncos y entre sí. Margen mínimo al sendero de 0,164 m en el modelo. TypeScript, 20 pruebas y build satisfactorios, con aviso de tamaño de Vite. Comprobado contacto central, apoyos de bancas y recorrido automatizado al muelle en ambas cámaras. Tres vistas de dist en Edge. Sin recorrido manual completo. Permanecen las diferencias de pavimento y explanada de P08A. Ubicaciones y cantidades pendientes de validar. P08D sin iniciar.
## P08D.1 · Identificación pendiente

P08C comprobada mediante sus capturas, inventario y hash del GLB. [Plano de las alternativas](p08d1-huellas.svg). Las fotografías no permiten asociar inequívocamente el edificio rojizo con una huella. Se detuvo el modelado antes de crear geometría, colisiones o capturas. Sin cambios de ejecución. Se requiere una vista cenital marcada o confirmación explícita de la huella. No se inició otro edificio.
## P08D.1R · Pendiente de confirmación

[Mapa ampliado con fichas WGS84](p08d1r-mapa.svg) y [contraste de evidencias](registro-evidencias.md#p08d1r--contraste-de-identidad). Tres imágenes externas consultadas, incluida la galería vigente de Ranco Explora. Camping Monteluz inaccesible. Sin correspondencia inequívoca entre la feria, el edificio rojizo y A, B o C. Solicitar confirmación de una letra o una marca sobre la cubierta en una vista cenital. Solo documentación. P08D.1 sigue detenida sin modelado.
## P08D.1F · Patio de comidas en revisión visual

Confirmación del usuario para A. [Comparador privado](p08d1f.html) con cinco cámaras del selector y seis referencias. [GLB](../runtime/patio.glb) de 3 214 136 bytes, [parámetros](../runtime/patio.json), [fuente](../scripts/p08d1.py) y [criterios de interpretación](registro-evidencias.md#p08d1f--patio-de-comidas-confirmado). Regenerar desde la raíz con .venv/Scripts/python.exe scripts/p08d1.py. El GLB usa ejes locales de maqueta y se coloca mediante src/patio.ts. Se comprueba la orientación al cargar. Sin cambios en los recursos aprobados de terreno, muelle, mobiliario o vegetación.

Typecheck, 22 pruebas en ocho archivos y build satisfactorios con aviso de tamaño de Vite. Contacto de plataforma sobre el DSM, 40 obstáculos, entrada por pendiente y escalones, circulación entre mesas y retorno con ambas cámaras en pruebas automatizadas. Cinco capturas de dist en Edge. No se ensayó manualmente todo el recorrido. Pendiente confirmar perímetro, desniveles, orientación del frente y distribución de módulos y mobiliario. P08D.2 sin iniciar.
## P08A.1 · Corrección del paseo ribereño en revisión

Patio de comidas aprobado por el usuario. Se conservan los GLB del patio y muelle principal y los árboles. [Comparador privado](p08a1.html) con cuatro vistas normales y una variante. El tramo junto a 184516326 ahora tiene dos recorridos, bahías curvas, solera enrasada, césped y árido oscuro con bandas rojizas. Se ajustó la orientación de las instancias a los colisionadores. Las posiciones de los maceteros siguen siendo las hipótesis de P08C.

Regenerar con .venv/Scripts/python.exe scripts/p05.py usando el inventario de P08C existente. scripts/p08a1.py calcula el corredor. scripts/p08c.py comprueba las bahías y los faroles. Para comparar la alternativa usar ?vista=bahia&referencia=214048. Los diagnósticos OSM siguen mostrando los ejes originales.

Typecheck, 24 pruebas en nueve archivos y build satisfactorios. Vite advierte de fragmentos mayores de 500 kB. Se probó el recorrido del paseo hasta el segundo muelle y el bloqueo de la baranda con ambas cámaras. Cinco vistas revisadas en Edge sobre dist. No se ensayó manualmente todo el sector. Pendientes de aprobación visual la bifurcación y la extensión interpretada de pavimento y césped.
## P08E · Segundo muelle en revisión visual

[Comparar las tres vistas](p08e.html) · [GLB](../runtime/muelle2.glb) · [Fuente](../scripts/p08e.py) · [Anclaje y contactos](../runtime/muelle2.json). Regenerar con .venv/Scripts/python.exe scripts/p08e.py. Modelo independiente de 1 487 608 bytes. Se oculta la representación plana y se conserva su superficie de contacto. Se añadieron defensas laterales, extremo y enlace con el paseo. El selector incluye las tres cámaras.

TypeScript, 24 pruebas y build satisfactorios, con aviso de tamaño de Vite. Ida y vuelta desde el paseo en ambas perspectivas, bloqueo en los cuatro segmentos y control de cota. Tres capturas de dist revisadas en Edge. SHA-256 del GLB idéntico en runtime y dist. Sin modificaciones al muelle principal. Pendiente aprobación.
## P08D.1C · Seis locales en revisión

La confirmación del usuario y las vistas 073414 y 073352 sustituyen el supuesto de cuatro módulos de P08D.1F. [Vista aérea](p08d1c-aereaPatio.png) y [comedor](p08d1c-comedor.png) en Edge. Tres locales por lado con ventanillas hacia el comedor y aleros exteriores. Separación de ejes estimada de 3,50 m y cuerpos de unos 2,96 × 2,70 m. Sin medición individual de puertas o posición exacta. Se conservan materiales y se verificó por comparación binaria la geometría de base, cerchas y comedor. La superficie continua existente queda libre fuera de los 46 colisionadores actualizados.

[Modelo actualizado](../runtime/patio.glb) de 3 795 112 bytes. Regeneración con scripts/p08d1.py. TypeScript, 24 pruebas y build satisfactorios con aviso de tamaño de Vite. Verificados reparto, separación, accesos y retorno en ambas cámaras. Pendiente aprobación.
## P08D.2 · Feria Artesanal en revisión visual

[Comparador privado](p08d2.html) · [GLB](../runtime/feria.glb) · [Inventario y contactos](../runtime/feria.json) · [Generador](../scripts/p08d2.py). Regenerar desde la raíz con .venv/Scripts/python.exe scripts/p08d2.py. La única huella que contiene la referencia está íntegramente dentro del sector. Sin ampliación ni cambios al DSM. Implantación probable, distribución histórica provisional de 19 puestos. Accesos abiertos, 54 segmentos y apoyos de colisión. GLB de 4 053 208 bytes.

TypeScript, 26 pruebas y build satisfactorios. Persiste aviso de tamaño de Vite. Cruce en ambos sentidos y recorrido entre bancas en primera y tercera persona por pruebas automatizadas. Fachada, patio y vista aérea revisados en Edge sobre dist. Pendiente confirmar planta interior, ubicación de puertas, estado actual de los puestos y topografía del piso. No se extendieron los senderos exteriores. Esperar aprobación.

## P08F · Campesino y yunta — revisión visual pendiente

[Modelo](../runtime/yunta.glb) y [generador](../scripts/p08f.py) propios con mapas locales P08C y grava procedural. Referencias privadas del usuario 074506 y 074437 del 24-12-2026 (fecha de captura, sin licencia de redistribución), mismo ángulo. Sin punto cartográfico. Centro estimado X 508, Z 283 m, unos 35 m al NE de la feria en parque 125224317. Eje paralelo al paseo y campesino hacia 238° para dejar muelle y sauce al fondo. Óvalo estimado 7,08 × 3,32 m por proporción con talla de 1,76 m. El generador verifica inclusión en césped. Tres colisionadores para figura, yunta y tronco.

[General](p08f-yunta.png) y [detalle](p08f-talla.png) en Edge sobre dist. Coinciden disposición, sombrero, vara, yugo y borde de madera. Pendiente más marcada que en foto, talla y amarres simplificados. Typecheck, 26 pruebas y build correctos con aviso de tamaño. Sin prueba manual de colisiones.

## P08D.2C · Feria circular pendiente de aprobación

Sustituye la interpretación de P08D.2. La huella escalonada de Overture contradice la curvatura visible en 073827 y 073929 y la planta circular confirmada por el usuario. Fuente intacta. Centro local X 486,654 y Z 255,157 m y eje de acceso conservados. Radio estimado de 10,20 m por equivalencia de área (326,93 m² antes de segmentar). Reparto provisional de 19 puestos históricos en arcos de 9 y 10. Profundidad, membrana de dos picos y anclajes estimados. Se reutilizan materiales, portones y letrero.

[GLB](../runtime/feria.glb) · [Cenital](p08d2c-Aerea.png) · [Exterior](p08d2c-Frente.png) · [Interior](p08d2c-Patio.png). Revisión en Edge sobre dist. 54 contactos. Typecheck, 26 pruebas y build correctos, incluido recorrido en ambas cámaras. Aviso de tamaño de Vite.

## P09A · Realismo ambiental · pendiente de aprobación

[Comparación de tres vistas](p09a.html). Shaders propios en src/environment.ts, sin recursos externos. Lago OSM y cota provisional 62,5 m intactos. Ondas por normales, Fresnel, brillo y transición por distancia horizontal a costa, sin profundidad medida ni fondo inventado. Cielo procedural, bruma y sol común a luces PBR y sombras. El horizonte es atmosférico.

Configurar por URL con ?calidad=medio&azimut=294&altura=31 (grados desde norte en sentido horario y sobre horizonte, tarde artística). Bajo sin reflejos de objetos, solo cielo. Medio refleja en 384 px y conserva la imagen con cámara fija, por lo que puede congelar reflejos animados. Alto actualiza 768 px cada cuadro. Valores de calidad bajo, medio y alto probados en Edge.

Edge sin interfaz, SwiftShader por CPU, dist a 960 × 540, mismas vistas fijas y orden, interfaz oculta, 2,5 s de estabilización por vista y una ventana de al menos 5 s de requestAnimationFrame. FPS antes → medio en tablero 5,06 → 4,30, paseo 2,69 → 2,52, borde 3,62 → 3,00. Medición breve, sin prueba en GPU física. Typecheck, 27 pruebas actuales y build correctos. Vite avisa de chunks grandes. npm test también detecta 26 pruebas duplicadas de la copia G01, verificadas aparte mediante exclusión de .g01-check/**.

## P07.2 · Acceso y asientos del muelle principal

[Acceso](p072-sauce.png) y [losas](p072-losas.png) en Edge. Referencias privadas 110312 y 110037 usadas solo para observación. Se conservan el rojo y las posiciones del sauce y banca-1. La banca sobre la plataforma sustituye únicamente esa instancia P08C. Entablado con abertura, baranda, soportes metálicos, piedra procedural y 22 losas elevadas con apoyos, evitando luminarias. Cantidad, dimensiones y extensión aproximadas por fotos y separación de postes. Generador scripts/p07.py con inventarios P08B y P08C. Colisiones de piso, perímetro, abertura, banca y asientos. Recorrido de ida y retorno con ambas cámaras. Typecheck, 27 pruebas actuales y build satisfactorios. Persiste aviso de tamaño de Vite.

## P08G · Balneario principal pendiente de aprobación

[Desde la playa](p08g-Oeste.png) · [Desde el muelle](p08g-Este.png) · [Cenital oblicua](p08g-Alta.png). Edge sobre dist. OSM 335614617, 4 823,69 m² de playa en el recorte visual y 4 224,85 m² jugables. scripts/p08g.py subdivide P05 sin mover la orilla. Grava gris procedural con humedad por distancia. Pendiente visual interpolada desde el DSM hacia la cota provisional de agua, sin batimetría. En el extremo oriental exterior al sector se recupera el DSM y permanece un corte visible.

Referencias privadas 110359 y 110819, sin redistribución. Curva rojiza, césped, asiento de tablones, rocas, tres peldaños y transición al enrocado aproximados por fotos, sin levantamiento métrico. Typecheck, 29 pruebas actuales y build satisfactorios. Trayecto comedor, escalones, grava y acceso al muelle verificado en ambas perspectivas. Aviso de tamaño de Vite.

## P08D.1C2 · Distribución del patio

[Cenital](p08d1c2-cenital.png) y [comedor](p08d1c2-interior.png). Ajuste visual revisado de 2,65 m hacia afuera por local central respecto a los extremos (2 m adicionales). Base original de 17,6 × 10,2 m ampliada por arcos elípticos hasta 23,2 m de ancho máximo, sin cruce con huellas vecinas. Se desplazaron aleros, apoyos y colisionadores con cada local central. Extremos, comedor y cubierta conservados. Dimensiones de diseño estimadas. Capturas en Edge, recorrido en ambas perspectivas, 29 pruebas, typecheck y build satisfactorios.

## P08E.1 · Muelle pequeño y ensenada

[Hacia el principal](p08e1-entreMuelles.png) · [Entrante](p08e1-entrante.png) · [Aérea](p08e1-ensenada.png). Referencias privadas 110646 y 110548. Eje OSM 184516326 de 21,70 m, anclaje y entrada de 3 m conservados. Tablero exterior estimado de 16,2 × 4,24 m desde la junta (antes 7,13 × 3 m). Extremo visual prolongado respecto de OSM. Nueve filas de apoyos con cruces. Entrante estimado de 5,5 × 5,35 m, muro longitudinal de 60 m con coronación entre 1,85 y 3,10 m sobre el agua provisional. Contorno visual y contactos locales diferenciados de la orilla OSM de diagnóstico, sin editar fuentes. Cala y piedras aproximadas, sin batimetría.

scripts/p08e.py requiere los derivados P05 y playa.json de P08G. Mural vectorial propio según motivos visibles, con hormigón en zonas desconocidas. Sin cambios al muelle principal ni al patio. Edge sobre dist, typecheck y build correctos con aviso de tamaño. Una prueba P05 excedió 5 s durante las capturas. Al repetir sin Edge pasaron las 29, incluido recorrido en ambas perspectivas al extremo, retorno y paseo elevado.

## P08H · Viña del Mar

[Cenital anterior](p08h-cenitalAntes.png) · [Cenital corregida](p08h-cenitalDespues.png) · [Cruce](p08h-calle.png) · [Estacionamientos](p08h-parqueVial.png).

Referencia privada Google Maps 173037 del 24/12/2026, sin licencia de redistribución acreditada. No se incluye la imagen. scripts/p08h.py genera runtime/vialidad.json en metros locales sobre el DSM. Ajuste de semejanza con cinco controles de muelles y patio, 6,13 px/m y error RMS de ajuste 2,10 m. Ambas cenitales comparten centro XZ (646,946, 371,768), ancho 199,65 m y giro 0,059 rad. La rotulación Viña del Mar difiere de Acceso Muelle en P03 (125224314 y 1175111764).

Estimaciones visuales de calzada de 7 m, plazas de 2,55 × 5 m, soleras, cruce, aceras y césped. Cuatro palmeras, ocho copas y cinco luces aproximadas por imagen y sombras. Se mantiene el suelo transitable P05. Se ajustó el verde interior junto a la playa sin desplazar la orilla. El muelle principal y el patio sirven de controles. El extremo P08E.1 excede en unos 9 m el cartográfico y el muro se ve desplazado hacia el lago. Pendiente confirmar junta y línea de coronación para corregir ambos sin romper el acceso. Se conservan los modelos y las fuentes.

Edge local, typecheck, 29 pruebas y build satisfactorios. Se excluyó la copia .g01-check. Vite advierte de fragmentos superiores a 500 kB.

## P08A.2 · Paseo de borde

[Vista hacia los muelles](p08a2-paseoFoto.png) en Edge, ?vista=paseoFoto. Foto privada 110958 del 24/12/2026 usada solo como referencia. Encuadre aproximado sin calibración. Pavimento hasta la defensa, curva y conexión sobre el eje hacia el patio, tres cruces con nueve remates táctiles y seis bancas con apoyos de piedra. Posiciones y anchos estimados con 110958 y 214027. Materiales propios. Se conserva el verde interior y la posición relativa de los dos muelles, la plataforma y el sauce. El pequeño se proyecta menos a la izquierda que en la foto. Persiste la incertidumbre de P08H. Sin DEM lejano ni evidencia para identificar otros objetos del fondo.

Regeneración local P05, P08C, P08G, P08E y P08H. Verificado apoyo de las bancas, typecheck, 29 pruebas del proyecto en Vitest (excluida copia .g01-check), recorrido en ambas perspectivas y build.

## P10 · Jugabilidad e interfaz

[Inicio](p10-inicio.png) y [recorrido](p10-recorrido.png). Marcha 3,5 m/s y carrera 7 m/s. Inercia, giros, seguimiento, pausa y diagnóstico independiente. Edge sin ventana verificó desplazamiento, cambio de cámara y menús con arrastre al denegarse Pointer Lock. El límite de revisión automática impidió repetir P10 tras el ajuste final de cabeza y tobillos. Las 32 pruebas posteriores pasan.

## P09B · Paisaje parcial

scripts/p09b.py recibe la carpeta privada Lago_Ranco_3D. LR-01, Copernicus GLO-30 DSM (DLR/Airbus) y © OpenStreetMap contributors, ODbL, relación 109651. Revisar créditos y licencia antes de publicar. Derivado local entorno.bin de 885.928 bytes. EPSG:32718, origen P03, agua provisional P04 a 62,5 m. Sector visual excluido, sin colisiones. Lago exterior con 10.435 triángulos, 36 huecos interiores. Relieve de 33.956 triángulos con muestreo bilineal y niveles espaciales 30/90/270 m a 1,35 y 5,4 km del centro. Tono topográfico neutro con luz solar y bruma azul, sin clasificación de roca, vegetación o nieve.

622.080 muestras válidas de 52 a 1.049,38 m. El DEM llega a 40,21986° S y 72,36014° O. Cubre 168,01 de 431,30 km² del agua y contiene 11 anillos interiores completos. Faltan norte, este y horizonte. Solicitar GLO-30 ampliado, sugerencia 72,70–72,00° O y 40,50–40,00° S. En [muelle principal](p09b-tablero.png) y [muelle pequeño](p09b-chicoPie.png) faltan las cumbres de 110037 y 110548. Desde [balneario](p09b-balneario.png) se ve la loma baja tras el muelle como en 110359. Encuadres aproximados.

Edge SwiftShader a 1223 × 695, calidad media, 12 fotogramas por vista tras 9 s de carga. Respectivamente 2,75 / 2,51 / 1,83 FPS, sin medición de GPU física. Typecheck, 32 pruebas del proyecto y build correctos. Aviso de tamaño de fragmentos de Vite.

## P09B.1 · DEM ampliado

scripts/p09b.py recibe la carpeta privada Lago_Ranco_3D y la ruta de lago_ranco_entorno_ampliado_glo30.tif. SHA-256 y fuentes en registro-evidencias.md. El DSM cubre los 431,30 km² del agua y sus 36 anillos interiores. Diferencia máxima de 0 m en 622.080 muestras comunes. EPSG:32718 con origen P03, sin cambios al área jugable. LOD espaciales a 30/90/270 m, sin colisiones. Cierre vertical visual hasta la cota provisional 62,5 m. 136.310 triángulos terrestres y de cierre, 10.435 de agua. Simplificación de cumbres (máximo regional 1.786,08 m, muestreado 1.744,71 m). No se extrapola fuera del DEM.

Edge SwiftShader en calidad media a 1223 × 695, 12 cuadros por vista. [Principal](p09b1-tablero.png) 2,34 FPS, [pequeño](p09b1-chicoPie.png) 2,29 FPS y [noreste desde el principal](p09b1-cordillera.png) 3,91 FPS. Ribera occidental baja y crestas escalonadas hacia el noreste. Sin medición GPU física. Typecheck, 32 pruebas y build correctos. dist incluye entorno.bin de 2.780.848 bytes y avisos de atribución.

## Corrección geométrica de muelles

[Pequeño cenital](muelles-chicoArriba.png) · [Acceso](muelles-entradaChico.png) · [Principal cenital](muelles-principalArriba.png) · [Desde tierra](muelles-principalPie.png).

El tablero secundario conserva su eje y ancho modelado de 4,24 m hasta la junta oblicua. Barandas, apoyos y contactos paralelos. En el principal, desde tierra hacia el lago, dos losas a izquierda y cuatro a derecha en los primeros vanos libres de luminarias y accesos. Distribución indicada por el usuario. Regenerados P07 y P08E sin editar las fuentes. Cuatro vistas verificadas en Edge, typecheck, 32 pruebas del proyecto (excluida la copia .g01-check) y build satisfactorios.
Actualización de asientos del principal desde el fin de la terraza (19 m). Cuatro a la derecha cada 10,45 m y dos a la izquierda separados 30,95 m entre centros. Colisiones verificadas en ambas perspectivas, 32 pruebas correctas. [Cenital](asientos-cenital.png).
Paseo entre muelles. [Cenital](paseoS.png) y [peatonal](paseoPie.png). Ancho de proyecto 6,525 m (1,5 × 4,35 m del tramo anterior sin ensanches), cota local constante 3,02 m con enlaces exteriores al DSM. S interpretada con desplazamiento lateral ±1,35 m, sin medición topográfica. Tres bancas con contactos reubicados. Sin adjunto nuevo, encuadre aproximado hacia el principal. Typecheck, 32 pruebas y build correctos.
Balneario · [Vista comparable](accesoBalneario.png) y [extensión](gradasAerea.png). Foto privada 215526 y captura descarga.png. Paseo curvo entre X 657 y 779 m, dos escalones de 8,5 cm sobre la pendiente, tres tramos de tablones, césped interior y segundo árbol colgante en copa-vial-7. Interpretación aproximada sin levantamiento. Reutiliza recursos propios y contactos P05. Regeneración P08G, P08E, P08H. Edge, typecheck, 32 pruebas y build correctos.


## P09C — Refinamiento gráfico

Hierba instanciada con densidad y alcance por calidad en superficies verdes, viento y sombreado de copas. Materiales costeros con oclusión de cavidades y rugosidad derivadas del relieve. Microdetalle PBR compartido y filtrado de sombras más fino en alta. Se conserva el antialiasing del motor. Cambios de exposición, luz, nubes, bruma, oleaje y reflejos sin alterar cotas ni colisiones. Procedimientos propios, sin recursos externos nuevos. Sin biselado geométrico ni SSAO de pantalla completa.

[Comparador local](p09c.html). Edge con SwiftShader, Vite, calidad media, 1223 × 695, cámaras fijas, 11,1 s de espera y 20 intervalos de animación por vista. Balneario con cámara temporal desde (700, 5.43, 423.06) hacia (714, 2.35, 426.25), FOV 1.14. Una muestra por vista, sensible a carga de CPU. Falta medir en GPU física.

| Vista | Antes (FPS) | Después (FPS) |
|---|---:|---:|
| Costanera | [1,78](p09c-antes-paseoFoto.png) | [1,74](p09c-despues-paseoFoto.png) |
| Balneario | [3,57](p09c-antes-balnearioC.png) | [2,60](p09c-despues-balnearioC.png) |
| Muelle principal | [2,80](p09c-antes-tablero.png) | [3,37](p09c-despues-tablero.png) |
| Muelle pequeño | [2,33](p09c-antes-chicoPie.png) | [2,01](p09c-despues-chicoPie.png) |
| Patio de comidas | [1,09](p09c-antes-comedor.png) | [0,95](p09c-despues-comedor.png) |

Typecheck, 32 pruebas y build correctos. Vite advierte del tamaño de los paquetes. Mayor caída en balneario (27 %).

## P10B — Controles táctiles

Pointer Events con captura independiente para joystick, mirada y carrera mantenida. Zona muerta radial del 14 %, carrera automática opcional desde el 92 %. Mismo Momentum, Walker y colisiones. Configuración local de sensibilidad táctil, tamaño, márgenes, altura y lateralidad. La orientación reinicia gestos, la pérdida de foco pausa. Teclado y ratón ocultan el HUD táctil. Puntero principal grueso inicia en baja salvo elección explícita, con presupuesto de 0,65 / 1,05 / 1,60 Mpx por nivel.

Edge emulado en 390×844, 844×390, 1024×768 y 1366×768. Verificados tres contactos simultáneos, giro, carrera, cámara, orientación, pausa, zurdos, cambio a teclado y pérdida de foco. Typecheck, 34 pruebas (incluidas colisiones) y build correctos. Persiste aviso de tamaño de paquetes. Pendiente validar fluidez y ergonomía en hardware táctil real. Sin cambios de escenario ni recursos externos.

## P10C.1 — Personajes en revisión

Perfil masculino por defecto. Parámetros `?personaje=mujer`, `?personaje=hombre` y `?personaje=original`. Selección al cargar, sin menú nuevo. Dispositivos con puntero principal grueso o calidad baja cargan solo el GLB ligero. Se mantiene casual-man.glb. El perfil define recurso, huesos de apoyo y medidas del calzado. Walker, cámaras, colisiones y entrada permanecen intactos.

| Vistas frontal, lateral y posterior | Bytes | Triángulos |
|---|---:|---:|
| [Hombre](p10c-male.png) | 3661764 | 34855 |
| [Mujer](p10c-female.png) | 3828748 | 29584 |
| [Hombre móvil](p10c-male-lite.png) | 1519252 | 14733 |
| [Mujer móvil](p10c-female-lite.png) | 1636492 | 12269 |

[Fuentes y derechos](../runtime/player/LICENCIA.md). Se priorizó MakeHuman por la redistribución CC0, frente a [Mixamo](https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html) sin verificación de redistribución directa de GLB, [Rain de Blender Studio](https://studio.blender.org/characters/rain/v4/) por estilo y Vinish por rig reducido. Texturas de hasta 2048 px o 1024 px en móvil, materiales PBR con normal y oclusión en vestuario. Rig corporal de 52 articulaciones con dedos, sin rig facial. Edge con Babylon.js, cuatro GLB en reposo y ensayo de caminata y carrera en plano de prueba. Se reutilizan clips del original. Pendiente validar captura de movimiento externa y dispositivos físicos.
Validación P10C.1 satisfactoria en TypeScript, 35 pruebas y compilación estática con los cuatro GLB.

## P10C.2 — Captura de movimiento

13 clips CMU in place por personaje y LOD. [Permisos, tomas y fotogramas](../runtime/player/LICENCIA.md). GLB en bytes, hombre 3.873.160, mujer 4.040.152, versiones móviles 1.730.648 y 1.847.900. La variante original conserva su repertorio. Ciclos seleccionados según velocidad efectiva (Walk bajo 1,9 m/s, Jog bajo 3,1, Run bajo 5,2 y Sprint desde 5,2). A 3,5 m/s se usa Run. Transiciones recortadas al tiempo de respuesta, orientación externa en giros, bloqueo limitado de tobillo y apoyo con fase aérea. Sin cambios de controles, cámaras ni escenario.

Visor temporal Babylon.js en Edge. Tres muestras por clip en cada GLB y secuencia de reposo, marcha, carrera, giros y frenado sobre plano, sin transformaciones no finitas. Typecheck, 35 pruebas y build correctos. Falta comprobar deslizamiento residual en pendientes y rendimiento móvil físico.

## P10C.3 — Locomoción

FSM con mezcla continua de Idle y ciclos P10C.2 a 1,8 / 3,5 / 5,5 / 7 m/s. Trote predeterminado a 3,5, carrera máxima con los controles anteriores y ritmos intermedios según velocidad efectiva. Zancada por distancia y longitud de pierna, IK de dos segmentos, anclaje de talón o punta y liberación en vuelo. Se conservan clips, cámaras, controles y colisiones.

Edge y Babylon.js sobre plano, ambos GLB y sus LOD, 300 pasos por ritmo a 60 Hz simulados, descartados los primeros 60. Desplazamiento horizontal medio en mm por paso de simulación de puntos de suela bajo 25 mm en dos muestras consecutivas, antes → después. Hombre 23→2, 9→7, 15→13, 19→10. Mujer 25→2, 10→7, 23→10, 27→11. La muestra incluye rodadura del pie y cambia con el despeje. Giros y frenado sin valores inválidos. Queda desplazamiento residual, sin validación en pendientes. Typecheck, 35 pruebas y build correctos.

## P10C.4 — Selector de personaje

Inicio → Personaje y Configuración → Cambiar personaje. Vista previa Idle giratoria mediante arrastre o flechas. Cinco tonos para el conjunto (material compartido por las prendas) y cinco para el cabello. Guardar aplica al jugador sin recrear el controlador y persiste en ranco.character.v1 si localStorage está disponible. Una selección explícita por URL prevalece hasta guardar. Cancelar descarta el borrador.

Edge [escritorio](p10c4-escritorio.png) y [teléfono emulado](p10c4-movil.png). Verificados giro táctil, tintes y selección tras recargar, cancelación y cambio desde pausa conservando X/Z después de caminar. Typecheck, 35 pruebas y build correctos.

## P10C.5 — Seguimiento, sombras y coste del personaje

Cámara amortiguada con consultas en el centro y las esquinas, retracción ante obstáculos y recuperación progresiva. Sombra dinámica aproximada por segmentos de las articulaciones según dirección solar y contacto sobre suelo válido. En móvil se simplifica la proyección, se omite el mapa de normales y se agrupan los dedos estáticos en las manos (22 articulaciones, 52 en escritorio). Sin actualización de pose ni IK cuando el modelo está oculto. Mezcla sin evaluar dos ciclos cuando uno tiene peso despreciable.

Edge sin interfaz, SwiftShader en CPU, mismo recorrido desde aparición en tercera persona, avance simulado a 30 Hz, 10 fotogramas de preparación y 20 medidos por variante. Una pasada, sin evidencia de ganancia sostenida. FPS antes → después.

| Calidad y resolución interna | Hombre | Mujer | Media |
|---|---:|---:|---:|
| Media, escritorio 1280 × 720 | 1,176 → 1,225 | 1,158 → 1,022 | 1,17 → 1,12 |
| Baja, táctil emulado 1186 × 548 | 1,263 → 1,258 | 1,353 → 1,378 | 1,31 → 1,32 |

Objetivos 60/30 sin alcanzar en CPU. Falta medir GPU y dispositivos físicos. Typecheck, 36 pruebas y build correctos. Pruebas de obstáculo frontal, lateral y cruce angular ±π. Sin verificación exhaustiva de clipping.

## P11A — Arquitectura de audio

AudioManager Web Audio vinculado a la cámara activa de Babylon.js mediante audioFor(scene). Activación al interactuar. Configuración → Audio controla volumen y silencio de Master, Music, Ambience, SFX y UI, persistentes en ranco.audio.v1. Precarga selectiva por URL, caché liberable, reproducción espacial con distancia inversa en metros y crossfade de música y ambiente. Usar derivados locales autorizados y formatos decodificables por el navegador. Precarga en memoria, sin streaming ni archivos de audio incorporados.

La pausa conserva la posición y deja disponible UI. Pérdida de foco suspende el contexto completo. Salida predeterminada del sistema y recuperación al recibir devicechange donde esté disponible. Sin permisos de micrófono. Typecheck y build correctos. 39 pruebas aprobadas con límite temporal de 20 s por prueba tras exceder 5 s en recorrido. Pruebas de audio con dobles de Web Audio, sin emisión. Pendiente verificar escucha y cambio de salida físico con grabaciones reales.

## P11B — Ambiente de campo

AudioManager P11A, canal Ambience. [Créditos y licencias](../runtime/audio/creditos.txt) accesibles en el menú. Seis MP3 mono, 1.598.429 bytes. Tomas de otras localidades, sin síntesis. Tramos acústicos aproximados según P03, P07, P08E y la ensenada, copas del inventario y vialidad. Las aves son ambientación regional, sin inferir observaciones locales. Audio espacial con distancia inversa, mezcla gradual y actualización de proximidad a 8 Hz. Capas continuas de 28, 33 y 43 s con empalmes fundidos, inicio y velocidad ligeramente variables. Cantos separados por 17–51 s. Carga bajo demanda, buffers compartidos y liberación de voces lejanas.

Decodificación completa de seis MP3, escucha de muestras, 41 pruebas con límite de 20 s y build con archivos y créditos correctos. Pendiente audición prolongada y medición en móvil físico.

## Audio del jugador · P11A / SFX

32 fragmentos reales en ocho MP3 mono de 32 kHz (282.016 bytes), [fuentes y licencias CC0 y CC BY 4.0](../runtime/audio/creditos.txt). Pasos por fase de apoyo y, sin modelo visible, por distancia y zancada. Madera, cemento, pasto y grava según malla. Arena como aproximación sonora en borde y suelo suelto sin clasificación específica. Playa principal de grava. Roce al andar y respiraciones masculina y femenina según esfuerzo y recuperación. Variación de tono, volumen y toma sin repetición inmediata.

Decodificación verificada, 44 pruebas y build correctos. Pendiente escucha en juego y móvil físico.

## Banda sonora · AudioManager P11A

[Créditos y condiciones](../runtime/audio/creditos.txt). Ranco (59 s) en inicio tras interacción, Ribera (48 s) y Bruma (52 s) alternadas con primera elección aleatoria, nivel 11,5 % y silencios de 40–105 s. Canal Music, pausa y foco de P11A. MP3 locales a 144 kb/s (2.547.170 bytes), carga individual y liberación de caché. Originales fuera del bundle.
45 pruebas correctas, incluidas transiciones y pausa, build correcto y duración de los tres MP3 verificada. Pendiente escucha en móvil físico.

## Revisión P11A–P11D

Mezcla inicial en porcentajes. General 84, música 80, ambiente 100, personaje 72, efectos 80 e interfaz 65. Respeta preferencias previas. Restauración persistente, silencio por canal y controles táctiles. Compresor de salida y reducción gradual de música durante cantos. Una voz de oleaje por proximidad, liberación de buffers ambientales, pasos diferidos hasta movimiento y respiración del personaje activo. Pausa con rampas cortas y descarte de acciones transitorias.

47 pruebas automatizadas, incluida simulación de foco, visibilidad, pausa, reanudación y persistencia. Typecheck y build correctos. Sin medición comparativa de FPS ni escucha en dispositivos físicos.

## Ex Estación FFCC
Estación y bodega independientes sobre huellas P03 de 308 y 659 m². Cubiertas a cuatro aguas, vanos, andén, carpinterías, explanada, ripio, postes y cerco. PBR procedural, sombras, colisiones y detalles por distancia y calidad. Se mantienen las copas de P08H. Estimaciones en registro de evidencias. 48 pruebas correctas, incluidos contactos y paso entre edificios, typecheck y build correctos. Pendiente revisión visual en navegador.

## Ajuste de costanera y muelles
Paseo, barandas, cruces y muelle chico unidos en cota visual local 3,02 m, independiente del DSM original. La prueba de unión compara el tablero con el paseo construido. Muro con manchas y juntas. Pasarela final rectangular de 3,30 m estimados con resto inclinado no transitable separado por agua. Base del patio elevada 21 cm, mampostería reutilizada y cuatro peldaños. Viña del Mar con juntas curvilíneas, soleras de 17 cm, cruce rebajado, estacionamiento y equipamiento junto a la feria. Estimaciones en registro de evidencias.

48 pruebas, typecheck y build correctos. Revisión visual en Chrome en calidad baja a nivel peatonal y aéreo. Capturas locales en datos/revision, fuera de dist. Sin medición en móvil físico.

## Costanera oriental y Parque Pisada del Diablo

Corredor de 349 m de eje desde P08H hasta el acceso, con circulación limitada a los nuevos pavimentos y césped en la ampliación. Vereda, estacionamientos, mirador con alcorques, explanada, arco, caseta, cerco y comienzo del camino de ripio. Mapa entre los muelles, mobiliario instanciado, basureros, palmeras y paso entre el balneario y la senda del patio. Se conserva la plataforma del sauce. Posiciones y cartelería aproximadas según registro de evidencias.

49 pruebas correctas, incluido el recorrido del controlador por el mirador hasta el arco sobre la malla de suelo. Typecheck y build correctos con advertencia de tamaño del paquete. Revisión visual en Edge de escritorio en calidad baja. Vistas portal, mirador, mapa, enlacePlaya y parqueEste en datos/revision. Sin medición en móvil físico. Pendiente aprobación visual.

## Auditoría gráfica · Babylon.js 9.40.0

[Diagnóstico, mediciones y prioridades](auditoria-grafica.md). En revisionPie con Edge WebGL 2 y SwiftShader, las dos sombras de calidad baja repitieron 122 dibujos por cuadro de 273. En medio permanecieron en caché con cámara fija. Se detectaron 7 155 728 bytes repetidos en imágenes incrustadas en los siete GLB del escenario. Pendientes tiempos de GPU física, pruebas térmicas y ciclos prolongados de memoria. Solo documentación, sin cambios de renderizado ni escenario.

## P12E.2 · Caché de sombras en bajo

Babylon.js 9.40.0. La costanera y el muelle crean sus mapas con la resolución definitiva antes de configurar la caché. Se elimina el redimensionamiento posterior que recreaba los destinos. Se conservan 1024 px en bajo, 2048 en medio y alto, filtros y sombra de contacto independiente.

Edge WebGL 2 con SwiftShader, revisionPie, calidad baja, ventana 640 × 360, búfer 640 × 190. Tras nueve cuadros de calentamiento se midieron 60 cuadros fijos por versión. Cada mapa pasó de 60 repintados a cero. Las llamadas de dibujo bajaron de 273 a 151 por cuadro (−44,7 %), los triángulos enviados de 652 527 a 444 327. En tercera persona, ocho cuadros de marcha mostraron ocho posiciones distintas de la malla de sombra activa y cero repintados estáticos. Sin conclusión sobre FPS, pues la segunda medición coincidió con las pruebas y usó rasterización por software.

49 pruebas correctas, incluida resolución por perfil. Typecheck y build correctos.

## P12E.3 · Reflejos del lago

Babylon.js 9.40.0. Espejo limitado al volumen reflejado de cámara, alcance del shader (218 m), altura, visibilidad y tamaño proyectado. Se excluyen cielo, agua exterior, relieve regional, césped fino y contacto del jugador. El shader continúa animando oleaje, Fresnel y cielo. Bajo sigue sin espejo. Medio y alto ajustan el lado en escalones de 64 px con topes de 384 y 768 px. Se agrupan movimientos mínimos hasta un cuadro y se actualiza al cambiar de cámara, proyección, resolución o inventario. La pasada normal rearmada a demanda evita el oscurecimiento observado con la comprobación completa de LOD de la pasada única en el sauce.

Edge WebGL 2, SwiftShader, ventana 640 × 360 y búfer 640 × 190. Comparativa visual y contadores en alto, espejo de 768 antes y 640 después. Por vista, cuatro cuadros de estabilización, cinco fijos y seis avanzando 8 cm en X y girando 0,004 rad por cuadro. Medias de llamadas por cuadro.

| Vista | Total fijo antes → después | Total móvil antes → después | Solo espejo en movimiento antes → después |
|---|---:|---:|---:|
| Muelle principal | 276 → 89 | 275,5 → 170,2 | 187 → 81,7 |
| Muelle chico hacia el principal | 331 → 146 | 331 → 276,3 | 185 → 130,3 |
| Playa | 340 → 153 | 340 → 257 | 187 → 104 |
| Mirador | 391 → 187 | 391 → 202 | 204 → 15 |
| Aérea | 350 → 173 | 350 → 344 | 177 → 171 |

Alto, cinco vistas. Repintados fijos del espejo de 25 a 0 y en movimiento se mantienen 30 de 30. Media en movimiento de 337,5 a 249,9 llamadas totales y de 188 a 100,4 del espejo. Triángulos del espejo de 509 051 a 164 574 por cuadro. Tiempo de reloj entre eventos de enlace y desenlace del espejo de 3,93 a 2,58 ms, sin incluir selección previa ni medir GPU física. La mejora aérea en movimiento es menor. Medio, ambos muelles a 384 px, cero repintados fijos y llamadas medias del espejo en movimiento de 163 a 88. Sin repintados de sombras estáticas en las muestras. Muestras breves, sin extrapolar FPS a dispositivos físicos.

50 pruebas, typecheck y build correctos.

## P12E.4 · Imágenes compartidas del sector

Vite ejecuta scripts/sector-assets.mjs al iniciar desarrollo, pruebas y compilación. A partir de los siete GLB completos de runtime crea derivados en .cache/sector con PNG externos deduplicados por SHA-256. Reiniciar Vite al regenerar los originales. Se mantienen los GLB fuente porque los generadores de otros modelos leen sus imágenes. En la distribución se incluyen únicamente los derivados de estos siete modelos y los PNG compartidos. Sin imágenes nuevas ni cambios de licencia.

src/sectorAssets.ts comparte las solicitudes por escena, permite reintentar fallos y cancela pendientes y vacía la caché al liberar la escena. Babylon.js 9.40.0 comparte InternalTexture por URI y gestiona las referencias. Los 54 materiales de los siete modelos difieren tras normalizar las referencias de imagen. No se fusionaron por nombre. Se mantienen las vistas de textura independientes para alfa, intensidad de normales y demás ajustes PBR.

| Medida del sector | Antes | Después |
|---|---:|---:|
| Solicitudes en frío | 7 GLB | 7 GLB y 19 PNG |
| Bytes de contenido | 20 422 540 | 13 261 704 |
| Bytes transferidos según Resource Timing | 20 424 640 | 13 269 504 |
| Imágenes almacenadas / contenidos únicos | 63 / 19 | 19 / 19 |
| Texeles de nivel base | 9 289 728 | 2 867 200 |
| Memoria estimada RGBA8 con mipmaps | 47,25 MiB | 14,58 MiB |

Edge con SwiftShader, perfil limpio, calidad media, 840 × 490, revisionPie. Misma descarga final en desarrollo y vista previa de producción, una petición por PNG. Ahorro de 7 155 728 bytes de imágenes repetidas. Caché interna del motor para la escena completa de 135 a 91 texturas, 241 vistas y 93 materiales PBR en ambos casos. El total de texeles base del motor disminuyó en 6 422 528, coincidente con los PNG eliminados. La estimación no mide VRAM física ni memoria total del proceso.

Comparación visual de ambos muelles y sauce, patio y playa, entorno de feria y yunta sin regresiones apreciables. P12E.2 y P12E.3 sin cambios. Nueva prueba de igualdad binaria de imágenes, geometría, UV, normales e índices y conservación de parámetros PBR. En la primera ejecución falló también una prueba de audio por recuento de reproducciones. Pasó al repetir la suite sin modificar audio. Resultado final de 51 pruebas, typecheck y build correctos.

## P12E.5 — Geometría por sectores

Thin Instances para palmeras y mobiliario con contactos separados. Fusión de piezas opacas compatibles del patio por material, excluyendo colisiones. Relieve con cajas por sector y un dibujo de caras visibles, sin índices degenerados repetidos dentro de una cara. Césped con búfer reutilizable y transición gradual a 10/20/30 m según perfil. Sin cambios en fuentes, licencias, P12E.2–4 ni controles.

Edge SwiftShader, calidad media, revisionPie. Medias antes → después en muelle principal, chico, playa, mirador y aérea. Por vista, 5 cuadros de estabilización, 8 fijos y 10 con desplazamiento de 0,22 m y giro de 0,009 rad por cuadro.

| Cámara | Llamadas/cuadro | Triángulos activos/cuadro | ms/cuadro |
|---|---:|---:|---:|
| Fija | 148,8 → 129,2 | 433592 → 317808 | 441,4 → 411,4 |
| Móvil | 233,2 → 202,3 | 587698 → 506221 | 451,4 → 426,6 |

Cinco pares de capturas sin diferencias visuales relevantes. Sin repintados de sombra estática durante las muestras. Reflejos solo en movimiento. Tiempos orientativos por software, sin medición en móvil físico. 51 pruebas, typecheck y build correctos.

## P12E.6 — Calidad adaptable

Automático por defecto y selección persistente Bajo, Medio, Alto o Ultra en configuración. La consulta calidad tiene prioridad hasta una selección manual. Ventanas de 2 s con FPS reales, descenso tras dos ventanas lentas y ascenso tras cinco rápidas. Espera de 60 s para recuperar calidad tras un descenso. Ajustes en caliente de presupuesto de píxeles, sombras cacheadas, espejo, nubes, LOD arbóreo y pasto. El detalle PBR adicional y los recursos del avatar conservan el criterio inicial de carga.

Edge SwiftShader con emulación táctil, una navegación durante los cinco cambios. Render vertical 420×451, horizontal 1005×345 y vertical 570×616. Espejos de 384/768/1024 px y textura mínima inactiva en Bajo. Cero repintados estáticos de costanera en tres cuadros estabilizados por selección. 52 pruebas, typecheck y build correctos. Objetivos de 60 FPS en escritorio y 30–60 en móvil pendientes de medición en hardware físico.

## P12E.7 — Acabados PBR

Mapas procedurales propios y vistas de madera y acero compartidas desde P12E.4. Sin nuevas dependencias, descargas, licencias ni cambios de geometría. Vetas húmedas, poros, juntas, pátina y relieve mineral con albedo, normales y ORM lineal. Se mantienen los períodos métricos y la grava real del balneario. Microdetalle desfasado por familia en Alto y Ultra con transición P12E.6. Sin KTX2 por generación en memoria y ausencia de codificador local para los PNG compartidos.

Edge SwiftShader, Alto, 720 × 460, cámara fija, 6 cuadros de estabilización y 12 medidos por vista. Comparación visual de cinco pares sin alteraciones de trazado. Milisegundos por cuadro antes → después en muelle principal 307 → 313, chico 578 → 575, playa 541 → 684, mirador 610 → 717 y aérea 555 → 535. Media 518,2 → 564,8. Mayor coste observado en playa y mirador, pendiente de comprobar en GPU física. Texturas internas únicas de los canales PBR muestreados, excepto Follaje, 83 → 87. Estimación RGBA8 con mipmaps 133,72 → 133,31 MiB, sin medir VRAM total. Cambio en caliente Alto → Bajo → Ultra → Medio comprobado. 52 pruebas, typecheck y build correctos.

## P12E.8 — Luz y reflejos de tarde

Entorno HDR analítico original v1, generado por scripts/p12e8.py sin fotografías ni recursos externos. runtime/tarde.env sigue las condiciones de los materiales propios del README. No representa una medición fotográfica local. Babylon ENV v2, 123668 bytes, 128 px por cara, ocho niveles RGBD prefiltrados GGX e irradiancia de segundo orden. Verificada su inclusión en dist.

La dirección del sol controla temperatura, intensidad, exposición y orientación del entorno. El terreno usa la misma dirección que el cielo y el agua. Preparación para cambios de hora, sin ciclo activo. PCF por perfil, sombra local con refuerzo de contacto en los pies. Bajo y Medio limitan IBL a superficies brillantes y metales, con relleno hemisférico para el resto. Alto y Ultra aplican IBL global. Al alternar perfiles se mantuvo un único cubo. Cero repintados de ambos mapas estáticos en 60 cuadros fijos en Bajo tras estabilización.

Comparación de capturas en Edge SwiftShader, Alto, 720 × 460, seis cuadros de estabilización y doce de muestra por vista. Se conserva detalle en las tablas, las barandas y la orilla, con relleno más frío. Tiempo medio en ms por cuadro antes → después en muelle principal 317 → 447, chico 586 → 853, playa 576 → 859, mirador 621 → 958 y aérea 495 → 798. Media 519 → 783 (+51 % en software). Rendimiento móvil físico sin verificar. 52 pruebas, typecheck y build correctos.

## P12E.9 — Vegetación y viento

Derivado local de P08B mediante scripts/p08b.py --model-only, bajo las condiciones de los recursos propios del README. Corteza, ramillas, inserción del tronco y follaje colgante renovados. Se mantienen inventario, ubicaciones, colisiones y LOD. Sin atribuir especies no verificadas ni añadir matorrales sin coordenadas. Se trabajó sobre los brotes existentes de la feria. Árboles con instancias y LOD individual, palmas y pasto con Thin Instances. Recorte por cámara y densidad progresiva. Exclusiones sobre ribera, pavimentos, feria, patio y estación.

Viento en vertex shader con fase común y flexión por tipo, transmisión foliar aproximada y sombras estáticas cacheadas. Comprobados los shaders y la variación del tiempo en los seis materiales visibles. Cinco capturas por perfil y detalle del césped junto al sendero. Edge SwiftShader, cuatro cuadros de estabilización y siete medidos por cámara. Tiempos en ms/cuadro antes → después, en orden muelle principal, chico, playa, mirador y aérea.

- Escritorio Alto 720 × 460. 445 → 458, 853 → 798, 843 → 925, 1051 → 939, 676 → 682. Media 773,6 → 760,4.
- Móvil táctil emulado Bajo 560 × 390. 395 → 297, 626 → 515, 580 → 522, 730 → 605, 476 → 409. Media 561,4 → 469,6.

Mismas llamadas de dibujo por vista. Mediciones orientativas de software, sin validación en GPU física. 52 pruebas, typecheck y build correctos.

## P12E.10 — Agua lacustre

Shader GPU común al lago local y exterior. Comparte reloj y ráfagas con P12E.9, espejo adaptativo P12E.3 e IBL P12E.8. Ondas de contacto calculadas sobre cortes de rocas y soportes a cota local cero. Grava procedural propia y cáusticas en una textura RGBA de 512². Refracción del fondo aparente. La distancia a la ribera OSM local aproxima el espesor óptico sin batimetría ni cambios geográficos. Sin recursos externos nuevos.

Edge SwiftShader, revisionPie, cuatro cuadros de calentamiento y siete medidos por vista. Revisión visual de ambos muelles, playa, mirador, aérea y detalle de grava. Promedio de las cinco vistas fijas y recorrido corto junto al muelle chico, antes → después.

| Perfil | ms/cuadro fijo | llamadas fijas | ms en movimiento | llamadas en movimiento |
|---|---:|---:|---:|---:|
| Alto 720×460 | 624,2 → 769,2 | 122,4 → 122,4 | 926 → 1191 | 219,1 → 219,1 |
| Bajo táctil emulado 560×390 | 438,8 → 464,2 | 120,2 → 120,2 | 532 → 569 | 111,6 → 111,6 |

Aumentó el tiempo por cuadro en software. Pendiente medir en GPU física y móvil real. 52 pruebas aprobadas (excluida copia .g01-check), typecheck y build correctos.

## P12E.11 — Atmósfera y relieve

Dispersión simple aproximada, dos capas de nubes con viento y bruma progresiva compartida por cielo, lago y relieve. El agua combina el cielo dinámico con el IBL prefiltrado existente. Viento, cobertura, bruma y dirección solar parametrizados para evolución futura. El HDR sigue fijo, sin ciclo automático. Normales suavizadas y tintes de vegetación y roca por pendiente y altura relativa sobre GLO-30 P09B.1, sin alterar vértices ni atribuir cobertura botánica medida. LOD de sombreado por distancia y perfil, textura procedural propia de 256² con mipmaps. Sin dependencias ni licencias nuevas.

Revisión de ambos muelles, playa, mirador y aérea en Edge SwiftShader con el protocolo P12E.10. Promedios antes → después.

| Perfil | ms/cuadro fijo | llamadas fijas | ms en movimiento | llamadas en movimiento |
|---|---:|---:|---:|---:|
| Alto 720×460 | 769,2 → 779,4 | 122,4 → 122,4 | 1191 → 1065 | 219,1 → 219,1 |
| Bajo táctil emulado 560×390 | 464,2 → 505,4 | 120,2 → 120,2 | 569 → 644 | 111,6 → 111,6 |

Mayor coste en móvil emulado. Sin medición física. Pasaron 52 pruebas del proyecto (excluida copia .g01-check), typecheck y build.

## P12E.12 — Acabado de cámara

Una pasada Babylon.js compartida entre cámaras de escena. ACESFitted del motor al 43 % sobre color linealizado, corrección de saturación, nitidez local y bloom por luminancia. Filtrado direccional y MSAA según perfil, resolución y dispositivo. HTML y vestuario independientes. SSAO2 omitido por falta de margen en Alto. Sin recursos externos nuevos.

Edge SwiftShader, protocolo P12E.10 repetido antes y después. Cinco vistas fijas y movimiento junto al muelle chico.

| Perfil | ms/cuadro fijo | llamadas fijas | ms en movimiento | color del posprocesado |
|---|---:|---:|---:|---:|
| Alto | 816 → 868,8 | 122,4 → 123,4 | 1067 → 1181 | 0 → 7,97 MiB |
| Bajo táctil emulado | 497,2 → 133,2 | 120,2 → 121,2 | 650 → 146 | 0 → 0,50 MiB |

Estimación de color según destinos observados, 720×290 RGBA16F con cuatro muestras y textura resuelta, 560×233 RGBA8 simple. Excluye profundidad, búfer del navegador y memoria total de GPU. Se retiró MSAA del lienzo. En Bajo mejora el tiempo a costa de aliasing residual en barrotes lejanos. Sin prueba en GPU física. 52 pruebas del proyecto aprobadas (excluida copia .g01-check), typecheck y build correctos.

## P12E.13 — Ciclo solar y clima

Día automático de 24 minutos, hora manual y cinco climas con transición gradual cada 150 s en automático. Se guardan modo, hora seleccionada y clima en ranco.cycle. Trayectoria estival aproximada a 40,32° S, luna opuesta y estrellas procedurales, sin efemérides. IBL local rotado y atenuado. Sombras estáticas actualizadas por umbral angular y reflejos por cambios de luz y clima. Emisión de faroles, cristales y cubierta opalina sin luces puntuales adicionales. Lluvia en pantalla sin oclusión por techos, humedad PBR residual y viento compartido con vegetación y lago. El audio regula oleaje, follaje y aves con las grabaciones existentes, sin pista de lluvia ni recursos externos nuevos.

Edge SwiftShader, siete cuadros por condición. Alto 720×290 y Bajo táctil emulado 560×233. Desde muelle chico, despejado 926/161 ms, lluvia 1142/175 ms, neblina 1125/167 ms y cubierto 1132/158 ms. Desde ensenada, anochecer 810/143 ms y noche 857/136 ms. Comprobados avance automático, transiciones manuales, encendido y restauración de medianoche despejada al recargar. Sin ciclo completo en tiempo real ni GPU física. 53 pruebas aprobadas (excluida copia .g01-check), typecheck y build correctos.

## P13A · Sustitución terrestre

Seis GLB locales con dos niveles de detalle, pivotes independientes, sombras de contacto, carga diferida y colisiones de VehicleManager. Sedán, SUV y hatchback de blender-vehicles (CC0). Pickup, moto y bicicleta de Sketchfab vía Objaverse 1.0 (CC BY 4.0). [Autores, versiones y cambios](../runtime/vehicles/credits.txt). Importación con Blender 5.3 mediante scripts/import_vehicles.py desde originales en .cache. Longitudes de pickup y moto escaladas a las referencias previas de 4,94 y 2,11 m. La pickup conserva su acabado de baja poligonización. La bicicleta recibió colores PBR por componente.

Edge SwiftShader, perfil bajo, 24 vistas de proximidad (frontal, lateral, posterior e interior o manillar). 53 pruebas aprobadas excluyendo la copia .g01-check, typecheck y build correctos. Sin medición en móviles físicos. Pendiente aprobación visual.

## P13A.3 · Lanchas

Sea Ray (bowrider), Pontoon (turística cubierta) y Wilson Flyer (pesca). BoatUS Foundation, Sketchfab vía Objaverse 1.0, CC BY 4.0. [Fuentes y adaptaciones](../runtime/vehicles/credits.txt). Blender 5.3, scripts/import_boats.py. Esloras aproximadas de las mallas 8,33 / 9,36 / 4,65 m con equipos. Amarres visuales referidos a ambos muelles, flotación y balanceo aproximados. VehicleManager conserva carga diferida y dos LOD. Pivotes de propulsión, asientos, accesos y cámaras preparados sin navegación. Sin defensas colgantes independientes verificadas.

Doce capturas Edge SwiftShader en bajo. Popa deportiva desde arriba para evitar el muro. Typecheck y build correctos. Primera ejecución 52/53 por temporización en score.test.ts, 53/53 al repetir con dos trabajadores excluyendo .g01-check. Sin medición en móvil físico.

## P13A.4 · Robinson R44 Raven II

Se sustituyeron ambos GLB del helicóptero junto a la ex estación. [FlightGear R44](https://github.com/FGMEMBERS/R44/tree/68543ec649b419272b5cf9852dbfbf60b974ba40), Emmanuel Baranger, Paju1986 y colaboradores, pintura Astro de Guillaume Bacon, GPL v2. Conversión AC3D en Blender 5.3 mediante scripts/import_r44.py. El menú ofrece el paquete editable con licencia, texturas y conversor. [Pilot Seat](https://sketchfab.com/3d-models/pilot-seat-310dca3487884ba690de7ac9e1995763) de Pabooklas, CC BY 4.0, vía Objaverse 1.0. Arneses adaptados por scripts/vehicles.py en GLB independiente de proximidad. [Créditos](../runtime/vehicles/credits.txt).

VehicleManager conserva carga diferida y perfiles adaptativos. Cabina con cuatro asientos, pedales, mandos e instrumentos estáticos. Cuatro puertas y dos rotores con pivotes propios, accesos y cámaras preparados, sin vuelo. Helicóptero cercano 72.708 triángulos y 2,88 MB más 1,09 MB de arneses. Distante 15.328 triángulos y 0,65 MB. Cuatro vistas en Edge SwiftShader con perfil bajo. Sin medición en dispositivo móvil físico. 53 pruebas aprobadas, excluida .g01-check. Typecheck y build correctos. Pendiente aprobación visual.

## P13B · Conducción
VehicleManager conserva los diez modelos y licencias P13A. Se regeneraron derivados con pivotes para puertas y pedales. Entrada y salida interpoladas con cinemática inversa, sin clips de captura específicos. Simulación a 90 Hz, colisión por muestreo de huella y soporte, sombra de contacto en marcha. Vuelo con altura relativa al terreno y restricciones de aterrizaje simplificadas.
E permite conducir o salir al detenerse. WASD o flechas, Espacio para frenar, F/Q para subir y bajar, C para cámara y R para recuperar. En pantalla táctil se usan joystick y botones.
Edge en calidad baja, diez vehículos con ambos personajes. Desde cada acceso se comprobó entrada, maniobra corta, frenado y salida sobre superficie válida. Reversa terrestre, avance náutico y vuelo con aterrizaje. Segunda pasada con botón y ejes simulados. Sin ensayo físico móvil ni recorridos prolongados. Typecheck y build correctos. 56 pruebas aprobadas en serie tras un fallo intermitente de score.test.ts en paralelo.

## P13R.1 · Estabilidad del esqueleto
Los GLB de ambos personajes carecen de pistas de muñeca. El solucionador conservaba la orientación global de la mano como si fuera un pie y reaplicaba la compensación local anterior. Los fundidos también heredaban ajustes IK. Ahora se separa el muestreo del clip, se recupera el reposo local de la mano y se normalizan cuaterniones. Límites de flexión, corrección de pelvis con compensación en muslos, control de columna, cuello y hombros. Se reinician marcha, raíz y apoyos al volver a pie.
Edge sin interfaz, calidad baja. Por personaje y por cada uno de los diez vehículos se simularon diez entradas y salidas en reposo, intercalando locomoción a 1,8, 5,5 y 7 m/s. Los 14 huesos superiores medidos repitieron sus rotaciones locales de primera salida sin deriva. Validación numérica, sin evaluar visualmente cada agarre en marcha. 57 pruebas, typecheck y build correctos. Sin cambios de recursos ni licencias.

## P13R.2 · Contactos y acceso
Calibración local por GLB P13A de asiento, inclinación y objetivos de muñecas y tobillos. Se usan los nodos de volante y biela cuando existen, con apoyos estimados en componentes integrados en la carrocería. Se conserva P13R.1. Entrada y salida interpoladas por el umbral, apertura sostenida de puertas, flexión de dedos reversible y cámara referida a la cabeza. En cabina el modelo sigue visible. Salida terrestre solo por el lado del conductor si tiene apoyo libre. Sin cambios de modelos o licencias.
Edge en calidad baja, 10 ciclos por modelo y personaje (200), seguidos de maniobra, frenado y salida válida en las 20 combinaciones. Diferencia máxima entre componentes de cuaterniones al salir inferior a 0,00016. Comparación visual lateral y oblicua en reposo y movimiento. Pendiente confirmar contacto fino en pedales y mandos ocultos por interiores, y descartar cruces en todas las fases de embarque y pendientes. Sin prueba en móvil físico. 57 pruebas, typecheck y build correctos.

## P13R.3 · Mecánica de vehículos
Fuentes P13A y licencias de runtime/vehicles/credits.txt sin cambios. Blender 5.3.1 regeneró ambos LOD de bicicleta y moto. La bicicleta traía una inclinación de estacionamiento de unos 10,5 grados. Se corrigió en el derivado y se separaron horquillas, manillares y pedales. Los pivotes locales conservan los giros base. Suspensión según pavimento y centros de rueda, dirección delantera diferenciada, rodadura por radio y recorrido, pedales contrarrotados, IK ligada a los anclajes. Hélices solidarias al motor, ejes independientes de rotor y desaceleración hasta el aterrizaje y la salida.
Edge en calidad baja. Cuatro vistas por vehículo durante maniobras cortas en las plazas inclinadas, junto a los muelles y en vuelo. Avance, reversa, curvas, frenado y salida en los diez modelos. En las muestras de autos la diferencia máxima redondeada entre altura del buje sobre el suelo y radio bajó de 46 a 2 mm. No se ensayaron pendientes extremas. Hélices sumergidas sin inspección visual directa. Prueba numérica del eje de pesca, pedales y retorno de rueda. 59 pruebas, typecheck y build correctos.

## P13R.4 · Audio de vehículos
AudioManager P11, canal SFX. 28 derivados mono MP3 de Freesound (1 340 864 bytes), recorte y fundidos con FFmpeg y NumPy. Fuentes, autoría y licencias CC0 o CC BY por archivo en runtime/audio/creditos.txt. Carga por evento y liberación al salir. Capas espaciales según velocidad, carga, régimen estimado, marcha, pavimento y cámara. B o botón Bocina en autos y moto. Comparten muestras de freno y bocina. Rodadura agrupada en pavimento o terreno suelto. Grabaciones representativas por clase. Apagado aéreo por desaceleración y fundido de motor y rotor reales, sin toma independiente.
Edge sin interfaz, analizador Web Audio conectado a SFX. Señal en diez vehículos en ambas cámaras, cero en pausa, recuperación al reanudar y cero señal y fuentes 250 ms tras salir. Sin pruebas físicas móviles ni recorridos largos. Typecheck, build y 59 pruebas aprobadas tras repetir por fallo intermitente de score.test.ts.

## P13R.5 · Iluminación vehicular y alineación de la camioneta
Los neumáticos delanteros de pickup.glb tenían unos −20° de dirección en sus vértices. Un marco local fijo de +20° bajo el eje de rodadura mantiene las transformaciones originales y separa dirección y suspensión en ambos LOD. Prueba de regresión con viaje positivo y negativo y tres ángulos de dirección.

Diez vehículos. Ópticas PBR del GLB y emisores locales ajustados a la carrocería, bloom P12E.12 y navegación incluida en el espejo P12E.3 desde calidad media. Un SpotLight compartido prioriza el vehículo ocupado y, a pie, la cabina de la lancha más próxima. Alcance según perfil y distancia. L alterna automático por sol, lluvia o niebla, encendido y apagado. Z y X activan intermitentes y V emergencia en autos y moto. Botones equivalentes en el HUD. Sin recursos externos nuevos.
Validación en Edge con cámara de prueba y perfil medio. Cuatro capturas por vehículo, día y noche, dirección, frenado y reversa, teclado y clic. Para aislar las luces se trasladaron temporalmente las lanchas a agua libre en el navegador. La turística no retrocedió desde el amarre. No se verificaron móviles físicos ni se aislaron los reflejos de cada luz en el agua. Typecheck y build correctos. 60/60 pruebas al repetir, con fallo intermitente previo en score.test.ts.

## Estabilidad gráfica · Parque y FFCC
Se identificaron solapes en andén, marcos y remates, capas a 12–18 mm de las fachadas y techos y carteles con corte a 94 m frente a los 285 m del arco. Se separaron encuentros, juntas y tablas. Los nervios del zinc se integraron en la textura con mipmaps. Filtrado trilineal y anisotropía hasta 8×, carteles sin sombra duplicada y visibilidad agrupada con histéresis del 9 %. Sombras costeras ajustadas a la profundidad de sus emisores al renovar la caché. Se conserva el bias PCF, sin evidencia de que causara la inestabilidad.
Matrices de CPU de alta precisión en ambos motores, origen métrico intacto. Plano cercano de 0,32 m en tercera persona, 0,15 a pie en primera persona, 0,05 en cabina y 0,35 en inspección. Se conservan 75 km para la cúpula y el DEM. No se aisló un fallo de instancias, frustum o resolución adaptativa.
Edge SwiftShader medio 480 × 300, ocho secuencias de 12 cuadros de día y noche. Arco próximo y lejano, estación y bodega. Inversiones del canal verde superiores a 10 niveles en ambas direcciones en los 200 × 120 píxeles centrales, 17 079 → 10 777 (−36,9 %). Incluyen movimiento, bordes y follaje. Media con lectura del lienzo 234,1 → 227,6 ms, una pasada, sin inferir FPS de hardware. Recorridos adicionales de día y noche a pie, en camioneta y helicóptero. Persisten variaciones subpíxel en juntas y vegetación. Pendientes GPU físicas, móvil y recorridos largos en automático. Typecheck, build y 60 pruebas correctos.

## Auditoría vial · Viña del Mar y Parque Pisada del Diablo
El límite visual del DSM detenía el avance terrestre en X 929,673 pese a existir pavimento hacia el parque. Ahora mandan las caras transitables y las barreras físicas. Se indexaron también pintura, plazas accesibles y explanada FFCC, separando veredas, playa, muelles y paseos de los accesos vehiculares. La tolerancia de pendiente considera la distancia a las esquinas sin liberar el salto máximo del centro. Se cerró la cuña de 39 cm con los vértices del empalme P08H–1175111763 y se compartió la cota P03 en la junta de los dos DSM (hasta 22 cm de diferencia). Sin editar fuentes, edificios ni línea costera.

Edge, escena local y física de conducción con GLB completos. Sedán, SUV, pickup, hatchback y moto, ida y vuelta. 1 240 pasadas sin bloqueos tras corregir. 30 con dirección y aceleración continuas por el eje de 714 m hasta el ripio y los dos carriles hasta la explanada. 1 210 barridos guiados del controlador con pasos de hasta 10 cm, incluidos 108 estacionamientos en cinco grupos (se liberaron temporalmente los seis ocupados para medir sus superficies), salidas iniciales, accesos a feria, playa, FFCC y parque y ejes interiores P03. Máxima diferencia consecutiva de suelo 4,41 cm en los barridos. Regresión en tests/parque.test.ts. Typecheck, build y 61 pruebas correctos.

Los Ángeles, Curicó, Magallanes y la vía 83045448 se comprobaron sobre suelo existente en el recorte jugable. Sus ejes interiores no tienen un enlace vial cartografiado con Viña del Mar dentro del recorte. No se inventó calzada ni se certifica continuidad fuera del sector. La feria y la playa se sirven desde sus estacionamientos.
