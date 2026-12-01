import type { Damage } from './run'

// UI art drawn in code (D94): the damage car icon, as inline SVG so it stays sharp at any size and
// colour never carries meaning alone (design.md §12).

// Damage car icon, seen from above: the body shell over four tyres. Green solid, yellow striped, red
// cross-hatched (D43, design.md §12); only the body takes damage (D185).
const state = (v: number) => (v < 34 ? 'ok' : v < 67 ? 'warn' : 'bad')
const PAT = `<defs>
<pattern id="pw" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#f2c200"/><rect width="2.5" height="6" fill="#7a5c00"/></pattern>
<pattern id="pb" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#e0301e"/><path d="M0 0L6 6M6 0L0 6" stroke="#4a0800" stroke-width="1.6"/></pattern>
</defs>`
const FILL = { ok: '#3fbf4a', warn: 'url(#pw)', bad: 'url(#pb)' }

export function damageIcon(d: Damage): string {
  return `<svg viewBox="0 0 60 100" class="dmg">${PAT}
<g stroke="#000" stroke-width="3">
<rect x="2" y="14" width="12" height="22" rx="3" fill="#333"/><rect x="46" y="14" width="12" height="22" rx="3" fill="#333"/>
<rect x="2" y="66" width="12" height="22" rx="3" fill="#333"/><rect x="46" y="66" width="12" height="22" rx="3" fill="#333"/>
<path d="M14 8 Q30 0 46 8 L48 92 Q30 99 12 92 Z" fill="${FILL[state(d.body)]}"/>
<rect x="18" y="40" width="24" height="30" rx="3" fill="#1c2a40"/>
</g></svg>`
}
