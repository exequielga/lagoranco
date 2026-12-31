import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import type {AssetContainer} from '@babylonjs/core/assetContainer'
import type {Model} from '../vehicleManager'
import {clamp,smooth,type Motion} from './motion'

const tau=Math.PI*2
const radius={sedan:.404,suv:.37,pickup:.353,hatch:.295,moto:.35,bike:.356}
type Ground=(x:number,z:number,ignore?:string)=>number|undefined

// Marcos locales glTF: avance +X, arriba +Y, derecha +Z. El nodo de
// conversión a Babylon queda por encima de todos los pivotes.
export function mechanics(id:Model,asset:AssetContainer,parts:Map<string,TransformNode>){
  const actions:((m:Motion,t:number,floor:Ground)=>void)[]=[]
  const pivot=(node:TransformNode,center=node.position.clone(),label='eje')=>{
    const frame=new TransformNode(label+':'+node.name,node.getScene())
    frame.parent=node.parent
    frame.position.copyFrom(center)
    frame.rotationQuaternion=Quaternion.Identity()
    asset.transformNodes.push(frame)
    node.parent=frame
    node.position.subtractInPlace(center)
    return frame
  }
  function attach(node:TransformNode,frame:TransformNode){
    node.position.subtractInPlace(frame.position)
    node.parent=frame
  }
  function rotate(frame:TransformNode,axis:Vector3,angle:number){
    Quaternion.RotationAxisToRef(axis,angle%tau,frame.rotationQuaternion!)
    frame.rotationQuaternion!.normalize()
  }
  const x=Vector3.Right(),y=Vector3.Up(),z=Vector3.Forward()
  const door=parts.get(id==='heli'?'doorFR':'doorFL')
  if(door){
    const hinge=pivot(door)
    actions.push((_,t)=>rotate(hinge,y,(id==='heli'?1:-1)*1.18*smooth(t/.25)*smooth((1-t)/.22)))
  }
  const wheel=parts.get('steering')
  if(wheel){
    const column=pivot(wheel)
    actions.push(m=>rotate(column,x,m.steer*.87))
  }
  const front=parts.get('wheelFL'),back=parts.get('wheelRL')
  const span=front&&back?front.position.x-back.position.x:0
  const cycle=id==='moto'||id==='bike'
  for(const [key,node] of parts){
    if(!key.startsWith('wheel'))continue
    const r=radius[id as keyof typeof radius]
    const leading=key.startsWith('wheelF')
    const center=node.position.clone()
    const suspension=pivot(node,center,'suspension')
    const steer=pivot(node,Vector3.Zero(),'direccion')
    const axle=pivot(node,Vector3.Zero(),'rodadura')
    // El GLB trae -20° de dirección en los vértices delanteros, no en el nodo.
    if(id==='pickup'&&leading)rotate(pivot(node,Vector3.Zero(),'alineación'),y,Math.PI/9)
    const fork=parts.get('fork')
    parts.set(key.replace('wheel','hub'),suspension)
    if(leading&&fork){
      // La horquilla comparte dirección y recorrido con el buje, nunca su giro.
      attach(fork,suspension)
      fork.parent=steer
      parts.set('handle',steer)
    }
    const axis=cycle?new Vector3(id==='bike'?-.26:-.51,1,0).normalize():y
    const hub=new Vector3()
    const worldUp=new Vector3()
    actions.push((m,_,floor)=>{
      const turn=leading?(cycle?m.steer*.38:Math.atan2(span*m.steer,4.9-center.z*m.steer)):0
      rotate(steer,axis,-turn)
      rotate(axle,z,-m.travel/r)
      const matrix=suspension.parent!.computeWorldMatrix(true)
      Vector3.TransformCoordinatesToRef(center,matrix,hub)
      Vector3.TransformNormalToRef(y,matrix,worldUp)
      const ground=floor(hub.x,hub.z,id)
      // Usar el centro sin comprimir, nunca la posición corregida del cuadro previo.
      const reach=cycle?.075:.16
      const height=cycle?r*Math.max(.86,worldUp.y):r
      const compression=ground===undefined?0:clamp((ground+height-hub.y)/Math.max(.75,worldUp.y),-reach,reach)
      suspension.position.y=center.y+compression
    })
  }
  const crank=parts.get('crank'),left=parts.get('pedalL'),right=parts.get('pedalR')
  if(crank&&left&&right){
    const spindle=pivot(crank,Vector3.Center(left.position,right.position))
    attach(left,spindle)
    attach(right,spindle)
    const a=pivot(left),b=pivot(right)
    actions.push(m=>{
      const phase=m.travel*2.4
      rotate(spindle,z,-phase)
      rotate(a,z,phase)
      rotate(b,z,phase)
    })
  }
  const engine=parts.get('outboard'),prop=parts.get('propeller')
  if(engine&&prop){
    const tiller=pivot(engine)
    attach(prop,tiller)
    const center=prop.position.clone()
    const [height,lateral]=id==='fish'?[-.797,-.008] as const:id==='tour'?[-.321,.004] as const:[-.956,0] as const
    center.y=height-tiller.position.y
    center.z=lateral-tiller.position.z
    const shaft=pivot(prop,center)
    actions.push(m=>{
      rotate(tiller,y,m.steer*.42)
      rotate(shaft,x,-m.travel*(id==='fish'?13:id==='sport'?8:10))
    })
  }
  for(const key of ['rotorMain','rotorTail']){
    const rotor=parts.get(key)
    if(!rotor)continue
    // Orígenes del mástil y eje de cola conservados por el importador R44.
    const shaft=pivot(rotor)
    actions.push(m=>rotate(shaft,key==='rotorMain'?y:z,key==='rotorMain'?m.spin:m.spin*5))
  }
  return (m:Motion,t:number,floor:Ground)=>{
    for(const action of actions)action(m,t,floor)
  }
}
