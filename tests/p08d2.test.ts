import { settings } from '../src/player/config'
import { expect, test } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { createWorld } from '../src/world'
import { landscape } from '../src/landscape'
import { surface } from '../src/surface'
import { parseSector } from '../src/data'
import { Walker, groundIndex } from '../src/player/controller'
import {trunks} from '../src/vegetation'
import { followCamera } from '../src/player/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import roads from '../runtime/muelle-costanera/trazados.json'
import buildings from '../runtime/muelle-costanera/huellas.json'
import paving from '../runtime/p05.json'

const data={...parseSector(manifest,manifest.id),dem,water,manifest,roads,buildings,paving}
import spec from '../runtime/feria.json'
import {atFair,fairContacts} from '../src/fair'

test.each([false,true])('dos portones y recorrido del patio de la feria, tercera persona %s',third=>{
  const engine=new NullEngine()
  try{
    const {scene}=createWorld(engine)
    const s=surface(data)
    landscape(scene,data,s)
    trunks(scene,s)
    fairContacts(scene,s)
    const floor=groundIndex(scene,manifest.jugable.xz)
    const player=new Walker(floor)
    const camera=new FreeCamera('prueba',player.position.clone(),scene)
    const rig=followCamera(camera)
    expect(spec.stalls).toHaveLength(19)
    for(const [u,v] of spec.footprint){
      expect(Math.hypot(u!,v!)).toBeCloseTo(spec.radius,6)
      const [x,,z]=atFair(u!,v!)
      expect(x).toBeGreaterThan(manifest.jugable.xz[0]!)
      expect(x).toBeLessThan(manifest.jugable.xz[2]!)
      expect(z).toBeGreaterThan(manifest.jugable.xz[1]!)
      expect(z).toBeLessThan(manifest.jugable.xz[3]!)
    }
    for(const item of spec.blocks){
      const [[a,b],[u,v]]=item as [[number,number],[number,number],number,number]
      const [x,,z]=atFair((a+u)/2,(b+v)/2)
      expect(floor(x,z)).toBeUndefined()
    }
    const [x,,z]=atFair(0,-11)
    const p=player.position
    p.set(x,floor(x,z)!+1.7,z)
    for(const [u,v] of [[0,-3],[2,-3],[2,1.4],[-2,1.4],[-2,-3],[0,-3],[0,11],[0,-11]] as [number,number][]){
      const [a,,b]=atFair(u,v)
      const length=Math.hypot(a-p.x,b-p.z)
      const n=Math.ceil(length*30)
      player.yaw=Math.atan2(a-p.x,b-p.z)
      for(let i=0;i<n;i++){
        const dt=length/n/settings.walk
        player.advance(dt,1,0,false)
        rig.update(player,third,dt,i===0)
        expect(Number.isFinite(camera.position.y)).toBe(true)
      }
      expect(Math.hypot(p.x-a,p.z-b)).toBeLessThan(.01)
    }
  }finally{engine.dispose()}
})
