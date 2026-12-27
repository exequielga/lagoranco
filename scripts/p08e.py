"""P08E. Modelos propios. Helpers geometricos adaptados de P08C."""
from pathlib import Path
import numpy as np
import struct,math,json
from shapely.geometry import box,Polygon
from shapely import union_all,orient_polygons
root=Path(__file__).resolve().parents[1]/"runtime"
def read(f):return json.loads((root/f).read_bytes())
def xyz(p):return np.array([p[0],p[2],p[1]])
def unit(v):return v/np.linalg.norm(v)
doc=dict(asset=dict(version="2.0",generator="LagoRanco3D P08E"),
         scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[])
binary=bytearray()
def view(raw):
    binary.extend(b'\0'*(-len(binary)%4))
    doc['bufferViews'].append(dict(buffer=0,byteLength=len(raw),byteOffset=len(binary)))
    binary.extend(raw)
    return len(doc['bufferViews'])-1

def accessor(values,kind):
    a=np.asarray(values,dtype='<u2' if kind=='SCALAR' else '<f4')
    item=dict(bufferView=view(a.tobytes()),componentType=5123 if kind=='SCALAR' else 5126,
              count=len(a),type=kind)
    if kind=='VEC3':
        item.update(min=a.min(0).tolist(),max=a.max(0).tolist())
    doc['accessors'].append(item)
    return len(doc['accessors'])-1


# Reutilizar las texturas propias integradas en el GLB aprobado sin modificarlo.
raw=(root/"mobiliario.glb").read_bytes()
size=struct.unpack_from("<I",raw,12)[0]
source=json.loads(raw[20:20+size])
for image in source["images"][3:9]:
    v=source["bufferViews"][image["bufferView"]]
    offset=28+size+v["byteOffset"]
    doc["images"].append(dict(name=image["name"],mimeType="image/png",bufferView=view(raw[offset:offset+v["byteLength"]])))
    doc["textures"].append(dict(source=len(doc["textures"])))
mats={}
def material(name,color,rough=.98,metal=0,tex=2):
    pbr=dict(baseColorFactor=[*color,1],metallicFactor=metal,roughnessFactor=rough)
    pbr['baseColorTexture']=dict(index=3*tex)
    pbr['metallicRoughnessTexture']=dict(index=3*tex+2)
    mats[name]=len(doc['materials'])
    doc['materials'].append(dict(name=name,pbrMetallicRoughness=pbr,doubleSided=True,
        normalTexture=dict(index=3*tex+1,scale=[.85,.67,.72,.45][tex])))

material("Liston",[.82,.54,.37],.91,tex=0)
material("Oxido",[.61,.127,.067],.85,.12,tex=0)
material("Acero",[.04,.046,.058],.79,.57,tex=1)
material("Mojado",[.026,.03,.038],.34,.68,tex=1)
material("Pernos",[.24,.21,.19],.61,.55,tex=1)
batches={k:[[],[],[],[]] for k in mats}
def face(mat,pts,normal,uv=None):
    verts,normals,coords,indices=batches[mat]
    poly=np.array([xyz(p) for p in pts])
    n=unit(np.cross(poly[1]-poly[0],poly[2]-poly[0]))
    reverse=np.dot(n,xyz(normal))<0
    if reverse:n=-n
    i=len(verts)
    verts.extend(poly)
    normals.extend([n]*len(pts))
    if uv is None:
        keep=np.argsort(abs(n))[:2]
        uv=poly[:,keep]/2.1
    coords.extend(uv)
    for j in range(1,len(pts)-1):
        indices.extend([i,i+j+1,i+j] if reverse else [i,i+j,i+j+1])

