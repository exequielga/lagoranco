"""P08D.1F. Modelos propios. Helpers geometricos adaptados de P07.1."""
from pathlib import Path
import numpy as np
import struct,math,json
from shapely.geometry import Polygon,shape
from shapely import union_all
root=Path(__file__).resolve().parents[1]/"runtime"
def read(f):return json.loads((root/f).read_bytes())
def xyz(p):return np.array([p[0],p[2],p[1]])
def unit(v):return v/np.linalg.norm(v)
doc=dict(asset=dict(version="2.0",generator="LagoRanco3D P08D.1F"),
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
raw=(root/"muelle.glb").read_bytes()
size=struct.unpack_from("<I",raw,12)[0]
source=json.loads(raw[20:20+size])
for image in source["images"][3:]:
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

material("Hormigon",[.84,.78,.67],tex=0)
material("Liston",[.71,.28,.19],tex=1)
material("Marco",[.37,.145,.092],tex=1)
material("Piedra",[.98,.99,.89],tex=3)
material("Pizarra",[.64,.68,.66],tex=3)
material("Piso",[.96,.81,.58],tex=0)
material("Acero",[.105,.095,.09],.58,.52)
material("Zinc",[.54,.53,.49],.53,.45)
material("Teja",[.55,.15,.072],.78,.24)
material("Sombra",[.016,.012,.009],.99)
material("Opal",[.94,.90,.79],.63)
opal=doc['materials'][-1]
opal.update(alphaMode="BLEND",emissiveFactor=[.25,.23,.2])
opal['pbrMetallicRoughness']['baseColorFactor'][3]=.72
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
        uv=poly[:,keep]/(1.22 if mat in ('Piedra','Pizarra') else 2.1)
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
    if mat in ('Liston','Marco') and min(width,depth or width)>.025:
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
        p[:,1]+=(-.068*p[:,0]+.064*p[:,2])*np.clip((3.9-p[:,1])/1.3,0,1)
        tint=np.clip(.83+.14*p[:,1]+.037*np.sin(13*p[:,0]+17*p[:,1]+5*p[:,2]),.58,1)
        attrs=dict(POSITION=accessor(p,'VEC3'),NORMAL=accessor(n,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2'),
                   COLOR_0=accessor(np.repeat(tint[:,None],3,axis=1),'VEC3'))
        name=model+'-'+mat
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=name,mesh=len(doc['meshes'])))
        doc['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=accessor(idx,'SCALAR'),material=mats[mat])]))
        batches[mat]=[[],[],[],[]]

# Eje X a la derecha mirando desde el lago, profundidad Z hacia el interior.
record=next(i for i in read('muelle-costanera/huellas.json') if i['id'].startswith('6e8ea551-'))
outline=Polygon(record['geom']['coordinates'][0])
anchor=np.array(outline.centroid.coords[0])
az=math.radians(192.8)
def world(x,z):
    return anchor+[x*math.cos(az)+z*math.sin(az),-x*math.sin(az)+z*math.cos(az)]
assert abs(outline.area-115.74)<.01
# Arcos de elipse tangentes al eje lateral y unidos a las esquinas originales.
radius=11.6
profile=[(radius*math.sqrt(1-(1-(8.8/radius)**2)*(z/5.1)**2),z) for z in np.linspace(-5.1,5.1,49)]
platform=Polygon([world(x,z) for x,z in profile]+[world(-x,z) for x,z in reversed(profile)])
for i in read('muelle-costanera/huellas.json'):
    if i['id']!=record['id']:assert platform.disjoint(shape(i['geom']))
blocks=[]
def block(x,z,w,d,h):blocks.append([x,z,w,d,h])
def box(m,x,z,y,w,d,h):
    beam(m,(x-w/2,z,y),(x+w/2,z,y),d,h)
def post(x,z,h,w=.18):
    beam('Marco',(x,z,0),(x,z,h),w)
    box('Acero',x,z,.072,w+.018,w+.018,.144)
    block(x,z,w+.02,w+.02,h)
def panel(mat,a,b,c,d):
    face(mat,[a,b,c,d],[0,0,1])
def roof(m,x0,x1,z0,z1,h0,h1):
    panel(m,(x0,z0,h0),(x1,z0,h1),(x1,z1,h1),(x0,z1,h0))
# Zócalo con juntas irregulares y losetas de árido.
box('Pizarra',0,0,-.37,17.596,10.196,.706)
rng=np.random.default_rng(123)
for j in range(24):
    for i in range(32):
        x=(i-15.5)*.55;z=(j-11.5)*.425
        m='Piso' if abs(x)<4.4 and abs(z)<5 else 'Hormigon'
        roof(m,x-.272,x+.272,z-.21,z+.21,0,0)
for side in [-1,1]:
    for front in [True,False]:
        if not front:
            for (x,z),(a,b) in zip(profile,profile[1:]):
                corners=[(side*8.8,z,0),(side*x,z,0),(side*a,b,0),(side*8.8,b,0)]
                face('Hormigon',list(dict.fromkeys(corners)),[0,0,1])
                face('Piedra',[(side*x,z,-.71),(side*a,b,-.71),(side*a,b,0),(side*x,z,0)],[side,0,0])
            continue
        length=8.8
        edge=5.118
        def stone(a,h):
            return [a,edge*side,h] if front else [edge*side,a,h]
        prev=(-length,-length)
        for u in np.linspace(-length,length,round(length*5)+1)[1:]:
            nxt=(u,min(length,u+rng.uniform(-.083,.083))) if u<length else (length,length)
            a,b=prev;c,d=nxt
            face(rng.choice(['Piedra','Pizarra']),[stone(a+.009,-.91),stone(c-.009,-.91),stone(d-.009,-.025),stone(b+.009,-.025)],[0,side,0] if front else [side,0,0])
            prev=nxt
# Escala corta y acceso en pendiente paralelo según 224229.
for j in range(4):
    box('Piedra',.8,-5.28-.36*j,-.54-.0565*j,1.6,.36,.69-.113*j)
    box('Hormigon',.8,-5.28-.36*j,-.157-.113*j,1.6,.36,.088)
# Acceso contiguo a la escala. El extremo inferior se empotra en el DSM.
def ramp(x,z):return .005+(z+5.1)*.18
panel('Hormigon',(-2.4,-7.6,ramp(-2.4,-7.6)),(0,-7.6,ramp(0,-7.6)),(0,-5.1,.005),(-2.4,-5.1,.005))
for x in [-2.4,0]:
    face('Piedra',[(x,-7.6,-.62),(x,-5.1,-.62),(x,-5.1,.005),(x,-7.6,-.445)],[1,0,0])
finish('Base')
# Cerchas, extremos en punta, faldones translúcidos y costaneras.
def height(x):return 6.18-.464*abs(x)
def reach(x):return 6.08-1.47*(abs(x)/4.54)**1.7
for sign in [-1,1]:
    for i in range(8):
        a,b=sign*i*.5675,sign*(i+1)*.5675
        panel('Opal',(a,-reach(a),height(a)),(b,-reach(b),height(b)),(b,reach(b),height(b)),(a,reach(a),height(a)))
        for end in [-1,1]:
            beam('Marco',(a,end*reach(a),height(a)),(b,end*reach(b),height(b)),.126,.198)
        beam('Marco',(b,-reach(b),height(b)-.068),(b,reach(b),height(b)-.068),.072,.125)
    for z in np.linspace(-4.59,4.59,17):
        beam('Marco',(0,z,6.01),(sign*4.54,z,3.905),.083,.137)
    for z in [-5.21,5.21]:
        beam('Marco',(0,z,6.01),(sign*3.36,z,4.45),.087,.133)
beam('Marco',(0,-6.09,6.06),(0,6.09,6.06),.21,.24)
for z in [-3.13,0,3.13]:
    beam('Marco',(-3.57,z,3.86),(3.57,z,3.86),.2,.24)
    for sign in [-1,1]:
        x=sign*3.42
        post(x,z,4.46,.207)
        beam('Marco',(0,z,5.87),(x,z,4.28),.18,.23)
        beam('Marco',(x,z,2.62),(sign*2.23,z,3.86),.14,.155)
        for a,b in [(0,1.32),(1.32,2.48),(2.48,3.42)]:
            beam('Marco',(a*sign,z,3.88),(b*sign,z,height(b)-.3),.13)
            beam('Marco',(b*sign,z,3.86),(b*sign,z,height(b)-.3),.115)
        for u in [0,1.32,3.42]:
            box('Acero',sign*u,z-.115,3.87,.235,.024,.284)
            for h in [3.79,3.96]:
                pipe('Zinc',(sign*u,z-.132,h),(sign*u,z-.152,h),.024)
    if z!=0:
        post(0,z,6,.275)
        for sign in [-1,1]:
            beam('Marco',(0,z,2.08),(sign*1.72,z,3.86),.165)
    else:beam('Marco',(0,z,3.86),(0,z,6),.16)
for x in [-3.42,3.42]:
    for h in [3.31,3.85]:beam('Acero',(x,-3.13,h),(x,3.13,h),.073)
    for j in range(16):
        beam('Acero',(x,-3.13+j*.39125,3.31+.54*(j%2)),(x,-3.13+(j+1)*.39125,3.85-.54*(j%2)),.033)
finish('Cercha')
# Seis módulos laterales. Vanos sin acceso a recintos privados.
for sign in [-1,1]:
    for row in [-1,0,1]:
        offset=2.65 if row==0 else 0.
        x=sign*(5.59+offset)
        z=3.5*row
        end=row or -1
        block(x,z,3.03,2.74,3.22)
        box('Sombra',x,z,1.43,2.82,2.56,2.8)
        for k in range(20):
            y=.116+.145*k
            for side in [-1,1]:
                u=x+side*1.45
                if 1<y<2.16:
                    for a in [-1,1]:box('Liston',u,z+a*1.10,y,.061,.46,.14)
                else:box('Liston',u,z,y,.061,2.66,.14)
            for side in [-1,1]:
                v=z+side*1.32
                box('Liston',x,v,y,2.91,.061,.14)
        # Ventanillas, mostrador y cortina enrollable parcialmente recogida.
        for side in [-1,1]:
            for u in [4.10,7.08]:
                box('Marco',sign*(u+offset),z+side*.87,1.58,.093,.083,1.21)
        for k in range(4):
            for u in [4.13,7.05]:
                box('Zinc',sign*(u+offset),z,2.105-.048*k,.05,1.66,.044)
        for u in [4.018,7.15]:
            box('Marco',sign*(u+offset),z,1.012,.29,1.84,.079)
        # Lateral con puerta enrejada.
        v=z+end*1.37
        box('Marco',x,v,1.08,.95,.068,2.16)
        box('Acero',x,v,2.21,1.09,.147,.118)
        for k in range(7):box('Acero',x+(k-3)*.134,v+end*.054,1.075,.022,.027,2.12)
        for y in [.08,1,2.13]:box('Acero',x,v+end*.052,y,.95,.043,.043)
        for side in [-1,1]:
            v=z+side*1.32
            face('Marco',[(x-sign*1.46,v,2.92),(x+sign*1.46,v,2.92),
                          (x+sign*1.46,v,3.46),(x-sign*1.46,v,3.08)],[0,side,0])
            box('Marco',x+side*1.45,v,1.46,.104,.104,2.92)
        roof('Acero',x-sign*1.54,x+sign*1.54,z-1.405,z+1.405,3.19,2.94)
        for u in [x-1.45,x+1.45]:
            box('Marco',u,z,3.028,.07,2.65,.212)
        # Aleros propios al frente y costado exterior.
        roof('Teja',sign*(7+offset),sign*(8.65+offset),z-1.38,z+1.38,2.82,2.35)
        for v in [z-1.18,z+1.18]:
            post(sign*(8.51+offset),v,2.36,.12)
            beam('Marco',(sign*(7+offset),v,2.76),(sign*(8.65+offset),v,2.29),.125)
        for j in range(17):
            v=z+(j-8)*.16
            beam('Teja',(sign*(7+offset),v,2.828),(sign*(8.65+offset),v,2.358),.019)
        beam('Marco',(sign*(8.51+offset),z-1.37,2.285),(sign*(8.51+offset),z+1.37,2.285),.12)
        finish('Local'+str(sign)+'_'+str(row))
# Mesones en torno al soporte y bancos sobre pies de acero.
for z in [-3.13,3.13]:
    pipe('Liston',(0,z,.83),(0,z,.92),.89,10)
    block(0,z,1.79,1.79,.93)
    for a in np.arange(8)*np.pi/4:
        x,v=1.22*math.cos(a),1.22*math.sin(a)
        beam('Marco',(0,z,.25),(x*.56,z+v*.56,.83),.096)
        pipe('Zinc',(x,z+v,0),(x,z+v,.46),.046)
        pipe('Liston',(x,z+v,.46),(x,z+v,.518),.194,12)
        block(x,z+v,.39,.39,.52)
for x in [-1.77,1.77]:
    box('Liston',x,0,.79,.77,1.74,.084)
    for u in [x-.72,x+.72]:
        box('Liston',u,0,.46,.31,1.69,.077)
        for v in [-.6,.6]:pipe('Zinc',(u,v,0),(u,v,.43),.047)
    for v in [-.6,.6]:box('Piedra',x,v,.38,.45,.23,.76)
    block(x,0,1.75,1.74,.83)
finish('Comedor')
binary.extend(bytes(-len(binary)%4))
doc['buffers']=[dict(byteLength=len(binary))]
meta=json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
meta+=b' '*(-len(meta)%4)
glb=struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta+struct.pack('<I4s',len(binary),b'BIN\0')+binary
(root/'patio.glb').write_bytes(glb)
spec=dict(id=record['id'],anchor=anchor.tolist(),yaw=az,level=5.61,slope=[-.068,.064],platform=[17.6,10.2],profile=profile,blocks=blocks,
          source='P03, A confirmada y capturas 224229-224345, 214112. Dimensiones de obra estimadas.')
(root/'patio.json').write_text(json.dumps(spec,indent=1),encoding='utf8')
print(len(glb),len(blocks),len(doc['meshes']))
