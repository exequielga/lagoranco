"""P08F. Modelos propios. Helpers geometricos adaptados de P07.1."""
from pathlib import Path
import numpy as np
import struct,math,json,zlib
from shapely.geometry import Point,Polygon
from shapely import union_all
root=Path(__file__).resolve().parents[1]/"runtime"
def read(f):return json.loads((root/f).read_bytes())
def xyz(p):return np.array([p[0],p[2],p[1]])
def unit(v):return v/np.linalg.norm(v)
doc=dict(asset=dict(version="2.0",generator="LagoRanco3D P08F"),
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
for image in source["images"][3:6]:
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

material("Nogal",[.52,.165,.081],.59,tex=0)
material("Sombra",[.17,.051,.026],.65,tex=0)
material("Miel",[.72,.29,.127],.55,tex=0)
base="muelle-costanera/"
origin=np.array([508.,283.])
east=unit(np.array([.53,-.848]))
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
        # Absorber la pendiente en patas y botas, manteniendo horizontal el yugo.
        blend=np.clip((y-.14)/.68,0,1) if model!="Arrastre" else np.clip((y-.6)/.6,0,1)
        y+=(terrain(x,z)-level)*(1-blend)
        attrs=dict(POSITION=accessor(p,'VEC3'),NORMAL=accessor(n,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2'),
                   COLOR_0=accessor(np.repeat(tint[:,None],3,axis=1),'VEC3'))
        name=model+'-'+mat
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=name,mesh=len(doc['meshes'])))
        doc['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=accessor(idx,'SCALAR'),material=mats[mat])]))
        batches[mat]=[[],[],[],[]]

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
import shapely as sh
m=read("p05.json")["meshes"]["parque"]
park=sh.union_all([Polygon(t) for t in np.array(m["vertices"])[np.array(m["indices"]).reshape(-1,3)]])
rim=[(1.66*math.cos(t),3.54*math.sin(t)) for t in np.arange(154)*2*math.pi/154]
assert park.contains(Polygon(np.array(rim)@np.array([east,[-east[1],east[0]]])+origin).buffer(.1))
W,D,H="Nogal","Sombra","Miel"
for i,(x,z) in enumerate(rim):
    a,b=rim[i-1]
    face("Grava",[(0,0,.05),(x,z,.05),(a,b,.05)],(0,0,1),[(0,0),(x,z),(a,b)])
    pipe(W if i%3 else H,(x,z,-.06),(x,z,.085+.009*math.sin(i)),.057,7)
finish("Ovalo")

# Perfiles de talla, en orden ascendente o de hocico a grupa.
def carve(mat,x,z,rows,long=False,n=12):
    rings=[]
    for h,w,d,*shift in rows:
        u,v=(shift+[0,0])[:2]
        ring=[]
        for t in np.arange(n)*2*math.pi/n:
            a=x+u+w*math.cos(t); b=v+d*math.sin(t)
            ring.append((a,z+h,b) if long else (a,z+b,h))
        rings.append(np.array(ring))
    for i,(a,b) in enumerate(zip(rings,rings[1:])):
        mid=(a.mean(0)+b.mean(0))/2
        for j in range(n):
            face(mat,[a[j-1],a[j],b[j],b[j-1]],a[j]+b[j]-2*mid,
                 [(j/n,i/5),((j+1)/n,i/5),((j+1)/n,(i+1)/5),(j/n,(i+1)/5)])
    for a,b in [(rings[0],rings[1]),(rings[-1],rings[-2])]:
        face(mat,a,a.mean(0)-b.mean(0))
def stroke(mat,r,*pts):
    for a,b in zip(pts,pts[1:]):pipe(mat,a,b,r)
# Campesino
z=-2.16
for s in [-1,1]:
    carve(W,0,z,[(.09,.063,.081,s*.183),(.33,.065,.078,s*.16),(.58,.085,.094,s*.122),(.91,.111,.122,s*.094)])
    carve(D,s*.185,z,[(.04,.078,.144,0,-.052),(.103,.079,.137,0,-.052),(.178,.061,.073)])
    carve(W,0,z,[(.82,.037,.044,s*.234),(.96,.045,.053,s*.235),(1.16,.062,.066,s*.231),(1.34,.067,.095,s*.21),(1.423,.034,.067,s*.174)])
    stroke(D,.012,(s*.032,z-.134,.9),(s*.032,z-.142,1.32),(s*.108,z-.095,1.434))
    stroke(H,.009,(s*.078,z-.122,1.21),(s*.157,z-.09,1.21))
carve(W,0,z,[(.85,.208,.135),(1.1,.194,.133),(1.36,.221,.14),(1.44,.16,.11),(1.49,.084,.086)])
carve(W,0,z,[(1.42,.074,.072),(1.48,.071,.094,0,-.025),(1.56,.099,.119),(1.7,.108,.11)])
carve(H,0,z-.115,[(1.54,.023,.021),(1.57,.024,.038),(1.624,.012,.012)],n=6)
for s in [-1,1]:pipe(D,(s*.025,z-.115,1.602),(s*.069,z-.095,1.609),.009)
carve(D,0,z,[(1.643,.173,.174),(1.669,.177,.18),(1.68,.124,.128),(1.796,.103,.109),(1.812,.084,.092)],n=20)
pipe(W,(-.39,z-.09,.698),(1.03,-.6,1.946),.024)
finish("Campesino")
for s in [-1,1]:
    x=s*.62
    carve(W,x,0,[(-.58,.21,.235,0,1.04),(-.36,.335,.431,0,1.044),(-.1,.389,.484,0,1.063),(.32,.414,.46,0,1.04),(.79,.379,.414,0,1.067),(1.14,.35,.416,0,1.055),(1.33,.237,.326,0,1.034),(1.407,.115,.204,0,1.04)],True,16)
    carve(W,x,-.686,[(.77,.149,.126,0,-.19),(.894,.154,.152,0,-.155),(1.14,.247,.245),(1.324,.233,.226),(1.408,.154,.171)])
    carve(D,x,-.893,[(.769,.133,.102),(.856,.167,.126),(.912,.135,.099)])
    for k in [-1,1]:
        stroke(H,.042,(x+k*.163,-.73,1.293),(x+k*.327,-.765,1.327),(x+k*.433,-.754,1.418))
        pipe(H,(x+k*.433,-.754,1.418),(x+k*.459,-.73,1.501),.023)
        pipe(W,(x+k*.152,-.65,1.197),(x+k*.358,-.645,1.152),.057)
        pipe(D,(x+k*.14,-.878,1.105),(x+k*.182,-.842,1.128),.018)
        for b in [0,1]:
            a=x+k*.216
            f=(-.246 if not b else 1.09)+k*s*.078
            carve(W,a,f,[(.107,.066,.072),(.287,.066,.083),(.494,.083,.097,0,b*.083),(.722,.111,.152),(.989,.145,.224)])
            carve(D,a,f,[(.029,.088,.116,0,-.031),(.124,.077,.081),(.19,.063,.072)])
    stroke(D,.024,(x,1.375,1.21),(x+.08,1.427,.71),(x+.062,1.428,.371))
    for k in [-1,1]:stroke(D,.018,(x+k*.17,-.835,1.317),(x+k*.147,-.694,1.462),(x+k*.137,-.556,1.296))
    finish("Buey")
stroke(W,.059,(-1,-.71,1.39),(-.61,-.71,1.354),(0,-.71,1.459),(.61,-.71,1.354),(1,-.71,1.39))
stroke(D,.013,(0,-.71,1.448),(.053,-.41,.85),(0,.48,.44),(0,1.73,.29))
pipe(D,(0,1.49,.298),(.06,3.087,.31),.26,16)
pipe(W,(0,1.478,.298),(0,1.5,.298),.233,16)
finish("Arrastre")
binary.extend(bytes(-len(binary)%4))
doc['buffers']=[dict(byteLength=len(binary))]
meta=json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
meta+=b' '*(-len(meta)%4)
glb=struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta+struct.pack('<I4s',len(binary),b'BIN\0')+binary
(root/'yunta.glb').write_bytes(glb)
