import type { Line } from './data'

// Profile saved on the device (D38): IndexedDB plus a request for persistent storage. Written when a
// race ends, after a garage purchase and when settings change; a race quit midway starts over (D134).

export type TrackSave = { beaten: boolean; heroic: number; best: number }
export type CarSave = {
  wallet: number
  up: Record<Line | 'unique', number>
  tracks: Record<string, TrackSave>
  pb: Record<string, number> // track → best time, s
  runs: number
  shop: Record<string, number> // permanent shop perk → level (D125)
}
export type Settings = { lang: 'en' | 'pl'; music: number; sfx: number; vibration: boolean }
export type Profile = { v: 1; cars: Record<string, CarSave>; settings: Settings; tips: string[] }

const DB = 'kit-car-rally', STORE = 'save', KEY = 'profile'

export const newCar = (): CarSave => ({ wallet: 0, up: { angle: 0, engine: 0, diff: 0, suspension: 0, body: 0, unique: 0 }, tracks: {}, pb: {}, runs: 0, shop: {} })

export function newProfile(): Profile {
  const lang = navigator.language?.toLowerCase().startsWith('pl') ? 'pl' : 'en'
  return { v: 1, cars: {}, settings: { lang, music: -8, sfx: -4, vibration: true }, tips: [] }
}

function db(): Promise<IDBDatabase> {
  return new Promise((ok, fail) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE)
    req.onsuccess = () => ok(req.result)
    req.onerror = () => fail(req.error)
  })
}

export async function loadProfile(): Promise<Profile> {
  navigator.storage?.persist?.().catch(() => {})
  try {
    const d = await db()
    const p = await new Promise<Profile | undefined>((ok, fail) => {
      const req = d.transaction(STORE).objectStore(STORE).get(KEY)
      req.onsuccess = () => ok(req.result)
      req.onerror = () => fail(req.error)
    })
    return p?.v === 1 ? { ...newProfile(), ...p } : newProfile()
  } catch {
    return newProfile() // private mode or storage blocked: play without saving
  }
}

export async function saveProfile(p: Profile) {
  try {
    const d = await db()
    await new Promise<void>((ok, fail) => {
      const tx = d.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(p, KEY)
      tx.oncomplete = () => ok()
      tx.onerror = () => fail(tx.error)
    })
  } catch {
    // Storage unavailable: progress lasts until the tab closes.
  }
}

// Testing: localStorage "dev" = "true" keeps every car's wallet at $1,000,000 or more.
const devMoney = (() => {
  try {
    return localStorage.getItem('dev') === 'true'
  } catch {
    return false
  }
})()

export function carSave(p: Profile, id: string) {
  const c = (p.cars[id] ??= newCar())
  c.shop ??= {} // saves from before the shop
  // Saves from before the drift garage (D160): gearbox levels become diff levels, tyres angle kit,
  // and the two team perks that changed carry their levels over.
  const old = c.up as Record<string, number>
  if ('gearbox' in old) {
    c.up = { angle: old.tyres ?? 0, engine: old.engine ?? 0, diff: old.gearbox ?? 0, suspension: old.suspension ?? 0, body: old.body ?? 0, unique: old.unique ?? 0 }
    if (c.shop['puncture-proof']) c.shop['chain-starter'] = Math.min(2, c.shop['puncture-proof'])
    if (c.shop['seasoned-co-driver']) c.shop.fuse = c.shop['seasoned-co-driver']
    delete c.shop['puncture-proof']
    delete c.shop['seasoned-co-driver']
  }
  if (devMoney) c.wallet = Math.max(c.wallet, 1_000_000)
  return c
}
