"""P07. Modelo métrico local reproducible. Sin descargas ni fotos incrustadas."""
from pathlib import Path
import json, math, struct, zlib, hashlib
import numpy as np
from shapely.geometry import LineString, Point, Polygon, box
from shapely import constrained_delaunay_triangles, union_all

root=Path(__file__).resolve().parents[1]/'runtime'
src=root/'muelle-costanera'
def read(name):
    return json.loads((src/(name+'.json')).read_bytes())

axis=next(f for f in read('trazados')['vias'] if f['id']=='184516327')
C,B,A=np.asarray(axis['geom']['coordinates'])
access=next(f for f in read('trazados')['vias'] if f['id']=='1175111768')
assert list(A) in access['geom']['coordinates']
L=np.linalg.norm(B-A)
assert 60<L<61 and 16<np.linalg.norm(C-B)<17
forward=(B-A)/L
right=np.array([forward[1],-forward[0]])
frame=np.array([forward,right])
end=frame@(C-A)
turn=np.array([L,0.])
along=(end-turn)/np.linalg.norm(end-turn)
across=np.array([-along[1],along[0]])
# Hipótesis ajustables de P07, no cotas de obra.
half=3.9
height=3.02
def level(s,u):
    return height-.028*u*max(0,1-s/6)

def world(pt):
    return (A+np.asarray(pt)@frame).round(6).tolist()

def xyz(pt):
    s,u,y=pt
    x,z=np.array([s,u])@frame
    return np.array([-x,y,z])  # Babylon convierte glTF RH a LH reflejando X

def unit(v):
    return v/np.linalg.norm(v)

