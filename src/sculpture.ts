import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type {Scene} from '@babylonjs/core/scene'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type {Surface} from './surface'
import url from '../.cache/sector/yunta.glb?url&no-inline'

const yaw=Math.atan2(.848,.53),c=Math.cos(yaw),s=Math.sin(yaw)
function local(x:number,z:number){
  return [(x-508)*c-(z-283)*s,(x-508)*s+(z-283)*c] as const
}
export function gravel(x:number,z:number){
  const [a,b]=local(x,z)
  return (a/1.7)**2+(b/3.58)**2<=1
}
export async function sculpture(scene:Scene,surface:Surface,signal:AbortSignal){
  const container=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){container.dispose();return}
  container.addAllToScene()
  const sun=scene.getLightByName('Sol costanera')!
  const shadow=sun.getShadowGenerator() as ShadowGenerator|null
  for(const m of container.meshes){
    if(!m.getTotalVertices())continue
    m.parent=null
    m.rotationQuaternion=null
    m.rotation.y=yaw
    m.position.set(508,surface.height(508,283),283)
    m.isPickable=false
    m.receiveShadows=true
    m.freezeWorldMatrix()
    sun.includedOnlyMeshes.push(m)
    if(!m.name.endsWith('Grava'))shadow?.addShadowCaster(m,false)
  }
  for(const [z,width,depth,height] of [[-2.16,.59,.43,1.81],[.2,2.09,2.48,1.54],[2.27,.56,1.65,.57]] as const){
    const box=CreateBox('P08C:yunta',{width,depth,height},scene)
    box.position.set(508+s*z,surface.height(508+s*z,283+c*z)+height/2,283+c*z)
    box.rotation.y=yaw
    box.isVisible=false
    box.checkCollisions=true
    box.metadata={blocks:(i:number,j:number)=>{
      const [a,b]=local(i,j)
      return Math.abs(a)<width/2 && Math.abs(b-z)<depth/2
    }}
    box.freezeWorldMatrix()
  }
}
