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
import spec from '../runtime/patio.json'

test.each([false,true])('acceso al patio, mesas y retorno, tercera persona %s',third=>{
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
    const stalls=spec.blocks.filter(b=>b[2]!>2 && b[3]!>2)
    expect(stalls).toHaveLength(6)
    for(const side of [-1,1]){
      const row=stalls.filter(b=>Math.sign(b[0]!)===side)
      expect(row).toHaveLength(3)
      expect(row.map(b=>Math.abs(b[0]!))).toEqual([5.59,8.24,5.59])
      for(const [i,b] of row.entries()){
        expect(Math.abs(b[1]!)+b[3]!/2).toBeLessThan(spec.platform[1]!/2)
        if(i)expect(b[1]!-row[i-1]![1]!).toBeGreaterThan(b[3]!)
      }
    }
    for(const [u,v] of spec.blocks){
      const [x,,z]=atPatio(u!,v!)
      expect(floor(x,z)).toBeUndefined()
    }
    for(const [width,v] of spec.profile as [number,number][]){
      for(const u of [-width,width]){
        const [x,,z]=atPatio(u,v)
        expect(spec.level-.068*u+.064*v-s.height(x,z)).toBeGreaterThan(0)
      }
    }
    for(let u=-8.8;u<8.8;u+=.2)for(let v=-5.1;v<=5.1;v+=.2){
      const [x,,z]=atPatio(u,v)
      expect(spec.level-.068*u+.064*v-s.height(x,z)).toBeGreaterThan(.015)
    }
    const w=new Walker(floor),cam=new FreeCamera('patio',w.position.clone(),scene)
    cam.minZ=.03
    const rig=followCamera(cam),p=w.position
    function start(u:number,v:number){
      const [x,,z]=atPatio(u,v)
      p.set(x,floor(x,z)!+1.7,z)
    }
    function to(u:number,v:number){
      const [x,,z]=atPatio(u,v)
      const dist=Math.hypot(x-p.x,z-p.z)
      w.yaw=Math.atan2(x-p.x,z-p.z)
      const n=Math.ceil(dist*30)
      for(let j=0;j<n;j++){
        w.advance(dist/n/settings.walk,1,0,false)
        rig.update(w,third,dist/n/settings.walk,j===0)
        expect(Number.isFinite(cam.position.y)).toBe(true)
      }
      expect(Math.hypot(x-p.x,z-p.z),[u,v].join(',')).toBeLessThan(.01)
    }
    start(-1.94,-10)
    to(-1.94,-1.32);to(0,-1.32);to(0,1.32);to(0,-1.32);to(-1.94,-1.32);to(-1.94,-10)
    start(.7,-8)
    to(.82,-4.92);to(1.98,-4.92);to(1.98,-1.44);to(1.98,-4.92);to(.82,-4.92);to(.7,-8)
  }finally{engine.dispose()}
})
