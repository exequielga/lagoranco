import {test,expect} from 'vitest'
import {axes} from '../src/player/touch'
import {Momentum, Walker} from '../src/player/controller'
import {settings} from '../src/player/config'

test('joystick progresivo con zona muerta y límite radial',()=>{
  expect(axes(.08,-.08).forward).toBe(0)
  expect(axes(0,-.5).forward).toBeGreaterThan(0)
  expect(axes(0,-.5).forward).toBeLessThan(.5)
  const {right,forward}=axes(2,-2)
  expect(Math.hypot(right,forward)).toBeCloseTo(1)
  expect(right).toBeCloseTo(forward)
})

test('la carrera táctil respeta el radio de colisión y permite retroceder',()=>{
  const limit=settings.spawn.z+2
  const walker=new Walker((_,z)=>z<limit?0:undefined)
  walker.yaw=0
  const motion=new Momentum()
  const drive=(y:number)=>{
    const {forward,right}=axes(0,y)
    for(let i=0;i<60;i++)motion.step(walker,1/60,forward,right,true)
  }
  drive(-1)
  expect(walker.position.z).toBeLessThan(limit-settings.radius)
  expect(walker.position.z).toBeGreaterThan(limit-settings.radius-.04)
  drive(.7)
  expect(walker.position.z).toBeLessThan(settings.spawn.z)
})
