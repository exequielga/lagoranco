import { expect, test } from 'vitest'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { parseSector } from '../src/data'
import manifest from '../runtime/muelle-costanera/world-manifest.json'
import grid from '../runtime/muelle-costanera/elevacion.json'
import buildings from '../runtime/muelle-costanera/huellas.json'

test('el manifiesto conserva la interfaz y el origen P02', () => {
  const sector = parseSector(manifest, 'muelle-costanera')
  expect([sector.width,sector.depth]).toEqual([400,300])
  expect(manifest.H0).toBeNull()
  expect(manifest.muelles).toHaveLength(2)
  expect(manifest.recursos).toHaveLength(6)
})

test('la malla del DSM admite VertexData sin crear una escena', () => {
  const data = new VertexData()
  data.positions = grid.positions
  data.indices = grid.indices
  expect(data.positions.length).toBe(285 * 3)
  expect(data.indices.length).toBe(504 * 3)
  expect(data.indices.every(i => i >= 0 && i < 285)).toBe(true)
  expect(grid.missingCells).toHaveLength(0)
  const normals: number[] = []
  VertexData.ComputeNormals(data.positions, data.indices, normals)
  expect(normals.filter((_,i) => i % 3 === 1).every(y => y > 0)).toBe(true)
  expect(grid.renderable).toBe(false)
})

test('huellas únicas con alias OSM', () => {
  expect(new Set(buildings.map(b => b.id)).size).toBe(68)
  expect(buildings.filter(b => b.sector)).toHaveLength(23)
  expect(new Set(buildings.flatMap(b => b.osmIds ?? [])).size).toBe(4)
})
