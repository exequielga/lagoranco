import '@babylonjs/core/Shaders/color.vertex'
import '@babylonjs/core/Shaders/color.fragment'
import {CreateLines} from '@babylonjs/core/Meshes/Builders/linesBuilder'
import {Ray} from '@babylonjs/core/Culling/ray'
import {CreateGround} from '@babylonjs/core/Meshes/Builders/groundBuilder'
import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial'
import {DynamicTexture} from '@babylonjs/core/Materials/Textures/dynamicTexture'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {LoadAssetContainerAsync} from '@babylonjs/core/Loading/sceneLoader'
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import type {Scene} from '@babylonjs/core/scene'
import type {AssetContainer} from '@babylonjs/core/assetContainer'
import type {ShadowGenerator} from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type {Sector} from './data'
import type {Surface} from './surface'
import {mechanics} from './player/mechanics'
import {railFrame} from './railway'
import {graphics} from './quality'
import {windTime} from './leafWind'

const files=import.meta.glob<string>('../runtime/vehicles/*.glb',{eager:true,query:'?url&no-inline',import:'default'})
type Mode='land'|'water'|'air'
export type Model='fish'|'sedan'|'suv'|'pickup'|'hatch'|'bike'|'moto'|'heli'|'sport'|'tour'
type Spec={id:Model,mode:Mode,x:number,z:number,dx:number,dz:number,length:number,width:number,seat:number}
const parking:Spec[]=[]
// Centros y normales de plazas de P08H. Se conserva el eje de cada demarcacion.
for(const [id,x,z,dx,dz,length,width,seat] of [
  ['sedan',619.351,336.358,-.7576,.6527,4.28,2.04,.542],
  ['suv',627,343.737,-.6343,.7731,4.66,2.08,.785],
  ['pickup',635.135,350.089,-.5997,.8002,4.94,1.97,.73],
  ['hatch',643.372,356.164,-.5925,.8056,3.66,1.86,.432],
  ['moto',703.024,396.055,-.3686,.9296,2.11,.76,.866],
  ['bike',710.422,398.703,-.3339,.9426,1.76,.53,.866]
] as const)parking.push({id,x,z,dx,dz,length,width,seat,mode:'land'})

export function placements(buildings:Sector['buildings']):Spec[]{
  const frame=railFrame(buildings,'184516333'),{x,z}=frame.at(-29,0)
  return [...parking,
    {id:'heli',mode:'air',x,z,dx:Math.cos(frame.yaw),dz:Math.sin(frame.yaw),length:4.0,width:2.18,seat:.81},
    {id:'sport',mode:'water',x:586.67,z:371.82,dx:-.5225,dz:.8526,length:8.33,width:2.6,seat:.63},
    {id:'tour',mode:'water',x:614.23,z:420.55,dx:-.9403,dz:.3404,length:9.36,width:3.22,seat:.98},
    {id:'fish',mode:'water',x:625.1,z:416.95,dx:-.9403,dz:.3404,length:4.65,width:1.73,seat:.66}]
}

function contactMaterial(scene:Scene){
  const mat=new StandardMaterial('Contacto P13A',scene)
  const mask=new DynamicTexture('Contacto',64,scene,false)
  const ctx=mask.getContext()
  const gradient=ctx.createRadialGradient(32,32,0,32,32,32)
  gradient.addColorStop(0,'rgba(0,0,0,.65)')
  gradient.addColorStop(.68,'rgba(0,0,0,.48)')
  gradient.addColorStop(1,'rgba(0,0,0,0)')
  ctx.fillStyle=gradient
  ctx.fillRect(0,0,64,64)
  mask.update()
  mask.hasAlpha=true
  mat.diffuseTexture=mask
  mat.useAlphaFromDiffuseTexture=true
  mat.disableLighting=true
  mat.specularColor.set(0,0,0)
  mat.zOffset=-1
  return mat
}

