import {rider} from './rider'
import { atmosphereSettings } from '../environment'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { leg } from './legs'
import '@babylonjs/loaders/glTF'
import '@babylonjs/core/Animations/animatable'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { contactShadow } from './contact'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { Walker } from './controller'
import { settings } from './config'
import { angleTowards, Gait, poseSampler } from './animations'
import { character } from './characters'
import { mobile } from './touch'

// Retarget en el marco local del rig. Acotar la flexión sagital total
// sin suprimir el giro axial ni el balanceo lateral capturados.
function posture(nodes:TransformNode[]){
  const joint=(name:string)=>nodes.find(n=>n.name==='mixamorig:'+name)?.rotationQuaternion
  const hips=joint('Hips')
  const legs=[joint('LeftUpLeg'),joint('RightUpLeg')]
  const chain=['Hips','Spine','Spine1','Spine2','Neck','Head'].map(joint)
  const shoulders=[joint('LeftShoulder'),joint('RightShoulder')]
  const hands=[joint('LeftHand'),joint('RightHand')].map(q=>({q,bind:q?.clone().normalize()}))
  const limits=[.18,.16,.19,.18,.16,.14]
  const total=Quaternion.Identity(),delta=Quaternion.Identity()
  return (speed:number)=>{
    for(const {q,bind} of hands)if(q&&bind)q.copyFrom(bind)
    total.set(0,0,0,1)
    for(const [i,q] of chain.entries()){
      if(!q)continue
      total.multiplyToRef(q,total)
      total.normalize()
      const pitch=Math.atan2(2*(total.w*total.x+total.y*total.z),1-2*(total.x**2+total.z**2))
      const max=limits[i]!+(i?Math.min(1,speed/7)*.14:0)
      const correction=Math.max(-.18,Math.min(max,pitch))-pitch
      if(Math.abs(correction)<1e-5)continue
      Quaternion.RotationYawPitchRollToRef(0,correction,0,delta)
      q.multiplyToRef(delta,q)
      q.normalize()
      total.multiplyToRef(delta,total)
      if(q===hips){
        delta.conjugateInPlace()
        for(const leg of legs)if(leg){delta.multiplyToRef(leg,leg);leg.normalize()}
      }
    }
    for(const q of shoulders)if(q){
      const angle=2*Math.acos(Math.min(1,Math.abs(q.w)))
      if(angle>.52)Quaternion.SlerpToRef(Quaternion.Identity(),q,.52/angle,q)
      q.normalize()
    }
  }
}

