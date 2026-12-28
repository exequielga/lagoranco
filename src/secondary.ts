import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial'
import type {Scene} from '@babylonjs/core/scene'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import spec from '../runtime/muelle2.json'
import url from '../.cache/sector/muelle2.glb?url&no-inline'

export function secondaryContacts(scene:Scene){
  const deck=scene.getMeshByName('P05:'+spec.id)!
  // Mantener todas las caras de contacto y la junta de P05 sin doble dibujo.
  deck.visibility=0
  const barrier=new Mesh('P08E:barandas',scene)
  const data=new VertexData(),positions:number[]=[],indices:number[]=[]
  for(const segment of spec.segments){
    const i=positions.length/3
    for(const [x,z] of segment)positions.push(x!,spec.level-.11,z!,x!,spec.level+1.06,z!)
    indices.push(i,i+1,i+2,i+2,i+1,i+3)
  }
  data.positions=positions
  data.indices=indices
  data.applyToMesh(barrier)
  barrier.material=new StandardMaterial('Contacto muelle 2',scene)
  barrier.material.backFaceCulling=false
  barrier.metadata={segments:spec.segments}
  barrier.checkCollisions=true
  barrier.isVisible=false
  barrier.freezeWorldMatrix()
}

export async function installSecondary(scene:Scene,signal:AbortSignal){
  const model=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){model.dispose();return}
  model.addAllToScene()
  const light=scene.getLightByName('Sol costanera')!
  const shadow=light.getShadowGenerator() as ShadowGenerator|null
  for(const m of model.meshes){
    if(!m.getTotalVertices())continue
    m.parent=null
    m.position.set(spec.anchor[0]!,spec.level,spec.anchor[1]!)
    m.rotationQuaternion=null
    m.rotation.y=spec.yaw
    m.freezeWorldMatrix()
    m.isPickable=false
    m.receiveShadows=true
    light.includedOnlyMeshes.push(m)
    shadow?.addShadowCaster(m,false)
  }
  secondaryContacts(scene)
}
