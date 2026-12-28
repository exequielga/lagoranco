import {atmosphereSettings} from './environment'
import {beachHeight} from './beach'
import park from '../runtime/parque.json'
import road from '../runtime/vialidad.json'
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
import url from '../.cache/sector/vegetacion.glb?url&no-inline'

const grove=park.trees.map(([x,y,z,,scale],i)=>({
  xz:[x!,z!],base:y!,id:'bosque-'+i,modelo:'parque',escala:scale!,radio_m:.32*scale!
}))
const palmsXZ=[...road.palmas,[617.7,372.9],[630.2,377.9],[601.1,362.95]]
const trees=[...inventory.arboles,...grove,...road.copas.map((xz,i)=>({
  xz,id:'copa-vial-'+i,modelo:i===7?'colgante':'parque',escala:[1.14,1,.95,.91,1.15,.87,.93,1][i]??1.16,radio_m:i===7?.46:.37
}))]

export function trunks(scene:Scene,s:Surface){
  for(const tree of [...trees,...palmsXZ.map((xz,i)=>({xz,id:'palma-'+i,radio_m:.14}))]){
    const [x,z]=tree.xz as [number,number]
    const trunk=CreateCylinder('P08B:'+tree.id,{diameter:2*tree.radio_m,height:3,tessellation:10},scene)
    trunk.position.set(x,('base' in tree?Number(tree.base):tree.id==='copa-vial-7'?beachHeight(s,x,z):s.promenade(x,z))+1.5,z)
    trunk.metadata={radius:tree.radio_m}
    trunk.checkCollisions=true
    trunk.isVisible=false
    trunk.freezeWorldMatrix()
  }
}

