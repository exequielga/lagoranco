import bay from '../runtime/ensenada.json'
import road from '../runtime/vialidad.json'
import pier from '../runtime/muelle.json'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Scene} from '@babylonjs/core/scene'
import type {Surface} from './surface'
import url from '../runtime/mobiliario.glb?url&no-inline'
import inventory from '../runtime/mobiliario.json'

export function furnitureContacts(scene:Scene,s:Surface){
  return inventory.instancias.map(source=>{
    const bench=bay.benches[['banca-5','banca-6','banca-7'].indexOf(source.id)]
    const item=bench?{...source,...bench}:source
    const [x,z]=item.xz as [number,number]
    const [width,depth,height]=item.modelo==='farol'?[.14,.14,3.05]:item.dimensiones_m as [number,number,number]
    const angle=item.rumbo_deg*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle)
    const y=bench?bay.flat:item.id==='banca-1'?pier.benchY:s.height(x,z)
    const body=CreateBox('P08C:'+item.id,{width,depth,height},scene)
    body.position.set(x,y+height/2,z)
    body.rotation.y=angle
    body.isVisible=false
    body.checkCollisions=true
    body.metadata={blocks:(a:number,b:number)=>
      Math.abs((a-x)*cos-(b-z)*sin)<width/2 && Math.abs((a-x)*sin+(b-z)*cos)<depth/2}
    body.freezeWorldMatrix()
    return {item,x,y,z,angle}
  })
}

export async function furniture(scene:Scene,s:Surface,signal:AbortSignal){
  const container=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){container.dispose();return}
  container.addAllToScene()
  const sun=scene.getLightByName('Sol costanera')!
  const shadow=sun.getShadowGenerator() as ShadowGenerator | null
  const contacts=furnitureContacts(scene,s)
  const lamp=contacts.find(c=>c.item.modelo==='farol')!
  road.faroles.forEach((xz,i)=>{
    const [x,z]=xz as [number,number]
    contacts.push({...lamp,item:{...lamp.item,xz,id:'vial-'+i},x,z,y:s.height(x,z)})
  })
  for(const part of container.meshes){
    if(!(part instanceof Mesh)||!part.getTotalVertices())continue
    part.parent=null
    const model=part.name.split('-')[0]
    sun.includedOnlyMeshes.push(part)
    const matches=contacts.filter(c=>c.item.modelo===model&&c.item.id!=='banca-1')
    if(!matches.length)throw Error('Modelo sin inventario '+part.name)
    matches.forEach(({item,x,y,z,angle},i)=>{
      const mesh=i?part.createInstance(item.id+'-'+part.name):part
      mesh.position.set(x,y,z)
      mesh.rotationQuaternion=null
      mesh.rotation.y=angle
      mesh.isPickable=false
      mesh.freezeWorldMatrix()
      shadow?.addShadowCaster(mesh,false)
    })
  }
}