def beam(mat,a,b,width,depth=None):
    a,b=np.array(a),np.array(b)
    d=unit(b-a)
    u=unit(np.cross(d,[0,0,1] if abs(d[2])<.99 else [0,1,0]))
    v=np.cross(d,u)
    u*=width/2
    v*=(depth or width)/2
    corners=[u+v,-u+v,-u-v,u-v]
    # Bisel interior de 5 mm en el hormigón. Mantener extremos y sección exterior.
    if mat=='Oxido':
        corners=[]
        for i,j in ((1,1),(-1,1),(-1,-1),(1,-1)):
            pair=[i*(u-unit(u)*.005)+j*v,i*u+j*(v-unit(v)*.005)]
            corners.extend(pair if i!=j else pair[::-1])
    face(mat,[a+p for p in corners],-d)
    face(mat,[b+p for p in corners],d)
    for i,p in enumerate(corners):
        q=corners[(i+1)%len(corners)]
        face(mat,[a+p,a+q,b+q,b+p],p+q)

def pipe(mat,a,b,r,n=8):
    a,b=np.array(a),np.array(b)
    d=unit(b-a)
    u=unit(np.cross(d,[0,0,1] if abs(d[2])<.99 else [0,1,0]))
    v=np.cross(d,u)
    ring=[r*(math.cos(t)*u+math.sin(t)*v) for t in np.arange(n)*(2*math.pi/n)]
    for i,p in enumerate(ring):
        q=ring[(i+1)%n]
        face(mat,[a+p,b+p,b+q,a+q],p+q)
        # Interpolar normales radiales sin aumentar la teselación del tubo.
        batches[mat][1][-4:]=[unit(xyz(k)) for k in (p,p,q,q)]
    face(mat,[a+p for p in ring],-d)
    face(mat,[b+p for p in ring],d)


