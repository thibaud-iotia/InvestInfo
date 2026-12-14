import { eur } from '../lib/format'
import type { RegimeResult } from '../lib/simulate'

interface Step {
  label: string
  delta: number
  total?: boolean
}

/** Monthly cash-flow waterfall: rent → − vacancy → − charges → − credit → − tax → = cash-flow. */
export function WaterfallChart({ b, compact }: { b: RegimeResult['breakdown']; compact?: boolean }) {
  const steps: Step[] = compact
    ? [
        { label: 'Loyer', delta: b.rent - b.vacancy },
        { label: 'Charges', delta: -b.charges },
        { label: 'Mensualité', delta: -b.credit },
        { label: 'Impôt', delta: -b.tax },
      ]
    : [
        { label: 'Loyer', delta: b.rent },
        { label: '− Vacance', delta: -b.vacancy },
        { label: '− Charges', delta: -b.charges },
        { label: '− Mensualité', delta: -b.credit },
        { label: b.tax < 0 ? '+ Économie d\'impôt' : '− Impôt', delta: -b.tax },
      ]

  let running = 0
  const bars = steps.map((s) => {
    const from = running
    running += s.delta
    return { ...s, from, to: running }
  })
  if (!compact) bars.push({ label: '= Cash-flow', delta: running, from: 0, to: running, total: true })

  const values = bars.flatMap((x) => [x.from, x.to]).concat(0)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const pos = (v: number) => ((v - min) / span) * 100
  const zero = pos(0)

  return (
    <div className={`waterfall${compact ? ' wf-compact' : ''}`} role="table" aria-label="Décomposition mensuelle du cash-flow">
      {bars.map((x) => {
        const left = Math.min(pos(x.from), pos(x.to))
        const width = Math.abs(pos(x.to) - pos(x.from))
        const cls = x.total ? 'total' : x.delta >= 0 ? 'pos' : 'neg'
        return (
          <div key={x.label} role="row" className="wf-row" style={x.total ? { borderTop: '1px solid var(--border-subtle)', paddingTop: 10 } : undefined}>
            <span role="cell">{x.total ? <b style={{ color: 'var(--text-heading)', textAlign: 'left' }}>{x.label}</b> : x.label}</span>
            <div className="wf-bar" aria-hidden>
              {!compact && <div className="zero" style={{ left: `${zero}%` }} />}
              <div className={`seg ${cls}`} style={{ left: `${left}%`, width: `${width}%` }} />
            </div>
            <b role="cell" className="num">{compact ? eur(x.delta, { sign: true }).replace(/\s€$/, '') : eur(x.delta, { sign: true })}</b>
          </div>
        )
      })}
      {!compact && <span className="xs muted" style={{ fontSize: 11 }}>Trait vertical : 0 €</span>}
    </div>
  )
}
