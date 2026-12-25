"""P09B. Ejecutar con .venv y la carpeta privada Lago_Ranco_3D y el GeoTIFF ampliado."""
from pathlib import Path
import sys,json,struct
import numpy as np
import rasterio
import shapely as sh
from pyproj import Transformer

base=Path(sys.argv[1])
runtime=Path('runtime')
sector=json.loads(Path('src/sector.json').read_bytes())
origin=np.array(sector['origen_EN'])
manifest=json.loads((runtime/'muelle-costanera/world-manifest.json').read_bytes())
local=sh.box(*manifest['visual']['xz'])
water=json.loads((base/'01_cartografia/lago_ranco_cuerpo_agua_completo.geojson').read_bytes())
source=sh.union_all([sh.geometry.shape(f['geometry']) for f in water['features']])
assert source.is_valid
def project(g,crs):
    tr=Transformer.from_crs(crs,32718,always_xy=True)
    return sh.transform(g,lambda xy:np.column_stack(tr.transform(*xy.T))-origin)
lake=project(source,4326)
with rasterio.open(sys.argv[2]) as dem:
    with rasterio.open(base/'03_terreno/lago_ranco_entorno_dem_30m.tif') as old:
        assert dem.crs==old.crs and np.allclose(dem.res,old.res)
        window=dem.window(*old.bounds).round_offsets().round_lengths()
        assert dem.window_transform(window).almost_equals(old.transform)
        delta=np.abs(dem.read(1,window=window)-old.read(1))
        print('Max delta',delta.max(),delta.size)
        assert delta.max()==0
    samples=dem.read(1,masked=True)
    assert not np.ma.getmaskarray(samples).any() and np.isfinite(samples).all()
    t=dem.transform
    assert t.b==t.d==0
    back=Transformer.from_crs(32718,dem.crs,always_xy=True)
    extent=sh.box(*(t*(.5,.5)),*(t*(dem.width-.5,dem.height-.5)))
    footprint=project(sh.segmentize(extent,extent.length/400),dem.crs)
    coverage=project(sh.segmentize(sh.box(*dem.bounds),extent.length/400),dem.crs)
assert footprint.covers(lake)
print('DSM',samples.shape,samples.min(),samples.max(),footprint.bounds)
print('km2',lake.area/1e6,lake.intersection(coverage).area/1e6)
def heights(xz):
    u,v=back.transform(*(xz+origin).T)
    col,row=~t*(u,v)
    col=np.clip(col-.5,0,samples.shape[1]-1.00001)
    row=np.clip(row-.5,0,samples.shape[0]-1.00001)
    i,j=col.astype(int),row.astype(int)
    a,b=col-i,row-j
    h=samples.data
    return ((1-a)*h[j,i]+a*h[j,i+1])*(1-b)+((1-a)*h[j+1,i]+a*h[j+1,i+1])*b

# Anillos fijos de detalle decreciente desde el sector. Sin extrapolar fuera del DSM.
land=footprint.difference(lake).difference(local)
cx,cz=local.centroid.coords[0]
def ring(r):return sh.box(cx-r,cz-r,cx+r,cz+r)
def triangles(poly):
    faces=sh.get_parts(sh.constrained_delaunay_triangles(poly))
    return sh.get_coordinates(sh.orient_polygons(faces)).reshape(-1,4,2)[:,:3]
parts=[]
for low,high,stride in [(0,1350,30),(1350,5400,90),(5400,54000,270)]:
    zone=land.intersection(ring(high))
    if low:zone=zone.difference(ring(low))
    x,z=np.meshgrid(np.arange(-high,high,stride)+cx,np.arange(-high,high,stride)+cz)
    cells=sh.box(x,z,x+stride,z+stride).ravel()
    sh.prepare(zone)
    cells=cells[sh.intersects(zone,cells)]
    cuts=sh.intersection(cells,zone)
    # Conservar nodos comunes en cambios de resolucion.
    if low:
        seam=sh.intersects(cuts,ring(low).boundary)
        nodes=sh.extract_unique_points(sh.segmentize(ring(low).boundary,stride/3))
        cuts[seam]=sh.snap(cuts[seam],nodes,.00001)
    parts.append(triangles(cuts))
assert abs(sum(sh.area(sh.polygons(p)).sum() for p in parts)-land.area)<1
waterMesh=triangles(lake.difference(local))
assert abs(sh.area(sh.polygons(waterMesh)).sum()-lake.difference(local).area)<1
with (runtime/'entorno.bin').open('wb') as out:
    for k,tris in enumerate([waterMesh,np.concatenate(parts)]):
        xz,idx=np.unique(tris.reshape(-1,2).round(4),axis=0,return_inverse=True)
        y=heights(xz) if k else np.zeros(len(xz))
        xyz=np.column_stack([xz[:,0],y,xz[:,1]])
        if k:
            # Cierre visual entre el DSM y la cota P04, sin continuar bajo el lago.
            faces=idx.reshape(-1,3)
            links=np.vstack([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]])
            edges,counts=np.unique(np.sort(links,axis=1),axis=0,return_counts=True)
            border=edges[counts==1]
            bank=sh.buffer(lake.boundary,.002)
            sh.prepare(bank)
            border=border[sh.contains_xy(bank,*xz[border].mean(axis=1).T)]
            ids,reverse=np.unique(border,return_inverse=True)
            b,c=border.T
            u,v=reverse.reshape(-1,2).T+len(xyz)
            basepoints=xyz[ids].copy()
            basepoints[:,1]=62.5
            xyz=np.vstack([xyz,basepoints])
            idx=np.vstack([faces,np.column_stack([b,c,u]),np.column_stack([u,c,v])])
        assert idx.max()<len(xyz) and np.isfinite(xyz).all()
        out.write(struct.pack('<II',len(xyz),idx.size))
        out.write(xyz.astype('<f4').tobytes())
        out.write(idx.astype('<u4').tobytes())
        print(len(xyz),idx.size//3,y.min(),y.max())