// Distribución determinista sobre las caras verdes, en bloques de diez metros.
function lawn(scene:Scene,tier:number){
  const blocks=new Map<number,number[]>()
  const key=(x:number,z:number)=>Math.floor(x/10)*1024+Math.floor(z/10)
  const paving=new Map<number,((x:number,z:number)=>boolean)[]>()
  let seed=903
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const green=['P05:parque','P05:verde','P05:cesped','P08H:parque']
  const patches=scene.meshes.filter(m=>m.name.startsWith('P08H:')||green.includes(m.name))
  for(const m of patches.sort((a,b)=>Number(green.includes(a.name))-Number(green.includes(b.name)))){
    const pos=m.getVerticesData('position')!,idx=m.getIndices()!
    for(let i=0;i<idx.length;i+=3){
      const a=Vector3.FromArray(pos,3*idx[i]!),b=Vector3.FromArray(pos,3*idx[i+1]!),c=Vector3.FromArray(pos,3*idx[i+2]!)
      const u=b.subtract(a),v=c.subtract(a),det=u.x*v.z-u.z*v.x
      if(Math.abs(det)<.001)continue
      if(!green.includes(m.name)){
        const covers=(x:number,z:number)=>{
          const r=((x-a.x)*v.z-(z-a.z)*v.x)/det,t=((z-a.z)*u.x-(x-a.x)*u.z)/det
          return r>=0&&t>=0&&r+t<=1
        }
        for(let x=Math.floor(Math.min(a.x,b.x,c.x)/10);x<=Math.floor(Math.max(a.x,b.x,c.x)/10);x++)
          for(let z=Math.floor(Math.min(a.z,b.z,c.z)/10);z<=Math.floor(Math.max(a.z,b.z,c.z)/10);z++){
            const id=x*1024+z
            if(!paving.has(id))paving.set(id,[])
            paving.get(id)!.push(covers)
          }
        continue
      }
      const count=Math.floor(Math.abs(det)*[.9,1.8,4.6][tier]!+random())
      for(let j=0;j<count;j++){
        let r=random(),t=random()
        if(r+t>1){r=1-r;t=1-t}
        const x=a.x+u.x*r+v.x*t,z=a.z+u.z*r+v.z*t,id=key(x,z)
        if(x<470||x>869||z<226||z>525||gravel(x,z)||fairFootprint(x,z))continue
        if(paving.get(id)?.some(test=>test(x,z)))continue
        const vigor=.68+.18*Math.sin(.63*x+.19*z)+.14*Math.cos(z*1.7-x*.35)
        if(random()>vigor)continue
        if(!blocks.has(id))blocks.set(id,[])
        const scale=.45+random()*.58+vigor*.25
        const mat=Matrix.RotationY(random()*6.28)
        mat.scaleToRef(scale,mat)

        mat.setRowFromFloats(3,x,a.y+u.y*r+v.y*t-.012,z,1)
        blocks.get(id)!.push(...mat.asArray())
      }
    }
  }
  const tuft=new Mesh('P08B pasto',scene),vd=new VertexData()
  const pos:number[]=[],faces:number[]=[],colors:number[]=[]
  for(let i=0;i<10;i++){
    const x=.061*Math.cos(i*2.4),z=.061*Math.sin(i*2.4),h=.069+.033*random()
    const k=pos.length/3,l=.009*random()+.006
    pos.push(x-l,0,z,x+l,0,z,x*1.3-l*.56,h*.64,z*1.21,x*1.3+l*.56,h*.64,z*1.21,x*1.8,h,z*1.46)
    faces.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
    const tone=random()*.13
    colors.push(.15,.22,.07,1,.16,.23,.08,1,.3+tone,.42,.14,1,.34,.47,.16,1,.48+tone,.59,.24,1)
  }
  vd.positions=pos;vd.indices=faces;vd.colors=colors;vd.applyToMesh(tuft,true)
  const mat=new StandardMaterial('Pasto',scene)
  mat.disableLighting=true;mat.emissiveColor.set(.83,.88,.75);mat.backFaceCulling=false
  tuft.material=mat;tuft.isPickable=false
  const rest=pos.slice(),radius=[1,2,3][tier]!
  const previous=new Vector3(Infinity,Infinity,Infinity)
  let time=0,buffer=new Float32Array(0)
  // Atenuar cada mata antes de salir del radio, incluso en vuelos verticales.
  tuft.alwaysSelectAsActiveMesh=true
  scene.onBeforeRenderObservable.add(()=>{
    const eye=scene.activeCamera!.position
    if(Vector3.DistanceSquared(previous,eye)>.04){
      previous.copyFrom(eye)
      const id=key(eye.x,eye.z),limit=radius*10
      let used=0
      const old=buffer
      for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
        const group=blocks.get(id+i*1024+j)
        if(!group)continue
        for(let k=0;k<group.length;k+=16){
          const d2=(group[k+12]!-eye.x)**2+(group[k+13]!-eye.y)**2+(group[k+14]!-eye.z)**2
          if(d2>=limit*limit)continue
          const t=Math.min(1,(1-Math.sqrt(d2)/limit)*3)
          const scale=t*t*(3-2*t)
          if(used===buffer.length){
            const next=new Float32Array(Math.max(4096,used*2))
            next.set(buffer)
            buffer=next
          }
          for(let n=0;n<16;n++)buffer[used++]=group[k+n]!*(n<12?scale:1)
        }
      }
      tuft.isVisible=used>0
      if(used){
        if(old!==buffer)tuft.thinInstanceSetBuffer('matrix',buffer,16,false)
        tuft.thinInstanceCount=used/16
        if(old===buffer)tuft.thinInstanceBufferUpdated('matrix')
      }
    }
    if(!tuft.isVisible||!tier)return
    time+=scene.getEngine().getDeltaTime()*.001
    for(let i=0;i<pos.length;i+=3)pos[i]=rest[i]!+rest[i+1]!**2*(Math.sin(time*2.1+i*.04)+.43*Math.sin(time*4))
    tuft.updateVerticesData('position',pos)
  })
}
export async function vegetation(scene:Scene,s:Surface,signal:AbortSignal){
  const container=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){container.dispose();return}
  container.addAllToScene()
  trunks(scene,s)
  const {tier,shadowSize}=atmosphereSettings(location.search)
  lawn(scene,tier)
  const sun=scene.getLightByName('Sol costanera') as DirectionalLight
  sun.position.set(591,152,535)
  sun.shadowMinZ=10;sun.shadowMaxZ=450
  const shadow=new ShadowGenerator(shadowSize,sun)
  palms(scene,s,sun,shadow)
  shadow.bias=.0003;shadow.normalBias=.035
  shadow.usePercentageCloserFiltering=true
  shadow.filteringQuality=tier===2?ShadowGenerator.QUALITY_HIGH:ShadowGenerator.QUALITY_LOW
  for(const m of sun.includedOnlyMeshes)if(m.name.startsWith('P05:'))m.receiveShadows=true
  for(const kind of ['parque','colgante']){
    const group=trees.filter(t=>t.modelo===kind)
    for(const part of ['Tronco','Hojas']){
      const get=(lod:string)=>container.meshes.find(m=>m.name===kind+lod+part) as Mesh
      const base=get('H'),far=get('L')
      for(const mesh of [base,far]){
        if(part==='Hojas'){
          // Difusión por el reverso de las hojas recortadas.
          const leaves=mesh.material as PBRMaterial
          leaves.twoSidedLighting=true
          leaves.alphaCutOff=.43
          leaves.albedoColor.set(.76,.83,.63)
          leaves.emissiveTexture=leaves.albedoTexture
          leaves.emissiveColor.set(.085,.105,.056)
          leaves.directIntensity=.82
        }
        // Oscurecer el interior de la copa y la inserción del tronco.
        const xyz=mesh.getVerticesData('position')!,colors=mesh.getVerticesData('color')
        const tone:number[]=[]
        const bounds=mesh.getBoundingInfo().boundingBox
        const radius=bounds.extendSize
        for(let i=0;i<xyz.length;i+=3){
          const j=i/3*4
          const v=xyz[i+1]!,radial=Math.hypot(xyz[i]!/radius.x,xyz[i+2]!/radius.z)
          const occlusion=part==='Hojas'?.55+.42*Math.min(1,radial)+.1*v/bounds.maximum.y:.66+.31*Math.min(1,v/2)
          const warm=1+.07*Math.sin(2*xyz[i]!+v*.83)
          tone.push((colors?.[j]??1)*occlusion*warm,(colors?.[j+1]??1)*occlusion,(colors?.[j+2]??1)*occlusion/warm,1)
        }
        mesh.setVerticesData('color',tone)
        mesh.parent=null
        mesh.isPickable=false
        sun.includedOnlyMeshes.push(mesh)
      }
      base.addLODLevel([40,65,88][tier]!,far)
      for(const [i,tree] of group.entries()){
        const m=i?base.createInstance(tree.id+part):base
        const [x,z]=tree.xz as [number,number]
        m.position.set(x,'base' in tree?Number(tree.base):tree.id==='copa-vial-7'?beachHeight(s,x,z):s.promenade(x,z),z)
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
          if(time-last<(tier?.05:.12)||!group.some(({xz})=>Math.hypot(scene.activeCamera!.position.x-xz[0]!,scene.activeCamera!.position.z-xz[1]!)<78))return
          last=time
          for(let i=0;i<points.length;i+=3)
            points[i]=rest[i]!+.006*rest[i+1]!*Math.sin(time*1.45+rest[i+2]!*.54+rest[i+1]!*.4)*(.88+.28*Math.sin(time*.8+rest[i]!*.69))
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

// Frondas arqueadas con foliolos separados. Una malla compartida entre las cuatro copas.
function palms(scene:Scene,s:Surface,sun:DirectionalLight,shadow:ShadowGenerator){
  const crown=new Mesh('Palma vial',scene)
  const positions:number[]=[],indices:number[]=[],colors:number[]=[]
  function blade(a:Vector3,b:Vector3,c:Vector3,d:Vector3,t:number){
    const i=positions.length/3
    for(const p of [a,b,c,d]){
      positions.push(p.x,p.y,p.z)
      colors.push(.26*t,.43*t,.103*t,1)
    }
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  for(let i=0;i<21;i++){
    const u=new Vector3(Math.sin(i*2.4),0,Math.cos(i*2.4)),v=new Vector3(-u.z,0,u.x)
    const point=(t:number)=>u.scale((1.83-i*.052)*t).add(new Vector3(0,2.66+2.7*t-(3.35-i*.112)*t*t,0))
    for(let j=0;j<18;j++){
      const t=j/18,p=point(t),q=point(t+1/18)
      blade(p,q,q.add(v.scale(.028)),p.add(v.scale(.028)),.64)
      for(const side of [-1,1]){
        const tip=q.add(v.scale(side*.39*Math.sin(Math.PI*t))).add(u.scale(.19)).subtract(new Vector3(0,.23,0))
        blade(p,q,tip,tip.subtract(u.scale(.022)),.58+.023*i+.09*Math.sin(j*4))
      }
    }
  }
  const vd=new VertexData()
  vd.positions=positions;vd.indices=indices;vd.colors=colors;vd.normals=[]
  VertexData.ComputeNormals(positions,indices,vd.normals)
  vd.applyToMesh(crown)
  const stem=CreateCylinder('Fuste',{diameterTop:.32,diameterBottom:.23,height:2.8,tessellation:12},scene)
  for(const base of [stem,crown]){
    const mat=new StandardMaterial(base.name,scene)
    if(base===stem)mat.diffuseColor.set(.35,.24,.14)
    mat.backFaceCulling=false;mat.twoSidedLighting=true;mat.specularColor.set(.03,.03,.03)
    base.material=mat
    sun.includedOnlyMeshes.push(base)
    const matrices=new Float32Array(palmsXZ.length*16)
    palmsXZ.forEach(([x,z],i)=>{
      const y=i>=road.palmas.length?3.02:s.height(x!,z!)
      Matrix.RotationY(i*1.9).setTranslationFromFloats(x!,y+(base===stem?1.4:0),z!).copyToArray(matrices,i*16)
    })
    base.thinInstanceSetBuffer('matrix',matrices,16)
    base.isPickable=false
    base.freezeWorldMatrix()
    shadow.addShadowCaster(base,false)
  }
}
