const resources = import.meta.glob('../runtime/muelle-costanera/*.json', {
  eager: true, query: '?url&no-inline', import: 'default'
}) as Record<string, string>

export function asset(name: string) {
  const url = resources['../runtime/muelle-costanera/' + name]
  if (!url) throw new Error('Recurso desconocido ' + name)
  return url
}

export async function loadJson(url: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error('No se pudo cargar el sector (HTTP ' + response.status + ')')
  return response.json()
}

export const catalog = { 'muelle-costanera': asset('world-manifest.json') }
