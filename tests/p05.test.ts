import {expect,test} from 'vitest'
import {NullEngine} from '@babylonjs/core/Engines/nullEngine'
import {Vector3} from '@babylonjs/core/Maths/math.vector'
import '@babylonjs/core/Collisions/collisionCoordinator'
import {createWorld} from '../src/world'
import {landscape} from '../src/landscape'
import {surface} from '../src/surface'
import {parseSector} from '../src/data'
import dem from '../runtime/muelle-costanera/elevacion.json'
import water from '../runtime/muelle-costanera/agua.json'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import roads from '../runtime/muelle-costanera/trazados.json'
import buildings from '../runtime/muelle-costanera/huellas.json'
import paving from '../runtime/p05.json'

const data={...parseSector(manifest,manifest.id),dem,water,manifest,roads,buildings,paving}
const model=surface(data)

test('las caras de contacto apuntan hacia arriba y no están degeneradas',()=>{
  for(const part of Object.values(paving.meshes)){
    const p=part.vertices
    for(let i=0;i<part.indices.length;i+=3){
      const a=p[part.indices[i]!]!,b=p[part.indices[i+1]!]!,c=p[part.indices[i+2]!]!
      const area=(b[0]!-a[0]!)*(c[1]!-a[1]!)-(c[0]!-a[0]!)*(b[1]!-a[1]!)
      expect(area).toBeGreaterThan(0)
    }
  }
})

test('contacto con accesos, senderos, plataformas y ausencia de suelo sobre el lago',()=>{
  const engine=new NullEngine()
  const {scene}=createWorld(engine)
  try {
    landscape(scene,data,model)
    const cc=scene.collisionCoordinator
    const probe=(x:number,z:number)=>{
      const collider=cc.createCollider()
      collider._radius.set(.12,.12,.12)
      let hit:string|undefined
      cc.getNewPosition(new Vector3(x,20,z),new Vector3(0,-25,0),collider,3,null,
        (_,position,mesh)=>{hit=mesh?.name;if(hit)expect(position.y).toBeGreaterThan(0)},0,false)
      return hit
    }
    expect(probe(710,399.3)).toBe('P05:hormigon')
    expect(probe(567,327)).toBe('P05:franja')
    expect(probe(567,326.4)).toBe('P05:sendero')
    expect(probe(644,416)).toBe('P05:madera')
    expect(probe(610,428.5)).toBe('P05:184516327')
    expect(probe(587,363)).toBe('P05:184516326')
    expect(probe(560,435)).toBeUndefined()
    const ids=new Set(Object.values(paving.fuentes).flat())
    for(const way of [...roads.vias,...roads.lineas]){
      if(!ids.has(way.id)) continue
      const line=way.geom.coordinates as [number,number][]
      for(let i=1;i<line.length;i++){
        const [a,b]=line[i-1]!, [x,z]=line[i]!
        const steps=Math.ceil(Math.hypot(x-a,z-b))
        for(let j=0;j<=steps;j++){
          const hit=probe(a+(x-a)*j/steps,b+(z-b)*j/steps)
          // El extremo sur del acceso comparte el borde con el suelo exterior.
          if(way.id==='1175111766' && i===1 && j===0){
            expect(['P05:suelo','P05:hormigon']).toContain(hit)
            continue
          }
          if(way.id==='1175111769' && (i===2 || i===3)){
            // El nuevo borde desplaza el eje peatonal desde el trazado OSM.
            expect(hit).toMatch(/^P05:(sendero|acceso|guia|cesped|franja|paseo)$/)
            continue
          }
          expect(hit,[way.id,i,j,steps].join('/')).toMatch(/^P05:(hormigon|sendero|acceso|guia|franja|madera|18451632[67])$/)
        }
      }
    }
  } finally {engine.dispose()}
})

