import {coastFinish} from './coast'
import type {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Sector} from './data'
import type {Surface} from './surface'

type Factory = (name:string,positions:number[],indices:number[],body?:string)=>Mesh

export function addPaving(paving:Sector['paving'],s:Surface,mesh:Factory,finish:ReturnType<typeof coastFinish>){
  for(const [id,part] of Object.entries(paving.meshes)){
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
      const y=anchor && !onCoast?s.height(anchor[0]!,anchor[1]!):s.height(x,z)
      positions.push(x,y,z)
    }
    const m=mesh('P05:'+id,positions,part.indices)
    finish(m,key,positions)
    m.checkCollisions=true
    m.freezeWorldMatrix()
  }
}
