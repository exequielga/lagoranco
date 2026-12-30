import {Vector3} from '@babylonjs/core/Maths/math.vector'
import type {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {Vehicle} from '../vehicleManager'
import {leg} from './legs'
import {smooth} from './motion'

export function rider(root:TransformNode,nodes:TransformNode[]){
  const bone=(name:string)=>nodes.find(t=>t.name==='mixamorig:'+name)
  const hips=bone('Hips')
  const limbs=['LeftFoot','RightFoot','LeftHand','RightHand'].map(name=>{
    const node=bone(name)
    return node&&{node,ik:leg(node)}
  })
  return (v:Vehicle,heading:number,from:Vector3,t:number,side:number,travel:number,lean:number)=>{
    if(!hips)return
    const {id,mode}=v.spec
    const bike=id==='bike',cycle=bike||id==='moto',air=mode==='air',boat=mode==='water'
    const w=smooth((t-.17)/.68),sit=smooth((t-.37)/.46)
    const dir=new Vector3(Math.sin(heading),0,Math.cos(heading)),right=new Vector3(dir.z,0,-dir.x)
    const seat=v.seats[0]!.computeWorldMatrix(true).getTranslation()
    const local=(x:number,y:number,z:number)=>seat.add(dir.scale(x)).addInPlace(right.scale(z)).addInPlaceFromFloats(0,y,0)
    root.rotation.set(cycle?.26*sit:0,heading+side*(air?-1:1)*Math.sin(w*Math.PI)*.76,-lean*sit)
    root.position.copyFrom(from)
    const start=hips.computeWorldMatrix(true).getTranslation()
    const hip=Vector3.Lerp(start,local(0,.08,0),w)
    hip.y+=(boat?.38:cycle?.15:.065)*Math.sin(w*Math.PI)
    root.position.addInPlace(hip.subtract(start))
    const steering=v.parts.get('steering')?.computeWorldMatrix(true).getTranslation()
    const crank=v.parts.get('crank')?.computeWorldMatrix(true).getTranslation()
    limbs.forEach((limb,i)=>{
      if(!limb)return
      const sign=i%2?1:-1,hand=i>=2
      const phase=travel*2.4+(sign>0?Math.PI:0)
      let target:Vector3
      if(hand){
        target=steering?steering.add(right.scale(sign*.14)).addInPlaceFromFloats(0,.045,0):
          cycle?local(bike?.55:.62,bike?.15:.24,sign*.245):
          air?local(.35,.3,sign*.13):local(.43,.32,sign*.16)
      }else if(bike&&crank){
        target=crank.add(dir.scale(.165*Math.sin(phase))).addInPlace(right.scale(.14*sign)).addInPlaceFromFloats(0,.105+.165*Math.cos(phase),0)
      }else target=cycle?local(.24,-.46,sign*.21):local(.54,-.31,sign*.115)
      const reach=smooth((t-(hand?.28:sign===side?.37:.17))/.48)
      const current=limb.node.computeWorldMatrix(true).getTranslation()
      const goal=Vector3.Lerp(current,target,reach)
      if(!hand)goal.y+=Math.sin(reach*Math.PI)*(cycle&&sign!==side?.73:.18)
      if(reach>0)limb.ik.solve(goal,hand?right.scale(sign*.5).addInPlaceFromFloats(0,-1,0):dir.clone().addInPlaceFromFloats(0,1,0))
    })
  }
}
