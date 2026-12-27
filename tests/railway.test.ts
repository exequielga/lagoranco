import { expect, test } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { createWorld } from '../src/world'
import { landscape } from '../src/landscape'
import { surface } from '../src/surface'
import { parseSector } from '../src/data'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import roads from '../runtime/muelle-costanera/trazados.json'
import buildings from '../runtime/muelle-costanera/huellas.json'
import paving from '../runtime/p05.json'

const data={...parseSector(manifest,manifest.id),dem,water,manifest,roads,buildings,paving}

import {groundIndex} from "../src/player/controller"
import {railway,railFrame} from '../src/railway'
test('FFCC conserva huellas, bloquea los volÃºmenes y deja libre la explanada',()=>{
  const engine=new NullEngine()
  const {scene}=createWorld(engine)
  const model=surface(data)
  landscape(scene,data,model)
  railway(scene,model,buildings,0)
  const floor=groundIndex(scene,manifest.jugable.xz)
  for(const [id,area] of [['184516333',308],['184516331',659]] as const){
    const f=railFrame(buildings,id)
    expect(Math.abs(4*f.L*f.D-area)).toBeLessThan(1)
    const center=f.at(0,0)
    expect(floor(center.x,center.z)).toBeUndefined()
    const entry=f.at(0,id==='184516333'?-10:11)
    expect(floor(entry.x,entry.z)).toBeDefined()
  }
  for(const mesh of scene.meshes.filter(m=>m.name.startsWith('FFCC'))){
    expect(mesh.material).toBeTruthy()
    expect(mesh.getVerticesData('position')!.every(Number.isFinite)).toBe(true)
  }
  scene.dispose()
  engine.dispose()
})
