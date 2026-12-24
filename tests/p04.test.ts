import {expect, test} from 'vitest'
import {surface} from '../src/surface'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'

const model=surface({dem,water,manifest})

test('referencia visual calculada solo con muestras interiores',()=>{
  expect(model.samples).toHaveLength(85)
  expect(model.level).toBe(62.5)
  expect(model.samples.every(h=>h===model.level)).toBe(true)
  expect(manifest.H0).toBeNull()
})

test('la interpolación reproduce los 285 vértices sin exageración vertical',()=>{
  for(let i=0;i<dem.positions.length;i+=3){
    const x=dem.positions[i]!,z=dem.positions[i+2]!
    expect(model.height(x,z)+model.level).toBeCloseTo(dem.positions[i+1]!,6)
  }
})

test('la máscara OSM mantiene el área del polígono dentro del entorno',()=>{
  const ring=water.lago[0]!.geom.coordinates[0]!
  const area=Math.abs(ring.slice(1).reduce((sum,p,i)=>{
    const q=ring[i]!
    return sum+q[0]!*p[1]!-q[1]!*p[0]!
  },0))/2
  const last=model.coast.at(-1)!
  const strips=model.coast.slice(1).reduce((total,[x,z],i)=>{
    const [a,b]=model.coast[i]!
    return total+(x+a-2*model.west)*(z-b)/2
  },(model.north-last[1])*(model.east-model.west))
  expect(strips).toBeCloseTo(area,4)
})
