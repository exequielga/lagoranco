"""P08H. Registro local de Captura 173037. Ejecutar desde la raiz."""
import numpy as np
ctrl=np.array([[598.0766,432.793,280,-6],[585.2091,421.7609,213,53],[585.2191,366.0862,253,414],[596.5549,347.586,307,504],[673.76,394.33,769,209]])

def uv(x,z):return complex(x,z)
a,b=np.linalg.lstsq([[uv(x,z),1] for x,z,i,j in ctrl],[uv(i,-j) for x,z,i,j in ctrl],rcond=None)[0]
def px(x,z):
 t=uv(x,z)*a+b
 return round(t.real),round(-t.imag)
def world(i,j):
 t=(uv(i,-j)-b)/a
 return np.array([t.real,t.imag])

import numpy as np,json
from shapely.geometry import Polygon,Point,LineString,box
import shapely as sh
def read(n):return json.load(open('runtime/'+n+'.json',encoding='utf8'))

from shapely.ops import substring
def points(*pairs):
    return [world(*p).round(5).tolist() for p in pairs]
def path(*pairs):
    return LineString(points(*pairs))
def area(*pairs):
    return Polygon(points(*pairs))
def smooth(line):
    for _ in range(3):
        p=np.asarray(line.coords)
        line=LineString(np.vstack([p[0],np.stack([.75*p[:-1]+.25*p[1:],.25*p[:-1]+.75*p[1:]],1).reshape(-1,2),p[-1]]))
    return line

# Borde norte de la calzada. Empalmes a los ejes de P03.
edge=smooth(path((319,778),(369,715),(419,663),(457,595),(503,541),(629,436),(708,371),(799,310),(891,249),(913,209),(1010,168),(1150,109),(1230,78),(1310,39)))
# Acceso Muelle en P03 continúa Viña del Mar al oeste del registro aéreo.
vias=read('muelle-costanera/trazados')['vias']
axis=sh.line_merge(sh.union_all([sh.geometry.shape(r['geom']) for r in vias if r['id'] in ['1175111765','1175111766','125224314']]))
west=substring(axis,axis.project(Point(484.53,227.61)),axis.project(Point(590.90,297.33))).offset_curve(3.5)
edge=LineString([*west.coords,*edge.coords])
def station(i,j):return edge.project(Point(world(i,j)))
def stripe(segment,width):
    return segment.buffer(width,single_sided=True,join_style='mitre')
def segment(p,q):return substring(edge,station(*p),station(*q))
banks=[segment((413,669),(733,353)),segment((916,210),(1223,80))]
fairbank=substring(edge,22,42)
banks.append(fairbank)
parking=sh.union_all([stripe(l,5) for l in banks])
street=stripe(edge,-7)
paint=[]
for line in banks:
    n=round(line.length/2.55)
    for i in range(n+1):
        d=line.length*i/n
        u=np.array(line.interpolate(d).coords[0])
        v=np.array(line.interpolate(min(d+.3,line.length)).coords[0])-np.array(line.interpolate(max(d-.3,0)).coords[0])
        paint.append(LineString([u,u+np.array([-v[1],v[0]])*4.96/np.linalg.norm(v)]).buffer(.065,cap_style='flat'))
crossing=station(803,306)
for d in np.arange(-2.4,2.5,.8):
    paint.append(stripe(substring(edge,crossing+d,crossing+d+.39),-6.9))
curbs=[l.offset_curve(5) for l in banks]+[substring(edge,0,crossing-3).offset_curve(-7),substring(edge,crossing+3,edge.length).offset_curve(-7)]
walk=sh.union_all([stripe(edge,5.95),stripe(fairbank,7.1),
    path((640,226),(698,303)).buffer(1.8),
    path((779,254),(802,309)).buffer(2.2)])
green=sh.union_all([stripe(substring(edge,22,53),14),area((322,523),(636,232),(701,303),(451,552),(389,622)),
    area((676,99),(830,65),(961,35),(1130,9),(1215,28),(884,178),(820,122),(689,144)),
    area((385,621),(355,699),(228,688),(311,525))])
# Preserve the mapped paths where they traverse the lawn.
def footprint(m):
    return sh.union_all([Polygon(t) for t in np.array(m['vertices'])[np.array(m['indices']).reshape(-1,3)]])
paths=sh.union_all([footprint(read('p05')['meshes'][k]) for k in ('sendero','franja','alerta')])
green=green-paths-sh.union_all([footprint(read('playa')[k]) for k in ('rojizo','grada','inferior','verde')])
walk=walk.union(paths.intersection(area((608,202),(630,180),(742,302),(708,330))))
blue=stripe(substring(banks[0],0,2.55),5)
d=read('muelle-costanera/elevacion')
grid=[Polygon(t[:,[0,2]]) for t in np.array(d['positions']).reshape(-1,3)[np.array(d['indices']).reshape(-1,3)]]
def triangulate(poly):
    verts={}; idx=[]
    for face in grid:
        if not face.intersects(poly):continue
        for tri in sh.constrained_delaunay_triangles(face.intersection(poly)).geoms:
            ids=[verts.setdefault(tuple(round(v,5) for v in xy),len(verts)) for xy in sh.orient_polygons(tri).exterior.coords[:3]]
            if len(set(ids))==3:idx.extend(ids)
    return dict(vertices=list(verts),indices=idx)
layers={}
covered=Polygon()
for key,poly in [('pintura',sh.union_all(paint)),('solera',sh.union_all([c.buffer(.11) for c in curbs])),
                 ('azul',blue),('estacionamiento',parking),('calzada',street),('acera',walk),('parque',green)]:
    layers[key]=triangulate(poly-covered)
    covered=covered.union(poly)
# Interrupción y rebaje en el cruce registrado.
# Coordenadas curvilíneas para alinear las juntas con el eje de la calle.
for key in ['calzada','acera']:
    layer=layers[key]
    layer['uv']=[[round(edge.project(Point(p)),4),round(edge.distance(Point(p)),4)] for p in layer['vertices']]
out=dict(curbLines=[list(c.coords) for c in curbs],layers=layers,palmas=points((383,598),(441,515),(527,430),(608,354)),
    faroles=[*[list(west.offset_curve(5.5).interpolate(t).coords[0]) for t in [16,43]],*points((324,664),(431,436),(583,319),(847,145),(894,169))],
    copas=[*[list(west.offset_curve(8.1).interpolate(t).coords[0]) for t in [24,30,38,48]],*points((588,623),(648,569),(726,528),(798,495),(915,442),(1000,409),(700,305),(1000,25))])
out['copas']=out['copas'][4:]+out['copas'][:4]
with open('runtime/vialidad.json','w') as f:json.dump(out,f,separators=(',',':'))

