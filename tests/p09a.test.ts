import {expect,test} from 'vitest'
import {atmosphereSettings} from '../src/environment'

test('calidad y sol de tarde en coordenadas este, norte',()=>{
  const opts=atmosphereSettings('')
  expect(opts.resolution).toBe(384)
  expect(opts.sun.length()).toBeCloseTo(1)
  expect(opts.sun.x).toBeLessThan(0)
  expect(opts.sun.z).toBeGreaterThan(0)
  expect(atmosphereSettings('?calidad=bajo').resolution).toBe(0)
  expect(atmosphereSettings('?calidad=alto').resolution).toBe(768)
  expect(atmosphereSettings('?altura=NaN&azimut=x').sun).toEqual(opts.sun)
  expect(atmosphereSettings('?azimut=90&altura=30').sun.y).toBeCloseTo(.5)
})
