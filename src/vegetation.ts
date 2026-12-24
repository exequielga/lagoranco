import {gravel} from './sculpture'
import type {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {fairFootprint} from './fair'
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/instancedMesh'
import {CreateCylinder} from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import {Vector3,Matrix} from '@babylonjs/core/Maths/math.vector'
import {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type {DirectionalLight} from '@babylonjs/core/Lights/directionalLight'
import type {Scene} from '@babylonjs/core/scene'
import type {Surface} from './surface'
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import inventory from '../runtime/vegetacion.json'
import url from '../runtime/vegetacion.glb?url&no-inline'

export function trunks(scene:Scene,s:Surface){
  for(const tree of inventory.arboles){
    const [x,z]=tree.xz as [number,number]
    const trunk=CreateCylinder('P08B:'+tree.id,{diameter:2*tree.radio_m,height:3,tessellation:10},scene)
    trunk.position.set(x,s.height(x,z)+1.5,z)
    trunk.metadata={radius:tree.radio_m}
    trunk.checkCollisions=true
    trunk.isVisible=false
    trunk.freezeWorldMatrix()
  }
}

// Césped corto solo en caras de parque, retirado de todos sus bordes.
function lawn(scene:Scene,s:Surface){
  const park=scene.getMeshByName('P05:parque')!
  const p=park.getVerticesData('position')!,indices=park.getIndices()!
  const matrices:number[]=[]
  for(let i=0;i<indices.length;i+=3){
    const a=Vector3.FromArray(p,3*indices[i]!),b=Vector3.FromArray(p,3*indices[i+1]!),c=Vector3.FromArray(p,3*indices[i+2]!)
    const area=Vector3.Cross(b.subtract(a),c.subtract(a)).length()/2
    const margin=.13*Math.max(Vector3.Distance(a,b),Vector3.Distance(b,c),Vector3.Distance(c,a))/(2*area)
    if(margin>=1/3)continue
    for(let j=1;j<=area*2;j++){
      const u=(j*.75487766)%1,v=(j*.56984029)%1,w=1-u-v
      if(Math.min(u,v,w)<margin)continue
      const {x,z}=a.scale(u).add(b.scale(v)).add(c.scale(w))
      if(gravel(x,z)||fairFootprint(x,z)||x<470||x>869||z<226||z>525)continue
      const m=Matrix.RotationY(x*17+z*5)
      m.setTranslationFromFloats(x,s.height(x,z)-.012,z)
      matrices.push(...m.asArray())
    }
  }
  const tuft=new Mesh('P08B pasto',scene),vd=new VertexData()
  const pos:number[]=[],faces:number[]=[],colors:number[]=[]
  for(let i=0;i<9;i++){
    const x=.071*Math.cos(i*2.4),z=.071*Math.sin(i*2.4)
    pos.push(x-.011,0,z,x+.011,0,z,x*1.55,.075+.026*Math.sin(i),z*1.42)
    faces.push(i*3,i*3+1,i*3+2)
    colors.push(.075,.14,.03,1,.09,.17,.04,1,.32,.43,.12,1)
  }
  vd.positions=pos;vd.indices=faces;vd.colors=colors;vd.applyToMesh(tuft)
  const mat=new StandardMaterial('Pasto',scene)
  mat.disableLighting=true;mat.emissiveColor.set(.44,.54,.23);mat.backFaceCulling=false
  tuft.material=mat;tuft.isPickable=false
  tuft.thinInstanceSetBuffer('matrix',new Float32Array(matrices),16)
  tuft.addLODLevel(230,null)
}

export async function vegetation(scene:Scene,s:Surface,signal:AbortSignal){
  const container=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){container.dispose();return}
  container.addAllToScene()
  trunks(scene,s)
  lawn(scene,s)
  const sun=scene.getLightByName('Sol costanera') as DirectionalLight
  sun.position.set(591,152,535)
  sun.shadowMinZ=10;sun.shadowMaxZ=450
  const shadow=new ShadowGenerator(2048,sun)
  shadow.bias=.0003;shadow.normalBias=.035
  shadow.usePercentageCloserFiltering=true
  shadow.filteringQuality=ShadowGenerator.QUALITY_LOW
  for(const m of sun.includedOnlyMeshes)if(m.name.startsWith('P05:'))m.receiveShadows=true
  for(const kind of ['parque','colgante']){
    const group=inventory.arboles.filter(t=>t.modelo===kind)
    for(const part of ['Tronco','Hojas']){
      const get=(lod:string)=>container.meshes.find(m=>m.name===kind+lod+part) as Mesh
      const base=get('H'),far=get('L')
      for(const mesh of [base,far]){
        if(part==='Hojas'){
          // Difusi?n por el reverso de las hojas recortadas.
          const leaves=mesh.material as PBRMaterial
          leaves.twoSidedLighting=false
          leaves.emissiveTexture=leaves.albedoTexture
          leaves.emissiveColor.set(.14,.17,.09)
          leaves.directIntensity=.69
        }
        mesh.parent=null
        mesh.isPickable=false
        sun.includedOnlyMeshes.push(mesh)
      }
      base.addLODLevel(68,far)
      for(const [i,tree] of group.entries()){
        const m=i?base.createInstance(tree.id+part):base
        const [x,z]=tree.xz as [number,number]
        m.position.set(x,s.height(x,z),z)
        m.scaling.setAll(tree.escala)
        m.rotation.y=i*2.4
        m.isPickable=false
        shadow.addShadowCaster(m,false)
      }
      if(part==='Hojas'){
        const rest=Float32Array.from(base.getVerticesData('position')!)
        const points=rest.slice()
        base.setVerticesData('position',points,true)
        let time=0,last=0
        scene.onBeforeRenderObservable.add(()=>{
          time+=scene.getEngine().getDeltaTime()*.001
          if(time-last<.05||!group.some(({xz})=>Math.hypot(scene.activeCamera!.position.x-xz[0]!,scene.activeCamera!.position.z-xz[1]!)<78))return
          last=time
          for(let i=0;i<points.length;i+=3)
            points[i]=rest[i]!+.006*rest[i+1]!*Math.sin(time*1.45+rest[i+2]!*.54+rest[i+1]!*.4)
          base.updateVerticesData('position',points)
        })
      }
    }
  }
  const map=shadow.getShadowMap()
  if(map){
    let frames=0
    map.onAfterUnbindObservable.add(()=>{if(++frames===6)map.refreshRate=0})
  }
}
