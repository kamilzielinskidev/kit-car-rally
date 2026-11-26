import type { Note } from './stage/road'
import type { Damage, Zone } from './run'
import { t } from './i18n'

// UI art drawn in code (D94): pace-note icons and the damage car icon, as inline SVG so they stay
// sharp at any size and colour never carries meaning alone (design.md §12).

const TURN = [180, 125, 90, 62, 40, 20] // degrees an arrow bends for grades 1–6

// Arrow going up, then bending by the grade's angle to the corner side.
function arrow(grade: number, dir: number): string {
  const turn = (TURN[grade - 1] * Math.PI) / 180
  const r = grade === 1 ? 11 : 14
  let x = 32, y = 58, h = -Math.PI / 2 // heading: up
  const pts = [[x, y]]
  y = grade === 1 ? 38 : 34
  pts.push([x, y])
  for (let k = 1; k <= 12; k++) {
    const a = (turn / 12) * dir
    x += Math.cos(h + a / 2) * r * (turn / 12)
    y += Math.sin(h + a / 2) * r * (turn / 12)
    h += a
    pts.push([x, y])
  }
  x += Math.cos(h) * 6
  y += Math.sin(h) * 6
  pts.push([x, y])
  const tip = [x + Math.cos(h) * 9, y + Math.sin(h) * 9]
  const l = [x + Math.cos(h + 2.2) * 9, y + Math.sin(h + 2.2) * 9], rr = [x + Math.cos(h - 2.2) * 9, y + Math.sin(h - 2.2) * 9]
  const d = pts.map(([a, b], i) => `${i ? 'L' : 'M'}${a.toFixed(1)} ${b.toFixed(1)}`).join('')
  const head = `M${tip[0].toFixed(1)} ${tip[1].toFixed(1)}L${l[0].toFixed(1)} ${l[1].toFixed(1)}L${rr[0].toFixed(1)} ${rr[1].toFixed(1)}Z`
  return `<svg viewBox="0 0 64 64" class="arrow"><path d="${d}" fill="none" stroke="#000" stroke-width="11" stroke-linejoin="round"/><path d="${head}" stroke="#000" stroke-width="5" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="currentColor" stroke-width="6" stroke-linejoin="round"/><path d="${head}" fill="currentColor"/></svg>`
}

const MOD_ICON: Record<string, string> = {
  crest: '<path d="M6 44 Q32 8 58 44" fill="none" stroke="currentColor" stroke-width="7"/>',
  jump: '<path d="M4 50 L30 50 L42 30" fill="none" stroke="currentColor" stroke-width="7"/><path d="M48 24 l8 -6" stroke="currentColor" stroke-width="5"/>',
  'Caution!': '<path d="M32 6 L60 56 L4 56 Z" fill="#ffcf1a" stroke="#000" stroke-width="4"/><path d="M32 22 v18 M32 46 v4" stroke="#000" stroke-width="7"/>',
  bridge: '<path d="M4 30 H60 M10 30 V54 M54 30 V54 M10 44 Q32 30 54 44" fill="none" stroke="currentColor" stroke-width="6"/>',
  tunnel: '<path d="M8 58 V34 Q32 4 56 34 V58" fill="none" stroke="currentColor" stroke-width="7"/>',
}

export function call(n: Note, big: boolean): string {
  const icon = n.grade ? arrow(n.grade, n.dir) : ''
  const grade = n.grade ? `<b class="grade">${t(n.dir < 0 ? 'note.L' : 'note.R')}${n.grade}</b>` : ''
  const mods = n.mods
    .map((m) => (MOD_ICON[m] ? `<span class="mod icon"><svg viewBox="0 0 64 64">${MOD_ICON[m]}</svg>${t(`note.${m}`)}</span>` : `<span class="mod">${t(`note.${m}`)}</span>`))
    .join('')
  return `<div class="call${big ? ' big' : ''}${n.mods.includes('Caution!') ? ' caution' : ''}">${icon}${grade}${mods}</div>`
}

// Damage car icon, seen from above: body shell, engine bay, suspension arms, four tyres. Green solid,
// yellow striped, red cross-hatched (D43, design.md §12).
const state = (v: number) => (v < 34 ? 'ok' : v < 67 ? 'warn' : 'bad')
const PAT = `<defs>
<pattern id="pw" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#f2c200"/><rect width="2.5" height="6" fill="#7a5c00"/></pattern>
<pattern id="pb" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#e0301e"/><path d="M0 0L6 6M6 0L0 6" stroke="#4a0800" stroke-width="1.6"/></pattern>
</defs>`
const FILL = { ok: '#3fbf4a', warn: 'url(#pw)', bad: 'url(#pb)' }

export function damageIcon(d: Damage): string {
  const f = (z: Zone) => FILL[state(d[z])]
  return `<svg viewBox="0 0 60 100" class="dmg">${PAT}
<g stroke="#000" stroke-width="3">
<rect x="2" y="14" width="12" height="22" rx="3" fill="${f('tyres')}"/><rect x="46" y="14" width="12" height="22" rx="3" fill="${f('tyres')}"/>
<rect x="2" y="66" width="12" height="22" rx="3" fill="${f('tyres')}"/><rect x="46" y="66" width="12" height="22" rx="3" fill="${f('tyres')}"/>
<path d="M12 25 H48 M12 77 H48" stroke-width="7"/><path d="M12 25 H48 M12 77 H48" stroke="${d.susp < 34 ? '#3fbf4a' : d.susp < 67 ? '#f2c200' : '#e0301e'}" stroke-width="3" stroke-dasharray="${d.susp < 34 ? '0' : d.susp < 67 ? '6 3' : '2 2'}"/>
<path d="M14 8 Q30 0 46 8 L48 92 Q30 99 12 92 Z" fill="${f('body')}"/>
<rect x="18" y="8" width="24" height="22" rx="3" fill="${f('engine')}"/>
<rect x="18" y="40" width="24" height="30" rx="3" fill="#1c2a40"/>
</g></svg>`
}
