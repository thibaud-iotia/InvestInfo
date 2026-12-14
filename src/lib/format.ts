const NBSP = ' '
const NNBSP = ' '

/** "1 234 €" (rounded to the euro). */
export function eur(n: number, opts: { sign?: boolean } = {}): string {
  const r = Math.round(n)
  const abs = Math.abs(r)
  const body = abs.toLocaleString('fr-FR').replace(/[  ]/g, NBSP)
  const sign = r < 0 ? '−' : opts.sign && r > 0 ? '+' : ''
  return `${sign}${body}${NBSP}€`
}

/** "24,0 %" from a ratio (0.24). */
export function pct(ratio: number, digits = 1): string {
  if (!Number.isFinite(ratio)) return '—'
  return `${(ratio * 100).toFixed(digits).replace('.', ',').replace('-', '−')}${NBSP}%`
}

/** "3,8 %" from a percentage value (3.8). */
export function pctValue(v: number, digits = 1): string {
  return `${v.toFixed(digits).replace('.', ',')}${NBSP}%`
}

/** Format a number for an input: "129 000", "3,8". */
export function formatInput(n: number, decimals = 0): string {
  if (!Number.isFinite(n)) return ''
  return n.toLocaleString('fr-FR', { maximumFractionDigits: decimals }).replace(/[  ]/g, ' ')
}

/** Parse "129 000", "3,8", "1.5" → number. Empty → 0. */
export function parseInput(s: string): number {
  const cleaned = s.replace(/[\s  €%]/g, '').replace(',', '.')
  if (cleaned === '' || cleaned === '-' || cleaned === '.') return 0
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

export { NBSP, NNBSP }
