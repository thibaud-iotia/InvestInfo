import { CircleCheck, CircleHelp, Eye, EyeOff, Info, OctagonX, TriangleAlert } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { formatInput, parseInput } from '../lib/format'

/* ---------- Number field with unit + "?" help ---------- */

interface NumberFieldProps {
  label: string
  value: number
  onChange: (v: number) => void
  unit?: string
  help?: ReactNode
  aside?: ReactNode
  hint?: ReactNode
  decimals?: number
  compact?: boolean
  min?: number
  max?: number
  testId?: string
}

export function NumberField({ label, value, onChange, unit, help, aside, hint, decimals = 0, compact, min, max, testId }: NumberFieldProps) {
  const id = useId()
  const [text, setText] = useState(() => formatInput(value, decimals))
  const [focused, setFocused] = useState(false)
  const [open, setOpen] = useState(false)

  // Sync from outside when not editing (e.g. computed defaults).
  useEffect(() => {
    if (!focused) setText(formatInput(value, decimals))
  }, [value, decimals, focused])

  return (
    <div className="field">
      <div className="field-label">
        <label htmlFor={id}>{label}</label>
        {help && (
          <button type="button" className="help-btn" aria-label={`Aide : ${label}`} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <CircleHelp size={16} />
          </button>
        )}
        {aside && <span className="aside">{aside}</span>}
      </div>
      <div className={`control${compact ? ' compact' : ''}`}>
        <input
          id={id}
          data-testid={testId}
          inputMode={decimals > 0 ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={text}
          onFocus={(e) => {
            setFocused(true)
            e.target.select()
          }}
          onBlur={() => {
            setFocused(false)
            setText(formatInput(value, decimals))
          }}
          onChange={(e) => {
            setText(e.target.value)
            let n = parseInput(e.target.value)
            if (min != null) n = Math.max(min, n)
            if (max != null) n = Math.min(max, n)
            onChange(n)
          }}
        />
        {unit && <span className="unit">{unit}</span>}
      </div>
      {hint && <span className="field-hint">{hint}</span>}
      {open && help && (
        <div className="help-pop" role="note">
          <b>{label}</b>
          <br />
          {help}
        </div>
      )}
    </div>
  )
}

export function TextField({ label, value, onChange, placeholder, testId, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; testId?: string; type?: string }) {
  const id = useId()
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="control">
        <input id={id} type={type} data-testid={testId} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  )
}

interface PasswordFieldProps {
  label: string
  value: string
  onChange: (v: string) => void
  autoComplete: 'current-password' | 'new-password'
  name?: string
  hint?: string
  error?: string
  autoFocus?: boolean
  testId?: string
}

export function PasswordField({ label, value, onChange, autoComplete, name, hint, error, autoFocus, testId }: PasswordFieldProps) {
  const id = useId()
  const [show, setShow] = useState(false)
  const note = error || hint
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className={`control${error ? ' invalid' : ''}`}>
        <input
          id={id}
          name={name}
          data-testid={testId}
          type={show ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          autoFocus={autoFocus}
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={note ? `${id}-note` : undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" className="help-btn" aria-label={`${show ? 'Masquer' : 'Afficher'} : ${label}`} onClick={() => setShow((v) => !v)}>
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </div>
      {note && <span id={`${id}-note`} className={error ? 'field-error' : 'field-hint'}>{note}</span>}
    </div>
  )
}

export function SelectField<T extends string | number>({ label, value, options, onChange, testId }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; testId?: string }) {
  const id = useId()
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="select-wrap">
        <select
          id={id}
          data-testid={testId}
          value={String(value)}
          onChange={(e) => {
            const opt = options.find((o) => String(o.value) === e.target.value)
            if (opt) onChange(opt.value)
          }}
        >
          {options.map((o) => (
            <option key={String(o.value)} value={String(o.value)}>{o.label}</option>
          ))}
        </select>
      </div>
    </div>
  )
}

/* ---------- Segmented control ---------- */

export function Segmented<T extends string>({ options, value, onChange, label, style }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; style?: React.CSSProperties }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label} style={style}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Slider ---------- */

export function Slider({ label, value, min, max, step = 1, unit, onChange }: { label: string; value: number; min: number; max: number; step?: number; unit: string; onChange: (v: number) => void }) {
  const id = useId()
  const fill = `${((Math.min(Math.max(value, min), max) - min) / (max - min)) * 100}%`
  return (
    <div className="slider">
      <div className="row-between field-label">
        <label htmlFor={id}>{label}</label>
        <span>{value} {unit}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} style={{ ['--fill' as string]: fill }} onChange={(e) => onChange(Number(e.target.value))} />
      <div className="slider-scale"><span>{min} {unit}</span><span>{max} {unit}</span></div>
    </div>
  )
}

