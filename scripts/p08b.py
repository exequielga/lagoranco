"""P08B. Geometría y mapas propios, metros. Ejecutar desde la raíz."""
import json, struct, zlib, math, random, sys
from pathlib import Path
import numpy as np
from shapely.geometry import Point, Polygon
from shapely import union_all
root=Path("runtime")
def read(name): return json.loads((root/name).read_text(encoding="utf8"))
rng=random.Random(813)
R=rng.uniform
V=np.array
up=V([0.,1.,0.])
def radial(a):return V([math.cos(a),0.,math.sin(a)])
def norm(v):return v/np.linalg.norm(v)
doc=dict(asset=dict(version="2.0",generator="LagoRanco3D P08B"),scene=0,scenes=[dict(nodes=[])],
         nodes=[],meshes=[],materials=[],textures=[],images=[],accessors=[],bufferViews=[])
buf=bytearray()
def append(k,obj):
    doc[k].append(obj)
    return len(doc[k])-1
def view(data):
    i=append("bufferViews",dict(buffer=0,byteOffset=len(buf),byteLength=len(data)))
    buf.extend(data)
    buf.extend(bytes(-len(buf)%4))
    return i
def acc(a,t):
    a=np.asarray(a,dtype="<u2" if t=="SCALAR" else "<f4")
    return append("accessors",dict(bufferView=view(a.tobytes()),componentType=5123 if t=="SCALAR" else 5126,
        type=t,count=len(a),min=np.atleast_1d(a.min(0)).tolist(),max=np.atleast_1d(a.max(0)).tolist()))
def tex(name,rgba,mask=False):
    def chunk(k,b):return struct.pack(">I",len(b))+k+b+struct.pack(">I",zlib.crc32(k+b))
    raw=b"".join(bytes(1)+r.tobytes() for r in rgba)
    png=bytes.fromhex("89504e470d0a1a0a")+chunk(b"IHDR",struct.pack(">IIBBBBB",256,256,8,6,0,0,0))+chunk(b"IDAT",zlib.compress(raw))+chunk(b"IEND",b"")
    i=append("images",dict(bufferView=view(png),mimeType="image/png"))
    append("textures",dict(source=i))
    append("materials",dict(name=name,doubleSided=True,alphaMode="MASK" if mask else "OPAQUE",
        pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=.87,baseColorTexture=dict(index=i))))
y,x=np.mgrid[:256,:256]
bark=1+.15*np.sin(.34*x+np.sin(y*.067+x*.12))+.105*np.sin(x*1.42+y*.08)+np.random.default_rng(12).normal(0,.06,x.shape)
im=np.full((256,256,4),255,np.uint8)
# Surcos de corteza y líquenes, en coordenadas periódicas del tronco.
phase=x*math.tau/256
height=y*math.tau/256
groove=np.sin(23*phase+1.2*np.sin(3*height+phase*5)+.55*np.cos(7*height))
lichen=np.clip((np.sin(phase*8+height*3)+np.cos(height*9-phase*3)+bark-2.38)*1.5,0,1)
bark=bark*(1-.33*np.clip((groove-.62)*3,0,1))+.07*np.sin(55*phase+height)
im[:,:,:3]=np.clip(bark[:,:,None]*[111,88,68]+lichen[:,:,None]*[46,61,46],0,255)
tex("Corteza",im)
# Racimos con nervio central y hojas individuales en máscara de corte.
im[:]=[141,169,77,0]
for i in range(24):
    a=i*2.4
    r=R(12,92)
    cx=128+r*math.cos(a);cy=130+r*math.sin(a)
    for j in range(18):
        u,v=R(-28,28),R(-30,30)
        t=R(-1.5,1.5)
        dx=x-cx-u;dy=y-cy-v
        mask=((dx*math.cos(t)-dy*math.sin(t))/R(3,7))**2+((dy*math.cos(t)+dx*math.sin(t))/R(8,17))**2<1
        tint=np.array([R(92,156),R(140,186),R(49,88)])
        vein=np.abs(dx[mask]*math.cos(t)-dy[mask]*math.sin(t))
        im[mask,:3]=np.clip(tint*(1.14-.038*vein[:,None]+.12*(vein[:,None]<.65)),0,255)
        im[mask,3]=255
