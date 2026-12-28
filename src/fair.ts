import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type {Scene} from '@babylonjs/core/scene'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type {Surface,Point} from './surface'
import url from '../.cache/sector/feria.glb?url&no-inline'
import spec from '../runtime/feria.json'

const {origin,level,yaw}=spec
const c=Math.cos(yaw),s=Math.sin(yaw)
const polygon=spec.footprint as Point[]
export function atFair(x:number,z:number,h=0){
  return [origin[0]!+c*x+s*z,level+h,origin[1]!-s*x+c*z] as [number,number,number]
}
function local(x:number,z:number):Point{
  const a=x-origin[0]!,b=z-origin[1]!
  return [a*c-b*s,a*s+b*c]
}
function inside(u:number,v:number){
  let hit=false
  for(let i=0;i<polygon.length;i++){
    const [x,z]=polygon[i]!,[a,b]=polygon[(i+1)%polygon.length]!
    if((z>v)!==(b>v)&&u<x+(a-x)*(v-z)/(b-z))hit=!hit
  }
  return hit
}
export const fairFootprint=(x:number,z:number)=>inside(...local(x,z))

export function fairContacts(scene:Scene,surface:Surface){
  const contacts=spec.blocks.map(item=>{
    const [[x,z],[a,b],radius,h]=item as [Point,Point,number,number]
    const [u,,v]=atFair((x+a)/2,(z+b)/2)
    const dx=a-x,dz=b-z,len=Math.hypot(dx,dz)
    const box=CreateBox('Feria:contacto',{width:len+radius*2,height:h,depth:radius*2},scene)
    box.position.set(u,surface.height(u,v)+h/2,v)
    box.rotation.y=yaw-Math.atan2(dz,dx)
    box.isVisible=false
    box.checkCollisions=true
    box.freezeWorldMatrix()
    return (i:number,j:number)=>{
      const t=len?Math.min(1,Math.max(0,((i-x)*dx+(j-z)*dz)/(len*len))):0
      return (i-x-t*dx)**2+(j-z-t*dz)**2<radius*radius
    }
  })
  const fairFloor=(x:number,z:number,y:number)=>{
    if(Math.abs(x-origin[0]!)>16||Math.abs(z-origin[1]!)>14)return y
    const [a,b]=local(x,z)
    if(contacts.some(blocked=>blocked(a,b)))return undefined
    return inside(a,b)?y+.045:y
  }
  scene.metadata={...scene.metadata,fairFloor}
}

export async function installFair(scene:Scene,model:Surface,signal:AbortSignal){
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
    m.position.set(...atFair(0,0))
    m.isPickable=false
    m.receiveShadows=true
    m.checkCollisions=m.name.endsWith('Pizarra')||m.name.startsWith('Tensada')||m.name.startsWith('Letrero')
    m.freezeWorldMatrix()
    sun.includedOnlyMeshes.push(m)
    if(!m.name.endsWith('Lona'))shadow?.addShadowCaster(m,false)
  }
  fairContacts(scene,model)
}
