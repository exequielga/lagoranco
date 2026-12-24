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
    # 110958: la banda se interna entre el borde y las bancas.
    run=LineString(edge.coords[:2])
    along=np.diff(np.array(run.coords),axis=0)[0]/run.length
    inward=np.array([along[1],-along[0]])
    def at(d,w):
        return np.array(run.coords[-1])-along*d+inward*w
    curve=LineString([at(d,w) for d,w in [(43,1.5),(34,2.15),(20,2.15),(13,2.27),(9,2.24),(5,1.87),(2,1.5)]])
    stripes=[sh.union_all([substring(guide,0,run.length-43),curve,
                          substring(guide,run.length-2,guide.length)]).buffer(.19)]
    warnings=[]
    for item in benches:
        if item['id'] not in ('banca-2','banca-3','banca-4'):continue
        pos=Point(item['xz'])
        # Radio en función de la envolvente del banco ya modelado.
        pockets.append(pos.buffer(item['dimensiones_m'][0]*.79,quad_segs=20))
        d=run.length-run.project(pos)
        # Piezas de alerta en ambos extremos y en la interseccion.
        for w in [.72,2.88]:
            warnings.append(LineString([at(d-.29,w),at(d+.29,w)]).buffer(.22,cap_style='flat'))
        w=curve.interpolate(curve.project(pos))
        warnings.append(LineString([np.array(w.coords[0])-.19*inward,
                                    np.array(w.coords[0])+.19*inward]).buffer(.095,cap_style='flat'))
        stripes.append(LineString([at(d,.72),at(d,2.88)]).buffer(.071,cap_style='flat'))
    pockets.append(Polygon([at(43,0),at(43,3),at(30,4.35),at(10,4.35),at(1,3),at(1,0)]))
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
    # Cerrar hasta la junta terrestre del paseo elevado P08E.1.
    axis=np.array(pier.coords[0])-np.array(pier.coords[-1])
    if axis[1]<0:axis=-axis
    axis/=np.linalg.norm(axis)
    origin=np.array(pier.intersection(coast).coords[0])
    def side(r,d):
        return origin+r*np.array([axis[1],-axis[0]])+d*axis
    apron=Polygon([side(r,d) for r,d in [(1.5,-.68),(7,-.68),(7,1.25),(67,1.25),(67,-2.3),(10,-6.6),(1.5,-5)]])
    outer=outer.union(apron)
    # La guia dobla hacia la conexion existente del patio.
    bend=[side(55+12*t,-.35-1.65*t*t) for t in np.linspace(0,1,17)]
    ribbon=LineString([side(0,-2.3),side(6,-2.3),side(12,-.35),*bend])
    stripes.append(ribbon.buffer(.18,cap_style='flat'))
    return outer,strip,sh.union_all(stripes),sh.union_all(warnings),rail,guide
