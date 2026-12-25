import curve from '../runtime/gradas.json'
import {VertexData} from '@babylonjs/core/Meshes/mesh.vertexData'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {CreateIcoSphere} from '@babylonjs/core/Meshes/Builders/icoSphereBuilder'
import {Mesh} from '@babylonjs/core/Meshes/mesh'
import type {Surface} from './surface'
import type {coastFinish} from './coast'
import type {Scene} from '@babylonjs/core/scene'

// Contacto visual sobre tierra firme. No se extrapola el terreno bajo el agua.
export function beachHeight(s:Surface,x:number,z:number){
  const h=s.height(x,z)
  if(x<655||x>893.5929||z<410)return h
  const j=s.coast.findIndex(([a],i)=>i>=9&&a>=x)
  if(j<0)return h
  const [a,b]=s.coast[j-1]!,[u,v]=s.coast[j]!
  const d=b+(v-b)*(x-a)/(u-a)-z
  const width=Math.min(21,Math.max(0,(x-655)*1.28),Math.max(0,(893.5929-x)*.58))
  if(width<=0||d>width)return h
  const weight=Math.min(1,(x-655)/8,(893.5929-x)/20)
  return h+weight*(s.height(x,z+d-width)*Math.max(0,d)/width-h)
}

// Eje suavizado de scripts/p08g.py, una muestra cada medio metro.
function lip(x:number){
  const u=Math.min(curve.length-1,Math.max(0,(x-657)*2))
  const i=Math.min(curve.length-2,Math.floor(u))
  return curve[i]!+(curve[i+1]!-curve[i]!)*(u-i)
}

export function stepHeight(s:Surface,x:number,z:number,key:string){
  const y=beachHeight(s,x,z)
  const d=z-lip(x)
  const fade=Math.max(0,Math.min(1,(x-657)/2,(779-x)/2))
  // Dos contrahuellas inferiores al paso máximo del controlador.
  if(key==='rojizo')return y+fade*.085*(1+d/2.24)
  if(key==='grada')return y+fade*.043*d/.86
  if(key==='inferior')return y-fade*.042*(1.72-d)/.86
  return y
}

export function beachDetails(scene:Scene,s:Surface,finish:ReturnType<typeof coastFinish>){
  const wood:Mesh[]=[],base:Mesh[]=[]
  function paint(m:Mesh,key:string){
    finish(m,key,Array.from(m.getVerticesData('position')!))
    m.receiveShadows=true
    m.isPickable=false
  }
  function obstacle(x:number,z:number,r:number,height:number){
    const body=CreateBox('P08C:balneario',{width:r*2,depth:r*2,height},scene)
    body.position.set(x,beachHeight(s,x,z)+height/2,z)
    body.isVisible=false
    body.checkCollisions=true
    body.metadata={blocks:(a:number,b:number)=>Math.hypot(x-a,z-b)<r}
    body.freezeWorldMatrix()
  }
  // Contrahuellas continuas. Solo las huellas horizontales participan en el suelo.
  const data=new VertexData(),pos:number[]=[],indices:number[]=[]
  for(const lower of [false,true]){
    for(let i=0;i<curve.length;i++){
      const x=657+i*.5,z=curve[i]!+(lower?.86:0),j=pos.length/3
      pos.push(x,stepHeight(s,x,z,lower?'grada':'rojizo'),z,
               x,stepHeight(s,x,z,lower?'inferior':'grada'),z)
      if(i)indices.push(j-2,j-1,j,j,j-1,j+1)
    }
  }
  data.positions=pos;data.indices=indices;data.normals=[]
  VertexData.ComputeNormals(pos,indices,data.normals)
  const risers=new Mesh('Contrahuellas del balneario',scene)
  data.applyToMesh(risers)
  paint(risers,'rojizo')
  // Tablones transversales sobre el peldaño superior. Dejar libres las bajadas.
  for(const [start,end] of [[671,677.6],[703,707.8],[716,719.6]] as const){
    const n=Math.round((end-start)/.125)
    for(let i=0;i<n;i++){
      const a=start+(end-start)*i/n,b=start+(end-start)*(i+1)/n
      const x=(a+b)/2,z=lip(x)+.42
      const y=stepHeight(s,x,z,'grada')
      const width=Math.hypot(b-a,lip(b)-lip(a))
      for(const seat of [true,false]){
        const m=CreateBox('Banco curvo',{width:width*(seat?.94:1.06),height:seat?.065:.36,depth:seat?.795:.72},scene)
        m.position.set(x,y+(seat?.287:.075),z)
        m.rotation.y=-Math.atan2(lip(b)-lip(a),b-a)
        m.bakeCurrentTransformIntoVertices()
        if(seat)wood.push(m)
        else base.push(m)
      }
      if(i%2===0)obstacle(x,z,.39,.32)
    }
  }
  paint(Mesh.MergeMeshes(base,true,true)!,'rojizo')
  const planks=Mesh.MergeMeshes(wood,true,true)!
  paint(planks,'madera')
  // Veta transversal a la curva, a lo largo de cada tablon.
  const xyz=planks.getVerticesData('position')!,uv:number[]=[]
  for(let i=0;i<xyz.length;i+=3)uv.push((xyz[i+2]!-lip(xyz[i]!))/3,xyz[i]!/2)
  planks.setVerticesData('uv',uv)
  for(const [x,z,r] of [[678,412.7,.84],[676.65,412.85,.73]] as const){
    const m=CreateIcoSphere('Roca de jardín',{subdivisions:1,flat:true},scene)
    m.scaling.set(1.24*r,r,.93*r)
    m.rotation.set(.31,x,.47)
    m.position.set(x,beachHeight(s,x,z)+r*.19,z)
    m.bakeCurrentTransformIntoVertices()
    paint(m,'roca')
    obstacle(x,z,r,.88)
  }
}
