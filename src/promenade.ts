import type {Scene} from '@babylonjs/core/scene'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {CreateCylinder} from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import {PBRMaterial} from '@babylonjs/core/Materials/PBR/pbrMaterial'
import {Matrix,Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import type {Surface,Point} from './surface'

// 214010 y 214027. 214048 se puede comparar sin atribuirle un tramo o una fecha.
export function promenadeRail(scene:Scene,s:Surface,points:Point[],tubular=false,elevations?:number[]){
  const sun=scene.getLightByName('Sol costanera')!
  const bars:number[]=[],posts:number[]=[]
  const segmentList:[Point,Point][]=[]
  function add(out:number[],w:number,h:number,d:number,x:number,y:number,z:number,yaw:number,tilt=0){
    const rotation=Quaternion.RotationYawPitchRoll(yaw,0,tilt)
    out.push(...Matrix.Compose(new Vector3(w,h,d),rotation,new Vector3(x,y,z)).asArray())
  }
  const line=elevations?points:s.split(points)
  for(let i=1;i<line.length;i++){
    const a=line[i-1]!,b=line[i]!
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
    if(len<.001)continue
    const yaw=Math.atan2(-dz,dx),x=(a[0]+b[0])/2,z=(a[1]+b[1])/2
    const h0=elevations?.[i-1]??s.height(...a),h1=elevations?.[i]??s.height(...b)
    const y=(h0+h1)/2,dy=h1-h0
    const slope=Math.atan2(dy,len),length=Math.hypot(len,dy)
    const count=Math.ceil(len/(tubular?2.7:.145))
    if(len>.06)for(let j=0;j<count;j++){
      const u=a[0]+dx*j/count,v=a[1]+dz*j/count
      const w=tubular?.18:.058
      add(posts,w,1.08,w,u,h0+dy*j/count+.51,v,yaw)
    }
    if(i===line.length-1)add(posts,.11,1.08,.11,b[0],h1+.51,b[1],yaw)
    for(const h of tubular?[.46,.93]:[.13,1.037]){
      add(bars,length,.058,.074,x,y+h,z,yaw,slope)
    }
    if(len<.06)continue
    const body=CreateBox('Costa:proteccion',{width:length,height:1.09,depth:.11},scene)
    body.position.set(x,y+.52,z)
    body.rotationQuaternion=Quaternion.RotationYawPitchRoll(yaw,0,slope)
    body.checkCollisions=true
    body.isVisible=false
    body.freezeWorldMatrix()
    segmentList.push([a,b])
  }
  const red=new PBRMaterial('Metal costanera',scene)
  red.albedoColor.set(.36,.047,.024)
  red.roughness=.68;red.metallic=.24
  const uprights=CreateBox('Costa:verticales',{},scene)
  const rails=tubular?CreateCylinder('Costa:tubos',{height:1,diameter:1,tessellation:10},scene):CreateBox('Costa:pasamanos',{},scene)
  if(elevations)rails.name='Costa:ensenada'
  rails.metadata={segments:segmentList}
  if(tubular){
    rails.bakeTransformIntoVertices(Matrix.RotationZ(Math.PI/2))
    red.albedoColor.set(.024,.106,.31)
    const stone=new PBRMaterial('Postes de la costa',scene)
    stone.metallic=0;stone.roughness=.94;stone.albedoColor.set(.37,.35,.32)
    uprights.material=stone
  }else uprights.material=red
  rails.material=red
  sun.includedOnlyMeshes.push(rails,uprights)
  uprights.thinInstanceSetBuffer('matrix',new Float32Array(posts),16)
  rails.thinInstanceSetBuffer('matrix',new Float32Array(bars),16)
}
