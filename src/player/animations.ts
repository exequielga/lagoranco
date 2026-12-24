import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { settings } from './config'

export function angleTowards(current:number, target:number, dt:number) {
  const delta=target-current
  return current+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-18*dt))
}

export class Gait {
  phase=0
  idle=0
  motion=0
  sprint=0
  update(dt:number, distance:number){
    const speed=dt>0?distance/dt:0
    const blend=1-Math.exp(-dt*(speed>.1?19:13))
    this.motion+=(Math.min(1,speed/settings.walk)-this.motion)*blend
    const run=Math.min(1,Math.max(0,(speed-settings.walk)/(settings.run-settings.walk)))
    this.sprint+=(run*run*(3-2*run)-this.sprint)*blend
    // Una vuelta por zancada completa. La fase no avanza contra un límite.
    this.phase=(this.phase+distance/(1.8+1.05*this.sprint))%1
    this.idle=(this.idle+dt/4)%1
  }
}

// Muestrear los tres clips del GLB con la misma fase evita saltos al cambiar de ritmo.
export function poseSampler(groups:AnimationGroup[]){
  const clips=['Idle','Walk','Run'].map(name=>{
    const group=groups.find(g=>g.name===name)
    if(!group) throw Error('Falta la animación '+name)
    group.stop()
    return group
  })
  const channels=clips[1]!.targetedAnimations.map(({target,animation})=>{
    const node=target as TransformNode
    const property=animation.targetProperty
    const tracks=clips.map(g=>g.targetedAnimations.find(t=>t.target===node && t.animation.targetProperty===property)?.animation)
    const rest=node.rotationQuaternion?.clone()??Quaternion.Identity()
    return (gait:Gait)=>{
      const [idle,walk,run]=tracks.map((track,i)=>{
        const clip=clips[i]!
        const frame=clip.from+(clip.to-clip.from)*(i===0?gait.idle:gait.phase)
        return track?.evaluate(frame)??rest
      })
      if(property==='position'){
        node.position.copyFrom(Vector3.Lerp(idle,Vector3.Lerp(walk,run,gait.sprint),gait.motion))
      }else if(property==='rotationQuaternion'){
        node.rotationQuaternion!.copyFrom(Quaternion.Slerp(idle,Quaternion.Slerp(walk,run,gait.sprint),gait.motion))
      }
    }
  })
  return (gait:Gait)=>channels.forEach(sample=>sample(gait))
}
