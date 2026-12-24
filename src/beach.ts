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
  // Tablones radiales sobre zócalo continuo. Mismo arco que scripts/p08g.py.
  for(let i=0;i<56;i++){
    const t=.14+i*.025,c=Math.cos(t),v=Math.sin(t)
    const x=676+6.86*c,z=412+4.86*v,y=beachHeight(s,x,z)
    const angle=Math.atan2(-4.86*c,-6.86*v)
    const width=Math.hypot(6.86*v,4.86*c)*.025
    for(const seat of [true,false]){
      const m=CreateBox('Banco curvo',{width:width*(seat?.94:1.08),height:seat?.068:.48,depth:seat?.66:.51},scene)
      m.position.set(x,y+(seat?.39:.123),z)
      m.rotation.y=angle
      m.bakeCurrentTransformIntoVertices()
      if(seat)wood.push(m)
      else base.push(m)
    }
    if(i%3===0)obstacle(x,z,.34,.43)
  }
  paint(Mesh.MergeMeshes(base,true,true)!,'roca')
  paint(Mesh.MergeMeshes(wood,true,true)!,'madera')
  for(const [x,z,r] of [[678,412.7,.84],[676.65,412.85,.73]] as const){
    const m=CreateIcoSphere('Roca de jardín',{subdivisions:1,flat:true},scene)
    m.scaling.set(1.24*r,r,.93*r)
    m.rotation.set(.31,x,.47)
    m.position.set(x,beachHeight(s,x,z)+r*.19,z)
    m.bakeCurrentTransformIntoVertices()
    paint(m,'roca')
    obstacle(x,z,r,.88)
  }
  // Peldaños con pendiente transversal. El contacto superior precede al suelo.
  for(let i=0;i<3;i++){
    const z=416+i*.59
    const m=CreateBox('P05:peldaño',{width:3.2,depth:.59,height:.18},scene)
    const p=m.getVerticesData('position')!
    for(let k=0;k<p.length;k+=3){
      const x=p[k]!+662
      p[k]=x
      p[k+1]=p[k+1]!-.064+beachHeight(s,x,z-.295)
      p[k+2]=p[k+2]!+z
    }
    m.setVerticesData('position',p)
    m.createNormals(false)
    paint(m,'rojizo')
    m.checkCollisions=true
  }
}
