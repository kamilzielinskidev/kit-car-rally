import type { CarSpec } from './car'
import type { GaugeLook } from './gauge'
import type { Country, Stage, SurfaceId } from './stage/road'
import { get } from './load'

// Runtime data files (D4): cars, countries, tracks, cards, the permanent shop and the tuning rules;
// every track's road is fetched at boot (D183).

export type Fx = Record<string, number>
export type CarDef = CarSpec & { stars: number; crew: [string, string]; trait: Fx; unique: Fx[]; gauge: GaugeLook }

// skill: the driver's share of the leader's score; pace: the leader's score as a share of the road's
// reference score (D157).
export type Driver = { name: string; nat: string; skill: number }
export type TrackDef = { id: string; no: number; name: string; country: string; road: string; level: number; pace: number; rival: number; field: Driver[] }

// A card picked while driving (D122): fx for this race, scaled by its level (picking it again), or an
// instant repair of the body (%). kind: shared, devil, repair or a car id; surface/countries/night:
// where it is offered; group: how offers treat it (D185).
export type Card = {
  id: string
  kind: string
  rarity: 1 | 2 | 3
  fx?: Fx
  repair?: { body: number }
  group?: 'survival' | 'money'
  max?: number // highest level (default 3)
  night?: boolean
  surface?: SurfaceId[]
  countries?: string[]
}
// A permanent shop perk (D125): price per level; `per` is its effect per level.
export type ShopPerk = { id: string; price: number[]; per: number }

export type Weather = 'dry' | 'damp' | 'rain' | 'fog' | 'snow'
export type Rules = {
  positionMoney: number[]
  trackMoneyStep: number
  podiumBonus: number[]
  rivalBonus: number
  pbBonus: number
  finishMoney: number // the finish pays the position money × this
  points: number // money per banked point (D157)
  heroic: { score: number; money: number }[] // the field's score and the money, per tier
  heroicLevel: (number | null)[]
  fieldNoise: number
  cards: { level: number[]; rarity: [number[], number[]]; devilWeight: number; carWeight: number; repairWeight: number }
  weather: {
    kinds: Weather[]
    grip: Record<Weather, number>
    loose: Record<Weather, number>
    field: Record<Weather, number>
    odds: Record<string, Partial<Record<Weather, number>>>
  }
  events: [number, number] // road events per race
  damage: { free: number; full: number; half: number; power: number }
  upgrades: { lines: Line[]; price: number[]; uniquePrice: number[]; fx: Record<Line, Record<string, number[]>> } // fx: per line, fx key → step per level
}
export type Line = 'angle' | 'engine' | 'diff' | 'suspension' | 'body' // garage lines (D160)

export type Data = {
  cars: CarDef[]
  countries: Country[]
  tracks: TrackDef[]
  cards: Card[]
  shop: ShopPerk[]
  rules: Rules
  roads: Map<string, Stage> // fetched ones
}

const json = async <T>(url: string): Promise<T> => {
  const r = await get(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return r.json()
}

export async function loadData(): Promise<Data> {
  const [cars, countries, tracks, cards, shop, rules] = await Promise.all([
    json<CarDef[]>('data/cars.json'),
    json<Country[]>('data/countries.json'),
    json<TrackDef[]>('data/tracks.json'),
    json<Card[]>('data/cards.json'),
    json<ShopPerk[]>('data/shop.json'),
    json<Rules>('data/rules.json'),
  ])
  return { cars, countries, tracks, cards, shop, rules, roads: new Map() }
}

export async function loadRoad(data: Data, id: string): Promise<Stage> {
  let road = data.roads.get(id)
  if (!road) data.roads.set(id, (road = await json<Stage>(`data/roads/${id}.json`)))
  return road
}