tex("Follaje",im,True)
def reset():
    global p,n,uv,col,ix
    p=[];n=[];uv=[];col=[];ix=[]
def save(name,mat):
    attrs=dict(POSITION=acc(p,"VEC3"),NORMAL=acc(n,"VEC3"),COLOR_0=acc(col,"VEC3"),TEXCOORD_0=acc(uv,"VEC2"))
    m=append("meshes",dict(name=name,primitives=[dict(attributes=attrs,indices=acc(ix,"SCALAR"),material=mat)]))
    doc["scenes"][0]["nodes"].append(append("nodes",dict(name=name,mesh=m)))
    reset()
def limb(path,radii,count):
    offset=len(p)
    for j,c in enumerate(path):
        d=norm(path[min(j+1,len(path)-1)]-path[max(j-1,0)])
        a=norm(np.cross(d,[1,0,0]));b=np.cross(d,a)
        for i in range(count+1):
            t=math.tau*i/count
            q=a*math.cos(t)+b*math.sin(t)
            p.append(c+q*radii[j]*(1+.09*math.cos(5*t)))
            n.append(q);uv.append((i/count,j*.67));col.append([.76 if j==0 else .98]*3)
            k=len(p)-1
            if j and i:ix.extend([k-count-2,k-count-1,k,k-count-2,k,k-1])
def card(c,w,h,shade):
    k=len(p)
    for i,j in [(0,0),(1,0),(1,1),(0,1)]:
        q=w*(i-.5)+h*(j-.5)
        p.append(c+q);n.append(norm(q*.83+up))
        uv.append([i,j]);col.append([shade*.92,shade,shade*.89])
    ix.extend([k,k+1,k+2,k,k+2,k+3])
reset()
dimensions={}
for name in ["parque","colgante"]:
    droop=name=="colgante"
    for low in [False,True]:
        rng.seed(197 if droop else 241)
        tag=name+("L" if low else "H")
        limb([V([0,-.24,0]),up*.28,up*1.45+radial(2)*.16,up*2.42+radial(2)*.31],[.59,.41,.32,.28],7 if low else 13)
        clusters=[]
        for i in range(13):
            angle=i*2.4
            d=radial(angle)
            base=up*R(1.55,2.32)+radial(2)*.22
            mid=base+d*R(.52,1.55)+up*R(1.4,2.4)
            end=mid+d*R(.65,1.65)+up*R(.84,2.35)
            limb([base,mid+radial(angle+1)*.25,end],[.19,.127,.054],4 if low else 7)
            for j in range(5):
                side=radial(angle+R(-1.5,1.5))
                tip=end+side*R(.73,2.15)+up*R(.15,1.96)
                bend=(end+tip)*.5+up*.42
                if not low:limb([end,bend,tip],[.067,.038,.014],4)
                clusters.append((tip,side,R(.61,1)))
        if not low:
            # Raíces acanaladas y ramillas entre las horquillas y racimos existentes.
            for i in range(6):
                d=radial(i*2.4)
                limb([up*.93+radial(2)*.1+d*.21,up*.17+d*.36,d*.56-up*.08],[.095,.14,.055],5)
            for i,(tip,side,shade) in enumerate(clusters):
                fork=side*.36+radial(i*2.4)*.25
                limb([tip,tip+fork*.61+up*.09,tip+fork-up*(.54 if droop else .13)],[.024,.014,.004],3)
        save(tag+"Tronco",0)
        for tip,side,shade in clusters:
            for i in range(3 if low else 9):
                a=R(0,math.tau)
                c=tip+radial(a)*R(.05,.91)+up*R(-.56,.63)
                size=2.55 if low else 1.85
                card(c,radial(a+1.57)*size,(up+radial(a)*R(-.92,.92))*size,shade)
            if not low:
                # Una capa interior de brotes inclinados cierra los huecos vistos desde abajo.
                card(tip*.88,side*1.15,radial(a+1.1)*.78+up*.75,shade*.83)
            if droop and np.linalg.norm(tip[[0,2]])>2.5:
                for j in range(3 if low else 5):
                    a=R(0,math.tau)
                    c=tip+radial(a)*R(.05,1.32)
                    length=min(c[1]-2.4,R(1.3,4.15))
                    for k in range(3):
                        drift=side*(.13*math.sin((k+1)*.83+a))
                        card(c+drift-up*length*(k+.48)/3,radial(a+1.57)*(.88 if low else .57),up*(length*.52)+side*.13,shade*.88)
                    if not low:
                        card(c-side*.12-up*(length*.68),side*.29,up*(length*.72)+radial(a)*.14,shade)
        if not low:dimensions[name]=[round(max(q[1] for q in p),2),round(max(np.ptp(p,axis=0)[[0,2]]),2)]
        save(tag+"Hojas",1)
