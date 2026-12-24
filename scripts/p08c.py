"""P08C. Modelos propios. Helpers geometricos adaptados de P07.1."""
from pathlib import Path
import numpy as np
import struct,math,json
from shapely.geometry import Point,Polygon
from shapely import union_all
root=Path(__file__).resolve().parents[1]/"runtime"
def read(f):return json.loads((root/f).read_bytes())
def xyz(p):return np.array([p[0],p[2],p[1]])
def unit(v):return v/np.linalg.norm(v)
doc=dict(asset=dict(version="2.0",generator="LagoRanco3D P08C"),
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

material("Apoyo",[.78,.77,.73],tex=3)
material("Liston",[.83,.25,.18],tex=1)
material("Piedra",[.61,.36,.37],tex=0)
material("Metal",[.53,.52,.44],.71,.56)
material("Pintura",[.94,.94,.81],.57,.19)
material("Tierra",[.09,.06,.035],tex=0)
material("Verde",[.063,.18,.029])
material("Coral",[1,.105,.015])
material("Ocre",[1,.39,.021])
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
    if mat in ('Apoyo','Liston','Piedra'):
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
        tint=np.clip(.79+.22*np.array(p)[:,1],.58,1)
        attrs=dict(POSITION=accessor(p,'VEC3'),NORMAL=accessor(n,'VEC3'),TEXCOORD_0=accessor(uv,'VEC2'),
                   COLOR_0=accessor(np.repeat(tint[:,None],3,axis=1),'VEC3'))
        name=model+'-'+mat
        doc['scenes'][0]['nodes'].append(len(doc['nodes']))
        doc['nodes'].append(dict(name=name,mesh=len(doc['meshes'])))
        doc['meshes'].append(dict(name=name,primitives=[dict(attributes=attrs,indices=accessor(idx,'SCALAR'),material=mats[mat])]))
        batches[mat]=[[],[],[],[]]

# 214048. Costillas de hormigón y tablas transversales al asiento.
for x in [-.91,0,.91]:
    beam('Apoyo',(x,-.19,-.16),(x,-.19,.39),.134,.21)
    beam('Apoyo',(x,-.19,.36),(x,-.305,.87),.134,.126)
    beam('Apoyo',(x,-.19,.333),(x,.276,.333),.134,.135)
    beam('Apoyo',(x,-.19,-.10),(x,.195,.32),.13,.155)
for j in range(22):
    x=(j-10.5)*.092
    beam('Liston',(x,-.10,.426),(x,.309,.426),.084,.052)
    beam('Liston',(x,-.101,.45),(x,-.208,.913),.084,.047)
    pipe('Metal',(x,.248,.45),(x,.248,.455),.005,6)
    pipe('Metal',(x,-.13,.65),(x,-.121,.65),.005,6)
for z in [.493,.819]:
    y=-.195-(z-.45)*.23
    beam('Metal',(-.99,y+.044,z),(.99,y+.044,z),.041,.041)
finish('banca')
# 201435. Macetero cuadrado troncopiramidal con labio y flores naranjas.
for z,h,r,t in [(-.08,.84,.21,.309),(.84,.9,.313,.313)]:
    def rim(radius,height):
        return [np.array([x*radius,y*radius,height]) for x,y in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    a,b=rim(r,z),rim(t,h)
    for i in range(4):
        normal=a[i-1]+a[i];normal[2]=0
        face('Piedra',[a[i-1],a[i],b[i],b[i-1]],normal)
        if h==.9:
            c=rim(.275,h)
            face('Piedra',[b[i-1],b[i],c[i],c[i-1]],[0,0,1])
            face('Piedra',[c[i-1],c[i],c[i]-[0,0,.045],c[i-1]-[0,0,.045]],-normal)
face('Tierra',rim(.28,.86),[0,0,1])
up=np.array([0.,0.,1.])
def vec(a):return np.array([math.cos(a),math.sin(a),0.])
for i in range(64):
    a=i*2.39996
    f=math.sqrt((i+.5)/64)
    d=vec(a)
    q=d*.37*f+up*(1.195-.22*f*f+.041*math.sin(i*17))
    base=d*f*.19+up*.855
    pipe('Verde',base,q,.008,4)
    for j in range(5):
        b=base+(q-base)*(.34+j*.13)
        v=vec(a+j*2.4);w=vec(a+j*2.4+1.57)
        face('Verde',[b,b+v*.056+w*.043+up*.046,b+v*.123+up*.021,b+v*.055-w*.043+up*.037],up)
    for j in range(6):
        v=vec(a+j*math.pi/3);w=np.cross(up,v)
        face('Ocre' if i%4==0 else 'Coral',[q,q+v*.03+w*.022+up*.009,q+v*.049+up*.033,q+v*.03-w*.022+up*.009],up)
finish('macetero')
# 214027. Cabezal opalino, horquilla en V y fuste fino.
pipe('Metal',(0,0,-.1),(0,0,.23),.085,12)
pipe('Pintura',(0,0,.21),(0,0,3.06),.041,12)
for sign in [-1,1]:
    pipe('Pintura',(0,0,3),(sign*.253,0,3.41),.023)
for z,h,r,t,mat in [(3.37,3.45,.237,.296,'Metal'),(3.45,3.54,.296,.21,'Pintura'),(3.54,3.577,.21,.02,'Pintura')]:
    for j in range(20):
        u,v=vec(j*.314159265),vec((j+1)*.314159265)
        face(mat,[u*r+up*z,v*r+up*z,v*t+up*h,u*t+up*h],u+v+up)
pipe('Pintura',up*3.358,up*3.373,.238,20)
finish('farol')
binary.extend(bytes(-len(binary)%4))
doc['buffers']=[dict(byteLength=len(binary))]
meta=json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
meta+=b' '*(-len(meta)%4)
glb=struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta+struct.pack('<I4s',len(binary),b'BIN\0')+binary
(root/'mobiliario.glb').write_bytes(glb)
items=[]
dims=dict(banca=[2.02,.68,.92],farol=[.592,.592,3.58],macetero=[.626,.626,1.27])
def place(model,pos,front,refs):
    items.append(dict(id=model+'-'+str(1+sum(i['modelo']==model for i in items)),modelo=model,
        xz=pos.round(4).tolist(),rumbo_deg=round(math.degrees(math.atan2(*front))%360,3),
        dimensiones_m=dims[model],fuentes=refs,confianza='forma media, posicion baja'))
data=read('muelle-costanera/trazados.json')
main=next(i for i in data['vias'] if i['id']=='184516327')
_,b,a=np.array(main['geom']['coordinates'])
d=unit(b-a);r=np.array([d[1],-d[0]])
place('banca',a+d*7+r*5.82,d,['201457','214048','184516327'])
for side in [-1,1]:
    place('macetero',a+d*side*2.45-r*4.87,d,['201435','201342','1175111768'])
# Tramo al SO del segundo muelle. Distancias visuales desde el quiebre OSM.
water=np.array(read('muelle-costanera/agua.json')['riberas']['lago']['coordinates'])
edge=water[3]
t=unit(edge-water[2]);lake=np.array([-t[1],t[0]])
for k,offset,inland in [('banca',10,3.6),('banca',19,3.7),('banca',28,3.5),('farol',14,6.1),('farol',26,6.3)]:
    place(k,edge-t*offset-lake*inland,lake,['214027','214048','214010','184516326'])
# Bancas observables hacia el patio en 110958 y 214027.
pier2=read('muelle2.json')
n=np.array([math.sin(pier2['yaw']),math.cos(pier2['yaw'])])
for r2,d2 in [(30,-5.63),(44,-4.62),(56,-3.76)]:
    place('banca',np.array(pier2['anchor'])+r2*np.array([n[1],-n[0]])+d2*n,n,['110958','214027'])
parts=read('p05.json')['meshes']
def region(k):
    p=parts[k];idx=p['indices']
    return union_all([Polygon([p['vertices'][j] for j in idx[i:i+3]]) for i in range(0,len(idx),3)])
paths=union_all([region(k) for k in ['sendero','hormigon','madera']])
deck=union_all([Polygon([(x,z) for x,y,z in tri]) for tri in read('muelle.json')['floor']])
land=region('suelo')
occupied=[Point(t['xz']).buffer(t['radio_m']) for t in read('vegetacion.json')['arboles']]
for item in items:
    w,h,_=item['dimensiones_m']
    yaw=math.radians(item['rumbo_deg'])
    front=np.array([math.sin(yaw),math.cos(yaw)])
    side=np.array([front[1],-front[0]])
    base=Polygon([item['xz']+side*i*w/2+front*j*h/2 for i,j in [(1,1),(-1,1),(-1,-1),(1,-1)]])
    if item['modelo']=='banca' and item['id']!='banca-1':
        assert region('sendero').buffer(.001).covers(base),item
    elif item['id']=='banca-1':
        assert deck.buffer(.001).covers(base),item
        continue
    elif item['modelo']=='farol':
        assert region('parque').buffer(.001).covers(base),item
    else:
        assert land.covers(base) and base.disjoint(paths) and base.disjoint(deck),item
    assert all(base.disjoint(other) for other in occupied)
    occupied.append(base)
    print(item['id'],round(base.distance(paths),3))
existing=[dict(id='P07-'+str(j+1),modelo='muelle.glb/Blanco',xz=(a+d*s+r*u*3.29).round(4).tolist(),
    rumbo_deg=round(math.degrees(math.atan2(*(-u*r)))%360,3),dimensiones_m=[1.9,1.16,5.85],fuentes=['P07','201537','214112'],confianza='aproximada') for j,(s,u) in enumerate([(6,-1),(21,-1),(33.5,-1),(46,-1),(58.4,-1),(58.4,1)])]
pending=[dict(id=i['id'],tipo=i['tipo'],xz=i['geom']['coordinates'],modelo=None,rumbo_deg=None,dimensiones_m=None,fuentes=['P03 OSM'],confianza='cartografica, sin detalle visual') for i in read('muelle-costanera/puntos.json') if i['id'] in ('11033306898','4947810474')]
(root/'mobiliario.json').write_text(json.dumps(dict(crs='EPSG:32718 local XZ, Y DSM P04',recurso='mobiliario.glb',
    convencion='Rumbo desde norte horario. Ancho, fondo y altura visuales estimados. Sin levantamiento.',
    instancias=items,existentes=existing,pendientes=pending),indent=2),encoding='utf8')
