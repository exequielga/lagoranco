import { expect, test } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { createWorld } from '../src/world'
import { landscape } from '../src/landscape'
import { surface } from '../src/surface'
import { parseSector } from '../src/data'
import { Walker, groundIndex } from '../src/player/controller'
import { settings } from '../src/player/config'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import roads from '../runtime/muelle-costanera/trazados.json'
import buildings from '../runtime/muelle-costanera/huellas.json'
import paving from '../runtime/p05.json'
import {secondaryContacts} from '../src/secondary'
import bay from '../runtime/ensenada.json'
import spec from '../runtime/muelle2.json'
import {furnitureContacts} from '../src/furniture'
import {followCamera} from '../src/player/camera'
import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera'
import {Vector3} from '@babylonjs/core/Maths/math.vector'

test.each([false,true])('paseo de borde, baranda y acceso al segundo muelle en tercera persona %s',third=>{
  const engine=new NullEngine()
  try{
    const {scene}=createWorld(engine)
    const data={...parseSector(manifest,manifest.id),dem,water,manifest,roads,buildings,paving}
    const s=surface(data)
    landscape(scene,data,s)
    furnitureContacts(scene,s)
    secondaryContacts(scene)
    expect(s.promenade(spec.anchor[0]!,spec.anchor[1]!)).toBeCloseTo(spec.level,6)
    expect(spec.level).toBeCloseTo(bay.flat,6)
    const floor=groundIndex(scene,manifest.jugable.xz)
    for(const [,,y] of spec.deck)expect(y).toBeCloseTo(spec.level,5)
    for(const segment of spec.segments){
      const [[x,z],[u,v]]=segment as [[number,number],[number,number]]
      expect(floor((x+u)/2,(z+v)/2)).toBeUndefined()
    }
    const camera=new FreeCamera('prueba',Vector3.Zero(),scene)
    const rig=followCamera(camera)
    const player=new Walker(floor)
    const p=player.position
    const [a,b]=paving.paseo[0] as [number,number]
    p.set(a,floor(a,b)!+settings.eye,b)
    const [u,v]=paving.baranda[0] as [number,number]
    const [x,z]=paving.baranda[1] as [number,number]
    expect(floor((u+x)/2,(v+z)/2)).toBeUndefined()
    const here=(r:number,d:number)=>[
      spec.anchor[0]!+r*Math.cos(spec.yaw)+d*Math.sin(spec.yaw),
      spec.anchor[1]!-r*Math.sin(spec.yaw)+d*Math.cos(spec.yaw)]
    for(const side of [-1,1]){
      for(const d of [-.8,0,.8,2,8,15]){
        expect(floor(...here(side*1.7,d) as [number,number])).toBeDefined()
        if(d>0)expect(floor(...here(side*(spec.width/2-.075),d) as [number,number])).toBeUndefined()
      }
    }
    expect(floor(...here(5,2) as [number,number])).toBeUndefined()
    expect(floor(...here(7,3) as [number,number])).toBeUndefined()
    const route=[...paving.paseo.slice(1),[586,364.8],here(0,15.4),here(1.4,15.4),
      here(0,3),here(0,-1),here(9,-1),...bay.edge.slice(7,-2).map(([x,z])=>{
        const point=[x!+3.26*Math.sin(spec.yaw)*-1,z!-3.26*Math.cos(spec.yaw)]
        expect(floor(point[0]!,point[1]!)).toBeCloseTo(bay.flat,5)
        return point
      })]
    for(const point of route){
      const [tx,tz]=point as [number,number]
      const dist=Math.hypot(tx-p.x,tz-p.z)
      const n=Math.ceil(30*dist/settings.run)
      player.yaw=Math.atan2(tx-p.x,tz-p.z)
      for(let i=0;i<n;i++){
        const dt=dist/n/settings.run
        player.advance(dt,1,0,true)
        rig.update(player,third,dt,i===0)
        expect(Number.isFinite(camera.position.y)).toBe(true)
        expect(p.y-floor(p.x,p.z)!).toBeCloseTo(settings.eye,5)
      }
      expect(Math.hypot(tx-p.x,tz-p.z),point.join(',')).toBeLessThan(.01)
    }
  }finally{engine.dispose()}
})
