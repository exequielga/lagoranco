"""Corredor oriental, ejecutar con .venv desde la raíz."""
from pathlib import Path
import json
import zipfile,shapely as sh,numpy as np
from pyproj import Transformer
tr=Transformer.from_crs(4326,32718,always_xy=True)
z=zipfile.ZipFile(next(Path('.').glob('*.zip')))
def features(k):
 for f in json.load(z.open(next(n for n in z.namelist() if n.endswith(k+'.geojson'))))['features']:
  g=sh.transform(sh.geometry.shape(f['geometry']),lambda xy:np.column_stack(tr.transform(*xy.T))-[713990.327,5533494.957])
  yield f['properties'],g

from shapely.ops import substring
from shapely.geometry import LineString,Polygon,Point
def read(name):return json.loads(Path('runtime/'+name+'.json').read_bytes())
roads={r['osm_id']:g for r,g in features('calles_caminos')}
access=roads['1175111763']
track=roads['448308103']
assert access.coords[-1]==track.coords[0]
lake=next(g for r,g in features('lago_ranco_cuerpo_agua_completo') if g.area>1e6)
# Junta del borde norte de P08H con el eje de P03.
axis=LineString([(765.08,412.08),*access.coords])
L=axis.length
def pt(t,d=0):
    a=np.array(axis.interpolate(max(0,t-.5)).coords[0])
    b=np.array(axis.interpolate(min(L,t+.5)).coords[0])
    dx,dz=(b-a)/np.linalg.norm(b-a)
    return np.array(axis.interpolate(t).coords[0])+d*np.array([-dz,dx])
def band(a,b,l,r):
    line=substring(axis,a,b)
    return Polygon([*line.offset_curve(l).coords,*list(line.offset_curve(r).coords)[::-1]]).buffer(0)
def cross(t,d,e):return LineString([pt(t,d),pt(t,e)])
def merge(parts):return sh.union_all(parts)
def footprint(layer):
    return merge(sh.polygons(np.array(layer['vertices'])[np.array(layer['indices']).reshape(-1,3)]))
existing=merge([footprint(layer) for layer in read('vialidad')['layers'].values()])
lot=merge([band(a,b,3.5,8.5) for a,b in [(1,65),(L-90,L-27)]])
marks=merge([cross(t,3.5,8.5).buffer(.06,cap_style='flat') for a,b in [(1,65),(L-90,L-27)] for t in np.linspace(a,b,26)])
# La franja peatonal se estrecha fuera de los aparcamientos.
walk=LineString([pt(t,9.95-5*min(1,max(0,(t-65)/14),max(0,(L-90-t)/14))) for t in np.linspace(0,L-13,145)])
apron=Point(pt(L-9)).buffer(8.6)
deck=band(L-27,L-6,8.55,15.5)|band(L-11,L-6,7.4,10)
beds=[Point(pt(L-i,12.6)).buffer(.78,cap_style='square') for i in (11,21)]
gravel=substring(track,0,31).buffer(2.55)
grass=band(0,L,3.5,46)-lake
# No recubrir la playa P08G ni edificios existentes.
grass-=merge([footprint(read('playa')[k]) for k in ('playa','rojizo','grada','inferior','verde')])
for b in read('muelle-costanera/huellas'):
    grass-=sh.geometry.shape(b['geom'])
yellow=apron.boundary.buffer(.135)-axis.buffer(3.6)-gravel-deck
layers=[('amarillo',yellow),('madera',deck-merge(beds)),('pintura',marks),('estacionamiento',lot),
 ('franja',walk.buffer(.17)),('acera',walk.buffer(1.22)),('calzada',axis.buffer(3.5,cap_style='flat')|apron),
 ('ripio',gravel),('roca',grass&lake.buffer(2.5)),('parque',grass)]
dem=read('muelle-costanera/elevacion')
p=np.array(dem['positions']).reshape(-1,3)
tri=p[np.array(dem['indices']).reshape(-1,3)]
def height(x,z):
    i,j=(x-p[0,0])/30,(p[0,2]-z)/30
    r,c=int(j),int(i)
    i-=c;j-=r
    a,b,d,e=p.reshape(*dem['shape'],3)[r:r+2,c:c+2,1].flatten()
    return (a*(1-i-j)+b*i+d*j if i+j<=1 else e*(i+j-1)+d*(1-i)+b*(1-j))
with open('runtime/entorno.bin','rb') as f:
    for _ in range(2):
        n,l=np.fromfile(f,'u4',2)
        v=np.fromfile(f,'f4',n*3).reshape(-1,3).astype(float)
        idx=np.fromfile(f,'u4',l).reshape(-1,3)
    for row in v:
        if abs(row[0]-929.673)<.001 and 400<row[2]<530:row[1]=height(row[0],row[2])
# Corrección local del peralte espurio del DSM en la explanada.
# Promedio del eje a ambos lados del acceso, sin desplazar la línea de agua.

level=[]
for t in v[idx]:
    if t[:,0].min()>1093 or t[:,0].max()<1078:continue
    for d in (0,17):
        q=pt(L-d)
        if Polygon(t[:,[0,2]]).contains(Point(q)):
            level.append(np.dot([*q,1],np.linalg.solve(np.column_stack([t[:,0],t[:,2],np.ones(3)]),t[:,1])))