/* ---------- Verdict pill ---------- */

export type Tone = 'ok' | 'warn' | 'bad'

export function VerdictIcon({ tone, size }: { tone: Tone; size?: number }) {
  if (tone === 'ok') return <CircleCheck size={size} aria-hidden />
  if (tone === 'warn') return <TriangleAlert size={size} aria-hidden />
  return <OctagonX size={size} aria-hidden />
}

export function Pill({ tone, children, large, testId }: { tone: Tone; children: ReactNode; large?: boolean; testId?: string }) {
  return (
    <span className={`pill pill-${tone}${large ? ' pill-lg' : ''}`} data-testid={testId}>
      <VerdictIcon tone={tone} />
      {children}
    </span>
  )
}

/* ---------- Alert ---------- */

export function Alert({ level, title, children }: { level: 'info' | 'warning' | 'danger'; title?: string; children: ReactNode }) {
  const Icon = level === 'info' ? Info : level === 'warning' ? TriangleAlert : OctagonX
  return (
    <div className={`alert alert-${level}`} role={level === 'danger' ? 'alert' : 'status'}>
      <Icon aria-hidden />
      <span>
        {title && <b>{title} · </b>}
        {children}
      </span>
    </div>
  )
}

/* ---------- Debt gauge ---------- */

/** Maps a ratio (0..0.5+) to a % of the track; 35 % sits at 70 %. */
function gaugePos(ratio: number): number {
  if (!Number.isFinite(ratio)) return 100
  return Math.max(0, Math.min(100, (ratio / 0.5) * 100))
}

export function DebtGauge({ before, after, showLegend, maxLabel = '35 %' }: { before: number; after?: number; showLegend?: boolean; maxLabel?: string }) {
  const overBefore = before > 0.35
  return (
    <div className="gauge">
      <div className="gauge-track" role="img" aria-label={`Taux d'endettement ${Math.round(before * 1000) / 10} %${after != null ? `, après achat ${Math.round(after * 1000) / 10} %` : ''}, seuil 35 %`}>
        {after != null && <div className={`gauge-fill ${after > 0.35 ? 'over' : 'after'}`} style={{ width: `${gaugePos(after)}%` }} />}
        <div className={`gauge-fill${overBefore ? ' over' : ''}`} style={{ width: `${gaugePos(before)}%` }} />
        <div className="gauge-mark" />
      </div>
      <div className="gauge-scale">
        <span style={{ left: 0 }}>0 %</span>
        <span className="max">{maxLabel}</span>
        <span style={{ right: 0 }}>50 %+</span>
      </div>
      {showLegend && (
        <div className="gauge-legend">
          <span><i style={{ background: 'var(--green-300)' }} />Avant</span>
          <span><i style={{ background: 'var(--amber-300)' }} />Ajout de ce bien</span>
        </div>
      )}
    </div>
  )
}

/* ---------- Result tile ---------- */

export function Tile({ label, value, refText, refOk, testId }: { label: string; value: string; refText?: string; refOk?: boolean; testId?: string }) {
  return (
    <div className="tile" data-testid={testId}>
      <span className="tile-label">{label}</span>
      <span className="tile-value num">{value}</span>
      {refText && (
        <span className="tile-ref">
          {refOk === undefined ? null : refOk ? <CircleCheck className="ref-ok" aria-hidden /> : <TriangleAlert className="ref-warn" aria-hidden />}
          {refText}
        </span>
      )}
    </div>
  )
}

/* ---------- Confirm dialog ---------- */

export function ConfirmDialog({ open, title, children, confirmLabel, onConfirm, onCancel }: { open: boolean; title: string; children: ReactNode; confirmLabel: string; onConfirm: () => void; onCancel: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className="confirm" onCancel={(e) => { e.preventDefault(); onCancel() }}>
      <h2>{title}</h2>
      <div className="small">{children}</div>
      <div className="actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Annuler</button>
        <button type="button" className="btn btn-primary" onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>
  )
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null
  return <div className="toast" role="status">{message}</div>
}

export function useToast(): [string | null, (m: string) => void] {
  const [msg, setMsg] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const show = (m: string) => {
    setMsg(m)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(null), 2200)
  }
  return [msg, show]
}

export function useIsDesktop(): boolean {
  const q = '(min-width: 1024px)'
  const [d, setD] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const h = () => setD(m.matches)
    m.addEventListener('change', h)
    return () => m.removeEventListener('change', h)
  }, [])
  return d
}
