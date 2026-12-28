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
