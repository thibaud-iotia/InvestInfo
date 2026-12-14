import { Copy, Ellipsis, GitCompare, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { CapacityVerdict } from '../lib/capacity'
import { eur, pct } from '../lib/format'
import type { CashflowVerdict, SimulationResult } from '../lib/simulate'
import type { Property } from '../lib/types'
import { Pill, type Tone } from './ui'

export const CF_VERDICT: Record<CashflowVerdict, { tone: Tone; label: string }> = {
  autofinance: { tone: 'ok', label: 'Autofinancé' },
  modere: { tone: 'warn', label: 'Effort modéré' },
  important: { tone: 'bad', label: 'Effort important' },
}

export const CAP_VERDICT: Record<CapacityVerdict, { tone: Tone; label: string }> = {
  ok: { tone: 'ok', label: 'Finançable' },
  limit: { tone: 'warn', label: 'Limite' },
  over: { tone: 'bad', label: 'Au-dessus des 35 %' },
}

export function CashflowPill({ verdict, large, testId }: { verdict: CashflowVerdict; large?: boolean; testId?: string }) {
  const v = CF_VERDICT[verdict]
  return <Pill tone={v.tone} large={large} testId={testId}>{v.label}</Pill>
}

export function cfClass(verdict: CashflowVerdict): string {
  if (verdict === 'autofinance') return 'cf-pos'
  if (verdict === 'important') return 'cf-neg-strong'
  return ''
}

export function badgeLabel(p: Property): string {
  if (/studio/i.test(p.kind)) return 'T1'
  return (p.kind || 'T?').slice(0, 3)
}

export function metaLine(p: Property, withSurface = true): string {
  const parts = [p.city || '—']
  if (withSurface && p.surface) parts.push(`${p.surface} m²`)
  parts.push(eur(p.price))
  return parts.join(' · ')
}

export function PropertyCompact({ p, sim }: { p: Property; sim: SimulationResult }) {
  const r = sim.selected
  return (
    <Link to={`/biens/${p.id}`} className="prop-compact" data-testid="property-compact">
      <div className="prop-badge">{badgeLabel(p)}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="prop-name">{p.name}</div>
        <div className="prop-meta">{metaLine(p, false)}</div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
        <span className={`prop-cf num ${cfClass(r.verdict)}`}>{eur(r.monthlyCashflow, { sign: true })}/mois</span>
        <CashflowPill verdict={r.verdict} />
      </div>
    </Link>
  )
}

/** Desktop dashboard tile. */
export function PropertyTile({ p, sim }: { p: Property; sim: SimulationResult }) {
  const r = sim.selected
  return (
    <Link to={`/biens/${p.id}`} className="prop-card" style={{ padding: 18, gap: 12 }} data-testid="property-compact">
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <div className="prop-badge">{badgeLabel(p)}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="prop-name">{p.name}</div>
          <div className="prop-meta">{metaLine(p)}</div>
        </div>
      </div>
      <div className="prop-card-foot" style={{ paddingTop: 12 }}>
        <span className={`num ${cfClass(r.verdict)}`} style={{ font: '700 18px var(--font-display)', color: r.verdict === 'modere' ? 'var(--text-heading)' : undefined }}>
          {eur(r.monthlyCashflow, { sign: true })}<span style={{ font: '500 13px var(--font-body)', color: 'var(--text-muted)' }}>/mois</span>
        </span>
        <CashflowPill verdict={r.verdict} />
      </div>
    </Link>
  )
}

interface CardActions {
  onDuplicate: () => void
  onDelete: () => void
}

function CardBody({ p, sim, menu }: { p: Property; sim: SimulationResult; menu?: React.ReactNode }) {
  const r = sim.selected
  return (
    <>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <div className="prop-badge">{badgeLabel(p)}</div>
        <Link to={`/biens/${p.id}`} style={{ flex: 1, minWidth: 0, color: 'inherit', fontWeight: 400 }}>
          <div className="prop-name">{p.name}</div>
          <div className="prop-meta">{metaLine(p)}</div>
        </Link>
        {menu}
      </div>
      <div className="prop-card-foot">
        <span>Rdt brut <b className="num">{pct(r.grossYield)}</b></span>
        <span className={`prop-cf num ${cfClass(r.verdict)}`}>{eur(r.monthlyCashflow, { sign: true })}/mois</span>
        <CashflowPill verdict={r.verdict} />
      </div>
    </>
  )
}

/** List card: swipe left on touch devices, "⋯" menu with a pointer. */
export function PropertyCard({ p, sim, onDuplicate, onDelete }: { p: Property; sim: SimulationResult } & CardActions) {
  const [offset, setOffset] = useState(0)
  const [menuOpen, setMenuOpen] = useState(false)
  const start = useRef<{ x: number; y: number; base: number } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    const close = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false)
    }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  const menu = (
    <div className="menu-wrap" ref={menuRef}>
      <button type="button" className="icon-action" aria-label={`Actions pour ${p.name}`} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
        <Ellipsis size={18} />
      </button>
      {menuOpen && (
        <div className="menu" role="menu">
          <button role="menuitem" type="button" onClick={() => { setMenuOpen(false); onDuplicate() }}><Copy size={16} />Dupliquer</button>
          <button role="menuitem" type="button" disabled title="Prévu en V2"><GitCompare size={16} />Comparer (V2)</button>
          <button role="menuitem" type="button" className="danger" onClick={() => { setMenuOpen(false); onDelete() }}><Trash2 size={16} />Supprimer</button>
        </div>
      )}
    </div>
  )

  return (
    <div className="swipe" data-testid="property-card">
      {offset !== 0 && (
        <div className="swipe-actions">
          <button type="button" className="dup" onClick={() => { setOffset(0); onDuplicate() }}><Copy size={18} />Dupliquer</button>
          <button type="button" className="cmp" disabled><GitCompare size={18} />Comparer<small>V2</small></button>
          <button type="button" className="del" onClick={() => { setOffset(0); onDelete() }}><Trash2 size={18} />Supprimer</button>
        </div>
      )}
      <div
        className="prop-card swipe-content"
        style={{ transform: `translateX(${offset}px)` }}
        onTouchStart={(e) => {
          const t = e.touches[0]
          start.current = { x: t.clientX, y: t.clientY, base: offset }
        }}
        onTouchMove={(e) => {
          if (!start.current) return
          const t = e.touches[0]
          const dx = t.clientX - start.current.x
          if (Math.abs(dx) < Math.abs(t.clientY - start.current.y)) return
          setOffset(Math.max(-204, Math.min(0, start.current.base + dx)))
        }}
        onTouchEnd={() => {
          start.current = null
          setOffset((o) => (o < -80 ? -204 : 0))
        }}
      >
        <CardBody p={p} sim={sim} menu={menu} />
      </div>
    </div>
  )
}