assert len(level)==2
patch=dict(remove=[],points=[],faces=[])
region=[]
center=substring(axis,L-27,L).union(substring(track,0,5))
for index,t in enumerate(v[idx]):
    if t[:,0].max()<995 or t[:,0].min()>1160 or t[:,2].max()<390 or t[:,2].min()>610:
        if t[:,0].max()>750 and t[:,0].min()<1160: region.append(t)
        continue
    if center.distance(Polygon(t[:,[0,2]]))>27:
        region.append(t)
        continue
    patch['remove'].append(index)
    rows=[]
    for a in range(17):
        row=[]
        for b in range(17-a):
            x,h,zv=(a*t[0]+b*t[1]+(16-a-b)*t[2])/16
            q=Point(x,zv)
            weight=np.clip((26-center.distance(q))/10,0,1)*min(1,lake.distance(q)/7)
            row.append(len(patch['points']))
            patch['points'].append([x,h+weight*(np.mean(level)-h),zv])
        rows.append(row)
    for a,row in enumerate(rows[:-1]):
        for b in range(len(row)-1):
            patch['faces'].extend([row[b],rows[a+1][b],row[b+1]])
            if b<len(row)-2:patch['faces'].extend([rows[a+1][b],rows[a+1][b+1],row[b+1]])
region=np.concatenate([np.array(region),np.array(patch['points'])[np.array(patch['faces']).reshape(-1,3)]])
patch['points']=np.round(patch['points'],5).flatten().tolist()
grid=[]
for group,limit in [(tri,sh.box(750,390,929.673,600)),(region,sh.box(929.673,390,1160,610))]:
    for t in group[(group[:,:,0].max(1)>750)&(group[:,:,0].min(1)<1160)&(group[:,:,2].max(1)>390)&(group[:,:,2].min(1)<610)]:
        poly=Polygon(t[:,[0,2]]).intersection(limit)
        if poly.area>.00001:
            grid.append((poly,np.linalg.solve(np.column_stack([t[:,0],t[:,2],np.ones(3)]),t[:,1]-62.5)))
tree=sh.STRtree([face for face,_ in grid])
def y(p):
    coef=grid[tree.nearest(Point(p))][1]
    return float(np.dot([*p,1],coef))
def xyz(p):return [round(float(p[0]),4),round(y(p)+.046,4),round(float(p[1]),4)]
result={}
covered=existing
for name,poly in layers:
    geom=(poly-covered)-lake
    covered=covered.union(poly)
    vertices={};indices=[]
    for index in tree.query(geom,predicate='intersects'):
        face,coef=grid[index]
        for t in sh.constrained_delaunay_triangles(geom.intersection(face)).geoms:
            if t.area<.000001:continue
            for x,zv in list(sh.orient_polygons(t).exterior.coords)[:3]:
                h=np.dot([x,zv,1],coef)+(.129 if name=='amarillo' else .046)
                indices.append(vertices.setdefault((round(x,4),round(h,4),round(zv,4)),len(vertices)))
    result[name]=dict(vertices=list(vertices),indices=indices)
def site(t,d):
    pos=pt(t,d)
    angle=np.arctan2(*(pt(min(t+.5,L))-pt(t-.5))[::-1])
    return [*xyz(pos),round(float(-angle),5)]
trees=[[*site(L-i,12.6),.33] for i in [11,21]]
for sign in [-1,1]:
    for row in range(3):
        for k in range(8):
            p=np.array(track.interpolate(2+4*k+row).coords[0])+np.array([-.61,.79])*sign*(7.8+4*row+np.sin(k))
            if not lake.intersects(Point(p)) and not apron.intersects(Point(p)):
                trees.append([*xyz(p),k,.78+.22*np.cos(k+row)])
# 172315: paso transversal entre la grada y la senda del patio.
link=sh.box(680,405,681.45,417)-footprint(read('p05')['meshes']['sendero'])
verts=[]
for t in [face for k in ('verde','suelo') for green in [read('playa')[k]] for face in sh.polygons(np.array(green['vertices'])[np.array(green['indices']).reshape(-1,3)])]:
    if not t.intersects(link):continue
    for part in sh.constrained_delaunay_triangles(t.intersection(link)).geoms:
        verts.extend([round(x,5),0,round(zv,5)] for x,zv in list(sh.orient_polygons(part).exterior.coords)[:3])
result['sendero']=dict(vertices=verts,indices=list(range(len(verts))))
fence=[xyz(track.offset_curve(-3.1).interpolate(i).coords[0]) for i in range(7,31,3)]
out=dict(fence=fence,patch=patch,layers=result,gate=site(L,0),trees=trees,lamps=[site(t,walk.distance(Point(pt(t)))+1.88) for t in range(12,int(L)-24,25)]+[site(L-4,6)],
    seats=[site(L-i,13.6) for i in [8,16,24]],flowers=[site(L-i,12.5) for i in [29,31,33]],
    rails=[site(L-i,15.38) for i in range(6,28,3)],bins=[site(60,11.65),site(L-46,12.1)],
    approach=site(L-17,0),route=[xyz(p) for p in walk.coords]+[xyz(pt(L-i,d)) for i,d in [(9,9.45),(9,6),(6,2),(0,0)]])
Path('runtime/parque.json').write_text(json.dumps(out,separators=(',',':')))
print(L,out['gate'],out['approach'],out['seats'],out['rails'])
