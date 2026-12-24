# LagoRanco3D · Entorno de desarrollo

Verificación local del 23 de diciembre de 2026 en Windows 11 Home 26H2 x64, compilación 26300.10251. Se conservó Python en `C:\Python312`. Las instalaciones de escritorio se gestionaron con WinGet desde la fuente winget. Se eligió la edición LTR de QGIS por su soporte prolongado.

| Herramienta | Versión | Estado | Verificación |
|---|---|---|---|
| WinGet | 1.11.510 | OK | Consulta del catálogo |
| Node.js LTS | 26.15.1 Lithium | OK | `node -p "process.release.lts"` |
| npm | 11.21.3 | OK | Instalación local y `npm ls --depth=0` |
| Git | 2.56.1.windows.2 | OK | `git --version` |
| Python y venv | 3.12.1 | OK | Creación de .venv y comprobación de sys.prefix |
| pip | 23.2.1 | OK | `pip check` sin conflictos |
| numpy | 2.5.5 | OK | Suma de 1 y 2 igual a 3 |
| shapely | 2.2.0 | OK | Importación y GEOS 3.14.1 |
| pyproj | 3.8.0 | OK | Importación y PROJ 9.8.1 |
| rasterio | 1.5.2 | OK | Importación y GDAL 3.12.2 |
| @babylonjs/core | 9.40.0 | OK | Lectura de Engine.Version |
| @babylonjs/loaders | 9.40.0 | OK | Registro de .glb confirmado sin cargar modelos |
| TypeScript | 7.1.2 | OK | `tsc --noEmit check.ts` |
| Vite | 8.4.5 | OK | Compilación de un módulo TypeScript con write=false |
| Vitest | 5.1.2 | OK | Una prueba temporal aprobada |
| Blender | 5.3.1 | OK | `blender.exe --background --factory-startup` con comprobación de bpy.app.background y lectura de bpy.app.version_string. Código 0 |
| QGIS LTR | 3.44.16 Solothurn | OK | `qgis_process-qgis-ltr.bat --version` terminó con código 0 |
| GDAL | 3.13.3 | OK | `gdalinfo --version` |
| OGR | 3.13.3 | OK | `ogrinfo --version` |
| PROJ | 9.8.1 | OK | QGIS confirmó la versión. `proj -l` devolvió 183 líneas y `projinfo --list-crs` devolvió 11 933 |

## Reproducir el entorno

En una terminal nueva de PowerShell, desde la raíz, para una copia limpia del proyecto se puede ejecutar lo siguiente.

```powershell
C:\Python312\python.exe -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m pip check
npm.cmd ci
npm.cmd ls --depth=0
```

Se usaron PyPI y el registro de npm. Los archivos requirements.txt y package-lock.json fijan las versiones directas y transitivas. El comando python del sistema apuntaba al alias de Windows. Usar el ejecutable de .venv evita ese alias y mantiene separadas las bibliotecas nativas de QGIS.

## Herramientas de escritorio

Blender se encuentra en `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe`.

Los ejecutables de QGIS están en `C:\Program Files\QGIS 3.44.16\bin`. Para repetir las pruebas se puede usar la consola OSGeo4W de QGIS. Su Python 3.12.16 y GDAL 3.13.3 pertenecen a QGIS. Rasterio carga GDAL 3.12.2 desde .venv. No se añadieron rutas de QGIS al PATH global manualmente.

## Alcance de la verificación web

Se retiraron los archivos temporales tras la prueba. Node avisó de que localStorage no estaba disponible en la prueba de consola. El registro del cargador funcionó. Para Cloudflare Pages se dejó la versión local en .node-version y el comando `npm run build` con salida predeterminada `dist`. Falta una entrada web para probar la compilación del juego y el despliegue. No se crearon contenidos ni se procesaron datos geográficos.
