import * as THREE from 'three'

// Boot progress (D183): the share of all asset bytes fetched so far. Fetches count their bytes as
// they stream in; textures, images and fonts count a fixed share each when done (all are small).

const GUESS = 8000 // bytes, for a file whose size is not known yet
type Item = { size: number; got: number }
const items: Item[] = []
const textures: Item = { size: 0, got: 0 }
items.push(textures)
export const progress = { on: (_share: number) => {} }
const report = () => {
  let size = 0, got = 0
  for (const it of items) (size += it.size), (got += it.got)
  progress.on(size ? got / size : 0)
}

// Texture loaders report to three.js's default manager.
THREE.DefaultLoadingManager.onStart = THREE.DefaultLoadingManager.onProgress = (_url, done, total) => {
  textures.size = total * GUESS
  textures.got = done * GUESS
  report()
}

// fetch, counting the body's bytes; the response comes back whole. size: the guess until the
// server says (a big file guessed small would stall the bar when its size arrives).
export async function get(url: string, size = GUESS): Promise<Response> {
  const it = { size, got: 0 }
  items.push(it)
  const r = await fetch(url)
  if (!r.ok || !r.body) {
    it.got = it.size
    return r
  }
  it.size = Number(r.headers.get('content-length')) || size
  const parts: BlobPart[] = [], reader = r.body.getReader()
  for (let c = await reader.read(); !c.done; c = await reader.read()) {
    parts.push(c.value)
    it.got = Math.min(it.size, it.got + c.value.length)
    report()
  }
  it.got = it.size
  report()
  return new Response(new Blob(parts, { type: r.headers.get('content-type') ?? '' }), { status: r.status, headers: r.headers })
}

export function count<T>(p: Promise<T>, size = GUESS): Promise<T> {
  const it = { size, got: 0 }
  items.push(it)
  return p.finally(() => {
    it.got = size
    report()
  })
}
