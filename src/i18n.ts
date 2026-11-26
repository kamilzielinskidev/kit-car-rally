// English and Polish (D30): all text in public/data/text/<lang>.json; `{name}` placeholders.

let strings: Record<string, string> = {}
export let lang: 'en' | 'pl' = 'en'

export async function setLang(l: 'en' | 'pl') {
  lang = l
  strings = await (await fetch(`data/text/${l}.json`)).json()
  document.documentElement.lang = l
  document.querySelectorAll<HTMLElement>('[data-t]').forEach((e) => (e.textContent = t(e.dataset.t!)))
}

export function t(key: string, vars: Record<string, string | number> = {}): string {
  const s = strings[key] ?? key
  return s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''))
}

// Several variants in one string, separated by |.
export const variants = (key: string) => t(key).split('|')

export const money = (n: number) => `${n < 0 ? '−' : ''}$${Math.abs(Math.round(n)).toLocaleString(lang === 'pl' ? 'pl-PL' : 'en-GB')}`
export const clock = (s: number) => (Number.isFinite(s) ? `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}` : '—')
export const delta = (s: number) => `${s > 0 ? '▲ +' : '▼ −'}${Math.abs(s).toFixed(1)}`
