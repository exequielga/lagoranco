import {expect,test} from 'vitest'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine'
import {Scene} from '@babylonjs/core/scene'
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder'
import {followCamera} from '../src/player/camera'
import {Walker} from '../src/player/controller'

test('una esquina del plano cercano detecta el borde sin bloquear el centro',()=>{
  const engine=new NullEngine()
  try{
    const scene=new Scene(engine)
    const camera=new FreeCamera('prueba',Vector3.Zero(),scene)
    camera.minZ=.05
    const player=new Walker(()=>0)
    player.pitch=-.12
    player.yaw=0
    const rig=followCamera(camera)
    rig.update(player,true,0,true)
    const back=camera.position.z
    const obstacle=CreateBox('borde',{width:.2,height:2,depth:.1},scene)
    obstacle.position.copyFrom(player.position).addInPlaceFromFloats(.125,-.67,-1.5)
    obstacle.checkCollisions=true
    obstacle.computeWorldMatrix(true)
    rig.update(player,true,1/60,false)
    const near=camera.position.z
    expect(near).toBeGreaterThan(obstacle.position.z)
    obstacle.setEnabled(false)
    rig.update(player,true,1/60,false)
    expect(camera.position.z).toBeLessThan(near)
    expect(camera.position.z).toBeGreaterThan(back)
    player.yaw=Math.PI-.01
    rig.update(player,true,0,true)
    player.yaw=-Math.PI+.01
    const before=camera.position.clone()
    rig.update(player,true,1/60,false)
    expect(Vector3.Distance(before,camera.position)).toBeLessThan(.05)
  }finally{engine.dispose()}
})
