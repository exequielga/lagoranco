"""P03. Compilación privada de P01, sin red ni renderizado."""
import hashlib
import json
import zipfile
from collections import defaultdict
from functools import lru_cache
from itertools import combinations
from pathlib import Path

import numpy as np
import rasterio
import shapely as sh
from pyproj import Transformer
from shapely.geometry import LineString, box, mapping, shape

ROOT = Path(__file__).resolve().parents[1]
P01 = ROOT / 'datos/p01'
OUT = ROOT / 'runtime/muelle-costanera'
ZIP = ROOT / 'Lago_Ranco_3D_Datos_Reales.zip'
AOI = 'docs/aoi-v1.json'


def check(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def encode(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False,
                      separators=(',', ':'), sort_keys=True).encode()


def terrain(origin, limits):
    with rasterio.open(P01 / 'entorno.tif') as ds, rasterio.open(P01 / 'sector.tif') as inner:
        for raster, bounds in [(ds, limits['visual']), (inner, limits['jugable'])]:
            check(raster.crs.to_epsg() == 32718 and box(*raster.bounds).covers(bounds)
                  and raster.transform[:2] == (30, 0) and raster.transform[3:5] == (0, -30)
                  and raster.scales == (1,) and raster.offsets == (0,), 'DEM incompatible')
        grid = ds.read(1, masked=True)
        sub = inner.read(1, masked=True)
        row, col = ds.index(*inner.xy(0, 0))
        check(ds.xy(row, col) == inner.xy(0, 0), 'Desfase de cuadrículas')
        window = grid[row:row+inner.height, col:col+inner.width]
        check(window.tolist() == sub.tolist() and ds.nodata == inner.nodata, 'DEM discordantes')
        vertices, indices, missing = [], [], []
        ids = {}
        for r, c in np.ndindex(grid.shape):
            if np.ma.is_masked(grid[r, c]):
                missing.append(r * ds.width + c)
                continue
            x, z = np.array(ds.xy(r, c)) - origin
            ids[r, c] = len(vertices) // 3
            vertices.extend([round(float(x), 6), float(grid[r, c]), round(float(z), 6)])
        # Filas hacia el sur. Orden de vértices para normales +Y en Babylon LH.
        for r, c in np.ndindex(ds.height - 1, ds.width - 1):
            quad = [(r,c), (r+1,c), (r,c+1), (r+1,c+1)]
            if all(k in ids for k in quad):
                a,b,c1,d = (ids[k] for k in quad)
                indices.extend([a,b,c1,c1,b,d])
        return dict(positions=vertices, indices=indices, noData=ds.nodata,
                    missingCells=missing, shape=list(grid.shape), stepXZ=[30,-30],
                    sectorWindow=[row,col,inner.height,inner.width], scale=1, offset=0,
                    y='H DSM (m), pendiente restar H0', renderable=False)


def build():
    inputs = {}
    for line in (P01 / 'SHA256SUMS.txt').read_text().splitlines():
        sha, name = line.split('  ')
        check(digest((ROOT / name).read_bytes()) == sha, name)
        inputs[name] = sha
    aoi = json.loads((ROOT / AOI).read_bytes())
    source = json.loads((P01 / 'capas.json').read_bytes())
    base = json.loads((ROOT / 'src/sector.json').read_bytes())
    for key in ('id','epsg','origen_EN','H0'):
        check(aoi[key] == base[key], key)
    check(source['epsg'] == 32718 and aoi['jugable']['utm'] == base['jugable']['utm'], 'P02')
    origin = np.array(aoi['origen_EN'])
    limits = {k:box(*aoi[k]['utm']) for k in ('visual','jugable')}
    v, s = limits.values()
    project = Transformer.from_crs(4326, 32718, always_xy=True).transform
    for k, b in limits.items():
        check(np.allclose(np.array(b.bounds) - np.tile(origin,2), aoi[k]['xz'], rtol=0, atol=.001), k)
        for point in aoi[k]['esquinas_lonlat_SO_SE_NE_NO']:
            check(sh.Point(project(*point)).distance(b.boundary) < .01, k)

    def local(g):
        t = sh.transform(g, lambda xy: np.round(xy - origin, 4))
        check(t.is_valid and not t.is_empty and sh.equals_exact(
            sh.transform(t, lambda xy: xy + origin), g, tolerance=.001), 'Precisión local')
        return mapping(t)

    groups = defaultdict(list)
    footprints, aliases, shores, sources = {}, [], {}, {}
    native = {}
    rows = source['elementos']
    with zipfile.ZipFile(ZIP) as archive:
        sums = {p:h for h,p in (line.split('  ',1) for line in
                archive.read('Lago_Ranco_3D/SHA256SUMS.txt').decode().splitlines())}

        @lru_cache(None)
        def features(path):
            raw = archive.read(path)
            check(digest(raw) == sums[path.split('/',1)[1]], path)
            return json.loads(raw)['features']

        for item in rows:
            layer, key, path = item['capa'], item['id'], item['archivo']
            sources[layer] = dict(file=path,sha256=sums[path.split('/',1)[1]])
            raw = features(path)[item['indice']]
            props = raw['properties']
            real = str(props.get('osm_id') or props.get('osm_way_id') or props.get('id')
                       or props.get('OBJECTID') or int(props['NUM']))
            check(real == key or layer in ('mop','dga'), key)
            full = sh.transform(shape(raw['geometry']), project, interleaved=False)
            g = shape(item['geom'])
            check(g.is_valid and g.equals(full.intersection(v)), layer + key)
            inside = item['sector'] is not None
            check(inside == g.intersects(s), 'Pertenencia ' + key)
            if inside:
                check(shape(item['sector']).equals(full.intersection(s)), 'Recorte ' + key)
            rec = dict(id=real, sector=inside, tipo=item['tipo'], nombre=item['nombre'])
            if key != real:
                rec['idP01'] = key
            if layer == 'edificios_osm':
                aliases.append((g,real))
                continue
            if layer == 'huellas':
                footprints[real] = (g,rec)
            if layer in ('lago','dga'):
                native[layer] = full.boundary
                shores[layer] = local(full.boundary.intersection(v))
            rec['geom'] = local(g)
            groups[layer].append(rec)

    for g, key in aliases:
        matches = [r for h,r in footprints.values() if h.intersection(g).area > .95*g.area]
        check(len(matches) == 1, 'Conciliación OSM ' + key)
        matches[0].setdefault('osmIds', []).append(key)
    for (g,_),(h,_) in combinations(footprints.values(),2):
        check(g.intersection(h).area < .5*min(g.area,h.area), 'Posible duplicado')
    for layer, items in groups.items():
        check(len(set(r['id'] for r in items)) == len(items), layer)
    check(sum(map(len,groups.values())) + len(aliases) == len(rows), 'Pérdida de registros')
    counts = {k:sum(r['sector'] for r in items) for k,items in groups.items()}
    piers = [r['id'] for k in ('vias','lineas') for r in groups[k] if r['sector'] and r['tipo']=='pier']
    check([counts[k] for k in ('huellas','vias','puntos','areas')] == [23,13,9,4]
          and len(piers)==2 and aoi['muelle']['osm'] in piers, 'Conteos P01')

    coast = LineString(aoi['costa']['vertices_EN'])
    check(s.covers(coast) and abs(coast.length-400)<.001 and
          native['lago'].buffer(.001).covers(coast), 'Ribera P01')
    # Usar la línea completa DGA para no medir contra bordes artificiales del recorte.
    delta = np.array([coast.interpolate(i).distance(native['dga']) for i in range(401)])
    comparison = dict(metodo='OSM a DGA completa, mínima distancia cada metro',
                      n=len(delta), metros=[round(float(x),3) for x in
                      (delta.min(),np.median(delta),delta.max())], orden='min,mediana,max')
    water = dict(lago=groups['lago'], dga=groups['dga'], riberas=shores,
                 tramoP01=local(coast), seleccion='lago', comparacion=comparison)
    mesh = terrain(origin,limits)
    credits = {'OSM':'© OpenStreetMap contributors (ODbL 1.0)',
               'OVT':'Overture Maps Foundation y contribuyentes (ODbL 1.0)',
               'DGA':'DGA, Catastro de Lagos', 'MOP':'Dirección de Vialidad',
               'DEM':'Copernicus GLO-30 DSM, DLR / Airbus'}
    files, resources = {}, []
    for name,data,evidence in [
        ('agua',water,['OSM','DGA']), ('elevacion',mesh,['DEM']),
        ('huellas',groups['huellas'],['OVT','OSM']),
        ('trazados',{k:groups[k] for k in ('vias','lineas','mop')},['OSM','MOP']),
        ('areas',groups['areas'],['OSM']), ('puntos',groups['puntos'],['OSM'])]:
        url = name+'.json'
        files[url] = blob = encode(data)
        resources.append(dict(id=name,url=url,bytes=len(blob),sha256=digest(blob),
                              evidencia=evidence,ancla=[0,None,0]))
    manifest = dict(base,version=1,contrato=1,visual=aoi['visual'],jugable=aoi['jugable'],
                    ejes=['X=E-E0','Y=H-H0','Z=N-N0'],vector='XZ en metros, Y desconocida',
                    vertical='Datum pendiente',fuente='LR-01',inputs=inputs,capas=sources,
                    atribuciones=credits,recursos=resources,publicable=False,
                    sector=counts,visualTotal={k:len(t) for k,t in groups.items()},
                    muelles=piers,principalProvisional=aoi['muelle']['osm'])
    files['world-manifest.json'] = encode(manifest)
    return files


if __name__ == '__main__':
    files = build()
    OUT.mkdir(parents=True,exist_ok=True)
    for name, blob in files.items():
        (OUT/name).write_bytes(blob)
        print(name,len(blob),digest(blob)[:12])
    print(sum(map(len,files.values())),json.loads(files['agua.json'])['comparacion'])
