import { Quaternion,Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

function position(node:TransformNode){
  return node.computeWorldMatrix(true).getTranslation()
}

// Aplicar el giro en el marco del padre, incluso bajo la reflexión del GLB.
function aim(joint:TransformNode,child:TransformNode,target:Vector3){
  const inverse=joint.parent!.getWorldMatrix().clone().invert()
  const from=Vector3.TransformNormal(position(child).subtract(position(joint)),inverse).normalize()
  const to=Vector3.TransformNormal(target.subtract(position(joint)),inverse).normalize()
  const delta=Quaternion.Identity()
  Quaternion.FromUnitVectorsToRef(from,to,delta)
  const q=joint.rotationQuaternion!
  delta.multiplyToRef(q,q)
  q.normalize()
  joint.computeWorldMatrix(true)
}

export function leg(ankle:TransformNode){
  const knee=ankle.parent as TransformNode,hip=knee.parent as TransformNode
  const upper=knee.position.length(),lower=ankle.position.length()
  const hand=ankle.name.endsWith('Hand')
  const rest=ankle.rotationQuaternion!.clone().normalize()
  function solve(target:Vector3,pole?:Vector3,weight=1){
    const start=position(hip),bend=position(knee).subtract(start)
    const original=position(ankle).subtract(start).normalize()
    bend.subtractInPlace(original.scale(Vector3.Dot(bend,original)))
    const axis=target.subtract(start)
    if(axis.lengthSquared()<1e-10)return
    // Ley del coseno. Evitar la extensión singular y la hiperflexión.
    const reach=(angle:number)=>Math.sqrt(upper*upper+lower*lower+2*upper*lower*Math.cos(angle))
    const d=Math.min(reach(hand?.14:.01),Math.max(reach(hand?2.44:2.6),axis.length()))
    axis.normalize()
    // Conservar el plano de flexión capturado y limitar el alcance de la cadena.
    if(pole)bend.copyFrom(pole)
    bend.subtractInPlace(axis.scale(Vector3.Dot(bend,axis)))
    if(bend.lengthSquared()<1e-9)return
    const along=(upper*upper-lower*lower+d*d)/(2*d)
    const height=Math.sqrt(Math.max(0,upper*upper-along*along))
    const middle=start.add(axis.scale(along)).addInPlace(bend.normalize().scale(height))
    const a=hip.rotationQuaternion!,b=knee.rotationQuaternion!,end=ankle.rotationQuaternion!
    const initial=weight<1?[a.clone(),b.clone(),end.clone()]:undefined
    const rotation=a.multiply(b).multiply(end).normalize()
    aim(hip,knee,middle)
    aim(knee,ankle,start.add(axis.scale(d)))
    // La mano acompaña el antebrazo en su marco de reposo. Solo el pie mantiene su orientación.
    if(hand)end.copyFrom(rest)
    else a.multiply(b).normalize().conjugateInPlace().multiplyToRef(rotation,end)
    end.normalize()
    if(initial)[a,b,end].forEach((q,i)=>{
      Quaternion.SlerpToRef(initial[i]!,q,weight,q)
      q.normalize()
    })
    ankle.computeWorldMatrix(true)
  }
  return {solve,length:upper+lower}
}
