import {LeafWind} from './leafWind'
import {Frustum} from '@babylonjs/core/Maths/math.frustum'
import {graphics} from './quality'
import {atmosphereSettings} from './environment'
import {beachHeight} from './beach'
import park from '../runtime/parque.json'
import road from '../runtime/vialidad.json'
import {gravel} from './sculpture'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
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
export function finishVegetation(scene:Scene,s:Surface){
  const sun=scene.getLightByName('Sol costanera') as DirectionalLight
  for(const m of scene.materials){
    if(m instanceof PBRMaterial&&(m.name==='Hoja'||m.name==='Brote')){
      m.twoSidedLighting=true
      m.backFaceCulling=false
      new LeafWind(m,'brote',sun)
    }
  }
  const buildings=scene.meshes.filter(m=>m.name.startsWith('P08C:FFCC')&&m.metadata?.blocks)
  const patio=scene.metadata.patioFloor

  const blocks=new Map<number,number[]>()
  const key=(x:number,z:number)=>Math.floor(x/10)*1024+Math.floor(z/10)
  const paving=new Map<number,((x:number,z:number)=>boolean)[]>()
  let seed=903
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const green=['P05:parque','P05:verde','P05:cesped','P08H:parque']
  const patches=scene.meshes.filter(m=>m.name.startsWith('P08H:')||m.name==='Parque:sendero'||
    (m.name.startsWith('P05:')&&!['P05:suelo','P05:resto'].includes(m.name)))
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
      const count=Math.floor(Math.abs(det)*4.6+random())
      for(let j=0;j<count;j++){
        let r=random(),t=random()
        if(r+t>1){r=1-r;t=1-t}
        const x=a.x+u.x*r+v.x*t,z=a.z+u.z*r+v.z*t,id=key(x,z)
        if(x<470||x>869||z<226||z>525||gravel(x,z)||fairFootprint(x,z))continue
        if(s.inside(x,z)||patio(x,z,-Infinity)!==-Infinity||buildings.some(m=>m.metadata.blocks(x,z)))continue
        if(paving.get(id)?.some(test=>test(x,z)))continue
        const vigor=.68+.18*Math.sin(.63*x+.19*z)+.14*Math.cos(z*1.7-x*.35)
        if(random()>vigor)continue
        if(!blocks.has(id))blocks.set(id,[])
        const scale=.34+random()*.63+vigor*.32
        const angle=random()*6.28
        // Guardar sólo traslación, giro y escala. La densidad no depende del orden de caras.
        blocks.get(id)!.push(x,a.y+u.y*r+v.y*t-.006,z,scale,Math.cos(angle)*scale,Math.sin(angle)*scale)

      }
    }
  }
  const tuft=new Mesh('P08B pasto',scene),vd=new VertexData()
  const pos:number[]=[],faces:number[]=[],colors:number[]=[]
  for(let i=0;i<10;i++){
    const x=.061*Math.cos(i*2.4),z=.061*Math.sin(i*2.4),h=.073+.084*random()
    const k=pos.length/3,l=.009*random()+.006
    const dx=l*Math.cos(i*2.4),dz=l*Math.sin(i*2.4)
    pos.push(x-dz,0,z+dx,x+dz,0,z-dx,x*1.3-dz*.56,h*.64,z*1.3+dx*.56,
      x*1.3+dz*.56,h*.64,z*1.3-dx*.56,x*1.88,h,z*1.88)
    faces.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4)
    const tone=random()*.13
    colors.push(.065,.11,.03,1,.08,.12,.04,1,.3+tone,.42,.14,1,.34,.47,.16,1,.48+tone,.59,.24,1)
  }
  vd.positions=pos;vd.indices=faces;vd.colors=colors
  vd.normals=Array.from(pos,(_,i)=>i%3===1?1:0)
  vd.applyToMesh(tuft)
  const mat=new PBRMaterial('Pasto',scene)
  mat.metallic=0;mat.roughness=.92;mat.backFaceCulling=false
  mat.albedoColor.set(.30,.39,.21)
  tuft.material=mat;tuft.isPickable=false;tuft.receiveShadows=true
  sun.includedOnlyMeshes.push(tuft)
  new LeafWind(mat,'pasto',sun)
  const planes=Frustum.GetPlanes(Matrix.Identity()),last=Matrix.Zero()
  let detail=-1
  const previous=new Vector3(Infinity,Infinity,Infinity)
  const facing=Vector3.Zero()
  let buffer=new Float32Array(0)
  // Atenuar cada mata antes de salir del radio, incluso en vuelos verticales.
  tuft.alwaysSelectAsActiveMesh=true
  scene.onBeforeRenderObservable.add(()=>{
    const camera=scene.activeCamera!,eye=camera.position
    const axis=camera.getViewMatrix().m
    const lens=camera.getProjectionMatrix()
    const turn=(axis[2]!-facing.x)**2+(axis[6]!-facing.y)**2+(axis[10]!-facing.z)**2
    if(detail!==graphics.detail||Vector3.DistanceSquared(previous,eye)>.0225||turn>.0004||!last.equals(lens)){
      facing.set(axis[2]!,axis[6]!,axis[10]!)
      last.copyFrom(lens)
      Frustum.GetPlanesToRef(camera.getTransformationMatrix(),planes)
      detail=graphics.detail
      previous.copyFrom(eye)
      const id=key(eye.x,eye.z),limit=10+detail*10,radius=Math.ceil(limit/10)
      const density=(detail<1?.9+.9*detail:Math.min(4.6,1.8+2.8*(detail-1)))/4.6
      let used=0
      const old=buffer
      for(let i=-radius;i<=radius;i++)for(let j=-radius;j<=radius;j++){
        const group=blocks.get(id+i*1024+j)
        if(!group)continue
        for(let k=0;k<group.length;k+=6){
          const rank=(k/6*.61803398875)%1
          if(rank>=density)continue
          const x=group[k]!,y=group[k+1]!,z=group[k+2]!
          const d2=(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2
          if(d2>=limit*limit)continue
          let culled=false
          for(const p of planes){
            if(p.normal.x*x+p.normal.y*y+p.normal.z*z+p.d<-.4-limit*.022){culled=true;break}
          }
          if(culled)continue
          const t=Math.min(1,(1-Math.sqrt(d2)/limit)*3)
          const scale=t*t*(3-2*t)*Math.min(1,(density-rank)*16+Math.max(0,density*16-15))
          if(used===buffer.length){
            const next=new Float32Array(Math.max(4096,used*2))
            next.set(buffer)
            buffer=next
          }
          buffer[used]=buffer[used+10]=group[k+4]!*scale
          buffer[used+8]=group[k+5]!*scale
          buffer[used+2]=-buffer[used+8]!
          buffer[used+5]=group[k+3]!*scale
          buffer[used+12]=x
          buffer[used+13]=y
          buffer[used+14]=z
          buffer[used+15]=1
          used+=16
        }
      }
      tuft.isVisible=used>0
      if(used){
        if(old!==buffer)tuft.thinInstanceSetBuffer('matrix',buffer,16,false)
        tuft.thinInstanceCount=used/16
        if(old===buffer)tuft.thinInstanceBufferUpdated('matrix')
      }
    }
  })
}
export async function vegetation(scene:Scene,s:Surface,signal:AbortSignal){
  const container=await LoadAssetContainerAsync(url,scene,{pluginExtension:'.glb'})
  if(signal.aborted){container.dispose();return}
  container.addAllToScene()
  trunks(scene,s)
  const {tier,shadowSize}=atmosphereSettings(location.search)
  const sun=scene.getLightByName('Sol costanera') as DirectionalLight
  sun.position.set(591,152,535)
  // El arco dista casi 500 m del centro del mapa solar. El intervalo fijo
  // 10–450 recortaba sus sombras según el azimut. Ajustar al renovar la caché.
  sun.autoCalcShadowZBounds=true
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
      if(part==='Hojas'){
        const original=base.material as PBRMaterial
        const leaves=kind==='colgante'?new PBRMaterial('Follaje sauce',scene):original
        if(leaves!==original){
          leaves.albedoTexture=original.albedoTexture
          leaves.transparencyMode=PBRMaterial.PBRMATERIAL_ALPHATEST
          leaves.useAlphaFromAlbedoTexture=true
          leaves.metallic=0
        }
        base.material=far.material=leaves
        new LeafWind(leaves,kind==='colgante'?'colgante':'parque',sun)
      }
      for(const mesh of [base,far]){
        if(part==='Hojas'){
          // Difusión por el reverso de las hojas recortadas.
          const leaves=mesh.material as PBRMaterial
          leaves.twoSidedLighting=true
          leaves.backFaceCulling=false
          leaves.alphaCutOff=kind==='colgante'?.34:.39
          leaves.albedoColor.set(.76,.83,.63)
          leaves.roughness=.84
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
          const warm=1+.085*Math.sin(2*xyz[i]!+v*.83)
          tone.push((colors?.[j]??1)*occlusion*warm,(colors?.[j+1]??1)*occlusion,(colors?.[j+2]??1)*occlusion/warm,1)
        }
        mesh.setVerticesData('color',tone)
        mesh.parent=null
        mesh.isPickable=false
        sun.includedOnlyMeshes.push(mesh)
      }
      base.addLODLevel([40,65,88,110][graphics.level]!,far)
      const lod=base.getLODLevels()[0]!
      scene.onBeforeRenderObservable.add(()=>{
        const d=graphics.detail
        lod.distanceOrScreenCoverage=40+25*Math.min(1,d)+23*Math.max(0,d-1)
      })
      for(const [i,tree] of group.entries()){
        const m=i?base.createInstance(tree.id+part):base
        const [x,z]=tree.xz as [number,number]
        m.position.set(x,'base' in tree?Number(tree.base):tree.id==='copa-vial-7'?beachHeight(s,x,z):s.promenade(x,z),z)
        m.scaling.setAll(tree.escala)
        m.rotation.y=i*2.4
        m.isPickable=false
        shadow.addShadowCaster(m,false)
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
    const mat=new PBRMaterial(base.name,scene)
    mat.metallic=0;mat.roughness=.83
    if(base===stem){
      mat.albedoTexture=(scene.getMaterialByName('Corteza') as PBRMaterial).albedoTexture
      const uv=base.getVerticesData('uv')!
      for(let i=1;i<uv.length;i+=2)uv[i]=uv[i]!*3.5
      base.setVerticesData('uv',uv)
    }else{
      mat.albedoColor.set(.42,.59,.33)
      new LeafWind(mat,'palma',sun)
    }
    mat.backFaceCulling=false;mat.twoSidedLighting=true
    base.receiveShadows=true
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
