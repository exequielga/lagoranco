import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {CreateTube} from '@babylonjs/core/Meshes/Builders/tubeBuilder'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import {Matrix,Vector3} from '@babylonjs/core/Maths/math.vector'
import {groundIndex} from './player/controller'
import park from '../runtime/parque.json'
import bay from '../runtime/ensenada.json'
import road from '../runtime/vialidad.json'
import pier from '../runtime/muelle.json'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Scene} from '@babylonjs/core/scene'
import type {Surface} from './surface'
import url from '../.cache/sector/mobiliario.glb?url&no-inline'
import inventory from '../runtime/mobiliario.json'

export function furnitureContacts(scene:Scene,s:Surface){
  const contact=groundIndex(scene,[s.west,s.south,s.east,s.north])
  return inventory.instancias.map(source=>{
    const bench=bay.benches[['banca-5','banca-6','banca-7'].indexOf(source.id)]
    const item=bench?{...source,...bench}:source
    const [x,z]=item.xz as [number,number]
    const [width,depth,height]=item.modelo==='farol'?[.14,.14,3.05]:item.dimensiones_m as [number,number,number]
    const angle=item.rumbo_deg*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle)
    const y=item.id==='banca-1'?pier.benchY:contact(x,z)??(bench?bay.flat:s.promenade(x,z))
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
  // Foto 163020. Posiciones aproximadas sobre el borde interior de la vereda.
  const steel=new PBRMaterial('Acero bicicletero',scene)
  steel.metallic=.48;steel.roughness=.56
  steel.albedoColor.set(.32,.37,.39)
  function place(m:Mesh,x:number,z:number,w:number,d:number){
    m.position.set(x,s.height(x,z),z)
    m.rotation.y=-.59
    m.receiveShadows=true
    m.freezeWorldMatrix()
    sun.includedOnlyMeshes.push(m)
    shadow?.addShadowCaster(m,false)
    const body=CreateBox('P08C:'+m.name,{width:w,depth:d,height:1},scene)
    body.position.copyFrom(m.position);body.position.y+=.5
    body.rotation.y=m.rotation.y
    body.checkCollisions=true;body.isVisible=false
    body.metadata={blocks:(a:number,b:number)=>Math.abs((a-x)*.831+(b-z)*.556)<w/2+.12&&Math.abs((b-z)*.831-(a-x)*.556)<d/2+.12}
    body.freezeWorldMatrix()
  }
  const loops:Mesh[]=[]
  for(let j=-2;j<=2;j++){
    const path=Array.from({length:13},(_,i)=>new Vector3(j*.49,.83*Math.sin(i*Math.PI/12)-.1,.65*Math.cos(i*Math.PI/12)))
    loops.push(CreateTube('Arco',{path,radius:.025,tessellation:8},scene))
  }
  for(const y of [.26,.6]){
    const bar=CreateBox('Travesaño',{width:2,height:.05,depth:.05},scene)
    bar.position.set(0,y,.65*Math.sqrt(1-((y+.1)/.83)**2))
    loops.push(bar)
  }
  const rack=Mesh.MergeMeshes(loops,true)!
  rack.name='Bicicletero';rack.material=steel
  place(rack,505.5,254.6,2,1.3)
  const sign=CreateBox('Señal',{width:.39,height:.53,depth:.04},scene)
  sign.position.y=1.82
  const pole=CreateBox('Poste',{width:.065,height:2.15,depth:.065},scene)
  pole.position.y=1
  const marker=Mesh.MergeMeshes([sign,pole],true)!
  marker.name='Reverso señal';marker.material=steel
  place(marker,503.6,253.6,.14,.14)
  road.faroles.forEach((xz,i)=>{
    const [x,z]=xz as [number,number]
    contacts.push({...lamp,item:{...lamp.item,xz,id:'vial-'+i},x,z,y:s.promenade(x,z)})
  })
  const site=(row:number[],id:string,model:string)=>{
    const [x,y,z,angle]=row as [number,number,number,number]
    const source=contacts.find(c=>c.item.modelo===model)!
    const item={...source.item,id,xz:[x,z]}
    contacts.push({item,x,y,z,angle})
    const [w,d,h]=item.dimensiones_m as [number,number,number]
    const body=CreateBox('P08C:'+id,{width:w,depth:d,height:h},scene)
    body.isVisible=false;body.checkCollisions=true
    body.position.set(x,y+h/2,z);body.rotation.y=angle
    const c=Math.cos(angle),sn=Math.sin(angle)
    body.metadata={blocks:(u:number,v:number)=>Math.abs((u-x)*c-(v-z)*sn)<w/2+.1&&Math.abs((u-x)*sn+(v-z)*c)<d/2+.1}
    body.freezeWorldMatrix()
  }
  park.lamps.forEach((p,i)=>site(p,'parque-farol-'+i,'farol'))
  park.seats.forEach((p,i)=>site(p,'parque-banco-'+i,'banca'))
  park.flowers.forEach((p,i)=>site(p,'parque-flores-'+i,'macetero'))
  site([606.3,3.02,371.9,-.52],'banca-mapa','banca')
  for(const part of container.meshes){
    if(!(part instanceof Mesh)||!part.getTotalVertices())continue
    part.parent=null
    const model=part.name.split('-')[0]
    sun.includedOnlyMeshes.push(part)
    const matches=contacts.filter(c=>c.item.modelo===model&&c.item.id!=='banca-1')
    if(!matches.length)throw Error('Modelo sin inventario '+part.name)
    // Los contactos individuales siguen siendo los responsables de la interacción.
    const matrices=new Float32Array(matches.length*16)
    matches.forEach(({x,y,z,angle},i)=>{
      Matrix.RotationY(angle).setTranslationFromFloats(x,y,z).copyToArray(matrices,i*16)
    })
    part.rotationQuaternion=null
    part.rotation.setAll(0)
    part.position.setAll(0)
    part.isPickable=false
    part.computeWorldMatrix(true)
    // Aislar solamente el cabezal original, conservando sus matrices y UV.
    if(part.name==='farol-Pintura'&&part.material instanceof PBRMaterial){
      const vertices=part.getVerticesData('position')!,faces=part.getIndices()!
      const head:number[]=[],stem:number[]=[]
      for(let i=0;i<faces.length;i+=3){
        const a=faces[i]!,b=faces[i+1]!,c=faces[i+2]!
        const target=Math.min(vertices[3*a+1]!,vertices[3*b+1]!,vertices[3*c+1]!)>3.35?head:stem
        target.push(a,b,c)
      }
      const bulb=part.clone('Cabezal farol',null,true)
      bulb.makeGeometryUnique()
      bulb.setIndices(head)
      part.setIndices(stem)
      bulb.material=part.material.clone('Farol encendido')
      bulb.thinInstanceSetBuffer('matrix',matrices,16)
      bulb.freezeWorldMatrix()
      sun.includedOnlyMeshes.push(bulb)
      shadow?.addShadowCaster(bulb,false)
    }
    part.thinInstanceSetBuffer('matrix',matrices,16)
    part.freezeWorldMatrix()
    shadow?.addShadowCaster(part,false)
  }
}
