import { settings } from '../src/player/config'
import { expect, test } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { createWorld } from '../src/world'
import { landscape } from '../src/landscape'
import { surface } from '../src/surface'
import { parseSector } from '../src/data'
import { Walker, groundIndex } from '../src/player/controller'
import {furnitureContacts} from '../src/furniture'
import {trunks} from '../src/vegetation'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import roads from '../runtime/muelle-costanera/trazados.json'
import buildings from '../runtime/muelle-costanera/huellas.json'
import paving from '../runtime/p05.json'

const data={...parseSector(manifest,manifest.id),dem,water,manifest,roads,buildings,paving}
import park from '../runtime/parque.json'

test('recorrido continuo desde el estacionamiento por el mirador hasta el arco',()=>{
  const engine=new NullEngine()
  try{
    const {scene}=createWorld(engine)
    const s=surface(data)
    landscape(scene,data,s)
    trunks(scene,s)
    furnitureContacts(scene,s)
    const floor=groundIndex(scene,manifest.jugable.xz)
    const walker=new Walker(floor)
    const p=walker.position
    p.copyFromFloats(...park.route[0] as [number,number,number])
    p.y+=settings.eye
    for(const [x,,z] of park.route.slice(1) as [number,number,number][]){
      const distance=Math.hypot(x-p.x,z-p.z),steps=Math.ceil(distance*18)
      walker.yaw=Math.atan2(x-p.x,z-p.z)
      for(let i=0;i<steps;i++)walker.advance(distance/steps/settings.walk,1,0,false)
      expect(Math.hypot(x-p.x,z-p.z),[x,z,p.x,p.z].join(',')).toBeLessThan(.01)
    }
    expect(floor(1100,450)).toBeUndefined()
  }finally{engine.dispose()}
})
