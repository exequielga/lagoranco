import {RawTexture} from '@babylonjs/core/Materials/Textures/rawTexture'
import {Texture} from '@babylonjs/core/Materials/Textures/texture'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Scene} from '@babylonjs/core/scene'

// Cortes de las mallas ya instaladas con la cota local del lago.
// Sólo se rasterizan una vez. No hay captura de profundidad por cuadro.
function cuts(scene:Scene){
  const points:Vector3[]=[]
  const a=new Vector3(),b=new Vector3()
  for(const m of scene.meshes){
    if(!(m instanceof Mesh)||!/^(Humedad$|Negro$|Soporte-|Enrocado |Piedras de la ensenada)/.test(m.name))continue
    const p=m.getVerticesData('position'),ix=m.getIndices()
    if(!p||!ix)continue
    const world=m.computeWorldMatrix(true)
    const matrices=m.hasThinInstances?m.thinInstanceGetWorldMatrices():[world]
    for(const matrix of matrices){
      const transform=m.hasThinInstances?matrix.multiply(world):matrix
      for(let i=0;i<ix.length;i+=3){
        for(let j=0;j<3;j++){
          const u=3*ix[i+j]!,v=3*ix[i+(j+1)%3]!
          Vector3.TransformCoordinatesFromFloatsToRef(p[u]!,p[u+1]!,p[u+2]!,transform,a)
          Vector3.TransformCoordinatesFromFloatsToRef(p[v]!,p[v+1]!,p[v+2]!,transform,b)
          if((a.y>0)===(b.y>0))continue
          points.push(Vector3.Lerp(a,b,a.y/(a.y-b.y)))
        }
      }
    }
  }
  return points
}

// R = proximidad a la línea de contacto. GBA = grava periódica con
// relieve aparente y variación de tono.
export function waterSurface(scene:Scene){
  const n=512,data=new Uint8Array(n*n*4)
  const points=cuts(scene)
  const min=new Vector3(Infinity,0,Infinity),max=min.negate()
  for(const p of points){min.minimizeInPlace(p);max.maximizeInPlace(p)}
  if(!points.length)min.setAll(0)
  const size=points.length?Math.max(max.x-min.x,max.z-min.z)+6:1
  const unit=n/size
  const radius=Math.ceil(unit*1.35)
  function stamp(x:number,z:number){
    for(let j=Math.max(0,Math.floor(z)-radius);j<=Math.min(n-1,Math.ceil(z)+radius);j++){
      for(let i=Math.max(0,Math.floor(x)-radius);i<=Math.min(n-1,Math.ceil(x)+radius);i++){
        const k=(j*n+i)*4
        const proximity=1-Math.sqrt((i+.5-x)**2+(j+.5-z)**2)/radius
        if(proximity>0)data[k]=Math.max(data[k]!,Math.round(255*proximity))
      }
    }
  }
  min.x-=3;min.z-=3
  if(points.length)for(let i=0;i<points.length;i+=2){
    const a=points[i]!,b=points[i+1]!
    const count=Math.max(1,Math.ceil(Vector3.Distance(a,b)*unit))
    for(let j=0;j<=count;j++)stamp((a.x-min.x+(b.x-a.x)*j/count)*unit,(a.z-min.z+(b.z-a.z)*j/count)*unit)
  }
  let seed=1210
  function random(){return (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296}
  const cells=32,sites=Float32Array.from({length:cells*cells*3},random)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const k=(y*n+x)*4,u=x*cells/n,v=y*cells/n
    let best=4,next=4,tone=0,light=0
    for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++)for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++){
      const id=((j+cells)%cells*cells+(i+cells)%cells)*3
      const dx=u-i-.1-.8*sites[id]!,dz=v-j-.1-.8*sites[id+1]!
      const d=dx*dx+dz*dz
      if(d<best){
        next=best;best=d;tone=sites[id+2]!;light=-dx*.6+dz*.45
      }else next=Math.min(next,d)
    }
    const round=Math.min(1,(next-best)*5)
    data[k+1]=Math.max(12,Math.min(245,(66+108*tone+light*93)*(.54+.46*round)+random()*20))
    data[k+2]=Math.round(255*tone)
    data[k+3]=Math.round(255*round)
  }
  const texture=RawTexture.CreateRGBATexture(data,n,n,scene,true,false,Texture.TRILINEAR_SAMPLINGMODE)
  texture.name='Contactos y grava lacustre'
  texture.wrapU=texture.wrapV=Texture.WRAP_ADDRESSMODE
  texture.gammaSpace=false
  return {texture,limits:new Vector3(min.x,min.z,1/size)}
}