# Texturas propias deterministas con detalle de árido, pigmento y veta.
rng=np.random.default_rng(184516327)
def png(rgb):
    def part(tag,data):
        return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
    h,w,_=rgb.shape
    raw=b''.join(b'\0'+row.tobytes() for row in rgb)
    return b'\x89PNG\r\n\x1a\n'+part(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+part(b'IDAT',zlib.compress(raw,9))+part(b'IEND',b'')

def texture(kind):
    n={'metal':128,'concrete':256}.get(kind,512)
    y,x=np.mgrid[:n,:n]/n
    def noise(rows,cols):
        g=rng.normal(size=(rows,cols))
        i,j=y*rows,x*cols
        a,b=i.astype(int),j.astype(int)
        c,d=(a+1)%rows,(b+1)%cols
        return ((g[a,b]*(1-j+b)+g[a,d]*(j-b))*(1-i+a)+
                (g[c,b]*(1-j+b)+g[c,d]*(j-b))*(i-a))
    fine=noise(n,n)
    patina=noise(5,5)+.45*noise(22,22)
    stain=np.clip(-patina-.45,0,1)
    v=fine*10+noise(80,80)*5+noise(7,7)*6+noise(19,19)*4
    relief=.12*fine+.07*noise(72,72)
    rough=216+fine*9-35*stain
    if kind=='wood':
        grain=noise(5,200)*.7+noise(3,72)+.6*np.sin(2*np.pi*(x*115+.38*noise(5,20)))
        board=rng.normal(0,1,12)[(12*x).astype(int)]
        gap=np.abs((x*12+.5)%1-.5)
        groove=np.clip(1-gap/.047,0,1)
        v=v*.58+grain*7+board*9-110*groove+12*np.exp(-((gap-.052)/.022)**2)
        relief=.055*fine+.15*grain-2.4*groove
        rough+=grain*9+board*12
        color=[159,145,130]
    elif kind=='metal':
        chips=np.clip(noise(28,28)+fine*.52-1.75,0,1)
        v=2*fine-26*chips-9*stain
        relief=fine*.035-.22*chips
        rough=151+74*chips+17*patina
        color=[248,248,248]
    else:
        color=[148,147,142]
        pits=np.clip(-fine-1.45,0,1)
        relief-=pits*.35
        v-=21*pits+10*stain
        if kind=='stone':
            # Mamposteria irregular periodica con juntas rehundidas.
            best=np.full_like(x,9.);second=best.copy();tone=np.zeros_like(x)
            for cx,cy,t in rng.random((21,3)):
                r=np.hypot((x-cx+.5)%1-.5,(y-cy+.5)%1-.5)
                tone=np.where(r<best,46*t-23,tone)
                second=np.minimum(second,np.maximum(best,r))
                best=np.minimum(best,r)
            joint=np.clip(1-(second-best)/.022,0,1)
            v+=tone-76*joint
            relief-=joint*2.3
        if kind=='slabs':
            # Cuatro paños por tesela para que las manchas no se repitan en cada losa.
            v=.68*v+fine*3
            u,w=(2*x)%1,(2*y)%1
            edge=np.minimum.reduce([u,1-u,w,1-w])*n/2
            wear=np.clip(1-edge/5,0,1)
            cut=np.clip(1-edge/(1.45+.32*stain),0,1)
            v-=103*cut+wear*(9+18*stain)
            relief-=1.55*cut+wear*.3
            rough-=wear*30
            hole=np.clip(3.5-n/2*np.hypot(u-.075,w-.08),0,1)
            v-=90*hole
            relief-=1.8*hole
    tint=np.array([3.,.4,-3.]) if kind!='metal' else np.array([1.,.3,0.])
    rgb=np.clip(v[:,:,None]+color+patina[:,:,None]*tint,0,255)
    # Gradiente periódico en espacio tangente y canales glTF G=rugosidad, B=metal.
    slopes=[(np.roll(relief,1,i)-np.roll(relief,-1,i))*.5 for i in (1,0)]
    normal=np.stack([*slopes,np.ones_like(x)],axis=2)
    normal=127.5*(1+normal/np.linalg.norm(normal,axis=2,keepdims=True))
    orm=np.stack([np.full_like(x,255),rough,np.full_like(x,255)],axis=2)
    return [png(np.clip(np.rint(m/q)*q,0,255).astype('uint8'))
            for m,q in ((rgb,2),(normal,4),(orm,4))]

doc=dict(asset=dict(version='2.0',generator='LagoRanco3D P07.2',extras=dict(osm='184516327',anchorXZ=A.tolist(),provisional=True)),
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

for kind in ('slabs','concrete','wood','metal','stone'):
    for label,raw in zip(('color','normal','roughness'),texture(kind)):
        doc['images'].append(dict(name=kind+'-'+label,bufferView=view(raw),mimeType='image/png'))
        doc['textures'].append(dict(source=len(doc['textures'])))
mats={}
def material(name,color,rough=.98,metal=0,tex=3):
    pbr=dict(baseColorFactor=[*color,1],metallicFactor=metal,roughnessFactor=rough)
    pbr['baseColorTexture']=dict(index=3*tex)
    pbr['metallicRoughnessTexture']=dict(index=3*tex+2)
    mats[name]=len(doc['materials'])
    doc['materials'].append(dict(name=name,pbrMetallicRoughness=pbr,doubleSided=True,
        normalTexture=dict(index=3*tex+1,scale=[.85,.67,.72,.45,.9][tex])))
material('Piedra',[.94,.93,.87],tex=4)
material('Losas',[.94,.96,1],tex=0)
material('Hormigon',[.81,.83,.87],tex=1)
material('Humedad',[.25,.29,.26],.53,tex=1)
material('Tablas',[1,1,1],tex=2)
material('Rojo',[.33,.046,.028],.79,.24)
material('Negro',[.023,.031,.043],.76,.32)
material('Blanco',[.94,.96,.98],.7,.14)
material('Hierba',[.55,.43,.19],tex=1)
material('Canto',[.25,.24,.22],tex=1)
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
        uv=poly[:,keep]/(1.04 if mat=='Piedra' else 2.1)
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
    # Bisel interior de 12 mm en el hormigón. Mantener extremos y sección exterior.
    if mat in ('Hormigon','Humedad','Piedra'):
        corners=[]
        for i,j in ((1,1),(-1,1),(-1,-1),(1,-1)):
            pair=[i*(u-unit(u)*.012)+j*v,i*u+j*(v-unit(v)*.012)]
            corners.extend(pair if i!=j else pair[::-1])
    post=mat=='Piedra' and width==.29 and d[2]>.99
    top=b-d*.012 if post else b
    face(mat,[a+p for p in corners],-d)
    face(mat,[b+p*(.91 if post else 1) for p in corners],d)
    for i,p in enumerate(corners):
        q=corners[(i+1)%len(corners)]
        face(mat,[a+p,a+q,top+q,top+p],p+q)
        if post:face(mat,[top+p,top+q,b+.91*q,b+.91*p],p+q+d*.22)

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

floor=[]
walls=[]
def slab(poly,mat,thick,direction=along):
    cross=np.array([-direction[1],direction[0]])
    for triangle in constrained_delaunay_triangles(poly).geoms:
        pts=list(triangle.exterior.coords)[:3]
        top=[(x,y,level(x,y)) for x,y in pts]
        if mat=='Losas':uv=[(x/6,(y+half)/5.2) for x,y in pts]
        else:uv=[(np.dot(p,direction)/1.86,np.dot(p,cross)/3.25) for p in pts]
        face(mat,top,[0,0,1],uv)
        face('Canto',[(x,y,z-thick) for x,y,z in top],[0,0,-1])
        floor.append([[*world((x,y))[:1],z,world((x,y))[1]] for x,y,z in top])
    for p,q in zip(poly.exterior.coords,list(poly.exterior.coords)[1:]):
        if mat=='Losas' and not deck.boundary.covers(LineString([p,q])):continue
        z,t=level(*p),level(*q)
        face('Hormigon' if mat=='Losas' else 'Canto',[(*p,z),(*q,t),(*q,t-thick),(*p,z-thick)],[q[1]-p[1],p[0]-q[0],0])

def barrier(a,b):
    walls.append([world(a),world(b),level(*a),level(*b)])

# El acceso se adapta a la pendiente transversal del DSM durante los primeros 6 m.
deck=box(0,-half,L,half)
for s in range(6):
    for j in range(6):
        slab(box(s,-half+1.3*j,s+1,-half+1.3*(j+1)),'Losas',.34)
tip=turn+18.5*along
wood=union_all([box(L,-half,L+3.4,half),LineString([turn,tip]).buffer(1.65,cap_style='flat')]).difference(deck)
# Compartir exactamente los vértices de borde entre tableros y acceso.
joint=sorted({u for s,u in wood.exterior.coords if s==L} | {-half,half})
central=Polygon([(6,-half),(8,-half),(19,-half)]+[(L,u) for u in joint]+
                [(6,-half+1.3*j) for j in range(6,0,-1)])
slab(central,'Losas',.34)
slab(wood,'Tablas',.18)
# Terraza del acceso, lado del parque.
terrace=box(8,-8.3,19,-half)
slab(terrace,'Tablas',.18,np.array([1.,0.]))

lights=[(6,-1),(21,-1),(33.5,-1),(46,-1),(58.4,-1),(58.4,1)]
posts=set()
# Desde A (tierra) hacia B (lago), u positivo a la derecha.
# Desde el fin de la terraza (s=19) hasta L, sin ocupar vanos con luminarias.
bays={-1:{1,10},1:{4,7,10,13}}
def redrail(a,b,steps,solid=True):
    a,b=np.array(a),np.array(b)
    barrier(a,b)
    def at(p,y):return (*p,level(*p)+y)
    points=np.linspace(a,b,steps+1)
    if solid and b[0]==L:
        side=np.sign(a[1])
        for index in sorted(bays[side]):
            p,q=points[index:index+2]
            assert p[0]>=19 and not any(k==side and p[0]-.05<=s<=q[0]+.05 for s,k in lights)
            u=p[1]-side*.28
            lo,hi=p[0]+.17,q[0]-.17
            beam('Hormigon',(lo,u,height+.405),(hi,u,height+.405),.46,.095)
            for t in [lo+.34,hi-.34]:
                beam('Hormigon',(t,u,height),(t,u,height+.36),.16,.36)
            walls.append([world([lo,u-side*.145]),world([hi,u-side*.145]),height,height,.46])
    for p in points:
        if tuple(p) in posts:continue
        posts.add(tuple(p))
        beam('Piedra' if solid else 'Rojo',at(p,0),at(p,1.04),.29 if solid else .065)
    for h in ([.35,.78] if solid else [.19,.57,1.04]):
        pipe('Rojo',at(a,h),at(b,h),.036)
    if solid:beam('Hormigon',at(a,.08),at(b,.08),.32,.16)

for side in [-1,1]:
    # Dejar libre la confluencia oblicua del acceso peatonal 1175111768.
    for start,finish in ([(.8,6),(6,8),(19,L)] if side<0 else [(8,L)]):
        redrail((start,side*3.72),(finish,side*3.72),max(1,round((finish-start)/3.45)))

# P07.2: terraza junto al sauce. Mantener las coordenadas P08B y P08C.
tree=next(t for t in json.loads((root/'vegetacion.json').read_bytes())['arboles'] if t['modelo']=='colgante')
tx,tu=frame@(np.array(tree['xz'])-A)
opening=Point(tx,tu).buffer(tree['radio_m']+.15,quad_segs=10)
for j in range(8):
    slab(box(j,half,j+1,9.65).difference(opening),'Tablas',.19,np.array([1.,0.]))
for a,b in zip(opening.exterior.coords,list(opening.exterior.coords)[1:]):
    beam('Canto',(*a,level(*a)-.095),(*b,level(*b)-.095),.019,.19)
    barrier(a,b)
redrail((8,half),(8,9.65),3,False)
redrail((8,9.65),(0,9.65),4,False)
for j in [1,4,7.7]:
    beam('Negro',(j,4.1,level(j,4.1)-.24),(j,9.5,level(j,9.5)-.24),.16,.16)
    beam('Negro',(j,9.3,0),(j,9.3,level(j,9.3)-.21),.16)
bench=next(t for t in json.loads((root/'mobiliario.json').read_bytes())['instancias'] if t['id']=='banca-1')
bx,bu=frame@(np.array(bench['xz'])-A)
for offset in [-.72,.72]:
    for side in [-1,1]:
        beam('Negro',(bx+side*.25,bu+offset,height),(bx+side*.17,bu+offset,height+.43),.06)
    beam('Negro',(bx-.28,bu+offset,height+.4),(bx+.25,bu+offset,height+.4),.058)
    beam('Negro',(bx+.14,bu+offset,height+.39),(bx+.29,bu+offset,height+.93),.055)
for i in range(4):
    x=bx-.21+i*.117
    beam('Tablas',(x,bu-1.01,height+.46),(x,bu+1.01,height+.46),.112,.052)
for i in range(2):
    x=bx+.16+i*.042
    beam('Tablas',(x,bu-1.01,height+.65+i*.17),(x,bu+1.01,height+.65+i*.17),.05,.14)
for a,b in [((8,-half),(8,-8.3)),((8,-8.3),(19,-8.3)),((19,-8.3),(19,-half))]:
    redrail(a,b,math.ceil(math.dist(a,b)/2.6),False)
for s in [8.25,11.7,15.3,18.75]:
    beam('Negro',(s,-8,0),(s,-8,height-.18),.13)
    beam('Negro',(s,-8.25,height-.25),(s,-3.9,height-.25),.14)

# Baranda negra en el perímetro libre. No cerrar el encuentro con el hormigón.
for a,b in zip(wood.exterior.coords,list(wood.exterior.coords)[1:]):
    if deck.boundary.distance(LineString([a,b]).interpolate(.5,normalized=True))<.001:continue
    length=math.dist(a,b)
    if length<.01:continue
    barrier(a,b)
    for z in [.1,1.06]:beam('Negro',(*a,height+z),(*b,height+z),.05,.055)
    for j,p in enumerate(np.linspace(a,b,math.ceil(length/.136)+1)[:-1]):
        beam('Negro',(*p,height),(*p,height+1.06),.052 if j%10==0 else .025)

# Apoyos principales y cabezales con cartelas en voladizo.
for s in np.linspace(25.8,L-.45,12):
    for u in [-2.92,0,2.92]:
        beam('Humedad',(s,u,-.08),(s,u,.55),.48)
        beam('Hormigon',(s,u,.55),(s,u,height-.48),.48)
    for sign in [-1,1]:
        beam('Hormigon',(s,sign*2.86,height-1.15),(s,sign*3.72,height-.41),.44,.27)
    beam('Hormigon',(s,-3.83,height-.51),(s,3.83,height-.51),.54,.34)
for u in [-2.92,0,2.92]:
    for z,h in [(.74,.34),(height-.56,.43)]:
        beam('Hormigon',(22,u,z),(L,u,z),.38,h)
# Bastidor abierto de acero bajo la pasarela.
for s in [20,24]:
    for u in (-2.92,2.92):beam('Hormigon',(s,u,.25),(s,u,height-.34),.48)
for j in [-1,1]:
    stations=[turn+i*along+j*across*1.26 for i in np.linspace(3.8,18.2,6)]
    for p in stations:beam('Negro',(*p,-.06),(*p,height-.18),.12)
    for a,b in zip(stations,stations[1:]):
        beam('Negro',(*a,.15),(*b,height-.27),.06)
        beam('Negro',(*b,.15),(*a,height-.27),.06)
        for y in [.84,height-.27]:beam('Negro',(*a,y),(*b,y),.12,.18)
    for s in [L+.25,L+3.08]:
        beam('Negro',(s,3.45*j,-.05),(s,3.45*j,height-.18),.13)
    beam('Negro',(L,3.45*j,height-.28),(L+3.3,3.45*j,height-.28),.15)
for t in np.linspace(3.8,18.2,6):
    q=turn+t*along
    w=1.63
    beam('Negro',(*(q-across*w),height-.25),(*(q+across*w),height-.25),.13)
for s in (L+.25,L+3.08):beam('Negro',(s,-3.75,height-.31),(s,3.75,height-.31),.16)

# 163408. Ruina no transitable a estribor del eje B-C, sin unir al tablero.
rng=np.random.default_rng(163408)
def ruin(t,u,h):
    return (*(turn+t*along+u*across),h-.26*(u-3.2)-.022*(t-6)+max(0,min(1,h/2))*.88)
for j in range(6):
    a=6+j*2.05;b=a+2.04
    for u,v,h in [(3.15,3.57,2.56),(3.57,5.1,2.19),(5.1,5.48,2.53)]:
        for low,high,mat in [(-.32,1.15,'Humedad'),(1.15,h,'Hormigon')]:
            for i,k in [((a,u),(b,u)),((b,u),(b,v)),((b,v),(a,v)),((a,v),(a,u))]:
                face(mat,[ruin(*i,low),ruin(*k,low),ruin(*k,high),ruin(*i,high)],[*across,0])
        face('Hormigon',[ruin(a,u,h),ruin(b,u,h),ruin(b,v,h),ruin(a,v,h)],[0,0,1])
    for k in range(18):
        t=rng.uniform(a,b);u=rng.uniform(3.6,5.06)
        for i in range(6):
            face('Hierba',[ruin(t-.045,u,2.18),ruin(t+.045,u,2.18),ruin(t+rng.uniform(-.16,.16),u+rng.uniform(-.16,.16),rng.uniform(2.4,2.8))],[0,0,1])

# Mástiles blancos, cruceta superior, brazo interior y cabeza plana.
for s,side in lights:
    u=3.29*side
    barrier((s-.13,u),(s+.13,u))
    beam('Hormigon',(s,u,height),(s,u,height+.22),.42)
    pipe('Blanco',(s,u,height+.2),(s,u,height+5.85),.057)
    pipe('Blanco',(s,u-.95,height+5.32),(s,u+.95,height+5.32),.034)
    for h in [-.93,.93,0]:
        pipe('Blanco',(s,u+h,height+5.32),(s,u+h,height+5.49),.041)
    pipe('Blanco',(s,u,height+3.82),(s,u-side*.75,height+4.04),.042)
    beam('Blanco',(s,u-side*.65,height+4.04),(s,u-side*1.16,height+4.04),.19,.085)
    beam('Negro',(s,u-side*.7,height+3.987),(s,u-side*1.11,height+3.987),.14,.024)

contact=union_all([Polygon([(x,z) for x,y,z in tri]) for tri in floor])
assert contact.geom_type=='Polygon' and len(contact.interiors)==1, 'Revisar juntas de piso'
for name,(positions,normals,uvs,indices) in batches.items():
    assert len(positions)<65536 and np.isfinite(positions).all()
    # Variación del material por altura y posición, sin desplazar los apoyos.
    x,y,z=np.array(positions).T
    tone=.96+.035*np.sin(.77*x+.52*z)+.021*np.cos(2.3*z-.65*x)
    if name in ('Hormigon','Humedad','Negro','Canto'):
        tone*=1-.29*np.clip((1.35-y)/.93,0,1)
        tone*=1-.22*np.exp(-((y-(height-.43))/.30)**2)
    if name=='Tablas':
        tone*=.92+.08*np.cos(.76*x+1.21*z)
    tint=np.clip(tone[:,None]*np.array([1.,.99,.975]),0,1)
    prim=dict(attributes=dict(POSITION=accessor(positions,'VEC3'),NORMAL=accessor(normals,'VEC3'),
                              TEXCOORD_0=accessor(uvs,'VEC2'),COLOR_0=accessor(tint,'VEC3')),
              indices=accessor(indices,'SCALAR'),material=mats[name])
    doc['scenes'][0]['nodes'].append(len(doc['nodes']))
    doc['nodes'].append(dict(name=name,mesh=len(doc['meshes'])))
    doc['meshes'].append(dict(name=name,primitives=[prim]))
binary.extend(b'\0'*(-len(binary)%4))
doc['buffers']=[dict(byteLength=len(binary))]
meta=json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
meta+=b' '*(-len(meta)%4)
glb=struct.pack('<4sIIII',b'glTF',2,28+len(meta)+len(binary),len(meta),0x4e4f534a)+meta+struct.pack('<I4s',len(binary),b'BIN\0')+binary
(root/'muelle.glb').write_bytes(glb)
collider=dict(id='184516327',anchor=A.tolist(),floor=floor,walls=walls,benchY=height,sha256=hashlib.sha256(glb).hexdigest())
(root/'muelle.json').write_text(json.dumps(collider,separators=(',',':')),encoding='utf8')
print(len(glb),sum(len(b[3])//3 for b in batches.values()),len(floor),len(walls),wood.wkt[:350])
