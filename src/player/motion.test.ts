import {it,expect} from 'vitest'
import {Motion} from './motion'

it('mantiene el recorrido y el giro entre distintas frecuencias',()=>{
  const run=(fps:number)=>{
    const m=new Motion('sedan',0)
    for(let i=0;i<fps*3;i++)m.step(1/fps,1,.3,false,0,()=>true)
    return [m.travel,m.yaw,m.speed]
  }
  expect(run(30)).toEqual(run(144))
  expect(run(60)).toEqual(run(30))
})

it('bloquea el avance y permite retroceder y frenar',()=>{
  const m=new Motion('bike',0)
  m.step(.25,1,0,false,0,()=>false)
  expect(m.travel).toBe(0)
  m.step(.25,-1,0,false,0,()=>true)
  expect(m.travel).toBeLessThan(0)
  m.step(.25,0,0,true,0,()=>true)
  expect(m.speed).toBe(0)
})

it('requiere sustentación para avanzar y detiene rotores al aterrizar',()=>{
  const m=new Motion('heli',0)
  const step=(v:number)=>m.step(.1,1,0,false,v,()=>true)
  step(0)
  expect(m.travel).toBe(0)
  for(let i=0;i<20;i++)step(1)
  expect(m.lift).toBeGreaterThan(3)
  for(let i=0;i<80;i++)step(-1)
  expect(m.lift).toBe(0)
  expect(m.rotor).toBeLessThan(.01)
})
