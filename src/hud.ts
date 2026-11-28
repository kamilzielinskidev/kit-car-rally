import type { Car } from './car'
import type { Calls, Session, Split } from './session'
import type { Damage } from './run'
import { STEP } from './stage/road'
import { call, damageIcon } from './icons'
import { clock, lang, points, t } from './i18n'
import { esc } from './ui'
import { Minimap } from './minimap'
import { Gauge, type GaugeLook } from './gauge'
import { audio } from './audio'
import type { Fx } from './data'
import { PAYS, type Tag, WORDS } from './score'

// Stage HUD (design.md §12), inside the safe area: time, times table and split points top left,
// pace notes top centre, position and damage top right, speed and gear bottom centre. Updated from
// session events; only the clock, notes, speed and progress marker refresh per frame, and only when
// they change.

const $ = (id: string) => document.getElementById(id)!
const num = (n: number) => Math.round(n).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB')
// Replay a CSS animation class.
const restart = (el: HTMLElement, cls: string) => {
  el.classList.remove(cls)
  void el.offsetWidth
  el.classList.add(cls)
}
// The OS asks for less motion: no flying, breaking or shaking; numbers just change (D170).
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

export class Hud {
  private root = $('hud')
  private minimap = new Minimap($('map') as HTMLCanvasElement)
  private gauge = new Gauge($('gauge') as HTMLCanvasElement)
  private last = { clock: '', calls: '', dmg: '', bar: -1, pot: '', mult: '', chain: -1, heat: '', short: false, lead: '', burn: false }
  private msgLeft = 0 // s; runs on game time, so it waits through a card pick
  private cash = { shown: 0, target: 0, from: 0, tick: 0 } // the race score, counted up towards the target in ticks
  private fuse = { left: 0, tick: 0 } // the chain bar's last second ticks
  private sector = 1 // the road's average sector reference score: how big a bank is (D170)
  private place = 0 // position at the last split, 0 before the first
  private meRow = -1 // your row in the score table as last shown
  private rivalAhead = false // the rival led you at the last split
  private queue: [string, number, string][] = [] // messages waiting for the current one to go
  private field: { name: string; scores: number[] }[] = []
  private rival = -1
  private span = { from: 0, len: 1 } // stage start and length along the road, m

