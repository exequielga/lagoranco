import { expect, test, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { createWorld } from '../src/world'
import metadata from '../src/sector.json'
import { parseSector } from '../src/data'
import { loadJson } from '../src/assets'

test('centro y extensión de P01', () => {
  const sector = parseSector(metadata, metadata.id)
  expect(sector.x).toBeCloseTo(669.673, 3)
  expect(sector.z).toBeCloseTo(375.043, 3)
  expect([sector.width, sector.depth]).toEqual([400, 300])
})
test('rechaza CRS y límites inválidos', () => {
  for (const patch of [{epsg:4326}, {jugable:{utm:[1,2,0,0]}}, {H0:0}])
    expect(() => parseSector({...metadata,...patch},metadata.id)).toThrow()
})
test('propaga fallo de carga', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, {status:404}))
  try { await expect(loadJson('sector', new AbortController().signal)).rejects.toThrow('404') }
  finally { vi.unstubAllGlobals() }
})
test('Babylon renderiza sin mallas y libera la escena', () => {
  const engine = new NullEngine()
  const world = createWorld(engine)
  world.select(parseSector(metadata,metadata.id))
  world.scene.render()
  expect(world.scene.activeCamera).toBe(world.camera)
  expect(world.scene.lights).toHaveLength(1)
  expect(world.scene.meshes).toHaveLength(0)
  engine.dispose()
  expect(world.scene.isDisposed).toBe(true)
})
