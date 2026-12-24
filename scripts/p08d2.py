"""P08D.2C. Modelos propios. Helpers geometricos adaptados de P07.1."""
from pathlib import Path
import numpy as np
import struct,math,json,zlib
from shapely.geometry import Point,Polygon
from shapely import union_all
root=Path(__file__).resolve().parents[1]/"runtime"
def read(f):return json.loads((root/f).read_bytes())
def xyz(p):return np.array([p[0],p[2],p[1]])
def unit(v):return v/np.linalg.norm(v)
doc=dict(asset=dict(version="2.0",generator="LagoRanco3D P08D.2C"),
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
for image in source["images"]:
    v=source["bufferViews"][image["bufferView"]]
    offset=28+size+v["byteOffset"]
    doc["images"].append(dict(name=image["name"],mimeType="image/png",bufferView=view(raw[offset:offset+v["byteLength"]])))
    doc["textures"].append(dict(source=len(doc["textures"])))
mats={}
def material(name,color,rough=.98,metal=0,tex=2):
    assert 0<=tex*3+2<len(doc['textures'])
    pbr=dict(baseColorFactor=[*color,1],metallicFactor=metal,roughnessFactor=rough)
    pbr['baseColorTexture']=dict(index=3*tex)
    pbr['metallicRoughnessTexture']=dict(index=3*tex+2)
    mats[name]=len(doc['materials'])
    doc['materials'].append(dict(name=name,pbrMetallicRoughness=pbr,doubleSided=True,
        normalTexture=dict(index=3*tex+1,scale=[.85,.67,.72,.45][tex])))

material("Liston",[.86,.255,.125],tex=1)
material("Vino",[.46,.094,.054],tex=1)
material("Crema",[.86,.74,.43],tex=2)
material("Zocalo",[.46,.43,.37],tex=0)
material("Pizarra",[.094,.09,.085],.89,tex=0)
material("Acero",[.5,.53,.55],.58,.46)
material("Hierro",[.024,.115,.091],.74,.34)
material("Lona",[.97,.975,1],.86)
doc['materials'][-1]['emissiveFactor']=[.21,.22,.23]
material("Grava",[.64,.6,.54],tex=0)
# Grava procedural, sin copiar la fotografía.
def map_rgb(array):
    def chunk(k,data):
        return struct.pack(">I",len(data))+k+data+struct.pack(">I",zlib.crc32(k+data))
    raw=b"".join(bytes(1)+r.tobytes() for r in array)
    header=struct.pack(">IIBBBBB",256,256,8,2,0,0,0)
    png=bytes.fromhex("89504e470d0a1a0a")+chunk(b"IHDR",header)+chunk(b"IDAT",zlib.compress(raw))+chunk(b"IEND",b"")
    doc["images"].append(dict(bufferView=view(png),mimeType="image/png"))
    doc["textures"].append(dict(source=len(doc["images"])-1))
    return dict(index=len(doc["textures"])-1)
rock=np.random.default_rng(762).normal(0,1,(256,256))
rock=rock+.4*sum(np.roll(rock,k,a) for k in [-1,1] for a in [0,1])
gravel=doc['materials'][-1]
gravel['pbrMetallicRoughness']['baseColorTexture']=map_rgb(np.clip(rock[:,:,None]*41+[164,159,151],22,247).astype('uint8'))
gravel['normalTexture']=map_rgb(np.clip(np.stack([128+38*d for d in np.gradient(rock)]+[np.full_like(rock,238)],axis=2),0,255).astype('uint8'))
material("Senda",[.86,.73,.57],tex=0)
material("Hoja",[.085,.245,.045])
material("Brote",[.21,.37,.049])
material("Letras",[1,.89,.58])
doc['materials'][-1]['emissiveFactor']=[.35,.31,.19]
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
    if mat=='Liston' and width>.05 and (depth or width)>.05:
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
        p=np.array(p)
        x,y,z=p.T
        tint=np.clip(.87+.05*np.sin(5*x+3*z+y)+.045*y,.63,1)
        # Ajuste local sobre el DSM conservado, sin escalar la estructura superior.
        y+=terrain(x,z)-level
        attrs=dict(POSITION=accessor(p,'VEC3'),NORMAL=accessor(n,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2'),
                   COLOR_0=accessor(np.repeat(tint[:,None],3,axis=1),'VEC3'))
        name=model+'-'+mat
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=name,mesh=len(doc['meshes'])))
        doc['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=accessor(idx,'SCALAR'),material=mats[mat])]))
        batches[mat]=[[],[],[],[]]

import shapely as sh
from shapely.geometry import shape,box
from pyproj import Transformer
base='muelle-costanera/'
manifest=read(base+'world-manifest.json')
en=np.array([713990.327,5533494.957])
p=Point(np.array(Transformer.from_crs(4326,32718,always_xy=True).transform(-72.4757427,-40.3192017))-en)
record,=[a for a in read(base+'huellas.json') if shape(a['geom']).contains(p)]
g=shape(record['geom'])
assert g.within(box(*manifest['jugable']['xz']))
origin=np.array(g.centroid.coords[0])
ring=np.array(g.exterior.coords[:-1])
east=unit(ring[3]-ring[2])
frame=np.array([east,[-east[1],east[0]]])

def world(q):return np.array(q)@frame+origin
dem=read(base+'elevacion.json')
grid=np.array(dem['positions']).reshape(*dem['shape'],3)
def terrain(x,z):
    X=origin[0]+x*east[0]-z*east[1]
    Z=origin[1]+x*east[1]+z*east[0]
    u=(X-grid[0,0,0])/30;v=(grid[0,0,2]-Z)/30
    i=np.floor(u).astype(int);j=np.floor(v).astype(int)
    f=u-i;t=v-j
    h=lambda a,b:grid[j+a,i+b,1]-62.5
    return np.where(f+t<=1,h(0,0)*(1-f-t)+h(0,1)*f+h(1,0)*t,
                    h(1,1)*(f+t-1)+h(1,0)*(1-f)+h(0,1)*(1-t))
level=terrain(0.,0.).item()
# Radio equivalente por superficie, no medido. Dos accesos opuestos.
radius=math.sqrt(g.area/math.pi)
court=radius-2.9
opening=math.asin(1.87/radius)
angles=[]
gates=[]
for start,count in [(0,9),(math.pi,10)]:
    gates.append(len(angles))
    angles.append(start-opening)
    angles.extend(np.linspace(start+opening,start+math.pi-opening,count,endpoint=False))
directions=np.array([[math.sin(t),-math.cos(t)] for t in angles])
outer=directions*radius
inner=directions*court
inside=Polygon(inner)
walk=inside.difference(inside.buffer(-1.13)).union(box(-.64,-radius,.64,radius))
segments=[]
def block(a,b,r,h):
    segments.append([list(a),list(b),r,h])
def edge(a,b,y,w,d,m='Vino'):
    beam(m,(*a,y),(*b,y),w,d)
def pole(p,y,h,w,mat='Liston'):
    beam(mat,(*p,y),(*p,h),w)
def wall(a,b,interior):
    v=unit(b-a);length=np.linalg.norm(b-a)
    edge(a,b,.145,.15,.31,'Zocalo')
    edge(a,b,1.32,.1,2.08,'Crema')
    edge(a,b,2.39,.17,.23,'Vino')
    for u in [0,.14,.86]:
        pole(a+(b-a)*u,.245,2.4,.117)
    for h in ([.37,.58,.79,1,2.19] if interior else [.38,.71,1.04,1.37,1.7,2.03,2.3]):
        edge(a,b,h,.137,.083,'Liston')
    if interior:
        # Hojas de madera y mostrador recogido.
        edge(a+.15*(b-a),a+.85*(b-a),1.63,.128,1.08,'Vino')
        for k in range(1,6):
            pole(a+(.15+.115*k)*(b-a),1.08,2.14,.078)
        edge(a+.15*(b-a),a+.85*(b-a),1.08,.25,.065)
    else:
        for t in [.07,.93]:pole(a+(b-a)*t,.29,2.3,min(.14*length,.28))
    block(a,b,.09,2.6)
def quad(a,b,c,d,h,k,m):
    face(m,[(*a,h),(*b,h),(*c,k),(*d,k)],[0,0,1])
def roof(a,b,c,d):
    mid1=(a+c)/2;mid2=(b+d)/2
    quad(a,b,mid2,mid1,2.55,3.04,'Pizarra')
    quad(mid1,mid2,d,c,3.04,2.59,'Pizarra')
    edge(a,b,2.52,.203,.17,'Liston')
    edge(c,d,2.57,.225,.21)
    edge(mid1,mid2,3.04,.09,.085,'Pizarra')
    for j in range(1,5):
        t=j/5
        edge(a+(mid1-a)*t,b+(mid2-b)*t,2.55+.49*t,.036,.025,'Pizarra')
    for p,q in [(a,mid1),(c,mid1)]:
        beam('Vino',(*p,2.48),(*q,2.965),.113,.13)
def gate(a,b,c,d):
    # Acceso entre hojas abiertas, sin bloquear la franja peatonal central.
    for p,q in [(a,c),(b,d)]:
        pole(p,0,2.64,.2);pole(q,0,2.61,.18)
        wall(p,q,False)
        near=p+unit(b-a)*(.19 if np.allclose(p,a) else -.19)
        far=near+unit(q-p)*1.63
        for t in [.22,.72,1.22,1.72]:edge(near,far,t,.076,.148,'Liston')
        beam('Liston',(*near,.19),(*far,1.73),.09,.135)
        pole(far,.12,1.8,.112)
        block(near,far,.065,1.8)
    edge(a,b,2.31,.18,.24)
    walk_gate=Polygon([a,b,d,c])
    return walk_gate
stalls=[]
for i in range(len(outer)):
    j=(i+1)%len(outer)
    a,b,c,d=outer[i],outer[j],inner[i],inner[j]
    roof(a,b,c,d)
    if i in gates:
        walk=walk.union(gate(a,b,c,d))
    else:
        wall(a,b,False)
        wall(c,d,True)
        stalls.append(Polygon([a,b,d,c]))
finish('Anillo')
assert len(stalls)==19
assert abs(union_all(stalls+[inside,walk.intersection(Polygon(outer))]).area-Polygon(outer).area)<.001
assert Polygon([world(q) for q in outer]).within(box(*manifest['jugable']['xz']))
# Malla de pavimento subdividida en los planos del DSM para mantener el contacto.
footprint=Polygon(outer)
for ids in np.array(dem['indices']).reshape(-1,3):
    cell=Polygon((grid.reshape(-1,3)[ids][:,[0,2]]-origin)@frame.T)
    if not cell.intersects(footprint):continue
    for name,region in [('Senda',footprint.intersection(walk)),('Grava',footprint.difference(walk))]:
        for tri in sh.constrained_delaunay_triangles(region.intersection(cell)).geoms:
            if tri.area<1e-8:continue
            q=list(tri.exterior.coords)[:3]
            face(name,[(x,z,.045) for x,z in q],[0,0,1],[(x/.95,z/.95) for x,z in q])
finish('Patio')
# Dos paños de borde curvo, con unión común sobre el eje de paso.
for side in [-1,1]:
    x=side*3.875
    for z in [-2.92,2.92]:
        pipe('Acero',(x,z,0),(x,z,4.02),.127,16)
        pipe('Acero',(x,z,0),(x,z,.19),.228,16)
        block([x,z],[x,z],.16,4.03)
    pipe('Acero',(x,-2.92,4),(x,2.92,4),.085)
    pipe('Acero',(x,0,4),(x,0,6.55),.085)
    def sail(u,v):
        # Proyectar el dominio cuadrado al disco con valles entre anclajes.
        a=(1+u)/2
        X=side*7.75*a*math.sqrt(1-.5*v*v)
        Z=7.75*v*math.sqrt(1-.5*a*a)
        r=math.sqrt(u*u+v*v-u*u*v*v)
        return (X,Z,4.24+2.31*(1-r)**2+.56*(u*v)**2)
    for u,v in [(-1,-1),(-1,1),(1,-1),(1,1),(1,0)]:
        target=sail(u,v)
        socket=(*target[:2],target[2]-.11)
        pipe('Acero',(x,0,3.56),socket,.065)
        pipe('Acero',socket,target,.044)
        pipe('Acero',(x,(1 if v>=0 else -1)*2.92,3.21),socket,.047)
        for j in range(12):
            pipe('Acero',sail(u*j/12,v*j/12),sail(u*(j+1)/12,v*(j+1)/12),.014,5)
    for i in range(-12,12):
        for j in range(-12,12):
            pts=[sail((i+a)/12,(j+b)/12) for a,b in [(0,0),(1,0),(1,1),(0,1)]]
            face('Lona',pts,[0,0,1])
for z in [-2.92,2.92]:
    pipe('Acero',(-3.875,z,4),(3.875,z,4),.078)
finish('Tensada')
# Bancas con pletinas curvas y listones.
for side in [-1,1]:
    x=side*3.24
    for dz in [-.62,.62]:
        for u in [-.19,.19]:
            pipe('Hierro',(x+u,dz,.035),(x+u*.78,dz,.495),.038)
        beam('Hierro',(x-.21,dz,.442),(x+.21,dz,.442),.065)
        beam('Hierro',(x+side*.18,dz,.41),(x+side*.31,dz,.94),.055)
        for j in range(10):
            def arc(i):
                t=i*math.pi/10
                return (x+side*.226*math.cos(t),dz,.475+.223*math.sin(t))
            pipe('Hierro',arc(j),arc(j+1),.021,6)
    for u in np.linspace(-.195,.195,5):
        edge([x+u,-.795],[x+u,.795],.49,.089,.048,'Liston')
    for j in range(4):
        a=x+side*(.185+.026*j)
        edge([a,-.795],[a,.795],.59+j*.104,.04,.093,'Liston')
    block([x,-.79],[x,.79],.29,.96)
# Dos arbolitos junto al camino, modelados según 073929.
rng=np.random.default_rng(742)
for x,z in [(-1.13,2.28),(1.29,2.61)]:
    block([x,z],[x,z],.1,1.86)
    pipe('Vino',(x,z,0),(x,z,1.5),.064)
    for j in range(13):
        a=j*2.4;d=np.array([math.cos(a),math.sin(a),0.])
        q=np.array([x,z,1.48+rng.uniform(-.18,.37)])+d*rng.uniform(.12,.38)
        pipe('Vino',(x,z,.75+j*.031),q,.02,5)
        for k in range(44):
            c=q+rng.normal(size=3)*.121
            w=unit(rng.normal(size=3))*.083
            v=unit(np.cross(w,rng.normal(size=3)))*.044
            face('Hoja' if rng.random()<.69 else 'Brote',[c-w,c-v,c+w,c+v],[0,0,1])
finish('Bancas')
# Letras vectoriales propias. Sin logos, teléfonos o marcas de las fotos.
font={'A':'00 15 26 35 40/13 33','C':'46 16 05 01 10 40','D':'00 06 36 45 41 30 00',
'E':'46 06 00 40/03 33','F':'46 06 00/03 33','G':'45 36 16 05 01 10 40 43 23',
'I':'06 46/26 20/00 40','L':'06 00 40','N':'00 06 40 46','O':'10 01 05 16 36 45 41 30 10',
'R':'00 06 36 45 44 33 03/23 40','S':'46 16 05 04 13 33 42 41 30 00','T':'06 46/26 20'}
signZ=outer[0,1]-.14
edge([-1.48,signZ],[1.48,signZ],2.63,.125,.729,'Vino')
for text,h in [('FERIA ARTESANAL',2.665),('DE LAGO RANCO',2.357)]:
    for j,ch in enumerate(text):
        if ch==' ':continue
        for stroke in font[ch].split('/'):
            pts=[((j-len(text)/2)*.18+int(a)*.032,signZ-.075,h+int(b)*.041) for a,b in stroke.split()]
            for a,b in zip(pts,pts[1:]):beam('Letras',a,b,.021,.021)
finish('Letrero')
binary.extend(bytes(-len(binary)%4))
doc['buffers']=[dict(byteLength=len(binary))]
meta=json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
meta+=b' '*(-len(meta)%4)
glb=struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta+struct.pack('<I4s',len(binary),b'BIN\0')+binary
(root/'feria.glb').write_bytes(glb)
spec=dict(id=record['id'],origin=origin.tolist(),level=level,yaw=-math.atan2(east[1],east[0]),
          footprint=outer.tolist(),blocks=segments,stalls=[list(p.centroid.coords[0]) for p in stalls],
          referenceArea=g.area,radius=radius,provisional=True)
(root/'feria.json').write_text(json.dumps(spec,indent=1),encoding='utf8')
print(len(glb),len(segments),len(stalls),level,len(doc['meshes']))
