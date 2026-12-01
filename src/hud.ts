import type { Car } from './car'
import type { Session, Split } from './session'
import type { Damage } from './run'
import { STEP } from './stage/road'
import { damageIcon } from './icons'
import { clock, lang, points, t } from './i18n'
import { esc } from './ui'
import { Minimap } from './minimap'
import { Gauge, type GaugeLook } from './gauge'
import { audio } from './audio'
import type { Fx } from './data'
import { PAYS, type Tag, WORDS } from './score'
import { phone } from './world'

// Stage HUD (design.md §12), inside the safe area: a small clock, the score table, the podium line and
// split points top left, the score top centre, big (D172), with the split result under it (D185),
// position and damage top right, speed bottom right, hints low in the middle. Updated from session
// events; only the clock, score, speed and progress marker refresh per frame, and only when they
// change.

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
  private last = { clock: '', dmg: '', bar: -1, pot: '', mult: '', chain: -1, heat: '', short: false, idle: false, tags: '', ok: false }
  private msgLeft = 0 // s; runs on game time, so it waits through a card pick
  private splitLeft = 0 // s of the split result left, game time too
  private tipLeft = 0
  private tips: string[] = [] // hints waiting for the current one to go
  private third: number[] = [] // P3's score at each split and the finish: the podium line (D185)
  private next = 0 // the split (or the finish) the podium line is for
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

  show(session: Session, car: string, gauge: GaugeLook) {
    this.root.hidden = false
    document.body.classList.add('driving')
    this.minimap.setTrack(session.track)
    this.gauge.setLook(car, gauge)
    $('h-pos').textContent = 'P-'
    this.place = 0
    this.meRow = -1
    this.rivalAhead = false
    this.queue = []
    $('h-move').className = ''
    this.field = session.o.field
    this.rival = session.o.rival
    const tr = session.track
    this.span = { from: tr.startIdx * STEP, len: (tr.finishIdx - tr.startIdx) * STEP }
    this.board()
    this.third = (this.field[0]?.scores ?? []).map((_, k) => this.field.map((d) => d.scores[k]).sort((a, b) => b - a)[2] ?? 0)
    this.next = 0
    this.target()
    $('h-chain').dataset.label = t('hud.bank')
    const ref = session.o.stage.scores ?? []
    this.sector = ref.length ? ref.reduce((a, b) => a + b, 0) / ref.length : Math.max(1, ...this.field.map((d) => d.scores[d.scores.length - 1] / d.scores.length))
    this.cash = { shown: 0, target: 0, from: 0, tick: 0 }
    $('h-cash').textContent = points(0)
    $('h-bar').innerHTML = session.shares.map((f) => `<i style="bottom:${f * 100}%"></i>`).join('') + '<b id="h-you"></b>'
    this.last = { clock: '', dmg: '', bar: -1, pot: '', mult: '', chain: -1, heat: '', short: false, idle: false, tags: '', ok: false }
    $('h-pops').replaceChildren()
    $('h-tags').replaceChildren()
    $('h-stamp').className = ''
    $('h-count').textContent = ''
    $('h-count').className = ''
    this.message('')
    this.splitLeft = this.tipLeft = 0
    this.tips = []
    $('h-split').hidden = $('h-tip').hidden = true
    this.learn()
  }

  // The podium line (D185): what P3 has at the next split, or at the finish; gold once you have it.
  private target() {
    const n = this.third[this.next]
    $('h-target').textContent = n === undefined ? '' : t(this.next < this.third.length - 1 ? 'hud.p3split' : 'hud.p3finish', { n: num(n) })
  }

  // A hint (D185), low in the middle for 4 s of game time; a second one waits its turn.
  tip(text: string) {
    if (this.tipLeft > 0) return void this.tips.push(text)
    const el = $('h-tip')
    el.textContent = text
    el.hidden = false
    restart(el, 'on')
    this.tipLeft = 4
  }

  // The finish (D185): FINISH! stamps in, then the final place, large, until the newspaper.
  finish(pos: number) {
    $('h-pos').textContent = `P${pos}`
    this.stamp(t('hud.finish'), 'finish')
    setTimeout(() => {
      const el = $('h-count')
      el.textContent = `P${pos}`
      el.className = `place ${pos <= 3 ? 'podium' : ''}`
      restart(el, 'on')
    }, 900)
  }

  hide() {
    this.root.hidden = true
    document.body.classList.remove('driving')
  }

  // The controls intro (D179): steer, gas, hand; none hides it, ok ticks it off. Phones point at the
  // control (a ghost thumb on the left, GAS pulsing, an arrow down GAS), desktop names the keys.
  learn(key?: string, ok = false) {
    const el = $('h-learn'), gas = $('gas')
    el.hidden = !key
    if (key) {
      el.className = ok ? `${key} ok` : key
      el.firstElementChild!.textContent = `${ok ? '✓ ' : ''}${t(`learn.${key}${phone ? '' : 'Keys'}`)}`
    }
    gas.classList.toggle('hint', key === 'gas' && !ok)
    gas.classList.toggle('hint-pull', key === 'hand' && !ok)
  }

  count(n: number) {
    const el = $('h-count')
    el.classList.remove('place')
    el.textContent = n > 0 ? String(n) : t('hud.go')
    el.className = 'pop'
    void el.offsetWidth
    el.className = 'pop on'
    if (n === 0) setTimeout(() => (el.textContent = ''), 800)
  }

  // Split point (D116, D157): green when ahead of the field's best score there, red otherwise. The
  // big moment (D170): your row slides to its new place, "P5 → P3" beside the position, the place, gap
  // to the leader and the split's money stamped under the score (D185), and "Passed …!" when you get
  // past the rival.
  split(s: Split, pos: number, money: string) {
    this.next = s.k + 1
    this.target()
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
    const gap = s.score - Math.max(...s.field), el = $('h-split')
    el.textContent = `P${pos}  ${t(gap > 0 ? 'hud.aheadLeader' : 'hud.behindLeader', { n: num(Math.abs(gap)) })}  ${money}`
    el.className = gap > 0 ? 'good' : 'bad'
    el.hidden = false
    restart(el, 'on')
    this.splitLeft = 3
    const rivalAhead = s.field[this.rival] > s.score
    if (this.rivalAhead && !rivalAhead) {
      const msg: [string, number, string] = [`⚔ ${t('hud.passed', { name: this.field[this.rival].name })}`, 2, 'good']
      if (this.msgLeft > 0) this.queue.push(msg)
      else this.message(...msg)
    }
    this.rivalAhead = rivalAhead
  }

  private mark(s: Split) {
    $('h-bar').children[s.k].className = s.score > Math.max(...s.field) ? 'ahead' : 'behind'
  }

  // The drift chain (D146): ticks up; its colour heats with the multiplier (D170); hidden while there
  // is no chain (D172).
  pot(value: number, mult: number, cap: number) {
    const idle = value <= 0
    if (idle !== this.last.idle) $('h-potbox').classList.toggle('idle', (this.last.idle = idle))
    const text = num(Math.floor(value))
    if (text !== this.last.pot) $('h-pot').textContent = this.last.pot = text
    const m = mult > 1 ? `×${mult}` : ''
    if (m !== this.last.mult) $('h-mult').textContent = this.last.mult = m
    const heat = mult >= cap ? 'max' : mult >= 4 ? 'h4' : mult >= 3 ? 'h3' : mult >= 2 ? 'h2' : ''
    if (heat !== this.last.heat) $('h-potbox').dataset.heat = this.last.heat = heat
  }

  // Drift chain bar (D146), under the pot, burning down like a fuse: the share of its 3 s left; gold,
  // jittering and ticking in its last second, with BANK beside it (D170, D185).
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
    setTimeout(() => el.remove(), 1400)
    audio.drift(n, tier)
  }

  // The drift in progress lights up what it is earning (D185): its tags under the chain, the ones a
  // card or trait pays for in yellow.
  tags(live: Tag[], fx: Fx) {
    const key = live.join()
    if (key === this.last.tags) return
    this.last.tags = key
    $('h-tags').innerHTML = live.map((tag) => `<i class="${fx[PAYS[tag]] ? 'pay' : ''}">${t(`tag.${tag}`)}</i>`).join('')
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
    const box = $('h-potbox')
    const land = () => {
      box.classList.remove('flying')
      this.cash.from = this.cash.shown
      this.cash.target = banked
      restart($('h-cash'), 'bump')
      if (tier) {
        audio.sfx(tier === 2 ? 'bank-big' : 'bank')
        audio.duck()
      }
      if (tier === 2 && !calm) this.sparkle()
    }
    if (calm) {
      land()
      return tier
    }
    const a = box.getBoundingClientRect(), b = $('h-cash').getBoundingClientRect()
    box.classList.add('flying') // the flying copy stands in for the chain until it lands
    const x = a.left + a.width / 2, y = a.top + a.height / 2, dx = b.left + b.width / 2 - x, dy = b.top + b.height / 2 - y
    const el = document.createElement('div')
    el.className = 'fly'
    el.textContent = `${num(pts)} ×${mult}`
    Object.assign(el.style, { left: `${x}px`, top: `${y}px`, font: getComputedStyle($('h-pot')).font })
    this.root.append(el)
    setTimeout(() => (el.textContent = num(total)), 180)
    const at = (fx: number, fy: number, scale: number) => `translate(calc(-50% + ${dx * fx}px), calc(-50% + ${dy * fy}px)) scale(${scale})`
    el.animate([{ transform: at(0, 0, 1) }, { transform: at(0, 0, 1.35), offset: 0.25 }, { transform: at(0.35, 0.75, 1), offset: 0.6 }, { transform: at(1, 1, 0.6), opacity: 0.7 }], { duration: 750, easing: 'ease-in' }).onfinish = () => {
      el.remove()
      land()
    }
    return tier
  }

  // A hit (D185): the drift in progress is void and the multiplier drops a step; the number shakes red.
  hit(points: number, from: number, to: number) {
    restart($('h-potbox'), 'lost')
    this.stamp([t('hud.hit'), points >= 10 ? `−${num(points)}` : '', to < from ? `×${from} → ×${to}` : ''].filter(Boolean).join(' · '), 'lost')
    audio.sfx('drop')
  }

  // Put back on the road, the chain is lost (D170): the number shakes red and breaks in two, "Chain
  // lost" with the chain as it showed, points and multiplier (D185).
  lost(points: number, mult: number) {
    restart($('h-potbox'), 'lost')
    this.stamp(t('hud.chainLost', { n: mult > 1 ? `${num(points)} ×${mult}` : num(points) }), 'lost')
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
    if (!session.frozen && this.splitLeft > 0 && (this.splitLeft -= dt) <= 0) $('h-split').hidden = true
    if (!session.frozen && this.tipLeft > 0 && (this.tipLeft -= dt) <= 0) {
      $('h-tip').hidden = true
      const next = this.tips.shift()
      if (next) this.tip(next)
    }
    const ok = session.score.banked + session.score.chain >= (this.third[this.next] ?? Infinity)
    if (ok !== this.last.ok) $('h-target').classList.toggle('ok', (this.last.ok = ok))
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
    this.gauge.draw(car.speed * 3.6, car.revs, car.gearLabel, dt)
    this.damage(car.damage)
    const bar = Math.round(Math.min(1, Math.max(0, (car.s - this.span.from) / this.span.len)) * 200) / 2
    if (bar !== this.last.bar) $('h-you').style.bottom = `${(this.last.bar = bar)}%`
    this.minimap.draw(car)
  }

  private damage(d: Damage) {
    const key = String(d.body < 34 ? 0 : d.body < 67 ? 1 : 2)
    if (key === this.last.dmg) return
    this.last.dmg = key
    $('h-dmg').innerHTML = damageIcon(d)
  }
}
