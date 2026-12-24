"""P08A.1. Interpretación visual limitada al corredor de 214027."""
from shapely.geometry import LineString, Polygon, Point
from shapely.ops import substring
import shapely as sh
import numpy as np

def promenade(coast,paths,inventory,width):
    # No desplazar los nodos de OSM ni modificar el agua.
    edge=LineString(coast.coords[2:5])
    pier=next(sh.geometry.shape(f['geom']) for f in paths if f['id']=='184516326')
    inside=next(sh.geometry.shape(f['geom']) for f in paths if f['id']=='1175111770')
    # El paseo llega al eje terrestre del segundo muelle.
    middle=edge.offset_curve(-width/2,quad_segs=16)
    crossing=middle.intersection(pier)
    assert crossing.geom_type=='Point'
    middle=substring(middle,0,middle.project(crossing))
    join=substring(pier,pier.project(crossing),pier.length)
    curb=edge.offset_curve(-.14)
    rail=substring(curb,0,curb.project(curb.intersection(pier))-width/2-.15)
    line=LineString([*middle.coords,*list(join.coords)[1:]])
    benches=inventory['instancias']
    pockets=[]
    # Redondear la franja dentro del pavimento en el cambio de dirección.
    radius=min(width*.72,join.length/3)
    lead=substring(middle,0,middle.length-radius)
    tail=substring(join,radius,join.length)
    a,b,c=np.array(lead.coords[-1]),np.array(crossing.coords[0]),np.array(tail.coords[0])
    arc=[(1-t)**2*a+2*t*(1-t)*b+t*t*c for t in np.linspace(0,1,17)]
    guide=LineString([*lead.coords[:-1],*arc,*tail.coords[1:]])
    stripes=[guide.buffer(.14,cap_style='flat')]
    warnings=[]
    for item in benches:
        if item['id'] not in ('banca-2','banca-3','banca-4'):continue
        pos=Point(item['xz'])
        # Radio en función de la envolvente del banco ya modelado.
        pockets.append(pos.buffer(item['dimensiones_m'][0]*.79,quad_segs=20))
        foot=middle.interpolate(middle.project(pos))
        normal=np.array(pos.coords[0])-np.array(foot.coords[0])
        normal/=np.linalg.norm(normal)
        # Remates claros transversales junto al agua visibles en 214027 y 214048.
        tip=np.array(foot.coords[0])-.94*normal
        transverse=np.array([-normal[1],normal[0]])*.38
        warnings.append(LineString([tip-transverse,tip+transverse]).buffer(.135,cap_style='flat'))
        stripes.append(LineString([np.array(foot.coords[0])-.94*normal,
                                     np.array(pos.coords[0])-.54*normal]).buffer(.134,cap_style='flat'))
    beachside=edge.buffer(width,single_sided=False,cap_style='flat')
    # Recortar el extremo junto al muelle secundario para conservar su pasarela.
    approach=line.buffer(width/2,quad_segs=20)
    outer=sh.union_all([approach,beachside.intersection(middle.buffer(width*.67)),*pockets])
    outer=outer.buffer(width*.8,quad_segs=20).buffer(-width*.8,quad_segs=20)
    # Entre el borde y el eje interior hasta la proyección del primer vértice.
    inland=substring(inside,0,inside.project(Point(edge.coords[0])))
    # La banda interior continúa por el eje observado, hasta el nudo del muelle.
    stripes.append(inland.buffer(.14,cap_style='flat'))
    strip=Polygon([*middle.coords,*list(join.coords)[1:],*list(inland.coords)[1:]])
    assert strip.is_valid
    return outer,strip,sh.union_all(stripes),sh.union_all(warnings),rail,guide
