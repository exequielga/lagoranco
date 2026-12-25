import { settings } from '../src/player/config'
import { expect, test } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Ray } from '@babylonjs/core/Culling/ray'
import { createWorld } from '../src/world'
import { landscape } from '../src/landscape'
import { surface } from '../src/surface'
import { parseSector } from '../src/data'
import { Walker, groundIndex } from '../src/player/controller'
import {furnitureContacts} from '../src/furniture'
import {trunks} from '../src/vegetation'
import trees from '../runtime/vegetacion.json'
import { replacePlatform } from '../src/pier'
import { followCamera } from '../src/player/camera'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import roads from '../runtime/muelle-costanera/trazados.json'
import buildings from '../runtime/muelle-costanera/huellas.json'
import paving from '../runtime/p05.json'
import pier from '../runtime/muelle.json'

const data={...parseSector(manifest,manifest.id),dem,water,manifest,roads,buildings,paving}
const axis=roads.vias.find(f=>f.id===pier.id)!.geom.coordinates as [number,number][]
test('el GLB parte de la unión del sendero con el eje principal',()=>{
  expect(pier.anchor).toEqual(axis[2])
  const seats=pier.walls.filter(w=>w[4]===.46)
  const [ax,az]=axis[2]!,[bx,bz]=axis[1]!
  const right=seats.filter(w=>{
    const [x,z]=w[0] as [number,number]
    return (x-ax)*(bz-az)-(z-az)*(bx-ax)>0
  })
  expect([seats.length-right.length,right.length]).toEqual([2,4])
  expect(roads.vias.find(f=>f.id==='1175111768')!.geom.coordinates).toContainEqual(pier.anchor)
})

test.each([false,true])('recorrido por los dos tramos, mirador y retorno, tercera persona %s',third=>{
  const engine=new NullEngine()
  try{
    const {scene}=createWorld(engine)
    landscape(scene,data,surface(data))
    replacePlatform(scene)
    const before=groundIndex(scene,manifest.jugable.xz)
    trunks(scene,surface(data))
    const contacts=furnitureContacts(scene,surface(data))
    const after=groundIndex(scene,manifest.jugable.xz)
    expect(contacts).toHaveLength(11)
    for(const {item,x,y,z,angle} of contacts){
      expect(before(x,z)).toBeCloseTo(y,3)
      expect(after(x,z)).toBeUndefined()
      if(item.modelo==='banca')for(const offset of [-.91,0,.91]){
        const h=before(x+offset*Math.cos(angle)-.19*Math.sin(angle),z-offset*Math.sin(angle)-.19*Math.cos(angle))!
        expect(Math.abs(h-y)).toBeLessThan(.16)
      }
    }
    for(const tree of trees.arboles){
      const [x,z]=tree.xz as [number,number]
      expect(before(x,z)).toBeCloseTo(surface(data).height(x,z),3)
      expect(after(x,z)).toBeUndefined()
      expect(after(x+1,z)).toBeDefined()
    }
    expect(scene.getMeshByName('P05:184516327')).toBeNull()
    const floor=groundIndex(scene,manifest.jugable.xz)
    const walker=new Walker(floor)
    const camera=new FreeCamera('explorar',Vector3.Zero(),scene)
    const rig=followCamera(camera)
    const p=walker.position
    function walk(x:number,z:number){
      const length=Math.hypot(x-p.x,z-p.z)
      const frames=Math.ceil(length*15/settings.run)
      walker.yaw=Math.atan2(x-p.x,z-p.z)
      for(let i=0;i<frames;i++){
        const prev=p.y
        const dt=length/frames/settings.run
        walker.advance(dt,1,0,true)
        rig.update(walker,third,dt,i===0)
        expect(Math.abs(p.y-prev)).toBeLessThan(.11)
        expect(Number.isFinite(camera.position.y)).toBe(true)
        if(!third)expect(camera.position.equals(p)).toBe(true)
      }
      expect(Math.hypot(p.x-x,p.z-z),[x,z,p.x,p.z].join(',')).toBeLessThan(.002)
    }
    walk(568.4208,328.1678)
    walk(582.3778,338.0467)
    walk(596.5549,347.586)
    walk(603.6199,354.6617)
    walk(599.8616,358.8576)
    walk(650.1657,394.9084)
    walk(...axis[2]!)
    // Acceder por la junta y recorrer el lateral del sauce sin cruzar la banca.
    const deck=(s:number,u:number):[number,number]=>[654.7437-.940272*s+.340425*u,412.2767+.340425*s+.940272*u]
    walk(...deck(2,0))
    walk(...deck(2,5.4))
    walk(...deck(5.4,5.4))
    walk(...deck(5.4,8.3))
    walk(...deck(5.4,0))
    expect(floor(...deck(7,5.82))).toBeUndefined()
    expect(floor(...deck(3.9,7.8))).toBeUndefined()
    expect(floor(...deck(12,3.30))).toBeDefined()
    for(const s of [23.68,34.133,44.587,55.04])expect(floor(...deck(s,3.30))).toBeUndefined()
    for(const s of [24.158,55.108])expect(floor(...deck(s,-3.30))).toBeUndefined()

    walk(...axis[1]!)
    walk(...axis[0]!)
    expect(p.y).toBeCloseTo(4.72)
    walk(...axis[1]!)
    walk(...axis[2]!)
    walk(650.1657,394.9084)
    expect(floor(587,363)).toBeDefined()
    expect(floor(560,435)).toBeUndefined()
    const ray=new Ray(new Vector3(615,3.7,426.67),new Vector3(.340425,0,.940272),7)
    const hit=scene.pickWithRay(ray,m=>m.name==='P07:barandas')
    expect(hit?.hit).toBe(true)
    expect(hit!.pickedPoint).not.toBeNull()
    expect(hit!.distance).toBeCloseTo(3.72,1)
    walker.reset()
    walker.position.set(615,4.72,426.67)
    walker.yaw=Math.atan2(.340425,.940272)
    for(let j=0;j<60;j++)walker.advance(1/30,1,0,true)
    expect(Vector3.Distance(walker.position,new Vector3(615,4.72,426.67))).toBeLessThan(3.72)
  }finally{engine.dispose()}
})
