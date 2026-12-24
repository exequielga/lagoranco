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
    return a*(1-u-v)+b*u+c*v if u+v<=1 else d*(u+v-1)+c*(1-u)+b*(1-v)
level=surface(anchor)
assert 1<level<3
# Cada tablón se corta por las caras de contacto existentes.
wood=paving['meshes']['madera']['vertices']
seam={tuple(q) for q in wood if tuple(q) in map(tuple,part['vertices'])}
assert len(seam)==3
ys=np.array([surface(p)-level if tuple(p) in seam else 0. for p in part['vertices']])
tris=np.array(part['indices']).reshape(-1,3)
# P08E.1. Mantener los tres contactos originales y ensanchar pasado el umbral.
length=16.2
half=2.12
mouth=1.5
join=sorted(i for i,p in enumerate(part['vertices']) if tuple(p) in seam)
join.sort(key=lambda i:local[i,0])
local=np.array([*local[join],[-mouth,1.1],[mouth,1.1],
                [-half,2.4],[half,2.4],[-half,length],[half,length]])
ys=np.array([*ys[join],0,0,0,0,0,0])
tris=np.array([[0,1,3],[1,2,4],[1,4,3],[3,4,5],[4,6,5],[5,6,7],[6,8,7]])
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
    cut=orient_polygons(outline.intersection(slab))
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
    span=1.32 if i==0 else half-.16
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
            prev=side*(1.32 if i==1 else span)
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
    x=(mouth-.075)*side
    start=outline.intersection(box(x-.001,-1,x+.001,1)).bounds[1]+.065
    guard((x,start),(x,1.1))
    guard((x,1.1),(side*(half-.075),2.4))
    guard((side*(half-.075),2.4),(side*(half-.075),e))
    if side<0:
        # Encuentro con el último poste del paseo sin prolongar el eje.
        link=(np.array(paving['baranda'][-1])-anchor)@frame.T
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
def rise(x,z):
    return min(1,max(0,(x-2)/5),max(0,(end-x)/5))*min(1,max(0,(z-1.25)/3.6))
def grade(x,z):
    y=surface(world(x,z))
    target=1.85+1.22*min(1,max(0,(x-start)/18))
    return float(y+max(0,target-y)*rise(x,z))
walk=box(1.5,mouthZ,start,31)
sand=box(start,wallZ,end,31)
top=box(2,1.25,end,wallZ).difference(walk)
result={k:dict(vertices=[],indices=[]) for k in ['paseo','cala','resto']}
skip=[]
def emit(poly,k):
    if poly.area<1e-9:return
    out=result[k]
    for tri in sh.constrained_delaunay_triangles(poly).geoms:
        if tri.area<1e-8:continue
        for x,z in list(orient_polygons(tri).exterior.coords)[:3]:
            y=grade(x,z)
            if k=='cala':
                d=line.distance(sh.Point(x,z))
                y=surface(world(x,z))
                f=np.clip((end-x)/5,0,1)
                y=float(y*(1-f)+min(y,.045+.082*d)*f)
            out['indices'].append(len(out['vertices']))
            out['vertices'].append([round(q,6) for q in [*world(x,z),y]])
region=sh.union_all([walk,top,sand])
for j,t in enumerate(np.array(soil['indices']).reshape(-1,3)):
    tri=Polygon((np.array(soil['vertices'])[t]-anchor)@frame.T)
    if not tri.intersects(region):continue
    skip.append(j)
    emit(tri.difference(region),'resto')
    for part,k in [(top,'paseo'),(sand,'cala')]:
        clipped=tri.intersection(part)
        if clipped.area<1e-9:continue
        a,b,c,d=clipped.bounds
        for x in range(int(a),int(c)+1):
            for z in range(int(b),int(d)+1,2):
                emit(clipped.intersection(box(x,z,x+1,z+2)),k)
for out in result.values():
    pts,indices=np.unique(out['vertices'],axis=0,return_inverse=True)
    out.update(vertices=pts.tolist(),indices=indices.flatten().tolist())
# Perímetro elevado con retranqueo rectangular junto al arranque.
edge=[(1.5,mouthZ),(7,mouthZ),(7,1.25),(7,3.25),(7,4.85)]+[(x,wallZ) for x in range(7,68)]
result.update(skip=skip,edge=[[*world(x,z),grade(x,z)] for x,z in edge],
    shore=[world(1.5,mouthZ),world(7,mouthZ),world(7,nearWater(7))])
(root/'ensenada.json').write_text(json.dumps(result,separators=(',',':')),encoding='utf8')
