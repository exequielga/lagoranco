"""P08G. Recorte reproducible sobre P05. Contornos interiores estimados por 110359 y 110819."""
from pathlib import Path
import json
import numpy as np
import shapely as sh
from shapely.geometry import LineString, Polygon, box

root=Path(__file__).resolve().parents[1]/'runtime'
meshes=json.loads((root/'p05.json').read_bytes())['meshes']
patch=Polygon([(654,414),(664,410),(685,406),(706,419),(706,430),(684,425),(661,428)])
# Arco de retorno junto al extremo occidental del balneario.
center=np.array([676.,412.])
def arc(t):
    return center+np.array([6*np.cos(t),4*np.sin(t)])
path=LineString([[656,412], [662,414], [669,415],*[arc(t) for t in np.linspace(2.44,-1.07,54)],[679,407]])
red=path.buffer(1.23)
green=Polygon([(655,412),(662,411),(679,406),*[arc(t) for t in np.linspace(-1.07,2.44,54)],(662,416),(656,421)]).buffer(.85)
# Transición seca fuera de la línea OSM, sin extender la playa cartográfica.
margin=patch.difference(green).difference(red)
out={}
for name in ['suelo','playa']:
    original=meshes[name]
    vertices=np.array(original['vertices'])
    cells=[Polygon(t) for t in vertices[np.array(original['indices']).reshape(-1,3)]]
    layers={}
    def emit(key,geom):
        if geom.area<1e-8:return
        pts,idx=layers.setdefault(key,([],[]))
        for tri in sh.constrained_delaunay_triangles(geom).geoms:
            if tri.area<1e-8:continue
            coords=list(sh.orient_polygons(tri).exterior.coords)[:3]
            idx.append(len(pts));idx.extend([len(pts)+1,len(pts)+2])
            pts.extend(coords)
    for cell in cells:
        if not cell.intersects(box(650,405,894,480)):
            emit(name,cell)
            continue
        # Subdividir solo la franja ribereña, sin extrapolar el DSM.
        x,z,u,v=cell.bounds
        for i in range(int(x//4)*4,int(u)+1,4):
            for j in range(int(z//4)*4,int(v)+1,4):
                tile=cell.intersection(box(i,j,i+4,j+4))
                if tile.area<1e-8:continue
                if name=='suelo' and tile.intersects(patch):
                    part=tile.intersection(patch)
                    emit('rojizo',part.intersection(red))
                    emit('verde',part.difference(red).intersection(green))
                    emit('borde',part.intersection(margin))
                    emit(name,tile.difference(patch))
                else:emit(name,tile)
    total=0
    for key,(pts,idx) in layers.items():
        arr=np.array(pts).round(6)
        unique,rev=np.unique(arr,axis=0,return_inverse=True)
        out[key]=dict(vertices=unique.tolist(),indices=rev.flatten().tolist(),ancla=None)
        total+=sum(Polygon(t).area for t in arr.reshape(-1,3,2))
    assert abs(total-sum(c.area for c in cells))<.01
(root/'playa.json').write_text(json.dumps(out,separators=(',',':')))
