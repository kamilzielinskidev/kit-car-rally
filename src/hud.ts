import type { Car } from './car'
import type { Calls, Session, Split } from './session'
import type { Damage } from './run'
import { STEP } from './stage/road'
import { call, damageIcon } from './icons'
import { clock, t } from './i18n'
import { esc } from './ui'
import { Minimap } from './minimap'

// Stage HUD (design.md §12), inside the safe area: time, times table and split points top left,
// pace notes top centre, position and damage top right, speed and gear bottom centre. Updated from
// session events; only the clock, notes, speed and progress marker refresh per frame, and only when
// they change.

const $ = (id: string) => document.getElementById(id)!

export class Hud {
  private root = $('hud')
  private minimap = new Minimap($('map') as HTMLCanvasElement)
  private last = { clock: '', calls: '', speed: '', dmg: '', bar: -1 }
  private msgLeft = 0 // s; HUD timers run on game time, so they wait through a card pick
  private boardLeft = 0
  private field: { name: string; time: number }[] = []
  private rival = -1
  private span = { from: 0, len: 1 } // stage start and length along the road, m

  show(session: Session, position: string) {
    this.root.hidden = false
    document.body.classList.add('driving')
    this.minimap.setTrack(session.track)
    $('h-pos').textContent = position
    this.field = session.o.field
    this.rival = session.o.rival
    const tr = session.track
    this.span = { from: tr.startIdx * STEP, len: (tr.finishIdx - tr.startIdx) * STEP }
    this.boardLeft = 0
    $('h-board').hidden = true
    $('h-bar').innerHTML = session.shares.map((f) => `<i style="bottom:${f * 100}%"></i>`).join('') + '<b id="h-you"></b>'
    session.splits.forEach((sp) => this.mark(sp))
    this.last = { clock: '', calls: '', speed: '', dmg: '', bar: -1 }
    $('h-count').textContent = ''
    this.message('')
  }

  hide() {
    this.root.hidden = true
    document.body.classList.remove('driving')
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

  // Times table for 6 s (D116): the top 3, you with the drivers just ahead and behind, and the rival,
  // at most 6 rows; the leader shows a time, the rest the gap to it.
  board(me: number, times: number[]) {
    const rows = [...times.map((time, k) => ({ time, k })), { time: me, k: -1 }].sort((a, b) => a.time - b.time || a.k - b.k)
    const p = rows.findIndex((r) => r.k < 0)
    const pick = new Set([0, 1, 2, p - 1, p, rows.findIndex((r) => r.k === this.rival)].filter((i) => i >= 0))
    if (pick.size < 6 && p + 1 < rows.length) pick.add(p + 1)
    const el = $('h-board')
    el.innerHTML = [...pick]
      .sort((a, b) => a - b)
      .map((i) => {
        const { time, k } = rows[i], name = k < 0 ? t('results.you') : this.field[k].name.split(' ').pop()!
        return `<tr class="${k < 0 ? 'me' : k === this.rival ? 'rival' : ''}"><td>${i + 1}</td><td>${esc(name)}${k === this.rival ? ' ⚔' : ''}</td><td>${i ? `+${(time - rows[0].time).toFixed(1)}` : clock(time)}</td></tr>`
      })
      .join('')
    el.hidden = false
    this.boardLeft = 6
  }

  message(text: string, seconds = 2.5) {
    const el = $('h-msg')
    el.textContent = text
    el.hidden = !text
    this.msgLeft = text ? seconds : 0
  }

  frame(session: Session, car: Car, dt: number) {
    if (!session.frozen) {
      if (this.boardLeft > 0 && (this.boardLeft -= dt) <= 0) $('h-board').hidden = true
      if (this.msgLeft > 0 && (this.msgLeft -= dt) <= 0) $('h-msg').hidden = true
    }
    const c = clock(Math.max(0, session.clock))
    if (c !== this.last.clock) $('h-clock').textContent = this.last.clock = c
    this.calls(session.calls)
    const sp = `${Math.round(car.speed * 3.6)}`
    if (sp !== this.last.speed) {
      $('h-speed').textContent = this.last.speed = sp
      $('h-gear').textContent = car.gearLabel
    }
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
