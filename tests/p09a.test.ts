import {Vector3} from '@babylonjs/core/Maths/math.vector'
import {hourStep,sunAt} from '../src/cycle'
import {Governor,initialLevel} from '../src/quality'
import {expect,test} from 'vitest'
import {atmosphereSettings,mirrorSize} from '../src/environment'

test('el espejo respeta el perfil, la orientación y los escalones de resolución',()=>{
  const mirror=(quality:string,w:number,h:number)=>mirrorSize(atmosphereSettings('?calidad='+quality).resolution,w,h)
  expect(mirror('bajo',1920,1080)).toBe(0)
  expect(mirror('medio',640,190)).toBe(384)
  expect(mirror('alto',190,640)).toBe(640)
  expect(mirror('alto',638,190)).toBe(640)
  expect(mirror('alto',1920,1080)).toBe(768)
})

test('calidad y sol de tarde en coordenadas este, norte',()=>{
  const opts=atmosphereSettings('')
  expect(opts.resolution).toBe(384)
  expect(['bajo','medio','alto'].map(q=>atmosphereSettings('?calidad='+q).shadowSize)).toEqual([1024,2048,2048])
  expect(opts.sun.length()).toBeCloseTo(1)
  expect(opts.sun.x).toBeLessThan(0)
  expect(opts.sun.z).toBeGreaterThan(0)
  expect(atmosphereSettings('?calidad=bajo').resolution).toBe(0)
  expect(atmosphereSettings('?calidad=alto').resolution).toBe(768)
  expect(atmosphereSettings('?altura=NaN&azimut=x').sun).toEqual(opts.sun)
  expect(atmosphereSettings('?azimut=90&altura=30').sun.y).toBeCloseTo(.5)
})

test('ciclo austral continuo al cruzar medianoche y mediodía al norte',()=>{
  const sun=(hour:number)=>sunAt(hour,Vector3.Zero())
  expect(hourStep(23,1)).toBe(2)
  expect(hourStep(1,23)).toBe(-2)
  expect(Vector3.Distance(sun(0),sun(24))).toBeLessThan(1e-8)
  expect(sun(0).y).toBeLessThan(0)
  expect(sun(7).x).toBeGreaterThan(0)
  expect(sun(13).z).toBeGreaterThan(0)
  expect(sun(19).x).toBeLessThan(0)
  for(let h=0;h<24;h+=.25)expect(sun(h).length()).toBeCloseTo(1)
})

test('perfiles, histéresis y recuperación automática',()=>{
  expect(initialLevel('?calidad=ultra')).toBe(3)
  expect(atmosphereSettings('?calidad=ultra').resolution).toBe(1024)
  function device(touch:boolean){
    const governor=new Governor(touch)
    let level=1
    return (fps:number,seconds:number)=>{
      for(let i=0;i<fps*seconds;i++)level=governor.sample(1000/fps,level)
      return level
    }
  }
  const pc=device(false),phone=device(true)
  expect(pc(40,6)).toBe(1)
  expect(pc(40,2)).toBe(0)
  expect(pc(60,40)).toBe(0)
  expect(pc(60,32)).toBe(1)
  expect(phone(32,20)).toBe(1)
  expect(phone(60,12)).toBe(2)
  expect(phone(20,10)).toBe(1)
})