  show(session: Session, gauge: GaugeLook) {
    this.root.hidden = false
    document.body.classList.add('driving')
    this.minimap.setTrack(session.track)
    this.gauge.setLook(gauge)
    $('h-pos').textContent = 'P-'
    this.place = 0
    this.meRow = -1
    this.rivalAhead = false
    this.queue = []
    $('h-lead').textContent = ''
    $('h-move').className = ''
    this.field = session.o.field
    this.rival = session.o.rival
    const tr = session.track
    this.span = { from: tr.startIdx * STEP, len: (tr.finishIdx - tr.startIdx) * STEP }
    this.board()
    const ref = session.o.stage.scores ?? []
    this.sector = ref.length ? ref.reduce((a, b) => a + b, 0) / ref.length : Math.max(1, ...this.field.map((d) => d.scores[d.scores.length - 1] / d.scores.length))
    this.cash = { shown: 0, target: 0, from: 0, tick: 0 }
    $('h-cash').textContent = points(0)
    $('h-bar').innerHTML = session.shares.map((f) => `<i style="bottom:${f * 100}%"></i>`).join('') + '<b id="h-you"></b>'
    this.last = { clock: '', calls: '', dmg: '', bar: -1, pot: '', mult: '', chain: -1, heat: '', short: false, lead: '', burn: false }
    $('h-cash').classList.remove('burn')
    $('h-pops').replaceChildren()
    $('h-stamp').className = ''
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

  // Split point (D116, D157): green when ahead of the field's best score there, red otherwise. The
  // big moment (D170): your row slides to its new place, "P5 → P3" beside the position, the gap to the
  // leader with the split's money, and "Passed …!" when you get past the rival.
  split(s: Split, pos: number, money: string) {
    this.mark(s)
    this.board(s.score, s.field)
    const pe = $('h-pos')
    pe.textContent = `P${pos}`
    restart(pe, 'stamp')
    if (this.place && this.place !== pos) {
      const mv = $('h-move')
      mv.textContent = `P${this.place} → P${pos}`
      mv.className = pos < this.place ? 'up' : 'down'
      restart(mv, 'on')
    }
    this.place = pos
    const gap = s.score - Math.max(...s.field)
    this.message(`${t(gap > 0 ? 'hud.aheadLeader' : 'hud.behindLeader', { n: num(Math.abs(gap)) })}  ${money}`, 2.5, gap > 0 ? 'good' : 'bad')
    const rivalAhead = s.field[this.rival] > s.score
    if (this.rivalAhead && !rivalAhead) this.queue.push([`⚔ ${t('hud.passed', { name: this.field[this.rival].name })}`, 2, 'good'])
    this.rivalAhead = rivalAhead
  }

  // The points still needed to lead at the next split, k (D170): banked plus the chain against the
  // leader's score there. The race score burns while only the unbanked chain puts you ahead.
  lead(banked: number, chain: number, k: number) {
    const leader = Math.max(...this.field.map((d) => d.scores[Math.min(k, d.scores.length - 1)] ?? 0)), need = leader - banked - chain
    const text = need > 0 ? t('hud.toLead', { n: num(Math.ceil(need / 10) * 10) }) : t('hud.leading', { n: num(Math.floor(-need / 10) * 10) })
    if (text !== this.last.lead) {
      const el = $('h-lead')
      el.textContent = this.last.lead = text
      el.className = need > 0 ? '' : 'good'
    }
    const burn = need <= 0 && banked < leader
    if (burn !== this.last.burn) $('h-cash').classList.toggle('burn', (this.last.burn = burn))
  }

  private mark(s: Split) {
    $('h-bar').children[s.k].className = s.score > Math.max(...s.field) ? 'ahead' : 'behind'
  }

  // The drift chain (D146): ticks up; its colour heats with the multiplier (D170).
  pot(value: number, mult: number, cap: number) {
    const text = num(Math.floor(value))
    if (text !== this.last.pot) $('h-pot').textContent = this.last.pot = text
    const m = mult > 1 ? `×${mult}` : ''
    if (m !== this.last.mult) $('h-mult').textContent = this.last.mult = m
    const heat = mult >= cap ? 'max' : mult >= 4 ? 'h4' : mult >= 3 ? 'h3' : mult >= 2 ? 'h2' : ''
    if (heat !== this.last.heat) $('h-potbox').dataset.heat = this.last.heat = heat
  }

  // Drift chain bar (D146), under the pot, burning down like a fuse: the share of its 3 s left; red,
  // jittering and ticking in its last second (D170).
  chain(share: number, left: number) {
    const el = $('h-chain'), w = Math.round(share * 100)
    if (w !== this.last.chain) {
      ;(el.firstElementChild as HTMLElement).style.width = `${(this.last.chain = w)}%`
      el.classList.toggle('on', w > 0)
    }
    const short = left > 0 && left < 1
    if (short !== this.last.short) el.classList.toggle('short', (this.last.short = short))
    const now = performance.now()
    if (short && left < this.fuse.left && now - this.fuse.tick > 140) {
      this.fuse.tick = now
      audio.sfx('fuse')
    }
    this.fuse.left = left
  }

  // A drift ends (D170): its raw points rise above the chain, with a word from p50 up and the tags it
  // earned; tags a card or trait pays for always show, in yellow with the bonus. Its chime climbs
  // through the chain.
  drift(p: number, tags: Tag[], n: number, fx: Fx) {
    const k = WORDS.findIndex(([min]) => p >= min), word = k < 0 ? '' : WORDS[k][1], tier = k < 0 ? 0 : WORDS.length - k
    const shown = tags
      .map((tag) => ({ tag, pay: fx[PAYS[tag]] ?? 0 }))
      .filter((x) => x.pay || word)
      .sort((a, b) => (b.pay ? 1 : 0) - (a.pay ? 1 : 0))
      .slice(0, 3)
      .map(({ tag, pay }) => `<i class="${pay ? 'pay' : ''}">${t(`tag.${tag}`)}${pay ? ` ${tag === 'flick' ? `+×${Math.round(pay)}` : `+${Math.round(pay * 100)}%`}` : ''}</i>`)
    const el = document.createElement('div')
    el.className = `pop ${word}`
    el.innerHTML = `${word ? `<b>${t(`word.${word}`)}</b> ` : ''}+${num(p)}${shown.length ? ` <span>${shown.join('')}</span>` : ''}`
    const box = $('h-pops')
    box.append(el)
    while (box.children.length > 2) box.firstElementChild!.remove()
    setTimeout(() => el.remove(), 900)
    audio.drift(n, tier)
  }

  // The multiplier steps up: the ×N stamps in.
  mult(m: number) {
    restart($('h-mult'), 'stamp')
    audio.mult(m)
  }

  // A bank (D170): the chain shows its sum, collapses to the total and flies to the race score, which
  // counts up when it lands. Size against the road's average sector: under 40% just the flight;
  // 40–100% "Banked!" and a coin chord; a whole sector's worth or more "Mega chain!", the crowd and a
  // sparkle. Returns the size (0–2), for the camera.
  bank(total: number, pts: number, mult: number, banked: number) {
    const tier = total >= this.sector ? 2 : total >= this.sector * 0.4 ? 1 : 0
    if (tier === 2) {
      this.stamp(t('hud.mega'), 'mega')
      audio.sfx('cheer', 0.5)
    } else if (tier === 1) this.stamp(t('hud.banked'), 'banked')
    const land = () => {
      this.cash.from = this.cash.shown
      this.cash.target = banked
      restart($('h-cash'), 'bump')
      if (tier) audio.sfx(tier === 2 ? 'bank-big' : 'bank')
      if (tier === 2 && !calm) this.sparkle()
    }
    if (calm) {
      land()
      return tier
    }
    const a = $('h-potbox').getBoundingClientRect(), b = $('h-cash').getBoundingClientRect()
    const x = a.left + a.width / 2, y = a.top + a.height / 2, dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y
    const el = document.createElement('div')
    el.className = 'fly'
    el.textContent = `${num(pts)} ×${mult}`
    el.style.left = `${x}px`
    el.style.top = `${y}px`
    this.root.append(el)
    setTimeout(() => (el.textContent = num(total)), 180)
    const at = (fx: number, fy: number, scale: number) => `translate(calc(-50% + ${dx * fx}px), calc(-50% + ${dy * fy}px)) scale(${scale})`
    el.animate([{ transform: at(0, 0, 1) }, { transform: at(0, 0, 1.35), offset: 0.25 }, { transform: at(0.35, 0.75, 1), offset: 0.6 }, { transform: at(1, 1, 0.6), opacity: 0.7 }], { duration: 750, easing: 'ease-in' }).onfinish = () => {
      el.remove()
      land()
    }
    return tier
  }

  // A hit loses the chain (D170): the number shakes red and breaks in two, "Chain lost".
  lost(total: number) {
    restart($('h-potbox'), 'lost')
    this.stamp(t('hud.chainLost', { n: num(total) }), 'lost')
    audio.sfx('chain-lost')
    if (calm) return
    const pot = $('h-pot'), r = pot.getBoundingClientRect(), font = getComputedStyle(pot).font
    for (const side of ['l', 'r']) {
      const el = document.createElement('b')
      el.className = `shard ${side}`
      el.textContent = pot.textContent
      Object.assign(el.style, { left: `${r.left}px`, top: `${r.top}px`, font })
      this.root.append(el)
      setTimeout(() => el.remove(), 800)
    }
  }

  private stamp(text: string, cls: string) {
    const el = $('h-stamp')
    el.textContent = text
    el.className = cls
    restart(el, 'on')
  }

  // Gold flecks burst from the race score.
  private sparkle() {
    const r = $('h-cash').getBoundingClientRect()
    for (let k = 0; k < 10; k++) {
      const el = document.createElement('i'), a = (k / 10) * Math.PI * 2, d = 28 + Math.random() * 30
      el.className = 'fleck'
      Object.assign(el.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px` })
      this.root.append(el)
      el.animate([{ transform: 'translate(-50%, -50%)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px))`, opacity: 0 }], { duration: 550, easing: 'ease-out' }).onfinish = () => el.remove()
    }
  }

  // Score table, always on (D116, D157): the top 3, you with the drivers just ahead and behind, and
  // the rival, at most 6 rows; the leader shows a score, the rest the gap to it. Before the first
  // split, the start list with no scores.
  board(me = 0, scores?: number[]) {
    const rows = [...(scores ?? this.field.map(() => 0)).map((score, k) => ({ score, k })), { score: scores ? me : -Infinity, k: -1 }].sort((a, b) => b.score - a.score || a.k - b.k)
    const p = rows.findIndex((r) => r.k < 0)
    const pick = new Set([0, 1, 2, p - 1, p, rows.findIndex((r) => r.k === this.rival)].filter((i) => i >= 0))
    if (pick.size < 6 && p + 1 < rows.length) pick.add(p + 1)
    const el = $('h-board'), shown = [...pick].sort((a, b) => a - b), row = shown.indexOf(p)
    el.innerHTML = shown
      .map((i) => {
        const { score, k } = rows[i], name = k < 0 ? t('results.you') : this.field[k].name.split(' ').pop()!
        const gap = !scores ? '—' : i ? `−${Math.round(rows[0].score - score).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB')}` : Math.round(score).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB')
        return `<tr class="${k < 0 ? 'me' : k === this.rival ? 'rival' : ''}"><td>${i + 1}</td><td>${esc(name)}${k === this.rival ? ' ⚔' : ''}</td><td>${gap}</td></tr>`
      })
      .join('')
    // Your row slides up or down to its new place and flashes green or red (D170).
    if (scores && this.meRow >= 0 && row !== this.meRow) {
      const tr = el.querySelector<HTMLElement>('tr.me')!
      tr.style.setProperty('--d', String(this.meRow - row))
      tr.classList.add(row < this.meRow ? 'up' : 'down')
    }
    if (scores) this.meRow = row
  }

  message(text: string, seconds = 2.5, cls = '') {
    const el = $('h-msg')
    el.textContent = text
    el.className = cls
    el.hidden = !text
    this.msgLeft = text ? seconds : 0
  }

  frame(session: Session, car: Car, dt: number) {
    if (!session.frozen && this.msgLeft > 0 && (this.msgLeft -= dt) <= 0) {
      $('h-msg').hidden = true
      const next = this.queue.shift()
      if (next) this.message(...next)
    }
    const cash = this.cash
    if (cash.shown !== cash.target) {
      cash.shown = cash.shown < cash.target ? Math.min(cash.target, cash.shown + Math.max(40, (cash.target - cash.shown) * 3) * dt) : cash.target
      $('h-cash').textContent = points(cash.shown)
      const now = performance.now()
      if (now - cash.tick > 60) {
        cash.tick = now
        audio.tick((cash.shown - cash.from) / Math.max(1, cash.target - cash.from))
      }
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
