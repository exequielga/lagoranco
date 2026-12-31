import {expect,it} from 'vitest'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine'
import {Scene} from '@babylonjs/core/scene'
import {AssetContainer} from '@babylonjs/core/assetContainer'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector'
import {Motion} from './motion'
import {mechanics} from './mechanics'

function fixture(){
  const engine=new NullEngine()
  const scene=new Scene(engine)
  const asset=new AssetContainer(scene)
  const base=new TransformNode('root',scene)
  const parts=new Map<string,TransformNode>()
  function add(name:string,x:number,y:number,z:number){
    const node=new TransformNode(name,scene)
    node.position.set(x,y,z)
    node.parent=base
    parts.set(name,node)
    return node
  }
  return {engine,asset,add,parts}
}

it('conserva el eje sumergido al orientar el motor y girar la hélice',()=>{
  const {engine,asset,add,parts}=fixture()
  try{
    const motor=add('outboard',-1.74,.23,0)
    const prop=add('propeller',-2.33,-.8,0)
    const apply=mechanics('fish',asset,parts)
    const m=new Motion('fish',0)
    const axis=new Vector3(0,.003,-.008)
    for(const turn of [-1,0,1]){
      m.steer=turn
      let anchor:Vector3|undefined
      for(let i=0;i<60;i++){
        m.travel=i*.11
        apply(m,1,()=>0)
        motor.computeWorldMatrix(true)
        const hub=Vector3.TransformCoordinates(axis,prop.computeWorldMatrix(true))
        anchor??=hub
        expect(Vector3.Distance(anchor,hub)).toBeLessThan(.00001)
        expect(Math.abs(Vector3.Dot(motor.getDirection(Vector3.Right()),prop.getDirection(Vector3.Right()))-1)).toBeLessThan(.00001)
      }
    }
  }finally{engine.dispose()}
})

it('mantiene pedales nivelados y centros de giro estables al invertir la marcha',()=>{
  const {engine,asset,add,parts}=fixture()
  try{
    const wheel=add('wheelF',.523,.356,0)
    wheel.rotationQuaternion=Quaternion.RotationYawPitchRoll(0,0,.3)
    const bind=wheel.rotationQuaternion.clone()
    add('wheelR',-.523,.356,0)
    add('fork',.4,.7,0)
    add('crank',-.095,.285,0)
    const left=add('pedalL',-.28,.29,-.11)
    const right=add('pedalR',.09,.29,.11)
    const apply=mechanics('bike',asset,parts)
    const m=new Motion('bike',0)
    for(const distance of [0,1,2,2,1,0,-1,0]){
      m.travel=distance
      m.steer=.8
      apply(m,1,()=>.025)
      const center=Vector3.Center(left.computeWorldMatrix(true).getTranslation(),right.computeWorldMatrix(true).getTranslation())
      expect(center.equalsWithEpsilon(new Vector3(-.095,.29,0),1e-5)).toBe(true)
      expect(left.getDirection(Vector3.Up()).y).toBeCloseTo(1,5)
      expect(wheel.computeWorldMatrix(true).getTranslation().y).toBeCloseTo(.381,5)
      expect(wheel.rotationQuaternion.equals(bind)).toBe(true)
    }
  }finally{engine.dispose()}
})

it('mantiene paralelos los ejes delanteros de la pickup durante la rodadura',()=>{
  const {engine,asset,add,parts}=fixture()
  const front=[add('wheelFL',1.598,.354,-.67),add('wheelFR',1.598,.354,.67)]
  const rear=add('wheelRL',-1.2,.354,-.67)
  const m=new Motion('pickup',0)
  const apply=mechanics('pickup',asset,parts)
  const normal=new Vector3(-Math.sin(Math.PI/9),0,Math.cos(Math.PI/9))
  for(const steer of [0,.6,-.5]){
    m.steer=steer
    m.travel=0
    apply(m,1,()=>0)
    const axes=front.map(w=>Vector3.TransformNormal(normal,w.computeWorldMatrix(true)))
    for(const travel of [3,17,-6]){
      m.travel=travel
      apply(m,1,()=>0)
      front.forEach((w,i)=>expect(Vector3.Distance(Vector3.TransformNormal(normal,w.computeWorldMatrix(true)),steer?axes[i]!:Vector3.Forward())).toBeLessThan(.00001))
      expect(Vector3.TransformNormal(Vector3.Forward(),rear.computeWorldMatrix(true)).z).toBeCloseTo(1)
    }
  }
  engine.dispose()
})
