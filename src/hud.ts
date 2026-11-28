import type { Car } from './car'
import type { Calls, Session, Split } from './session'
import type { Damage } from './run'
import { STEP } from './stage/road'
import { call, damageIcon } from './icons'
import { clock, money, t } from './i18n'
import { esc } from './ui'
import { Minimap } from './minimap'
import { Gauge, type GaugeLook } from './gauge'

// Stage HUD (design.md §12), inside the safe area: time, times table and split points top left,
// pace notes top centre, position and damage top right, speed and gear bottom centre. Updated from
// session events; only the clock, notes, speed and progress marker refresh per frame, and only when
// they change.

const $ = (id: string) => document.getElementById(id)!

export class Hud {
  private root = $('hud')
  private minimap = new Minimap($('map') as HTMLCanvasElement)
  private gauge = new Gauge($('gauge') as HTMLCanvasElement)
  private last = { clock: '', calls: '', dmg: '', bar: -1, pot: '', mult: '', chain: -1 }
  private msgLeft = 0 // s; runs on game time, so it waits through a card pick
  private cash = { shown: 0, target: 0 } // race money, counted up towards the target
  private field: { name: string; time: number }[] = []
  private rival = -1
  private span = { from: 0, len: 1 } // stage start and length along the road, m
  private points = false // drift test road (D149): the pot and the race total are drift points

  show(session: Session, gauge: GaugeLook, points = false) {
    this.root.hidden = false
    document.body.classList.add('driving')
    document.body.classList.toggle('drift', (this.points = points))
    this.minimap.setTrack(session.track)
    this.gauge.setLook(gauge)
    $('h-pos').textContent = 'P-'
    this.field = session.o.field
    this.rival = session.o.rival
    const tr = session.track
    this.span = { from: tr.startIdx * STEP, len: (tr.finishIdx - tr.startIdx) * STEP }
    this.board()
    this.cash = { shown: 0, target: 0 }
    $('h-cash').textContent = this.total(0)
    $('h-bar').innerHTML = session.shares.map((f) => `<i style="bottom:${f * 100}%"></i>`).join('') + '<b id="h-you"></b>'
    this.last = { clock: '', calls: '', dmg: '', bar: -1, pot: '', mult: '', chain: -1 }
    $('h-count').textContent = ''
    this.message('')
  }

  hide() {
    this.root.hidden = true
    document.body.classList.remove('driving', 'drift')
  }

  private total(n: number) {
    return this.points ? t('hud.points', { n: Math.round(n) }) : money(n)
  }

  count(n: number) {
    const el = $('h-count')
    el.textContent = n > 0 ? String(n) : t('hud.go')
    el.className = 'pop'
    void el.offsetWidth
    el.className = 'pop on'
    if (n === 0) setTimeout(() => (el.textContent = ''), 800)
  }

  // Split point (D116): green when faster than the leader there, red otherwise, as in Colin McRae Rally 2.0.
  split(s: Split) {
    this.mark(s)
    this.board(s.time, s.field)
  }

  private mark(s: Split) {
    $('h-bar').children[s.k].className = s.time < Math.min(...s.field) ? 'ahead' : 'behind'
  }

  position(text: string) {
    $('h-pos').textContent = text
  }

  // The pot on the road (D137): ticks up, flashes red when a hit loses it.
  pot(value: number, mult: number) {
    const text = `${Math.floor(value)}`
    if (text !== this.last.pot) $('h-pot').textContent = this.last.pot = text
    const m = mult > 1 ? `×${mult}` : ''
    if (m !== this.last.mult) $('h-mult').textContent = this.last.mult = m
  }

  // Drift chain bar (D146), under the pot: the share of its 3 s left.
  chain(share: number) {
    const w = Math.round(share * 100)
    if (w !== this.last.chain) ($('h-chain').firstElementChild as HTMLElement).style.width = `${(this.last.chain = w)}%`
  }

  potLost() {
    const el = $('h-potbox')
    el.classList.remove('lost')
    void el.offsetWidth
    el.classList.add('lost')
  }

  // Race money: the counter runs up to it.
  earned(n: number) {
    this.cash.target = n
  }

  // Times table, always on (D116): the top 3, you with the drivers just ahead and behind, and the
  // rival, at most 6 rows; the leader shows a time, the rest the gap to it. Before the first split,
  // the start list with no times.
  board(me = 0, times?: number[]) {
    const rows = [...(times ?? this.field.map(() => 0)).map((time, k) => ({ time, k })), { time: times ? me : Infinity, k: -1 }].sort((a, b) => a.time - b.time || a.k - b.k)
    const p = rows.findIndex((r) => r.k < 0)
    const pick = new Set([0, 1, 2, p - 1, p, rows.findIndex((r) => r.k === this.rival)].filter((i) => i >= 0))
    if (pick.size < 6 && p + 1 < rows.length) pick.add(p + 1)
    const el = $('h-board')
    el.innerHTML = [...pick]
      .sort((a, b) => a - b)
      .map((i) => {
        const { time, k } = rows[i], name = k < 0 ? t('results.you') : this.field[k].name.split(' ').pop()!
        const gap = !times ? '—' : i ? `+${(time - rows[0].time).toFixed(1)}` : clock(time)
        return `<tr class="${k < 0 ? 'me' : k === this.rival ? 'rival' : ''}"><td>${i + 1}</td><td>${esc(name)}${k === this.rival ? ' ⚔' : ''}</td><td>${gap}</td></tr>`
      })
      .join('')
  }

  message(text: string, seconds = 2.5) {
    const el = $('h-msg')
    el.textContent = text
    el.hidden = !text
    this.msgLeft = text ? seconds : 0
  }

  frame(session: Session, car: Car, dt: number) {
    if (!session.frozen && this.msgLeft > 0 && (this.msgLeft -= dt) <= 0) $('h-msg').hidden = true
    const cash = this.cash
    if (cash.shown !== cash.target) {
      cash.shown = cash.shown < cash.target ? Math.min(cash.target, cash.shown + Math.max(40, (cash.target - cash.shown) * 3) * dt) : cash.target
      $('h-cash').textContent = this.total(cash.shown)
    }
    const c = clock(Math.max(0, session.clock))
    if (c !== this.last.clock) $('h-clock').textContent = this.last.clock = c
    this.calls(session.calls)
    this.gauge.draw(car.speed * 3.6, car.gearLabel, dt)
    this.damage(car.damage)
    const bar = Math.round(Math.min(1, Math.max(0, (car.s - this.span.from) / this.span.len)) * 200) / 2
    if (bar !== this.last.bar) $('h-you').style.bottom = `${(this.last.bar = bar)}%`
    this.minimap.draw(car)
  }

  private calls(c: Calls) {
    const key = c.lost ? 'lost' : c.notes.map((n) => `${n.s}`).join()
    if (key === this.last.calls) return
    this.last.calls = key
    $('h-notes').innerHTML = c.lost ? `<div class="call big lost">${t('hud.lost')}</div>` : c.notes.map((n, i) => call(n, i === 0)).join('<span class="then">›</span>')
  }

  private damage(d: Damage) {
    const key = [d.body, d.engine, d.susp, d.tyres].map((v) => (v < 34 ? 0 : v < 67 ? 1 : 2)).join()
    if (key === this.last.dmg) return
    this.last.dmg = key
    $('h-dmg').innerHTML = damageIcon(d)
  }
}
