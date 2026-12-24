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
import url from '../../runtime/player/casual-man.glb?url&no-inline'

export async function avatar(scene:Scene,ground:(x:number,z:number)=>number|undefined,signal:AbortSignal){
  const assets=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){assets.dispose();return}
  const root=new TransformNode('Jugador',scene)
  assets.addAllToScene()
  const sun=new DirectionalLight('Luz del jugador',new Vector3(.45,-.8,.4),scene)
  sun.intensity=1.35
  sun.includedOnlyMeshes=assets.meshes
  const shadow=contactShadow(scene,ground)
  for(const mesh of assets.meshes) mesh.isPickable=false
  assets.meshes[0]!.parent=root
  const pose=poseSampler(assets.animationGroups)
  const feet=['Foot_L','Foot_R'].map(name=>{
    const node=assets.transformNodes.find(t=>t.name===name)
    if(!node) throw Error('Falta '+name)
    return {node,rest:node.position.clone(),lock:undefined as Vector3|undefined}
  })
  const chest=assets.transformNodes.find(t=>t.name==='Chest')
  const head=assets.transformNodes.find(t=>t.name==='Head')
  let lean=0
  let gait=new Gait()
  root.setEnabled(false)
  return {
    show(visible:boolean){root.setEnabled(visible);shadow(root.position,visible)},
    update(walker:Walker,dx:number,dz:number,dt:number,reset:boolean){
      if(reset){lean=0;gait=new Gait();root.rotation.y=walker.yaw;feet.forEach(f=>f.lock=undefined)}
      const distance=Math.hypot(dx,dz)
      const previous=root.rotation.y
      if(distance>.00001) root.rotation.y=angleTowards(root.rotation.y,Math.atan2(dx,dz),dt)
      gait.update(dt,distance)
      pose(gait)
      if(dt>0){
        const turn=Math.max(-1,Math.min(1,(root.rotation.y-previous)/(dt*5)))
        lean+=(turn*gait.motion-lean)*(1-Math.exp(-dt*10))
      }
      if(chest?.rotationQuaternion){
        const q=chest.rotationQuaternion
        q.multiplyInPlace(Quaternion.RotationYawPitchRoll(.12*lean,.043*gait.sprint,-.095*lean))
      }
      if(head?.rotationQuaternion){
        const rest=1-gait.motion
        const breath=gait.idle*Math.PI*2
        const glance=.065*Math.sin(breath)*rest
        head.rotationQuaternion.multiplyInPlace(Quaternion.RotationYawPitchRoll(
          glance+.16*lean,.017*Math.cos(breath)*rest,.045*lean))
      }
      const p=walker.position
      root.position.set(p.x,p.y-settings.eye,p.z)
      // Talón y punta en el sistema local del tobillo del GLB.
      const gaps=feet.map(({node,rest})=>{
        node.position.copyFrom(rest)
        const matrix=node.computeWorldMatrix(true)
        return Math.min(...[-.065,.17].map(z=>{
          const shoe=Vector3.TransformCoordinates(new Vector3(0,-.064,z),matrix)
          return shoe.y-(ground(shoe.x,shoe.z)??root.position.y)
        }))
      })
      const offset=Math.min(...gaps)
      root.position.y-=offset
      for(const [i,foot] of feet.entries()){
        const {node}=foot
        // Repartir pequeñas variaciones de pendiente entre ambos apoyos.
        const gap=gaps[i]!-offset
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
        const reach=.067-.018*Math.abs(lean)
        if(length>reach)shift.scaleInPlace(reach/length)
        shift.scaleInPlace(contact*contact*(3-2*contact)*gait.motion)
        shift.y=-correction
        const local=Vector3.TransformNormal(shift,node.parent!.getWorldMatrix().clone().invert())
        node.position.addInPlace(local)
      }
    }
  }
}
