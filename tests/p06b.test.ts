import { expect, test } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Walker } from '../src/player/controller'
import { settings } from '../src/player/config'
import { angleTowards, Gait } from '../src/player/animations'
import { followCamera } from '../src/player/camera'

test('transición gradual, fase por distancia y detención contra límite',()=>{
  const gait=new Gait()
  gait.update(1/60,settings.walk/60)
  expect(gait.motion).toBeGreaterThan(0)
  expect(gait.motion).toBeLessThan(1)
  for(let i=1;i<60;i++) gait.update(1/60,settings.walk/60)
  expect(gait.phase).toBeCloseTo(settings.walk/1.8%1)
  expect(gait.sprint).toBe(0)
  for(let i=0;i<60;i++) gait.update(1/60,settings.run/60)
  expect(gait.sprint).toBeCloseTo(1)
  const phase=gait.phase
  for(let i=0;i<60;i++) gait.update(1/60,0)
  expect(gait.phase).toBe(phase)
  expect(gait.motion).toBeCloseTo(0)
  expect(angleTowards(3.1,-3.1,.05)).toBeGreaterThan(3.1)
})

test('alternar las cámaras no mueve ni gira el controlador y el zoom respeta la colisión',()=>{
  const engine=new NullEngine()
  try{
    const scene=new Scene(engine)
    const camera=new FreeCamera('prueba',Vector3.Zero(),scene)
    const player=new Walker(()=>0)
    player.yaw=0
    player.pitch=-.12
    const origin=player.position.clone()
    const rig=followCamera(camera)
    rig.update(player,true,0,true)
    expect(origin.z-camera.position.z).toBeCloseTo(settings.cameraDistance)
    const wall=new Mesh('prueba de oclusión',scene)
    const vd=new VertexData()
    vd.positions=[-2,0,0,2,0,0,2,3,0,-2,3,0]
    vd.indices=[0,1,2,2,3,0]
    vd.applyToMesh(wall)
    wall.position.set(origin.x,0,origin.z-1.4)
    wall.checkCollisions=true
    wall.computeWorldMatrix(true)
    rig.update(player,true,.016,false)
    expect(camera.position.z).toBeGreaterThan(wall.position.z)
    expect(camera.position.z).toBeLessThan(origin.z-1)
    wall.checkCollisions=false
    rig.zoom(900)
    rig.update(player,true,.016,false)
    expect(origin.z-camera.position.z).toBeLessThan(settings.cameraDistance)
    rig.update(player,false,0,true)
    expect(camera.position.equals(origin)).toBe(true)
    expect(player.position.equals(origin)).toBe(true)
    expect(player.yaw).toBe(0)
    expect(player.pitch).toBe(-.12)
  } finally {engine.dispose()}
})
