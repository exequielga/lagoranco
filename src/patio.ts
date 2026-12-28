import {Mesh} from '@babylonjs/core/Meshes/mesh'
﻿import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type {Scene} from '@babylonjs/core/scene'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import patio from '../runtime/patio.json'
import url from '../.cache/sector/patio.glb?url&no-inline'

const {anchor,yaw,level,slope,platform}=patio
const c=Math.cos(yaw),s=Math.sin(yaw)
export function atPatio(u:number,v:number,h=0){
  return [anchor[0]!+u*c+v*s,level+h,anchor[1]!-u*s+v*c] as [number,number,number]
}
const grade=(u:number,v:number)=>level+slope[0]!*u+slope[1]!*v

export function patioContacts(scene:Scene){
  const boxes=patio.blocks.map(([u,v,w,d,h])=>{
    const [x,,z]=atPatio(u!,v!)
    const m=CreateBox('Patio:contacto',{width:w,depth:d,height:h},scene)
    m.position.set(x,grade(u!,v!)+h!/2,z)
    m.rotationQuaternion=null
    m.rotation.y=yaw
    m.isVisible=false
    m.checkCollisions=true
    m.freezeWorldMatrix()
    return (a:number,b:number)=>Math.abs(u!-a)<w!/2 && Math.abs(v!-b)<d!/2
  })
  // Solo la plataforma y el acceso tienen prioridad local sobre el DSM.
  const floor=(x:number,z:number,ground:number)=>{
    const dx=x-anchor[0]!,dz=z-anchor[1]!
    const u=dx*c-dz*s,v=dx*s+dz*c
    if(v>platform[1]!/2||v< -7.6)return ground
    if(Math.abs(u)>platform[0]!/2){
      const i=patio.profile.findIndex(point=>point[1]!>=v)
      if(i<=0)return ground
      const [x,z]=patio.profile[i-1]! as [number,number]
      const [a,b]=patio.profile[i]! as [number,number]
      if(Math.abs(u)>x+(a-x)*(v-z)/(b-z))return ground
    }
    const top=grade(u,v)
    if(v< -5.1){
      if(u>=-2.4&&u<=0)return Math.max(ground,top+.005+(v+5.1)*.18)
      // Envolvente continua de las cuatro huellas para evitar vibraciones.
      if(u>0&&u<=1.6&&v>=-6.54)return Math.max(ground,top+(v+5.1)*.47)
      return ground
    }
    if(boxes.some(blocked=>blocked(u,v)))return undefined
    return top
  }
  scene.metadata={...scene.metadata,patioFloor:floor}
}

export async function installPatio(scene:Scene,signal:AbortSignal){
  const container=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){container.dispose();return}
  container.addAllToScene()
  const sun=scene.getLightByName('Sol costanera')!
  const shadow=sun.getShadowGenerator() as ShadowGenerator|null
  const batches=new Map<PBRMaterial,Mesh[]>(),parts:Mesh[]=[]
  for(const m of container.meshes){
    if(!(m instanceof Mesh)||!m.getTotalVertices())continue
    m.parent=null
    m.rotationQuaternion=null
    m.checkCollisions=m.name.startsWith('Base')||m.name.startsWith('Cercha')||m.name.endsWith('Teja')
    const mat=m.material as PBRMaterial
    if(m.checkCollisions||mat.name==='Opal'||mat.needAlphaBlending())parts.push(m)
    else{
      if(!batches.has(mat))batches.set(mat,[])
      batches.get(mat)!.push(m)
    }
  }
  for(const group of batches.values()){
    const merged=group.length>1?Mesh.MergeMeshes(group,true,true):null
    if(merged)parts.push(merged)
    else parts.push(...group)
  }
  for(const m of parts){
    m.position.set(...atPatio(0,0))
    m.rotationQuaternion=null
    m.rotation.y=yaw
    m.freezeWorldMatrix()
    const axis=m.getWorldMatrix().m
    if(Math.hypot(axis[8]!-s,axis[10]!-c)>.0001)throw Error('Eje del patio desalineado')
    m.isPickable=false
    sun.includedOnlyMeshes.push(m)
    m.receiveShadows=true
    const mat=m.material as PBRMaterial
    if(mat.name==='Opal')mat.needDepthPrePass=false
    else shadow?.addShadowCaster(m,false)
  }
  patioContacts(scene)
}