doc["buffers"]=[dict(byteLength=len(buf))]
js=json.dumps(doc,separators=(",",":")).encode()
js+=b" "*(-len(js)%4)
(root/"vegetacion.glb").write_bytes(struct.pack("<4sIII4s",b"glTF",2,28+len(js)+len(buf),len(js),b"JSON")+js+struct.pack("<I4s",len(buf),b"BIN\0")+buf)
if "--model-only" in sys.argv:
    sys.exit(0)
parts=read("p05.json")["meshes"]
def region(k):
    a=parts[k];idx=a["indices"]
    return union_all([Polygon([a["vertices"][j] for j in idx[i:i+3]]) for i in range(0,len(idx),3)])
park=region("parque")
paths=union_all([region(k) for k in ["sendero","hormigon","madera"]])
trees=[]
def add(id,xz,key,scale,source,confidence):
    assert paths.distance(Point(xz))>1
    h,w=dimensions[key]
    trees.append(dict(id=id,xz=xz,modelo=key,escala=scale,alto_m=round(h*scale,2),copa_m=round(w*scale,2),
        radio_m=round(.41*scale,3),fuente=source,confianza_posicion=confidence))
for item in read("muelle-costanera/puntos.json"):
    if item["sector"] and "tree" in item["tipo"]:
        pos=item["geom"]["coordinates"]
        assert park.contains(Point(pos))
        add(item["id"],pos,"parque",1,"OSM natural=tree P03","cartografica")
assert len(trees)==5
# 201457: a la derecha mirando al lago, cerca del arranque. Una anchura
# provisional de tablero hasta el tronco, media anchura hacia el lago.
anchor=V(read("muelle.json")["anchor"])
axis=norm(V([598.0766,432.793])-anchor)
pos=anchor+3.9*axis+7.8*V([axis[1],-axis[0]])
assert region("suelo").contains(Point(pos))
add("foto-201457",pos.round(4).tolist(),"colgante",1.22,"201457 y 201435, eje 184516327","baja, hipotesis relativa")
inventory=dict(crs="EPSG:32718 local XZ, Y sobre DSM P04",recurso="vegetacion.glb",especie=None,
    dimensiones="Envolventes y radios visuales estimados, sin medicion",arboles=trees,
    cobertura=dict(id="125224317",modelo="pasto procedural",fuente="P05 parque, 201342",confianza="limite OSM, cobertura estimada"),
    pendientes=["Palmeras 201342 y 201435","Arboleda y matorral de playa 201401"])
(root/"vegetacion.json").write_text(json.dumps(inventory,indent=2),encoding="utf8")
print(dimensions,pos,len(buf))
