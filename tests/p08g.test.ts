import profile from '../runtime/gradas.json'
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
import { replacePlatform } from '../src/pier'
import { followCamera } from '../src/player/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import roads from '../runtime/muelle-costanera/trazados.json'
import buildings from '../runtime/muelle-costanera/huellas.json'
import paving from '../runtime/p05.json'

const data={...parseSector(manifest,manifest.id),dem,water,manifest,roads,buildings,paving}
import {atPatio,patioContacts} from '../src/patio'


test.each([false,true])('balneario, gradas y acceso al muelle, tercera persona %s',third=>{
  const engine=new NullEngine()
  try{
    const {scene}=createWorld(engine)
    const s=surface(data)
    landscape(scene,data,s)
    replacePlatform(scene)
    trunks(scene,s)
    furnitureContacts(scene,s)
    patioContacts(scene)
    const floor=groundIndex(scene,manifest.jugable.xz)

    const walker=new Walker(floor)
    const rig=followCamera(new FreeCamera('playa',walker.position.clone(),scene))
    const [u,,v]=atPatio(-1.94,-1.32)
    const p=walker.position
    p.set(u,floor(u,v)!+1.7,v)
    const [a,,b]=atPatio(-1.94,-10)
    const route=[[a,b],[672,408],[665,414],[662,414],[662,420],[674,426],[684,427]]
    for(const [x,z] of [...route,...route.slice(0,-1).reverse(),[655,412.3],[641,417.25]] as [number,number][]){
      const length=Math.hypot(x-p.x,z-p.z),n=Math.ceil(length*20)
      walker.yaw=Math.atan2(x-p.x,z-p.z)
      for(let i=0;i<n;i++){
        walker.advance(length/n/settings.walk,1,0,false)
        rig.update(walker,third,length/n/settings.walk,i===0)
      }
      expect(Math.hypot(p.x-x,p.z-z),[x,z,p.x,p.z].join(',')).toBeLessThan(.01)
    }
    for(const x of [662,683,700,724,755,774]){
      const z=profile[(x-657)*2]!
      for(const edge of [z,z+.86]){
        const drop=floor(x,edge-.005)!-floor(x,edge+.005)!
        expect(drop).toBeGreaterThan(.07)
        expect(drop).toBeLessThan(settings.step)
      }
    }
    for(const x of [674,705,718])expect(floor(x,profile[(x-657)*2]!+.42)).toBeUndefined()
    expect(floor(713.36,420.58)).toBeUndefined()
    expect(floor(678,412.7)).toBeUndefined()
    expect(floor(700,445)).toBeUndefined()
    for(const x of [690,720,800,850]){
      for(let z=422;z<480;z++){
        const h=floor(x,z),k=floor(x,z+1)
        if(h!==undefined&&k!==undefined)expect(k).toBeLessThanOrEqual(h+.01)
      }
    }
  }finally{engine.dispose()}
})
