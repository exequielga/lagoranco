import { asset, catalog, loadJson } from './assets'
import pavingUrl from '../runtime/p05.json?url&no-inline'

type Bounds = [number, number, number, number]
function bounds(value: unknown): value is Bounds {
  return Array.isArray(value) && value.length === 4 && value.every(Number.isFinite)
    && value[0] < value[2] && value[1] < value[3]
}

export function parseSector(value: unknown, id: string) {
  const v = value as {id?: unknown; epsg?: unknown; origen_EN?: unknown; jugable?: {utm?: unknown}; H0?: unknown} | null
  const origin = v?.origen_EN
  const b = v?.jugable?.utm
  if (v?.id !== id || v.epsg !== 32718 || v.H0 !== null || !bounds(b) ||
      !Array.isArray(origin) || origin.length !== 2 || origin[0] !== 713990.327 || origin[1] !== 5533494.957)
    throw new Error('Metadatos de sector incompatibles con P01')
  const [west, south, east, north] = b
  return { id, x: (west + east) / 2 - origin[0], z: (south + north) / 2 - origin[1],
    width: east - west, depth: north - south }
}

export async function loadSector(id: keyof typeof catalog, signal: AbortSignal) {
  const manifest = await loadJson(catalog[id], signal) as typeof import('../runtime/muelle-costanera/world-manifest.json')
  const sector = parseSector(manifest, id)
  async function get<T>(key: string) {
    const entry = manifest.recursos.find(r => r.id === key)
    if (!entry) throw new Error('Falta el recurso ' + key)
    return await loadJson(asset(entry.url), signal) as T
  }
  const [dem, water, roads, buildings, paving] = await Promise.all([
    get<typeof import('../runtime/muelle-costanera/elevacion.json')>('elevacion'),
    get<typeof import('../runtime/muelle-costanera/agua.json')>('agua'),
    get<typeof import('../runtime/muelle-costanera/trazados.json')>('trazados'),
    get<typeof import('../runtime/muelle-costanera/huellas.json')>('huellas'),
    loadJson(pavingUrl,signal) as Promise<typeof import('../runtime/p05.json')>
  ])
  return { ...sector, manifest, dem, water, roads, buildings, paving }
}

export type Sector = Awaited<ReturnType<typeof loadSector>>
