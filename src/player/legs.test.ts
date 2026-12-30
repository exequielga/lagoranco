import {expect,it} from 'vitest'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine'
import {Scene} from '@babylonjs/core/scene'
import {TransformNode} from '@babylonjs/core/Meshes/transformNode'
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector'
import {leg} from './legs'

it('evita acumular la compensación del antebrazo en muñecas sin pista',()=>{
  const engine=new NullEngine()
  try{
    const scene=new Scene(engine)
    const root=new TransformNode('rig',scene)
    root.scaling.z=-1
    root.rotation.y=.62
    const arm=new TransformNode('LeftArm',scene)
    const elbow=new TransformNode('LeftForeArm',scene)
    const hand=new TransformNode('LeftHand',scene)
    arm.parent=root
    elbow.parent=arm
    hand.parent=elbow
    elbow.position.set(.21,-.18,0)
    hand.position.set(.14,-.13,.18)
    const bind=Quaternion.RotationYawPitchRoll(.12,.05,0)
    hand.rotationQuaternion=bind.clone()
    const solver=leg(hand)
    for(let frame=0;frame<120;frame++){
      arm.rotationQuaternion=Quaternion.Identity()
      elbow.rotationQuaternion=Quaternion.Identity()
      solver.solve(new Vector3(.1,-.2,.45),new Vector3(-.5,-1,0))
      expect(hand.rotationQuaternion.equalsWithEpsilon(bind,1e-6)).toBe(true)
      expect(elbow.rotationQuaternion.length()).toBeCloseTo(1,7)
      expect(arm.rotationQuaternion.length()).toBeCloseTo(1,7)
    }
  }finally{engine.dispose()}
})
