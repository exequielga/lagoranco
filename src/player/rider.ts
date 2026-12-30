import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector'
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {Model,Vehicle} from '../vehicleManager'
import {leg} from './legs'
import {smooth} from './motion'

// Objetivos de muñeca y tobillo relativos al asiento en metros. El tercer
// componente es la semiseparación. Los nodos móviles tienen prioridad.
type Contact=[number,number,number]
const rig:Record<Model,[Contact,Contact,number]>={
  sedan:[[.39,.46,.17],[.61,-.15,.13],-.09],
  suv:[[.42,.44,.17],[.59,-.16,.14],-.095],
  pickup:[[.44,.37,.15],[.58,-.23,.14],-.04],
  hatch:[[.38,.44,.17],[.55,-.1,.13],-.12],
  bike:[[.67,.008,.195],[.22,-.63,.14],.69],
  moto:[[.505,.395,.27],[.18,-.38,.19],.22],
  heli:[[.325,.265,.128],[.51,-.245,.107],-.045],
  sport:[[.465,.39,.136],[.53,-.26,.13],.075],
  tour:[[.55,.345,.155],[.51,-.395,.14],.19],
  fish:[[.32,.45,.144],[.34,-.24,.205],-.06]
}

export function rider(root:TransformNode,nodes:TransformNode[]){
  const bone=(name:string)=>nodes.find(t=>t.name==='mixamorig:'+name)
  const hips=bone('Hips'),neck=bone('Neck'),head=bone('Head')
  const limbs=['LeftFoot','RightFoot','LeftHand','RightHand'].map(name=>{
    const node=bone(name)
    return node&&{node,ik:leg(node)}
  })
  // El eje transversal de cada palma se obtiene del rig, con simetría bilateral.
  const fingers=['LeftHand','RightHand'].flatMap((name,i)=>{
    const pinky=bone(name+'Pinky1'),index=bone(name+'Index1')
    if(!pinky||!index)return []
    const axis=pinky.position.subtract(index.position).normalize().scaleInPlace(i?-1:1)
    return nodes.flatMap(node=>{
      if(!node.name.startsWith('mixamorig:'+name)||!/(Index|Middle|Ring|Pinky)[123]$/.test(node.name))return []
      const q=node.rotationQuaternion!
      return [{q,rest:q.clone(),axis,angle:node.name.endsWith('2')?.83:.46}]
    })
  })
  const curl=Quaternion.Identity()
  let previous=-1
  function grasp(amount:number){
    if(previous===amount)return
    previous=amount
    for(const {q,rest,axis,angle} of fingers){
      Quaternion.RotationAxisToRef(axis,angle*amount,curl)
      rest.multiplyToRef(curl,q)
      q.normalize()
    }
  }
  function apply(v:Vehicle,from:Vector3,t:number,side:number,steer:number){
    grasp(smooth((t-.71)/.18))
    if(!hips)return
    const {id,mode,width}=v.spec
    const bike=id==='bike',cycle=bike||id==='moto',boat=mode==='water'
    const [grip,foot,lean]=rig[id]
    const sit=smooth((t-.23)/.55),cross=smooth((t-.28)/.47)
    const dir=v.root.getDirection(Vector3.Left()),right=v.root.getDirection(Vector3.Forward()),up=v.root.getDirection(Vector3.Up())
    const seat=v.seats[0]!.computeWorldMatrix(true).getTranslation()
    const local=(x:number,y:number,z:number)=>seat.add(dir.scale(x)).addInPlace(up.scale(y)).addInPlace(right.scale(z))
    const yaw=Math.atan2(dir.x,dir.z)
    const turn=side*(mode==='air'?-1:1)*Math.sin(cross*Math.PI)*.83
    const duck=boat||cycle?0:.39*Math.sin(cross*Math.PI)
    const frame=v.root.rotationQuaternion!.multiply(Quaternion.RotationYawPitchRoll(-Math.PI/2,0,0))
    const seated=frame.multiply(Quaternion.RotationYawPitchRoll(0,lean,0))
    Quaternion.Slerp(Quaternion.RotationYawPitchRoll(yaw+turn,duck,0),seated,sit).normalize().toEulerAnglesToRef(root.rotation)
    for(const n of [neck,head]){
      const q=n?.rotationQuaternion
      if(q){q.multiplyToRef(Quaternion.RotationYawPitchRoll(0,-lean*sit*.41,0),q);q.normalize()}
    }
    root.position.copyFrom(from)
    const start=hips.computeWorldMatrix(true).getTranslation()
    const end=local(0,bike?.075:.112,0)
    const sill=local(cycle?0:mode==='air'?0:-.095,cycle?.31:boat?.65:.125,side*(width/2+.24)-v.seats[0]!.position.z)
    if(boat){
      sill.copyFrom(Vector3.Lerp(start,end,.48))
      sill.y=Math.max(start.y,end.y)+.22
    }
    const hip=Vector3.Lerp(Vector3.Lerp(start,sill,smooth(t/.43)),end,cross)
    root.position.addInPlace(hip.subtract(start))
    if(head&&t>.79){
      const eye=head.computeWorldMatrix(true).getTranslation().addInPlace(dir.scale(.195)).addInPlace(up.scale(.083))
      Vector3.TransformCoordinatesToRef(eye,v.root.getWorldMatrix().clone().invert(),v.cameras[0]!.position)
    }
    const wheel=v.parts.get('steering')?.computeWorldMatrix(true)
    const handle=v.parts.get('handle')?.computeWorldMatrix(true)
    limbs.forEach((limb,i)=>{
      if(!limb)return
      const sign=i%2?1:-1,hand=i>=2
      const [x,y,z]=hand?grip:foot
      let goal=local(x,y,sign*z)
      if(hand&&wheel){
        goal=Vector3.TransformCoordinates(new Vector3(-.058,.055,sign*z),wheel)
      }else if(hand&&handle){
        const center=v.parts.get('hubF')!.position
        goal=Vector3.TransformCoordinates(new Vector3(bike?.365:.177,bike?.99:1.16,sign*z).subtractInPlace(center),handle)
      }else if(hand){
        const angle=steer*(cycle?.12:boat?.46:.09)
        goal=local(x-sign*z*Math.sin(angle)*(cycle?1:0),y-sign*z*Math.sin(angle)*(cycle?0:1),sign*z*Math.cos(angle))
      }else if(bike){
        const pedal=v.parts.get(sign<0?'pedalL':'pedalR')
        if(pedal)goal=pedal.computeWorldMatrix(true).getTranslation().addInPlace(up.scale(.097)).subtractInPlace(dir.scale(.084))
      }
      const reach=smooth((t-(hand?.45:sign===side?.39:.245))/.38)
      if(reach===0)return
      if(!hand&&reach<1){
        goal=Vector3.Lerp(limb.node.computeWorldMatrix(true).getTranslation(),goal,reach)
        goal.y+=Math.sin(reach*Math.PI)*(cycle&&sign!==side?.78:.19)
      }
      const pole=hand?right.scale(sign*.53).subtractInPlace(up):dir.add(up).addInPlace(right.scale(sign*(cycle?.38:.07)))
      limb.ik.solve(goal,pole,reach)
      if(bike&&!hand){
        // La zapatilla conserva la plataforma horizontal aunque el torso se incline.
        const q=limb.node.rotationQuaternion!
        q.multiplyToRef(Quaternion.RotationYawPitchRoll(0,-lean*sit*reach,0),q)
        q.normalize()
      }
    })
  }
  return Object.assign(apply,{reset:()=>grasp(0)})
}
