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
  joint.computeWorldMatrix(true)
}

export function leg(ankle:TransformNode){
  const knee=ankle.parent as TransformNode,hip=knee.parent as TransformNode
  const upper=knee.position.length(),lower=ankle.position.length()
  function solve(target:Vector3,pole?:Vector3){
    const start=position(hip),bend=position(knee).subtract(start)
    const original=position(ankle).subtract(start).normalize()
    bend.subtractInPlace(original.scale(Vector3.Dot(bend,original)))
    const axis=target.subtract(start)
    const d=Math.min(upper+lower-.00001,Math.max(Math.abs(upper-lower)+.001,axis.length()))
    axis.normalize()
    // Conservar el plano de flexión capturado y limitar el alcance de la cadena.
    if(pole)bend.copyFrom(pole)
    bend.subtractInPlace(axis.scale(Vector3.Dot(bend,axis)))
    if(bend.lengthSquared()<1e-9)return
    const along=(upper*upper-lower*lower+d*d)/(2*d)
    const height=Math.sqrt(Math.max(0,upper*upper-along*along))
    const middle=start.add(axis.scale(along)).addInPlace(bend.normalize().scale(height))
    const rotation=hip.rotationQuaternion!.multiply(knee.rotationQuaternion!).multiply(ankle.rotationQuaternion!)
    aim(hip,knee,middle)
    aim(knee,ankle,start.add(axis.scale(d)))
    const parent=hip.rotationQuaternion!.multiply(knee.rotationQuaternion!)
    parent.conjugateInPlace().multiplyToRef(rotation,ankle.rotationQuaternion!)
    ankle.computeWorldMatrix(true)
  }
  return {solve,length:upper+lower}
}
