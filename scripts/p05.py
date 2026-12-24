"""P05: superficies provisionales. Ejecutar con el entorno local de P03."""
import hashlib
import json
from pathlib import Path

import numpy as np
import shapely as sh
from shapely.geometry import shape, Polygon, box

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'runtime/muelle-costanera'
MANIFEST = json.loads((BASE / 'world-manifest.json').read_bytes())
# Parámetros de visualización en metros, sin valor de levantamiento.
WIDTH = {'hormigon': 6, 'sendero': 3, 'madera': 3}


def load(key):
    entry = next(r for r in MANIFEST['recursos'] if r['id'] == key)
    raw = (BASE / entry['url']).read_bytes()
    if hashlib.sha256(raw).hexdigest() != entry['sha256']:
        raise ValueError(key)
    return json.loads(raw)


def generate():
    roads, areas, water, dem = map(load, ['trazados', 'areas', 'agua', 'elevacion'])
    lake = shape(water['lago'][0]['geom'])
    coast = shape(water['riberas']['lago'])
    bounds = box(*MANIFEST['visual']['xz'])
    xyz = np.array(dem['positions']).reshape(-1, 3)
    triangles = [Polygon(xyz[ids][:, [0, 2]]) for ids in np.array(dem['indices']).reshape(-1,3)]
    land = bounds.difference(lake).intersection(sh.union_all(triangles))
    paths = roads['vias'] + roads['lineas']
    groups = {
        'hormigon': [f for f in paths if f['nombre'] == 'Acceso Muelle'],
        'sendero': [f for f in paths if f['tipo'] == 'pedestrian'],
        'madera': [f for f in paths if f['id'] in MANIFEST['muelles']],
        'parque': [f for f in areas if f['tipo'] == 'park'],
        'playa': [f for f in areas if f['tipo'] == 'beach']
    }
    if [len(g) for g in groups.values()] != [5,3,2,2,1]:
        raise ValueError('Revisar cambios de inventario')
    meshes = {}
    def emit(name, region, cells, anchor=None):
        # Los vértices XZ de cada cara quedan encerrados en una cara del DSM.
        # En el agua solo se prolonga la cota del cruce del eje con la costa.
        vertices, indices, lookup = [], [], {}
        total = 0
        for cell in cells:
            if not cell.intersects(region):
                continue
            cut = cell.intersection(region)
            for tri in sh.constrained_delaunay_triangles(cut).geoms:
                total += tri.area
                if tri.area < 1e-9:
                    continue
                ring = sh.orient_polygons(tri, exterior_cw=False).exterior
                face=[(round(x,6),round(z,6)) for x,z in list(ring.coords)[:3]]
                if len(set(face))<3:
                    total-=tri.area
                    continue
                for point in face:
                    if point not in lookup:
                        lookup[point] = len(vertices)
                        vertices.append(point)
                    indices.append(lookup[point])
        if abs(total-region.area) > .001:
            raise ValueError(f'Área no cubierta en {name}: {total-region.area}')
        meshes[name] = dict(vertices=vertices,indices=indices,ancla=anchor)

    from p08a1 import promenade
    furniture=json.loads((ROOT/'runtime/mobiliario.json').read_bytes())
    outer,green,tiles,pads,rail,guide=promenade(coast,paths,furniture,WIDTH['sendero'])
    occupied = Polygon()
    routes = Polygon()
    for key, features in groups.items():
        geom = sh.union_all([shape(f['geom']) for f in features])
        if key in WIDTH:
            geom = geom.buffer(WIDTH[key]/2, quad_segs=4, cap_style='flat')
        if key=='sendero':
            # Redondear los encuentros sin desplazar los ejes peatonales.
            pier=shape(next(f for f in paths if f['id']=='184516326')['geom'])
            geom=geom.union(outer).union(pier.buffer(WIDTH['madera']/2,cap_style='flat').intersection(land))
            smooth=geom.buffer(1.45,quad_segs=12).buffer(-1.45,quad_segs=12)
            geom=geom.union(smooth.intersection(green.buffer(3))).simplify(.00001)
            # Conservar la junta de madera entre el agua y el pavimento.
            joint=pier.buffer(WIDTH['madera']/2,cap_style='flat').intersection(lake.buffer(.55))
            geom=geom.difference(joint)
            # Solo franja de borde y conexiones en el sector documentado.
            warning=pads.intersection(geom).intersection(land).difference(occupied)
            emit('alerta',warning,triangles)
            occupied=occupied.union(warning)
            routes=routes.union(warning)
            ribbon=tiles.intersection(geom).intersection(land).difference(occupied)
            emit('franja',ribbon,triangles)
            occupied=occupied.union(ribbon)
            routes=routes.union(ribbon)
        if key=='parque':
            geom=geom.union(green)
            lip=occupied.buffer(.095,quad_segs=8).difference(occupied).intersection(green).intersection(land)
            emit('solera',lip,triangles)
            occupied=occupied.union(lip)
        region = geom.intersection(land).difference(occupied)
        if key in WIDTH:
            routes = routes.union(region)
        emit(key,region,triangles)
        occupied = occupied.union(region)
    # Una sola cara de contacto por región. Fondo y revestimientos no se solapan.
    emit('suelo',land.difference(occupied),triangles)
    for item in groups['madera']:
        axis = shape(item['geom'])
        anchor = axis.intersection(coast)
        if anchor.geom_type != 'Point':
            raise ValueError('Cruce de plataforma ambiguo')
        deck = axis.buffer(WIDTH['madera']/2,cap_style='flat',quad_segs=4).intersection(lake)
        # Conservar los nodos de intersección con la cuadrícula en la junta.
        deck = sh.union_all([deck.intersection(t) for t in triangles if t.intersects(deck)])
        emit(item['id'],deck,[bounds],list(anchor.coords[0]))
        routes = routes.union(deck)
    if routes.buffer(.0001).geom_type != 'Polygon':
        raise ValueError('Red desconectada')
    for key in WIDTH:
        for item in groups[key]:
            if not routes.buffer(.0001).covers(shape(item['geom'])):
                raise ValueError(item['id'])
    overlap = routes.intersection(sh.union_all([shape(f['geom']) for f in load('huellas')]))
    if overlap.area > .001:
        raise ValueError('Interferencia con huellas')
    return dict(provisional=True, baranda=list(rail.coords), paseo=list(guide.coords), anchos=WIDTH, fuentes={k:[f['id'] for f in v]
                for k,v in groups.items()}, meshes=meshes)


if __name__ == '__main__':
    result = generate()
    output = ROOT / 'runtime/p05.json'
    output.write_text(json.dumps(result, separators=(',',':'),sort_keys=True),encoding='utf8')
    print({k:len(v['indices'])//3 for k,v in result['meshes'].items()})