function mount(scene:Scene,s:Surface,spec:Spec,contact:StandardMaterial){
  const {id,x,z,dx,dz,length,width,mode,seat}=spec
  const water=mode==='water',heli=mode==='air',single=id==='bike'||id==='moto'
  const root=new TransformNode('P13A:'+id,scene)
  const pavement=mode==='land'?scene.getMeshByName('P08H:estacionamiento'):null
  pavement?.computeWorldMatrix(true)
  const level=(a:number,b:number)=>{
    if(water)return 0
    if(heli)return s.height(a,b)+.01
    const ray=new Ray(new Vector3(a,100,b),Vector3.Down())
    return (pavement&&ray.intersectsMesh(pavement).pickedPoint?.y)??s.promenade(a,b)+.018
  }
  const h=level(x,z)
  root.position.set(x,h,z)
  const gradient=(a:number,b:number)=>(level(x+a,z+b)-level(x-a,z-b))*.5
  const up=new Vector3(-gradient(1,0),1,-gradient(0,1)).normalize()
  const side=Vector3.Cross(new Vector3(-dx,0,-dz),up).normalize()
  root.rotationQuaternion=Quaternion.RotationQuaternionFromAxis(Vector3.Cross(up,side),up,side)
  let shade:ReturnType<typeof CreateGround>|undefined
  if(!water){
    shade=CreateGround('Contacto '+id,{width:length*1.18,height:width*1.36},scene)
    shade.parent=root
    shade.position.y=.012
    shade.material=contact
    shade.isPickable=false
  }
  // glTF a Babylon LH: el nodo de conversion refleja el eje longitudinal X.
  const socket=(label:string,a:number,y:number,b:number)=>{
    const point=new TransformNode(id+':'+label,scene)
    point.parent=root
    point.position.set(-a,y,b)
    return point
  }
  const seats:TransformNode[]=[]
  const berths=id==='tour'?[[-.15,.86],[2.3,-1],[2.3,1],[-2.3,.95],[-2.3,-.95]]:
    id==='fish'?[[-.59,.38]]:[[-.96,.65],[-.96,-.65],[-2.48,0],[2.12,-.69],[2.12,.69]]
  if(water)for(const [a,b] of berths)seats.push(socket('seat'+seats.length,a!,seat,b!))
  else for(const a of single?[-.29]:heli?[.755,-.056]:id==='pickup'?[.09]:id==='suv'?[-.32,-1.16]:[-.41,-1.22]){
    for(const b of single?[0]:heli?[1,-1]:[-1,1])seats.push(socket('seat'+seats.length,a,heli?seat+(a<0?.046:0):seat+.06,b*(heli?.25:id==='pickup'?.33:.38)))
  }
  // Centro de apoyo en la tapicería de cada GLB (avance, altura, lateral).
  const driver:Record<Model,[number,number,number]>={
    sedan:[-.445,.535,-.38],suv:[-.36,.78,-.38],pickup:[.045,.72,-.33],
    hatch:[-.43,.42,-.38],bike:[-.304,1.045,0],moto:[-.365,.79,0],
    heli:[.72,.79,.25],sport:[-.795,.53,-.65],tour:[-.085,1.055,.86],fish:[-.47,.267,.48]
  }
  const [forward,height,lateral]=driver[id]
  seats[0]!.position.set(-forward,height,lateral)
  if(id==='sport')seats[1]!.position.z=.65
  const access=[-1,1].map(i=>socket('access'+i,heli?.755:0,water?.66:0,i*(width/2+.55)))
  const cameras=[socket('driver',forward+(single?.53:.215),height+(single?.58:.69),seats[0]!.position.z),
    socket('follow',-length-3,heli?4.2:2.8,0)]
  const body=CreateBox('P08C:P13A:'+id,{width:length,height:heli?2.3:1.45,depth:width},scene)
  body.parent=root
  body.position.y=heli?1.16:.73
  body.isVisible=false
  body.checkCollisions=true
  body.metadata={vehicleId:id,blocks:(u:number,v:number)=>{
    const p=root.position
    if(Math.abs(u-p.x)>9||Math.abs(v-p.z)>9)return false
    const forward=root.getDirection(Vector3.Left())
    const a=(u-p.x)*forward.x+(v-p.z)*forward.z,b=(u-p.x)*forward.z-(v-p.z)*forward.x
    return Math.abs(a)<length/2+.14&&Math.abs(b)<width/2+.14||heli&&a< -1.8&&a> -7.1&&Math.abs(b)<.38
  }}
  if(heli){
    access.push(...[-1,1].map(i=>socket('rearAccess'+i,-.056,0,i*1.6)))
    cameras.push(socket('tail',-9,3,0))
  }
  const rest=root.rotationQuaternion.clone()
  const lines:{rope:ReturnType<typeof CreateLines>,points:Vector3[],cleat:TransformNode,end:Vector3}[]=[]
  if(water){
    // Coordenadas de borde de P08E y P07, fijas aunque el casco cabecee.
    const edge=id==='sport'?[590.463,361.443]:[635.612,415.247]
    const lateral=(edge[0]!-x)*dz-(edge[1]!-z)*dx
    for(const sign of [-1,1]){
      const a=sign*length*.31
      const cleat=socket('cleat'+sign,a,id==='tour'?.48:id==='fish'?.53:.65,Math.sign(lateral)*width*(id==='tour'?.45:.38))
      const end=new Vector3(x+dx*a*1.24+dz*lateral,3.04,z+dz*a*1.24-dx*lateral)
      const points=[root.position.clone(),new Vector3(),end]
      const rope=CreateLines('Amarre '+id,{points,updatable:true},scene)
      rope.color.set(.45,.37,.26)
      rope.isPickable=false
      rope.isVisible=false
      lines.push({rope,points,cleat,end})
    }
  }
  return {actuate:undefined as ReturnType<typeof mechanics>|undefined,travel:0,spin:0,shade,home:root.position.clone(),homeRotation:rest.clone(),occupied:false,moored:water,rest,lines,spec,root,access,seats,cameras,body,parts:new Map<string,TransformNode>(),
    harness:null as AssetContainer|null,current:null as AssetContainer|null,lod:'',wanted:'',loading:false,retry:0}
}
export type Vehicle=ReturnType<typeof mount>