def finish(model):
    for mat,(p,n,uv,idx) in batches.items():
        if not p:continue
        assert len(p)<65536 and np.isfinite(p).all() and np.isfinite(n).all()
        x,y,z=np.array(p).T
        tint=np.clip(.92+.052*np.sin(33*z+4*y)+.028*np.cos(12*x)-.28*np.clip((-y-1)/.72,0,1),.48,1)
        attrs=dict(POSITION=accessor(p,'VEC3'),NORMAL=accessor(n,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2'),
                   COLOR_0=accessor(np.repeat(tint[:,None],3,axis=1),'VEC3'))
        name=model+'-'+mat
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=name,mesh=len(doc['meshes'])))
        doc['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=accessor(idx,'SCALAR'),material=mats[mat])]))
        batches[mat]=[[],[],[],[]]

# Marco métrico local. Solo se usa el tablero 184516326, no su acceso terrestre.
ident='184516326'
axis=next(i for i in read('muelle-costanera/trazados.json')['lineas'] if i['id']==ident)
tip,base=np.array(axis['geom']['coordinates'])
paving=read('p05.json')
part=paving['meshes'][ident]
anchor=np.array(part['ancla'])
forward=unit(tip-base)
right=np.array([forward[1],-forward[0]])
frame=np.stack([right,forward])
def world(x,z):return (anchor+np.array([x,z])@frame).tolist()
local=(np.array(part['vertices'])-anchor)@frame.T

# Misma interpolación que P04/P05, solo en la junta inclinada del acceso.
dem=read('muelle-costanera/elevacion.json')
grid=np.array(dem['positions']).reshape(*dem['shape'],3)
def surface(p):
    u=(p[0]-grid[0,0,0])/30
    v=(grid[0,0,2]-p[1])/30
    i,j=int(u),int(v)
    a,b,c,d=grid[j:j+2,i:i+2,1].flatten()-62.5
    u-=i;v-=j
    y=a*(1-u-v)+b*u+c*v if u+v<=1 else d*(u+v-1)+c*(1-u)+b*(1-v)
    dx,dz=p[0]-502.8175,p[1]-304.3189
    along=dx*.85005+dz*.5267
    inset=dx*.5267-dz*.85005
    return y+(level-y)*max(0,min(1,(along+9)/8,(112-along)/6,(17-inset)/9,(inset+15)/7))
level=read('muelle.json')['benchY']
# Cada tablón se corta por las caras de contacto existentes.
wood=paving['meshes']['madera']['vertices']
seam={tuple(q) for q in wood if tuple(q) in map(tuple,part['vertices'])}
assert len(seam)==3
# Prolongar la junta oblicua de P05 hasta ambos laterales paralelos.
length=16.2
half=2.12
joint=(np.array(sorted(seam))-anchor)@frame.T
joint=joint[joint[:,0].argsort()]
joint[[0,-1]]*=half/abs(joint[[0,-1],0:1])
local=np.array([*joint,[-half,1.1],[half,1.1],[-half,length],[half,length]])
ys=np.zeros(len(local))
tris=np.array([[0,1,3],[1,2,4],[1,4,3],[3,4,5],[4,6,5]])
outline=union_all([Polygon(local[t]) for t in tris])
def deck(x,z,dy=0):
    for t in tris:
        weights=np.linalg.solve(np.vstack([local[t].T,np.ones(3)]),[x,z,1])
        if min(weights)>-1e-5:return np.array([x,z,weights@ys[t]+dy])
    raise ValueError((x,z))
low=outline.bounds[1]
n=round((length-low)/.144)
step=(length-low)/n
for j in range(n):
    start=low+j*step
    slab=box(-half-.01,start+.002,half+.01,start+step-.002)
    for t in tris:
        poly=orient_polygons(Polygon(local[t]).intersection(slab))
        if poly.area<1e-8:continue
        ring=list(poly.exterior.coords)[:-1]
        top=[deck(x,z) for x,z in ring]
        face('Liston',top,[0,0,1],[((j%12+.06+.88*(z-start)/step)/12,x/3+.17*j) for x,z in ring])
    cut=orient_polygons(outline.intersection(slab).simplify(1e-8))
    ring=list(cut.exterior.coords)[:-1]
    face('Liston',[deck(x,z,-.07) for x,z in ring],[0,0,-1])
    for (x,z),(u,v) in zip(ring,ring[1:]+ring[:1]):
        face('Liston',[deck(x,z),deck(u,v),deck(u,v,-.07),deck(x,z,-.07)],[v-z,x-u,0])
finish('Tablero')
# 072320 y 072413. Dos niveles de cruces, largueros y travesaños.
rows=np.linspace(.52,length-.13,9)
bottom=-level-.12
mid=-level*.53
def cross(a,b):
    for lo,hi in [(bottom,mid),(mid,-.19)]:
        for left,rightpoint in [(a,b),(b,a)]:
            beam('Acero',(*left,lo),(*rightpoint,hi),.051,.057)
    beam('Acero',(*a,mid),(*b,mid),.075)
    beam('Mojado',(*a,bottom+.04),(*b,bottom+.04),.064)
for i,z in enumerate(rows):
    span=half-.16
    beam('Acero',(-span-.12,z,-.236),(span+.12,z,-.236),.128,.09)
    for side in [-1,0,1]:
        x=side*span
        beam('Acero',(x,z,-level+.32),(x,z,-.17),.127)
        beam('Mojado',(x,z,bottom-.2),(x,z,-level+.32),.127)
        beam('Acero',(x,z,-.29),(x,z,-.205),.194)
        if side:
            cross((0,z),(x,z))
            for h in [mid,-.22]:
                pipe('Pernos',(x,z,h),(x+side*.083,z,h),.026)
        if i:
            prev=side*span
            beam('Acero',(prev,rows[i-1],-.14),(x,z,-.14),.135,.14)
            if side:cross((prev,rows[i-1]),(x,z))
finish('Soporte')
# Los cierres laterales nacen en el corte OSM. Se deja abierto el acceso.
segments=[]
def guard(a,b):
    a,b=np.array(a),np.array(b)
    dist=np.linalg.norm(b-a)
    segments.append([world(*a),world(*b)])
    count=round(dist/.155)
    for i in range(count):
        x,z=a+(b-a)*i/count
        foot=deck(x,z)
        w=.084 if i%9==0 else .058
        beam('Oxido',foot,[x,z,1.012],w,.066)
        if i%9==0:pipe('Pernos',(x,z,1.061),(x,z,1.067),.014)
    for h,w,d in [(1.014,.125,.094),(.082,.072,.064)]:
        beam('Oxido',(*a,h),(*b,h),w,d)
e=length-.084
for side in [-1,1]:
    x=(half-.075)*side
    start=outline.intersection(box(x-.001,-1,x+.001,1)).bounds[1]+.065
    guard((x,start),(x,e))
    if side<0:
        # Encuentro con el último poste del paseo sin prolongar el eje.
        a,b=(np.array(paving['baranda'][-2:])-anchor)@frame.T
        link=a+(b-a)*(x-a[0])/(b[0]-a[0])
        segments.append([world(*link),world(x,start)])
        for h,w,d in [(1.014,.125,.094),(.082,.072,.064)]:
            beam('Oxido',(*link,h),(x,start,h),w,d)
        beam('Oxido',(*link,0),(*link,1.014),.075)

guard((half-.075,e),(-half+.075,e))
beam('Oxido',(-half+.075,e,0),(-half+.075,e,1.012),.084)
finish('Defensa')
binary.extend(bytes(-len(binary)%4))
doc['buffers']=[dict(byteLength=len(binary))]
meta=json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
meta+=b' '*(-len(meta)%4)
glb=struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta+struct.pack('<I4s',len(binary),b'BIN\0')+binary
(root/'muelle2.glb').write_bytes(glb)
spec=dict(id=ident,anchor=anchor.tolist(),yaw=math.atan2(*forward),level=level,segments=segments,
          length=length,width=half*2,deck=[[ *world(*p),float(y+level)] for p,y in zip(local,ys)],
          indices=tris.flatten().tolist(),source='OSM P03 / contacto P05. Secciones y alturas visuales estimadas.')
(root/'muelle2.json').write_text(json.dumps(spec,indent=1),encoding='utf8')
print(len(glb),np.linalg.norm(tip-base),length,level,n)
# Corrección visual 110646/110548 sobre caras derivadas. P03 y P05 inmutables.
import shapely as sh
from shapely.geometry import LineString
soil=read('playa.json')['suelo']
coast=read('muelle-costanera/agua.json')['riberas']['lago']['coordinates']
line=LineString((np.array(coast[4:9])-anchor)@frame.T)
mouthZ=float(local[2,1])
wallZ=5.8
start=7.
end=67.
def nearWater(x):
    return line.intersection(LineString([(x,-1),(x,31)])).y
# Ancho del tramo P08A.2 sin los bolsillos de las bancas.
width=4.35*1.5
flat=read('muelle.json')['benchY']
def curve(r):
    phase=2*math.pi*(r-start)/(end-start)
    q=math.sin(phase)
    d=wallZ+1.35*q**3
    slope=1.35*3*q*q*math.cos(phase)*2*math.pi/(end-start)
    return np.array([r,d]),unit(np.array([-slope,1.]))
def parallel(r,offset):
    p,n=curve(r)
    return p-offset*n
stations=np.arange(7,68)
def strip(a,b):
    return Polygon([parallel(r,a) for r in stations]+[parallel(r,b) for r in stations[::-1]])
wall=[parallel(r,0) for r in stations]
top=strip(0,width)

verge=box(10.2,-8.2,29,-7)
garden=Polygon([*map(tuple,[parallel(r,width) for r in stations]),(end,-7),(start,-7)])
sand=Polygon([*wall,(end,31),(start,31)])
# Los dos encuentros ajustan el desnivel fuera de los 60 m de paseo.
entry=Polygon([(half,-7),(start,-7),(start,mouthZ),(half,mouthZ)])
exitPad=box(end,-7,70,wallZ)
def grade(x,z):
    y=surface(world(x,z))
    blend=min(1.,max(0.,(70-x)/3),max(0.,(z+7)/4))
    return float(y+(flat-y)*blend)
result={k:dict(vertices=[],indices=[]) for k in ['paseo','cala','resto','cesped','guia','acceso']}
skip={}
def emit(poly,k,original=False):
    if poly.area<1e-9:return
    out=result[k]
    for tri in sh.constrained_delaunay_triangles(poly).geoms:
        if tri.area<1e-8:continue
        for x,z in list(orient_polygons(tri).exterior.coords)[:3]:
            y=surface(world(x,z)) if original else grade(x,z)
            if k=='cala':
                d=line.distance(sh.Point(x,z))
                y=surface(world(x,z))
                f=np.clip((end-x)/5,0,1)
                y=float(y*(1-f)+min(y,.045+.082*d)*f)
            out['indices'].append(len(out['vertices']))
            out['vertices'].append([round(q,6) for q in [*world(x,z),y]])
def gridcut(poly,kind):
    if poly.area<1e-9:return
    a,b,c,d=poly.bounds
    for x in range(math.floor(a),math.ceil(c)):
        for z in range(math.floor(b),math.ceil(d)):
            emit(poly.intersection(box(x,z,x+1,z+1)),kind)
# Retirar solo caras del corredor. Las partes exteriores mantienen su material y DSM.
region=sh.union_all([box(half,-7,end,31),exitPad,verge])
for key,kind in [('suelo','resto'),('sendero','acceso'),('franja','guia'),('parque','cesped')]:
    part=soil if key=='suelo' else paving['meshes'][key]
    skip[key]=[]
    coords=(np.array(part['vertices'])-anchor)@frame.T
    for j,t in enumerate(np.array(part['indices']).reshape(-1,3)):
        tri=Polygon(coords[t])
        if not tri.intersects(region):continue
        skip[key].append(j)
        emit(tri.difference(region),kind,True)
        if key=='suelo':gridcut(tri.intersection(sand),'cala')
# Guiar el giro por dentro del retranqueo del muro.
turn=[(half,-2.3),(4,-2.3),(5.5,-1.95),(6.6,-1.22),(7.35,-.38),
      (7.92,.67),(8.4,1.47),(9,2.12),(9.8,2.47)]
guide=LineString([*turn,*[parallel(r,width/2) for r in stations[4:]]]).buffer(.18,cap_style='flat')
guide=guide.union(union_all([LineString([parallel(r,.55),parallel(r,width-.42)]).buffer(.08,cap_style='flat') for r in [13,21,30,37,44,50,56,63]]))
emit(top.difference(guide),'paseo')
emit(guide.intersection(top),'guia')
gridcut(garden,'cesped')
gridcut(verge,'cesped')
gridcut(entry.difference(guide),'acceso')
gridcut(entry.intersection(guide),'guia')
gridcut(exitPad,'acceso')
benches=[]
for r in [30,44,56]:
    pos=parallel(r,width-.68)
    normal=curve(r)[1]@frame
    benches.append(dict(xz=world(*pos),rumbo_deg=math.degrees(math.atan2(*normal))%360))
for out in result.values():
    pts,indices=np.unique(out['vertices'],axis=0,return_inverse=True)
    out.update(vertices=pts.tolist(),indices=indices.flatten().tolist())
# Perímetro elevado con retranqueo rectangular junto al arranque.
edge=[(half,mouthZ),(7,mouthZ),(7,1.25),(7,3.25),(7,4.85)]+wall
result.update(benches=benches,flat=flat,skip=skip,edge=[[*world(x,z),grade(x,z)] for x,z in edge],
    link=world(*link),shore=[world(half,mouthZ),world(7,mouthZ),world(7,nearWater(7))])
(root/'ensenada.json').write_text(json.dumps(result,separators=(',',':')),encoding='utf8')
