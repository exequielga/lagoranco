import '@babylonjs/loaders/glTF'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import {atmosphereSettings} from './environment'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import pier from '../runtime/muelle.json'
import url from '../.cache/sector/muelle.glb?url&no-inline'

export function replacePlatform(scene:Scene){
  // La madera P05 contiene dos accesos desconectados. Conservar el secundario.
  const wood=scene.getMeshByName('P05:madera')!
  const p=wood.getVerticesData('position')!
  const old=wood.getIndices()!
  const keep:number[]=[]
  for(let i=0;i<old.length;i+=3){
    const j=old[i]!*3
    if(Math.hypot(p[j]!-pier.anchor[0]!,p[j+2]!-pier.anchor[1]!)>35)
      keep.push(old[i]!,old[i+1]!,old[i+2]!)
  }
  if(!keep.length || keep.length===old.length)throw Error('Revisar accesos P05')
  wood.setIndices(keep,wood.getTotalVertices())
  scene.getMeshByName('P05:'+pier.id)!.dispose()
  // Babylon requiere material para probar triángulos y no solo la caja envolvente.
  const collisionMaterial=new StandardMaterial('Contacto muelle',scene)
  collisionMaterial.backFaceCulling=false
  function collider(name:string,positions:number[],indices:number[]){
    const mesh=new Mesh(name,scene)
    const data=new VertexData()
    data.positions=positions
    data.indices=indices
    data.applyToMesh(mesh)
    mesh.material=collisionMaterial
    mesh.isVisible=false
    mesh.checkCollisions=true
    mesh.freezeWorldMatrix()
    return mesh
  }
  const deck=pier.floor.flat(2)
  const triangles:number[]=[]
  for(let i=0;i<deck.length/3;i+=3){
    const j=i*3
    const up=(deck[j+3]!-deck[j]!)*(deck[j+8]!-deck[j+2]!)-
      (deck[j+5]!-deck[j+2]!)*(deck[j+6]!-deck[j]!)
    triangles.push(i,up>0?i+1:i+2,up>0?i+2:i+1)
  }
  collider('P07:piso',deck,triangles)
  const rails:number[]=[], faces:number[]=[]
  for(const wall of pier.walls){
    const [a,b,h,k,rise=1.08]=wall as [number[],number[],number,number,number?]
    const i=rails.length/3
    rails.push(a[0]!,h,a[1]!,b[0]!,k,b[1]!,a[0]!,h+rise,a[1]!,b[0]!,k+rise,b[1]!)
    faces.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+1,i,i+2,i+3,i+1)
  }
  collider('P07:barandas',rails,faces).metadata={segments:pier.walls}
}

export async function installPier(scene:Scene,signal:AbortSignal){
  const container=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){container.dispose();return}
  container.addAllToScene()
  container.meshes[0]!.position.set(pier.anchor[0]!,0,pier.anchor[1]!)
  const sun=new DirectionalLight('Luz muelle',new Vector3(-.14,-.76,-.94),scene)
  sun.position.set(635,79,516)
  sun.shadowMinZ=35
  sun.shadowMaxZ=170
  sun.intensity=2.6
  sun.includedOnlyMeshes=container.meshes
  const bounce=new DirectionalLight('Luz difusa del lago',new Vector3(.68,.12,.14),scene)
  bounce.intensity=.45
  bounce.includedOnlyMeshes=container.meshes
  const shadows=new ShadowGenerator(atmosphereSettings(location.search).shadowSize,sun)
  shadows.usePercentageCloserFiltering=true
  shadows.filteringQuality=ShadowGenerator.QUALITY_MEDIUM
  shadows.normalBias=.016
  shadows.bias=.00018
  for(const m of container.meshes){
    m.isPickable=false
    m.computeWorldMatrix(true)
    if(m.getTotalVertices()){
      m.receiveShadows=true
      shadows.addShadowCaster(m,false)
    }
    if(m.name==='Blanco')m.checkCollisions=true
  }
  const map=shadows.getShadowMap()
  if(map)map.refreshRate=0
  replacePlatform(scene)
}