export class VehicleManager{
  readonly vehicles:Vehicle[]
  private pending=0
  private tick=0
  constructor(private scene:Scene,readonly surface:Surface,buildings:Sector['buildings']){
    const contact=contactMaterial(scene)
    this.vehicles=placements(buildings).map(spec=>mount(scene,surface,spec,contact))
    scene.onBeforeRenderObservable.add(()=>this.update())
  }
  private update(){
    const camera=this.scene.activeCamera
    if(!camera)return
    const t=windTime(this.scene)
    for(const v of this.vehicles){
      if(v.spec.mode==='water'&&v.current&&!v.occupied){
        const phase=t*1.16+v.spec.x
        v.root.position.y=(v.spec.id==='fish'?.32:v.spec.id==='sport'?.14:0)+.027*Math.sin(phase)
        v.rest.multiplyToRef(Quaternion.RotationYawPitchRoll(0,.016*Math.sin(phase*.79),.009*Math.cos(phase)),v.root.rotationQuaternion!)
        if(v.moored)for(const {points,rope,cleat,end} of v.lines){
          cleat.computeWorldMatrix(true).getTranslationToRef(points[0]!)
          Vector3.LerpToRef(points[0]!,end,.5,points[1]!)
          points[1]!.y-=.14
          CreateLines(rope.name,{points,instance:rope},this.scene)
        }
      }
    }
    if(this.tick++%5)return
    const eye=camera.globalPosition,level=graphics.level
    const distance=(v:Vehicle)=>Vector3.DistanceSquared(eye,v.root.position)
    for(const v of [...this.vehicles].sort((a,b)=>distance(a)-distance(b))){
      const d=Math.sqrt(distance(v)),reach=[96,142,194,260][level]!
      const near=(v.spec.mode==='land'?[10,16,24,35]:[12,24,42,68])[level]!+(v.lod==='full'?6:0)
      v.wanted=v.occupied?'full':d>reach+(v.current?16:0)?'':d<near?'full':'lite'
      if(!v.wanted){
        if(v.current)this.replace(v,null,'')
      }else if(v.wanted!==v.lod&&!v.loading&&this.pending<2&&performance.now()>v.retry){
        void this.load(v,v.wanted)
      }
    }
  }
  private async load(v:Vehicle,lod:string){
    this.pending++
    v.loading=true
    try{
      const path='../runtime/vehicles/'+v.spec.id+(lod==='full'?'':'-lite')+'.glb'
      const asset=await LoadAssetContainerAsync(files[path]!,this.scene,{pluginExtension:'.glb'})
      if(this.scene.isDisposed||v.wanted!==lod){asset.dispose();return}
      let harness:AssetContainer|null=null
      if(v.spec.id==='heli'&&lod==='full'){
        try{
          harness=await LoadAssetContainerAsync(files['../runtime/vehicles/harness.glb']!,this.scene,{pluginExtension:'.glb'})
        }catch(error){asset.dispose();throw error}
        if(this.scene.isDisposed||v.wanted!==lod){asset.dispose();harness.dispose();return}
      }
      this.replace(v,asset,lod,harness)
    }catch{
      v.retry=performance.now()+15000
      if(!this.scene.isDisposed)console.warn('Carga de vehículo pendiente',v.spec.id)
    }finally{this.pending--;v.loading=false}
  }
  // En marcha se conserva la sombra de contacto sin repintar todo el sector.
  setOccupied(v:Vehicle,value:boolean){
    v.occupied=value
    if(v.spec.mode==='water'||!v.current)return
    const shadow=this.scene.getLightByName('Sol costanera')?.getShadowGenerator() as ShadowGenerator|null
    for(const mesh of v.current.meshes){
      if(!mesh.getTotalVertices()||mesh.material?.name.startsWith('Cristal'))continue
      if(value)shadow?.removeShadowCaster(mesh,false)
      else shadow?.addShadowCaster(mesh,false)
    }
    shadow?.getShadowMap()?.resetRefreshCounter()
  }
  private replace(v:Vehicle,asset:AssetContainer|null,lod:string,harness:AssetContainer|null=null){
    const sun=this.scene.getLightByName('Sol costanera')!
    const shadow=sun.getShadowGenerator() as ShadowGenerator|null
    v.harness?.dispose()
    v.harness=harness
    if(v.current){
      for(const mesh of v.current.meshes){
        const index=sun.includedOnlyMeshes.indexOf(mesh)
        if(index>=0)sun.includedOnlyMeshes.splice(index,1)
        shadow?.removeShadowCaster(mesh,false)
      }
      v.current.dispose()
    }
    for(const {rope} of v.lines)rope.isVisible=!!asset&&v.moored
    v.current=asset
    v.lod=lod
    v.parts.clear()
    v.actuate=undefined
    if(asset){
      asset.addAllToScene()
      if(harness){
        harness.addAllToScene()
        for(const node of harness.rootNodes)node.parent=v.root
      }
      const cube=this.scene.metadata?.vehicleIBL
      for(const m of asset.materials){
        if(!(m instanceof PBRMaterial))continue
        if(v.spec.mode==='water'&&m.name!=='Cristal'){
          m.roughness=.39
          m.metallic=.08
          if(m.transparencyMode===2){m.transparencyMode=1;m.alphaCutOff=.2}
        }
        if(m.name==='Astro'||m.name.endsWith('.paint')||m.name==='body'){
          m.clearCoat.isEnabled=true
          m.clearCoat.roughness=.19
          m.roughness=.28
        }
        if(cube&&!this.scene.environmentTexture&&(v.spec.mode==='water'||(m.metallic??0)>.1||(m.roughness??1)<.42))m.reflectionTexture=cube
      }
      for(const node of asset.rootNodes)node.parent=v.root
      for(const node of [...asset.transformNodes,...asset.meshes]){
        if(/^(wheel|crank|fork|pedal|steering|outboard|rotor|door|propeller|body)/.test(node.name)&&!node.name.includes('_primitive'))v.parts.set(node.name,node)
      }
      if(lod==='full'||v.spec.id==='pickup')v.actuate=mechanics(v.spec.id,asset,v.parts)
      for(const mesh of asset.meshes){
        if(!mesh.getTotalVertices())continue
        mesh.receiveShadows=true
        mesh.metadata={...mesh.metadata,vehicle:v.spec.id}
        sun.includedOnlyMeshes.push(mesh)
        if(v.spec.mode!=='water'&&!mesh.material?.name.startsWith('Cristal'))shadow?.addShadowCaster(mesh,false)
      }
    }
    if(v.spec.mode!=='water')shadow?.getShadowMap()?.resetRefreshCounter()
  }
}