export async function avatar(scene:Scene,ground:(x:number,z:number)=>number|undefined,signal:AbortSignal,profile=character(location.search,mobile())){
  const assets=await LoadAssetContainerAsync(profile.url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){assets.dispose();return}
  const root=new TransformNode('Jugador',scene)
  assets.addAllToScene()
  const light=atmosphereSettings(location.search)
  const lite=mobile()||!light.tier
  const sun=new DirectionalLight('Luz del jugador',light.sun.negate(),scene)
  sun.diffuse.set(1,.936,.842)
  sun.intensity=1.35
  sun.includedOnlyMeshes=assets.meshes
  const shadow=contactShadow(scene,ground,assets.transformNodes,sun.direction,lite)
  for(const material of assets.materials){
    if(!(material instanceof PBRMaterial))continue
    if(lite)material.bumpTexture=null
    material.maxSimultaneousLights=2
  }
  for(const mesh of assets.meshes) mesh.isPickable=false
  assets.meshes[0]!.parent=root
  const captured=assets.animationGroups.some(g=>g.name==='Sprint')
  const feet=profile.feet.map(name=>{
    const node=assets.transformNodes.find(t=>t.name===name)
    if(!node) throw Error('Falta '+name)
    return {node,ik:captured?leg(node):undefined,pivot:0,previous:undefined as Vector3|undefined,rest:node.position.clone(),lock:undefined as Vector3|undefined}
  })
  const legScale=(feet[0]?.ik?.length??.87)/.87
  const pose=poseSampler(assets.animationGroups,legScale)
  const align=posture(assets.transformNodes)
  let riding=false,pace=0
  const seated=rider(root,assets.transformNodes)
  let gait=new Gait()
  root.setEnabled(false)
  sun.setEnabled(false)
  let shown=false
  return {
    assets,legScale,
    ride(...args:Parameters<typeof seated>){
      riding=true
      this.show(true)
      shadow(root.position,false)
      pose(gait,0,0,0,true)
      align(0)
      seated(...args)
    },
    get phase(){return gait.phase},
    dispose(){shadow.dispose();sun.dispose();assets.dispose();root.dispose()},
    show(visible:boolean){
      if(visible!==shown){
        shown=visible
        root.setEnabled(visible)
        sun.setEnabled(visible)
      }
      shadow(root.position,visible)
    },
    update(walker:Walker,dx:number,dz:number,dt:number,reset:boolean){
      if(riding)seated.reset()
      reset=reset||riding
      riding=false
      if(reset){gait=new Gait();root.rotation.set(0,walker.yaw,0);feet.forEach(f=>{f.lock=f.previous=undefined})}
      if(!reset&&dt<=0)return
      const distance=Math.hypot(dx,dz)
      const heading=Math.atan2(dx,dz)
      const delta=heading-root.rotation.y
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
      if(distance>.00001) root.rotation.y=angleTowards(root.rotation.y,heading,dt)
      if(!captured)gait.update(dt,distance)
      pose(gait,dt,distance,turn,reset)
      pace=reset?0:pace+((dt>0?distance/dt:0)-pace)*(1-Math.exp(-dt*10))
      if(captured)align(pace)
      const p=walker.position
      root.position.set(p.x,p.y-settings.eye,p.z)
      // Talón y punta en el sistema local del tobillo del GLB.
      const gaps=feet.map(foot=>{
        const {node,rest}=foot
        node.position.copyFrom(rest)
        const matrix=node.computeWorldMatrix(true)
        const samples=[profile.heel,profile.toe].map(z=>{
          const shoe=Vector3.TransformCoordinates(new Vector3(0,-profile.sole,z),matrix)
          return shoe.y-(ground(shoe.x,shoe.z)??root.position.y)
        })
        if(!foot.lock)foot.pivot=samples[0]!<samples[1]!?profile.heel:profile.toe
        return Math.min(...samples)
      })
      const offset=Math.min(captured?0:Infinity,...gaps)
      root.position.y-=offset
      for(const [i,foot] of feet.entries()){
        const {node}=foot
        // Repartir pequeñas variaciones de pendiente entre ambos apoyos.
        const gap=gaps[i]!-offset
        if(foot.ik){
          const matrix=node.computeWorldMatrix(true)
          const sole=Vector3.TransformCoordinates(new Vector3(0,-profile.sole,foot.pivot),matrix)
          // El pie en vuelo puede rozar el suelo aun cuando avanza rápidamente.
          const ankle=matrix.getTranslation()
          const previous=foot.previous
          foot.previous=ankle
          const phase=(gait.phase+i*.5)%1
          const swing=gait.inCycle&&phase>.54&&phase<.98
          const travel=previous&&dt>0?Math.hypot(ankle.x-previous.x,ankle.z-previous.z)/dt:0
          if(swing||gap>.04||Math.abs(turn)>.65||distance>.35)foot.lock=undefined
          else if(!foot.lock&&gap<.012)foot.lock=sole.clone()
          const shift=foot.lock?.subtract(sole)??Vector3.Zero()
          shift.y=0
          const drift=shift.length()
          const release=Math.min(1,Math.max(0,(.14-drift)/.08))
          if(!release)foot.lock=undefined
          shift.scaleInPlace(release*Math.max(0,Math.min(1,(.04-gap)/.028)))
          const clearance=swing?Math.min(.045,travel*.01):0
          shift.y=swing?Math.max(0,clearance-gap):-Math.min(.04,gap)*Math.max(0,1-gap/.06)
          if(shift.lengthSquared()>1e-9)foot.ik.solve(ankle.add(shift))
          continue
        }
        const correction=Math.min(.055,gap)*Math.max(0,1-gap/.12)
        // Mantener el tobillo de apoyo en el plano horizontal durante la pisada.
        // Limitar el ajuste al girar o cambiar de ritmo para no estirar la pierna.
        const ankle=node.getAbsolutePosition()
        if(gap>.055 || gait.motion<.3)foot.lock=undefined
        else if(!foot.lock && gap<.015)foot.lock=ankle.clone()
        const shift=foot.lock?.subtract(ankle)??Vector3.Zero()
        shift.y=0
        const length=shift.length()
        // Soltar gradualmente al despegar, antes de alcanzar la extension maxima.
        const contact=Math.max(0,1-gap/.055)
        const reach=.067
        if(length>reach)shift.scaleInPlace(reach/length)
        shift.scaleInPlace(contact*contact*(3-2*contact)*gait.motion)
        shift.y=-correction
        const local=Vector3.TransformNormal(shift,node.parent!.getWorldMatrix().clone().invert())
        node.position.addInPlace(local)
      }
    }
  }
}
