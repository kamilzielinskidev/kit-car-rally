import type { CarSpec } from './car'
import type { Country, Stage } from './stage/road'

// Runtime data files (D4): cars, countries, stages, route maps, perks and the tuning rules.

export type Fx = Record<string, number>
export type Trigger = 'clean' | 'speed' | 'drift' | 'thrift'
export type CarDef = CarSpec & { stars: number; crew: [string, string]; trait: Fx; trigger: Trigger; unique: Fx[] }

export type NodeType = 'stage' | 'shakedown' | 'bet' | 'voucher' | 'power'
export type MapNode = { stage: string; rev: boolean; type: NodeType; next: number[] }
export type Driver = { name: string; nat: string; skill: number }
export type TrackDef = { id: string; no: number; name: string; country: string; rows: number; level: number; pace: number; rival: number; field: Driver[]; map: MapNode[][] }

export type Perk = { id: string; kind: string; dur: number | 'run' | 'once' | 'service'; fx: Fx; night?: boolean }

export type Weather = 'dry' | 'damp' | 'rain' | 'fog' | 'snow'
export type Rules = {
  positionMoney: number[]
  trackMoneyStep: number
  podiumBonus: number[]
  rivalBonus: number
  pbBonus: number
  bet: { within: number; win: number; lose: number }
  repairPerPct: number
  freeRepair: number
  failBill: number
  lastChance: number
  heroic: { pace: number; money: number }[]
  heroicLevel: (number | null)[]
  fieldNoise: number
  offer: { targetTime: number; topSpeed: number; driftPerKm: number; devilWeight: number; carWeight: number }
  weather: {
    kinds: Weather[]
    grip: Record<Weather, number>
    loose: Record<Weather, number>
    field: Record<Weather, number>
    odds: Record<string, Partial<Record<Weather, number>>>
  }
  eventChance: number
  damage: { free: number; full: number; half: number; front: number[]; rear: number[]; side: number[]; landing: number; landingPct: number; puncture: [number, number] }
  upgrades: { lines: Line[]; price: number[]; uniquePrice: number[]; fx: Record<Line, [string, number[]]> }
}
export type Line = 'engine' | 'gearbox' | 'suspension' | 'tyres' | 'body'

export type Data = {
  cars: CarDef[]
  countries: Country[]
  stages: Map<string, Stage>
  tracks: TrackDef[]
  perks: Perk[]
  rules: Rules
}

const json = async <T>(url: string): Promise<T> => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return r.json()
}

export async function loadData(): Promise<Data> {
  const [cars, countries, tracks, perks, rules] = await Promise.all([
    json<CarDef[]>('data/cars.json'),
    json<Country[]>('data/countries.json'),
    json<TrackDef[]>('data/tracks.json'),
    json<Perk[]>('data/perks.json'),
    json<Rules>('data/rules.json'),
  ])
  const stages = new Map((await Promise.all(countries.map((c) => json<Stage[]>(`data/stages/${c.id}.json`)))).flat().map((s) => [s.id, s]))
  return { cars, countries, stages, tracks, perks, rules }
}

export const variantKey = (stage: string, rev: boolean) => `${stage}${rev ? 'r' : 'f'}`
