import type { Car } from './car'
import type { Calls, Session, Split } from './session'
import type { Damage } from './run'
import { call, damageIcon } from './icons'
import { clock, delta, t } from './i18n'
import { Minimap } from './minimap'

// Stage HUD (design.md §12), inside the safe area: time and splits top left, pace notes top centre,
// position and damage top right, speed and gear bottom centre. Updated from session events; only
// the clock, notes and speed refresh per frame, and only when their text changes.

const $ = (id: string) => document.getElementById(id)!

export class Hud {
  private root = $('hud')
  private minimap = new Minimap($('map') as HTMLCanvasElement)
  private last = { clock: '', calls: '', speed: '', dmg: '' }
  private msgTimer = 0
  hasRival = true

  show(session: Session, position: string, lastChance: boolean) {
    this.root.hidden = false
    document.body.classList.add('driving')
    this.minimap.setTrack(session.track)
    $('h-pos').textContent = position
    $('h-split-l').textContent = $('h-split-r').textContent = ''
    $('h-split-r').parentElement!.hidden = !this.hasRival
    this.last = { clock: '', calls: '', speed: '', dmg: '' }
    $('h-count').textContent = ''
    this.message(lastChance ? t('hud.lastChance') : '', 3)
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

  split(s: Split) {
    const set = (id: string, v?: number) => {
      const el = $(id)
      if (v === undefined) return
      el.textContent = delta(v)
      el.className = v > 0 ? 'behind' : 'ahead'
    }
    set('h-split-l', s.leader)
    set('h-split-r', s.rival)
  }

  message(text: string, seconds = 2.5) {
    const el = $('h-msg')
    el.textContent = text
    el.hidden = !text
    clearTimeout(this.msgTimer)
    if (text) this.msgTimer = window.setTimeout(() => (el.hidden = true), seconds * 1000)
  }

  frame(session: Session, car: Car) {
    const c = clock(Math.max(0, session.clock))
    if (c !== this.last.clock) $('h-clock').textContent = this.last.clock = c
    this.calls(session.calls)
    const sp = `${Math.round(car.speed * 3.6)}`
    if (sp !== this.last.speed) {
      $('h-speed').textContent = this.last.speed = sp
      $('h-gear').textContent = car.gearLabel
    }
    this.damage(car.damage)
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
