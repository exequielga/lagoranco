# Contrato del mundo · v1 propuesto

## Referencia espacial

Entrada GeoJSON en longitud, latitud WGS84. Transformar con pyproj 4326 → 32718 y always_xy=True. Verificar CRS de cada fuente. El GeoPackage ya está en UTM 18S. Conservar precisión doble hasta restar el origen.

Origen común elegido del README, nodo OSM 214233889, con más precisión que el resumen JSON. (-72.4813502, -40.3216708) corresponde a E0=713990.327 y N0=5533494.957 m, redondeados al milímetro. No recalcular por sector.

Babylon.js en sistema zurdo. Una unidad equivale a un metro. X=E−E0, Z=N−N0, Y=H−H0. Inversa por suma. H y H0 requieren datum vertical y unidades documentados. EPSG:32718 solo fija el plano. Mantener cotas desconocidas como null y excluirlas de geometría 3D hasta validarlas. Verificar al importar GLB que el cargador convierta los ejes una sola vez.

## Límites entre módulos futuros

1. Preparación privada con Python y QGIS. Validar identificadores, CRS, topología, licencias y cobertura. Conservar GeoJSON, GeoPackage, GeoTIFF y referencias fuera de la web. Registrar cada transformación.
2. Catálogo estático JSON versionado. Por sector guardar id estable, versión, límites [Emin,Nmin,Emax,Nmax] en EPSG:32718, vecinos y URL relativa del manifiesto. Primer id reservado `muelle-costanera`. Límites pendientes de evidencia.
3. Manifiesto por sector con versión del contrato, origen, referencia vertical y lista de recursos por capa (terreno, agua, vías, estructuras). Cada recurso declara id, URL, SHA-256, evidencia, atribución y ancla local [X,Y,Z]. GLB en metros relativo al ancla, texturas web con permiso. Prohibir referencias directas al ZIP.
4. Núcleo TypeScript para transformaciones y validación. Gestor de sectores para carga, caché y liberación. Adaptador Babylon.js para instanciar recursos. La ausencia de un sector no impide cargar los demás.

Expandir por sectores contiguos una vez aprobado el inicial. Asignar cada objeto compartido a un propietario único y referenciarlo por id. Usar vértices comunes en bordes. Probar origen, ida y vuelta con tolerancia de 1 cm, continuidad y ausencia de duplicados antes de integrar.

Vite producirá dist con npm run build. Cloudflare Pages servirá solo esa carpeta. Revisar el inventario de salida contra la lista de derivados autorizados. Sin servicios obligatorios en ejecución.
