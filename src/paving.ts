import road from '../runtime/vialidad.json'
import bay from '../runtime/ensenada.json'
import pier from '../runtime/muelle2.json'
import beach from '../runtime/playa.json'
import {beachHeight,stepHeight} from './beach'
import {coastFinish} from './coast'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Sector} from './data'
import type {Surface} from './surface'

type Factory = (name:string,positions:number[],indices:number[],body?:string)=>Mesh

export function addPaving(paving:Sector['paving'],s:Surface,mesh:Factory,finish:ReturnType<typeof coastFinish>){
  // Capas enrasadas sobre las mismas caras transitables de P05.
  for(const [key,part] of Object.entries(road.layers)){
    const positions=part.vertices.flatMap(([x,z])=>[x!,beachHeight(s,x!,z!)+(key==='solera'?.188:.018),z!])
    const indices=part.indices.slice()
    if(key==='solera'){
      // Cerrar las caras laterales solo en las aristas libres.
      const edges=new Set<number>(),n=positions.length/3
      for(let i=0;i<indices.length;i++){
        const a=indices[i]!,b=indices[i-i%3+(i+1)%3]!
        if(!edges.delete(b*n+a))edges.add(a*n+b)
      }
      positions.push(...positions.map((v,i)=>i%3===1?v-.198:v))
      for(const edge of edges){
        const a=Math.floor(edge/n),b=edge%n
        indices.push(a,b,a+n,a+n,b,b+n)
      }
    }
    const strip=mesh('P08H:'+key,positions,indices)
    finish(strip,key,positions)
    if(key==='calzada'||key==='acera'){
      const tile=key==='calzada'?3.5:1.45
      strip.setVerticesData('uv',road.layers[key].uv.flatMap(([u,v])=>[u!/tile,v!/tile]))
    }
    if(key==='solera')strip.metadata={curbs:road.curbLines}
    strip.receiveShadows=true
    strip.isPickable=false
    strip.freezeWorldMatrix()
  }
  const cuts:Record<string,number[]>=bay.skip
  for(const [id,part] of Object.entries({...paving.meshes,...beach})){
    const positions:number[]=[]
    const anchor=part.ancla
    const key=anchor?'madera':id
    for(const point of part.vertices){
      const x=point[0]!, z=point[1]!
      // En la junta se usa la misma cara DSM que en el acceso terrestre.
      const onCoast=anchor && s.coast.slice(1).some(([a,b],i)=>{
        const [u,v]=s.coast[i]!
        const t=(z-v)/(b-v)
        return t>=-1e-6 && t<=1.000001 && Math.abs(x-u-t*(a-u))<.0001
      })
      const y=anchor && !onCoast?s.height(anchor[0]!,anchor[1]!):['playa','borde','verde','rojizo','grada','inferior','suelo'].includes(key)?stepHeight(s,x,z,key):s.height(x,z)
      positions.push(x,y,z)
    }
    if(id===pier.id)positions.splice(0,positions.length,...pier.deck.flatMap(([x,z,y])=>[x!,y!,z!]))
    const skipped=new Set(cuts[id])
    const indices=id===pier.id?pier.indices:skipped.size?part.indices.filter((_,i)=>!skipped.has(Math.floor(i/3))):part.indices
    const m=mesh('P05:'+id,positions,indices)
    finish(m,key==='verde'?'parque':key==='borde'?'playa':key==='grada'||key==='inferior'?'rojizo':key,positions)
    m.checkCollisions=true
    m.freezeWorldMatrix()
  }
  for(const [key,kind] of [['paseo','sendero'],['cala','playa'],['resto','suelo'],['acceso','sendero'],['cesped','parque'],['guia','franja']] as const){
    const part=bay[key]
    const positions=part.vertices.flatMap(([x,z,y])=>[x!,y!,z!])
    const m=mesh('P05:'+key,positions,part.indices)
    finish(m,kind,positions)
    m.checkCollisions=true
    m.freezeWorldMatrix()
  }
}
