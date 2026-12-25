"""P08G. Recorte reproducible sobre P05. Contornos interiores estimados por 110359 y 110819."""
from pathlib import Path
import json
import numpy as np
import shapely as sh
from shapely.geometry import LineString, Polygon, box

root=Path(__file__).resolve().parents[1]/'runtime'
meshes=json.loads((root/'p05.json').read_bytes())['meshes']
# 215526: eje del borde superior, estimado entre el acceso y media playa.
controls=np.array([(657,416),(664,416.8),(673,416.2),(682,418.4),(690,418.7),
    (700,421.8),(707,424.8),(716,424.3),(728,424.6),(743,428.3),
    (755,428.1),(769,432.7),(779,432.5)])
tangents=np.gradient(controls[:,1],controls[:,0])
def center(x):
    i=np.searchsorted(controls[:,0],x,side='right')-1
    i=min(i,len(controls)-2)
    (l,a),(r,b)=controls[i:i+2]
    t=(x-l)/(r-l)
    return a+(b-a)*t*t*(3-2*t)+(r-l)*t*(1-t)*((1-t)*tangents[i]-t*tangents[i+1])
xs=np.arange(657,779.01,.5)
line=np.array([[x,center(x)] for x in xs])
def band(a,b):
    return Polygon(np.vstack([line+[0,a],line[::-1]+[0,b]]))
red=band(-2.24,0)
steps=band(0,.86)
low=band(.86,1.72)
green=band(-9,-2.24)
patch=band(-9,6)
margin=band(1.72,6)
(root/'gradas.json').write_text(json.dumps(line[:,1].round(6).tolist()))
out={}
layers={}
for name in ['suelo','playa']:
    original=meshes[name]
    vertices=np.array(original['vertices'])
    cells=[Polygon(t) for t in vertices[np.array(original['indices']).reshape(-1,3)]]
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
                if tile.intersects(patch):
                    part=tile.intersection(patch)
                    emit('rojizo',part.intersection(red))
                    emit('grada',part.intersection(steps))
                    emit('inferior',part.intersection(low))
                    emit('verde',part.intersection(green))
                    emit('borde',part.intersection(margin))
                    emit(name,tile.difference(patch))
                else:emit(name,tile)
    if name=='suelo':
        area=sum(c.area for c in cells)
        continue
    total=0
    for key,(pts,idx) in layers.items():
        arr=np.array(pts).round(6)
        unique,rev=np.unique(arr,axis=0,return_inverse=True)
        out[key]=dict(vertices=unique.tolist(),indices=rev.flatten().tolist(),ancla=None)
        total+=sum(Polygon(t).area for t in arr.reshape(-1,3,2))
    assert abs(total-area-sum(c.area for c in cells))<.01
(root/'playa.json').write_text(json.dumps(out,separators=(',',':')))
