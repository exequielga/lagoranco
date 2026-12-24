import { expect, test } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { createWorld } from '../src/world'
import { landscape } from '../src/landscape'
import { surface } from '../src/surface'
import { parseSector } from '../src/data'
import { Walker, groundIndex, Momentum } from '../src/player/controller'
import { settings } from '../src/player/config'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import roads from '../runtime/muelle-costanera/trazados.json'
import buildings from '../runtime/muelle-costanera/huellas.json'
import paving from '../runtime/p05.json'

test('velocidad horizontal constante en diagonal y a distintas frecuencias',()=>{
  for(const hz of [15,30,60,144]){
    for(const run of [false,true]){
      const walker=new Walker(()=>0)
      const start=walker.position.clone()
      for(let i=0;i<hz;i++)walker.advance(1/hz,1,1,run)
      expect(walker.position.subtract(start).length()).toBeCloseTo(run?7:3.5,7)
    }
  }
})

test('gravedad, altura al tocar suelo y reaparición',()=>{
  const walker=new Walker(()=>3)
  const start=walker.position.clone()
  walker.position.y+=2
  walker.advance(.1,0,0,false)
  expect(walker.position.y).toBeLessThan(6.7)
  for(let i=0;i<60;i++)walker.advance(1/60,0,0,false)
  expect(walker.position.y).toBeCloseTo(4.7)
  walker.look(400,400)
  walker.advance(.1,1,0,false)
  walker.reset()
  expect(walker.position.equals(start)).toBe(true)
  expect(walker.yaw).toBe(settings.spawn.yaw)
})

test('recorrido continuo sobre P05, ambos muelles, lago y límite',()=>{
  const engine=new NullEngine()
  try{
    const {scene}=createWorld(engine)
    const data={...parseSector(manifest,manifest.id),dem,water,manifest,roads,buildings,paving}
    landscape(scene,data,surface(data))
    const floor=groundIndex(scene,manifest.jugable.xz)
    const player=new Walker(floor)
    const p=player.position
    function walk(x:number,z:number){
      const length=Math.hypot(x-p.x,z-p.z)
      const frames=Math.ceil(30*length/settings.run)
      player.yaw=Math.atan2(x-p.x,z-p.z)
      for(let i=0;i<frames;i++){
        const y=p.y
        player.advance(length/frames/settings.run,1,0,true)
        expect(Math.abs(p.y-y)).toBeLessThan(.1)
        expect(p.y-floor(p.x,p.z)!).toBeCloseTo(1.7,6)
      }
      expect(Math.hypot(p.x-x,p.z-z)).toBeLessThan(.001)
    }
    walk(568.4208,328.1678)
    walk(582.3778,338.0467)
    walk(596.5549,347.586)
    walk(586,364.8)
    walk(596.5549,347.586)
    walk(603.6199,354.6617)
    walk(599.8616,358.8576)
    walk(650.1657,394.9084)
    walk(654.7437,412.2767)
    walk(598.0766,432.793)
    walk(586,422.45)
    player.yaw=-Math.PI/2
    for(let i=0;i<90;i++)player.advance(1/30,1,0,true)
    expect(p.x).toBeGreaterThan(584)
    expect(floor(p.x,p.z)).toBeDefined()
    expect(floor(560,435)).toBeUndefined()
    player.reset()
    player.yaw=Math.PI
    for(let i=0;i<1000;i++)player.advance(1/30,1,0,true)
    expect(p.z).toBeGreaterThanOrEqual(manifest.jugable.xz[1]!+settings.radius)
    expect(p.z).toBeLessThan(226)
  }finally{engine.dispose()}
})

test.each([30,60,144])('inercia, giro y frenado a %i Hz',hz=>{
  const p=new Walker(()=>0),input=new Momentum()
  p.yaw=0
  const start=p.position.clone()
  const tick=(f:number,r:number,run=false)=>input.step(p,1/hz,f,r,run)
  tick(1,0)
  expect(p.position.z-start.z).toBeLessThan(settings.walk/hz)
  for(let i=1;i<hz;i++)tick(1,0)
  expect(p.position.z-start.z).toBeCloseTo(settings.walk*(1-1/settings.acceleration),4)
  for(let i=0;i<hz;i++)tick(0,1,true)
  expect(p.position.x-start.x).toBeCloseTo(settings.run*(1-1/settings.acceleration),4)
  const coast=p.position.x
  for(let i=0;i<hz;i++)tick(0,0)
  expect(p.position.x-coast).toBeCloseTo(settings.run/settings.braking,2)
  const end=p.position.clone()
  tick(0,0)
  expect(p.position.equals(end)).toBe(true)
})
