import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { settings, speeds } from './config'

export function angleTowards(current:number, target:number, dt:number) {
  const delta=target-current
  return current+Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-18*dt))
}

export class Gait {
  inCycle=false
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
function legacySampler(groups:AnimationGroup[]){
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

// Fase común desde el apoyo izquierdo. Zancada medida en el rig de referencia.
const strides={Idle:0,Walk:1.32,Jog:2.02,Run:2.93,Sprint:2.45}
const states=['Idle','Walk','Jog','Run','Sprint'] as const
export function mix(speed:number){
  let i=1
  while(i<4&&speed>speeds[states[i]!])i++
  const a=states[i-1]!,b=states[i]!
  const weight=Math.min(1,Math.max(0,(speed-speeds[a])/(speeds[b]-speeds[a])))
  return {a,b,weight,stride:strides[a]+(strides[b]-strides[a])*weight}
}

export function poseSampler(groups:AnimationGroup[],legScale=1){
  if(!groups.some(g=>g.name==='Sprint'))return legacySampler(groups)
  const clips=new Map(groups.map(g=>{
    g.stop()
    const tracks=g.targetedAnimations.map(({target,animation})=>({
      node:target as TransformNode,animation,
      translation:animation.targetProperty==='position'
    }))
    return [g.name,{g,tracks}] as const
  }))
  const channels=clips.get('Idle')!.tracks.map(({node,translation})=>({
    node,translation,fromPosition:node.position.clone(),
    fromRotation:node.rotationQuaternion?.clone()??Quaternion.Identity()
  }))
  for(const [name,{tracks}] of clips){
    if(tracks.length!==channels.length||channels.some((c,i)=>
      c.node!==tracks[i]!.node||c.translation!==tracks[i]!.translation))
      throw Error('Canales incompatibles en '+name)
  }
  // El fundido parte del último muestreo puro, nunca de la corrección de apoyo o asiento.
  const raw=channels.map(c=>c.fromRotation.clone())
  const mixedPosition=Vector3.Zero(),mixedRotation=Quaternion.Identity()
  const intervals:Record<string,[number,number,number]>={
    WalkStart:[.16,.45,.32],RunStart:[.24,.58,.32],
    WalkStop:[.64,.94,.44],RunStop:[.55,.87,.44],
    TurnLeft:[.1,.88,.48],TurnRight:[.1,.88,.48],Turn180:[.08,.96,.72]
  }
  let filtered=0
  let current='',age=0,phase=0,previous=0,peak=0,quiet=0
  return (gait:Gait,dt=0,distance=0,turn=0,reset=false)=>{
    if(reset){current='';filtered=age=phase=previous=peak=quiet=0}
    if(dt<=0&&current)return
    const initial=!current
    const interval=intervals[current]
    const speed=dt>0?distance/dt:0
    const moving=speed>.15
    filtered+=(speed-filtered)*(1-Math.exp(-dt*16))
    const {a,b,weight,stride}=mix(filtered)
    const pace=weight<.5?a:b
    let next=current
    age+=dt
    quiet=moving?0:quiet+dt
    if(!moving){
      if(previous>.15){
        next=peak>4.5?'RunStop':'WalkStop'
        peak=0
      }else if(current==='LookAround'&&age<6.08)next=current
      else if(quiet>=9){next='LookAround';quiet=0}
      else if(!current.endsWith('Stop')||age>=interval![2])next='Idle'
    }else{
      peak=Math.max(peak,speed)
      if(Math.abs(turn)>1.05&&!current.startsWith('Turn'))
        next=Math.abs(turn)>2.45?'Turn180':turn<0?'TurnLeft':'TurnRight'
      else if(current.startsWith('Turn')&&age<interval![2])next=current
      else if(previous<=.15)next=speed>4.5?'RunStart':'WalkStart'
      else if(current==='WalkStart'&&speed>3.6)next='RunStart'
      else if(!current.endsWith('Start')||age>=interval![2])next=pace
    }
    previous=speed
    // Cambiar de pareja de ciclos no reinicia la fase ni congela la pose.
    const cycling=next in strides
    if(next!==current&&cycling&&current in strides)current=next
    if(next!==current){
      for(const [i,c] of channels.entries()){
        c.fromPosition.copyFrom(c.node.position)
        c.fromRotation.copyFrom(raw[i]!)
      }
      age=0
      current=next
    }
    if(moving)phase=(phase+distance/(Math.max(strides.Walk,stride)*legScale))%1
    else if(!moving)phase=0
    gait.inCycle=cycling&&moving
    gait.phase=phase
    const first=clips.get(cycling?a:current)!
    const second=cycling&&weight>.001?clips.get(b):undefined
    function frame(clip:typeof first){
      const {g,tracks}=clip
      const duration=(g.to-g.from)/tracks[0]!.animation.framePerSecond
      const [from,to,seconds]=intervals[current]??[0,1,duration]
      const u=g.name==='Idle'?age/duration%1:cycling?phase:
        from+(to-from)*Math.min(1,age/seconds)
      return g.from+(g.to-g.from)*u
    }
    const f=frame(first),other=second?frame(second):0
    const blend=initial?1:Math.min(1,(age+dt)/.13)
    for(let i=0;i<channels.length;i++){
      const {node,translation,animation}=first.tracks[i]!,source=channels[i]!
      const w=second?.tracks[i]!.animation.evaluate(other)
      const v=w&&weight>.999?w:animation.evaluate(f)
      if(translation){
        if(w&&v!==w)Vector3.LerpToRef(v,w,weight,mixedPosition)
        const result=w&&v!==w?mixedPosition:v
        if(blend===1)node.position.copyFrom(result)
        else Vector3.LerpToRef(source.fromPosition,result,blend,node.position)
      }else{
        if(w&&v!==w)Quaternion.SlerpToRef(v,w,weight,mixedRotation)
        const result=w&&v!==w?mixedRotation:v
        if(blend===1)node.rotationQuaternion!.copyFrom(result)
        else Quaternion.SlerpToRef(source.fromRotation,result,blend,node.rotationQuaternion!)
        raw[i]!.copyFrom(node.rotationQuaternion!.normalize())
      }
    }
  }
}
