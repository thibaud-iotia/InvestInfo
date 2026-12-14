import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Copy, Ellipsis, Trash2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { CAP_VERDICT, CashflowPill, CF_VERDICT } from '../components/domain'
import { Alert, ConfirmDialog, NumberField, Pill, Segmented, SelectField, Slider, TextField, Tile, Toast, useIsDesktop, useToast } from '../components/ui'
import { WaterfallChart } from '../components/Waterfall'
import { capacityVerdict, computeCapacity } from '../lib/capacity'
import { TMI_OPTIONS } from '../lib/defaults'
import { eur, pct, pctValue } from '../lib/format'
import { notaryRate, REGIME_LABEL, REGIMES_BY_TYPE, type SimulationResult } from '../lib/simulate'
import type { Dpe, Property, Regime, RentalType } from '../lib/types'
import { useSimulation } from '../store/hooks'
import { useStore } from '../store/store'

const KINDS = ['Studio', 'T1', 'T2', 'T3', 'T4', 'T5+', 'Maison']
const DPES: Dpe[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G']
const RENTAL_LABEL: Record<RentalType, string> = { nu: 'Nu', meuble: 'Meublé', deux: 'Les deux' }

type SectionKey = 'bien' | 'achat' | 'location' | 'financement' | 'fiscalite'

function Section({ k, n, title, summary, open, done, onToggle, children, right }: { k: SectionKey; n: number; title: string; summary: string; open: boolean; done: boolean; onToggle: (k: SectionKey) => void; children: ReactNode; right?: ReactNode }) {
  return (
    <section className={`acc${open ? ' open' : ''}`} data-testid={`section-${k}`}>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <button type="button" className="acc-head" aria-expanded={open} onClick={() => onToggle(k)}>
          <span className={`acc-num${done && !open ? ' done' : ''}`}>{done && !open ? <Check size={14} /> : n}</span>
          <span className="acc-title">{title}</span>
          <span className="acc-summary sim-mobile-only">{open ? '' : summary}</span>
          {open ? <ChevronUp size={18} className="chev" /> : <ChevronDown size={18} className="chev" style={{ color: 'var(--text-muted)' }} />}
        </button>
        {right && <div className="acc-right" style={{ paddingRight: 18 }}>{right}</div>}
      </div>
      <div className="acc-body" hidden={!open}>{children}</div>
    </section>
  )
}

function More({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="more-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}{label}
      </button>
      {open && children}
    </>
  )
}

export function NewProperty() {
  const { startDraft } = useStore()
  const [id] = useState(() => startDraft().id)
  return <Navigate to={`/biens/${id}`} replace />
}

export function Simulator() {
  const { id } = useParams()
  const { data, draft, startDraft } = useStore()
  const exists = data.properties.some((p) => p.id === id) || draft?.id === id

  useEffect(() => {
    if (id && exists && draft?.id !== id) startDraft(id)
  }, [id, exists, draft?.id, startDraft])

  if (!exists) return <Navigate to="/biens" replace />
  if (!draft || draft.id !== id) return null
  return <SimulatorForm p={draft} />
}

function SimulatorForm({ p }: { p: Property }) {
  const { data, updateDraft, saveDraftToList, duplicateProperty, deleteProperty } = useStore()
  const { settings, profile } = data
  const sim = useSimulation(p)!
  const navigate = useNavigate()
  const desktop = useIsDesktop()
  const [open, setOpen] = useState<SectionKey>('bien')
  const [menu, setMenu] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [toast, showToast] = useToast()
  const saved = data.properties.find((x) => x.id === p.id)
  const dirty = !saved || JSON.stringify({ ...saved, updatedAt: 0 }) !== JSON.stringify({ ...p, updatedAt: 0 })
  const set = (patch: Partial<Property>) => updateDraft(patch)
  const r = sim.selected
  const isOpen = (k: SectionKey) => desktop || open === k
  const toggle = (k: SectionKey) => setOpen((o) => (o === k ? o : k))

  const showFurnished = p.rentalType !== 'nu'
  const showNu = p.rentalType !== 'meuble'
  const nuResult = sim.regimes.find((x) => !x.furnished)
  const totalCost = r.totalCost

  const save = () => {
    saveDraftToList()
    showToast('Bien enregistré')
  }
  const duplicate = () => {
    if (dirty) saveDraftToList()
    const c = duplicateProperty(p.id)
    if (c) navigate(`/biens/${c.id}`)
    showToast('Bien dupliqué')
  }

  const form = (
    <div className="sim-layout">
      <Section k="bien" n={1} title="Bien" open={isOpen('bien')} done={!!p.name} onToggle={toggle} summary={[p.kind, p.surface ? `${p.surface} m²` : '', `DPE ${p.dpe}`].filter(Boolean).join(' · ')}>
        <div className="grid-desk-bien" style={{ display: desktop ? undefined : 'flex', flexDirection: 'column', gap: 10 }}>
          <TextField label="Nom du bien" value={p.name} onChange={(name) => set({ name })} placeholder="Studio Lyon 7e" testId="prop-name" />
          <TextField label="Ville" value={p.city} onChange={(city) => set({ city })} testId="prop-city" />
          <div className={desktop ? 'contents' : 'grid-2'}>
            <NumberField label="Surface" value={p.surface} onChange={(surface) => set({ surface })} unit="m²" testId="prop-surface" />
            <SelectField label="Type" value={p.kind} onChange={(kind) => set({ kind })} options={KINDS.map((k) => ({ value: k, label: k }))} />
          </div>
          <SelectField<Dpe> label="DPE" value={p.dpe} onChange={(dpe) => set({ dpe })} options={DPES.map((d) => ({ value: d, label: d }))} testId="prop-dpe" />
        </div>
        <TextField label="Lien de l'annonce" type="url" value={p.url} onChange={(url) => set({ url })} placeholder="https://" />
        {(p.dpe === 'F' || p.dpe === 'G') && (
          <Alert level="danger" title="Bloquant">Location interdite en G depuis 2025, en F dès 2028, loyers gelés.</Alert>
        )}
      </Section>

      <Section k="achat" n={2} title="Achat" open={isOpen('achat')} done={p.price > 0} onToggle={toggle} summary={p.price ? eur(p.price) : ''}>
        <div className="grid-desk-4" style={{ display: desktop ? undefined : 'flex', flexDirection: 'column', gap: 10 }}>
          <NumberField label="Prix net vendeur" value={p.price} onChange={(price) => set({ price })} unit="€" testId="prop-price" help="Prix payé au vendeur, hors frais d'agence et de notaire." />
          <NumberField
            label="Frais de notaire"
            value={sim.notary}
            onChange={(v) => set({ notaryOverride: v })}
            unit="€"
            testId="prop-notary"
            aside={desktop ? undefined : `${p.isNew ? 'Neuf' : 'Ancien'} · ${pctValue(notaryRate(p, settings))}`}
            help="Environ 8 % dans l'ancien, 2,5 % dans le neuf. Ils s'ajoutent au prix et ne sont pas financés par toutes les banques."
            hint={p.notaryOverride != null ? <button type="button" className="link-btn" onClick={() => set({ notaryOverride: null })}>Revenir au calcul automatique</button> : desktop ? `${pctValue(notaryRate(p, settings))} · ${p.isNew ? 'neuf' : 'ancien'}` : undefined}
          />
          <NumberField label="Travaux" value={p.works} onChange={(works) => set({ works })} unit="€" testId="prop-works" />
          <NumberField label="Frais d'agence" value={p.agencyFees} onChange={(agencyFees) => set({ agencyFees })} unit="€" />
        </div>
        <More label={showFurnished ? "Plus d'options (neuf, meubles, chasseur)" : "Plus d'options (neuf, chasseur)"}>
          <div className="field">
            <span className="field-label">Type de bien</span>
            <Segmented label="Ancien ou neuf" value={p.isNew ? 'neuf' : 'ancien'} onChange={(v) => set({ isNew: v === 'neuf', notaryOverride: null })} options={[{ value: 'ancien', label: 'Ancien' }, { value: 'neuf', label: 'Neuf' }]} />
          </div>
          {showFurnished && <NumberField label="Meubles" value={p.furniture} onChange={(furniture) => set({ furniture })} unit="€" hint="Pris en compte pour la location meublée." />}
        </More>
        <div className="inset-row">
          <span>Coût de revient total</span>
          <b className="num" data-testid="total-cost">{eur(totalCost)}</b>
        </div>
      </Section>

      <Section
        k="location"
        n={3}
        title="Location"
        open={isOpen('location')}
        done={p.rent > 0 || p.rentFurnished > 0}
        onToggle={toggle}
        summary={`${RENTAL_LABEL[p.rentalType]} · ${eur(p.rentalType === 'meuble' ? p.rentFurnished : p.rent)}`}
        right={desktop ? <Segmented<RentalType> label="Type de location" style={{ width: 300 }} value={p.rentalType} onChange={(rentalType) => set({ rentalType, regime: null })} options={[{ value: 'nu', label: 'Nu' }, { value: 'meuble', label: 'Meublé' }, { value: 'deux', label: 'Les deux' }]} /> : undefined}
      >
        {!desktop && (
          <div className="field">
            <span className="field-label">Type de location</span>
            <Segmented<RentalType> label="Type de location" value={p.rentalType} onChange={(rentalType) => set({ rentalType, regime: null })} options={[{ value: 'nu', label: 'Nu' }, { value: 'meuble', label: 'Meublé' }, { value: 'deux', label: 'Les deux' }]} />
            {p.rentalType === 'deux' && <span className="field-hint">Compare les 4 régimes fiscaux côte à côte.</span>}
          </div>
        )}
        <div className="grid-desk-4" style={{ display: desktop ? undefined : 'flex', flexDirection: 'column', gap: 10 }}>
          {showNu && <NumberField label={p.rentalType === 'deux' ? 'Loyer nu HC' : 'Loyer hors charges'} value={p.rent} onChange={(rent) => set({ rent })} unit="€" testId="prop-rent" />}
          {showFurnished && <NumberField label={p.rentalType === 'deux' ? 'Loyer meublé HC' : 'Loyer hors charges'} value={p.rentFurnished} onChange={(rentFurnished) => set({ rentFurnished })} unit="€" testId="prop-rent-furnished" />}
          <NumberField label="Charges récupérables" value={p.recoverableCharges} onChange={(recoverableCharges) => set({ recoverableCharges })} unit="€" help="Charges payées par le locataire en plus du loyer. Elles n'entrent pas dans la rentabilité." />
          <NumberField label="Vacance" value={p.vacancyMonths} decimals={1} onChange={(vacancyMonths) => set({ vacancyMonths })} unit="mois/an" />
        </div>
        <More label="Plus d'options">
          <div className="grid-desk-4" style={{ display: desktop ? undefined : 'grid', gridTemplateColumns: desktop ? undefined : '1fr 1fr', gap: 10 }}>
            <NumberField label="Taxe foncière" value={p.propertyTax} onChange={(propertyTax) => set({ propertyTax })} unit="€/an" />
            <NumberField label="Copro non récup." value={p.coproNonRecoverable} onChange={(coproNonRecoverable) => set({ coproNonRecoverable })} unit="€/an" />
            <NumberField label="Assurance PNO" value={p.pno} onChange={(pno) => set({ pno })} unit="€/an" />
            <NumberField label="GLI" value={p.gliPct} decimals={1} onChange={(gliPct) => set({ gliPct })} unit="% loyers" help="Garantie loyers impayés." />
            <NumberField label="Gestion locative" value={p.managementPct} decimals={1} onChange={(managementPct) => set({ managementPct })} unit="% loyers" />
            <NumberField label="Entretien" value={p.maintenancePct} decimals={1} onChange={(maintenancePct) => set({ maintenancePct })} unit="% loyers" />
            {showFurnished && <NumberField label="CFE (meublé)" value={p.cfe} onChange={(cfe) => set({ cfe })} unit="€/an" />}
            {showFurnished && <NumberField label="Comptable (meublé)" value={p.accountant} onChange={(accountant) => set({ accountant })} unit="€/an" />}
          </div>
          {(p.gliPct === 0 || p.managementPct === 0) && (
            <button type="button" className="link-btn" onClick={() => set({ gliPct: settings.gliPct, managementPct: settings.managementPct })}>
              Appliquer mes valeurs par défaut (gestion {pctValue(settings.managementPct)}, GLI {pctValue(settings.gliPct)})
            </button>
          )}
        </More>
      </Section>

      <Section k="financement" n={4} title="Financement" open={isOpen('financement')} done={p.price > 0} onToggle={toggle} summary={`${pctValue(p.loanRate)} · ${p.loanYears} ans`}>
        <div className="grid-desk-3" style={{ display: desktop ? undefined : 'flex', flexDirection: 'column', gap: 10 }}>
          <NumberField label="Apport" value={p.downPayment} onChange={(downPayment) => set({ downPayment })} unit="€" testId="prop-down" />
          <NumberField label="Taux nominal" value={p.loanRate} decimals={2} onChange={(loanRate) => set({ loanRate })} unit="%" testId="prop-rate" />
          <Slider label="Durée" value={p.loanYears} min={10} max={25} unit="ans" onChange={(loanYears) => set({ loanYears })} />
        </div>
        <More label="Plus d'options">
          <NumberField label="Assurance emprunteur" value={p.insuranceRate} decimals={2} onChange={(insuranceRate) => set({ insuranceRate })} unit="% / an" />
          <NumberField label="Durée (saisie libre)" value={p.loanYears} onChange={(loanYears) => set({ loanYears: Math.round(loanYears) })} unit="ans" min={1} max={35} />
        </More>
        <Alert level="info">Montant emprunté calculé : <b className="num">{eur(r.loanAmount)}</b>.</Alert>
        <div className="grid-2">
          <div className="inset-row" style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '10px 14px', gap: 2 }}>
            <span className="xs muted">Mensualité totale</span>
            <b className="num" style={{ fontSize: 18 }} data-testid="monthly-credit">{eur(r.monthlyCredit)}</b>
          </div>
          <div className="inset-row" style={{ flexDirection: 'column', alignItems: 'flex-start', padding: '10px 14px', gap: 2 }}>
            <span className="xs muted">Coût du crédit</span>
            <b className="num" style={{ fontSize: 18 }}>{eur(r.creditCost)}</b>
          </div>
        </div>
        {p.loanYears > 25 && <Alert level="warning" title="Attention">Durée supérieure à 25 ans : refus probable.</Alert>}
      </Section>

      <Section k="fiscalite" n={5} title="Fiscalité" open={isOpen('fiscalite')} done={false} onToggle={toggle} summary={REGIME_LABEL[r.regime]}>
        <div className="field">
          <span className="field-label">TMI {p.tmiOverride == null ? '(reprise du profil)' : '(modifiée pour ce bien)'}</span>
          <Segmented label="TMI" value={String(sim.tmi)} onChange={(v) => set({ tmiOverride: Number(v) === profile.tmi ? null : Number(v) })} options={TMI_OPTIONS.map((t) => ({ value: String(t), label: `${t} %` }))} />
        </div>
        <div className="regime-choice" role="radiogroup" aria-label="Régime fiscal">
          {REGIMES_BY_TYPE[p.rentalType].map((reg: Regime) => {
            const rr = sim.regimes.find((x) => x.regime === reg)!
            const checked = r.regime === reg
            return (
              <button key={reg} type="button" role="radio" aria-checked={checked} className="regime-opt" disabled={!rr.eligible} onClick={() => set({ regime: reg === sim.best.regime ? null : reg })}>
                <span className="radio" aria-hidden />
                <span className="grow">
                  <span className="name">{REGIME_LABEL[reg]}{sim.best.regime === reg && ' · le plus favorable'}</span>
                  <span className="xs muted">{rr.eligible ? `Impôt ${eur(rr.annualTax)}/an · cash-flow ${eur(rr.monthlyCashflow, { sign: true })}/mois` : rr.ineligibleReason}</span>
                </span>
              </button>
            )
          })}
        </div>
        {sim.autoSelected && <span className="field-hint">Régime présélectionné automatiquement : le plus favorable.</span>}
        {nuResult && p.works > 0 && <span className="field-hint">Réel foncier : les travaux sont aussi déductibles l'année où ils sont payés (déficit foncier), non inclus dans ce calcul annuel.</span>}
      </Section>
    </div>
  )

  return (
    <div className="sim-wrap">
      <div className="page sim-page" data-testid="simulator">
        {/* Mobile top bar */}
        <div className="topbar sim-mobile-only">
          <button type="button" className="back" onClick={() => navigate('/biens')}><ChevronLeft size={22} />Biens</button>
          <span className="title">{p.name || 'Nouveau bien'}</span>
          <span className="actions">
            <span className="menu-wrap">
              <button type="button" className="icon-action" style={{ color: 'var(--text-heading)' }} aria-label="Plus d'actions" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu((m) => !m)}><Ellipsis size={22} /></button>
              {menu && (
                <div className="menu" role="menu">
                  <button role="menuitem" type="button" onClick={() => { setMenu(false); duplicate() }}><Copy size={16} />Dupliquer</button>
                  <button role="menuitem" type="button" className="danger" onClick={() => { setMenu(false); setConfirmDelete(true) }}><Trash2 size={16} />Supprimer</button>
                </div>
              )}
            </span>
            <button type="button" className="text-action" onClick={save} data-testid="save-btn">Enregistrer</button>
          </span>
        </div>
        {/* Desktop header */}
        <div className="sim-desktop-head">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
            <span className="small muted"><Link to="/biens" style={{ color: 'inherit', fontWeight: 400 }}>Biens</Link> /</span>
            <h1 style={{ fontSize: 28, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.name || 'Nouveau bien'}</h1>
          </div>
          <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
            <button type="button" className="btn btn-ghost" onClick={duplicate}><Copy size={16} />Dupliquer</button>
            <button type="button" className="btn btn-ghost btn-danger-text" onClick={() => setConfirmDelete(true)}><Trash2 size={16} />Supprimer</button>
            <button type="button" className="btn btn-primary" onClick={save} data-testid="save-btn-desktop">Enregistrer</button>
          </div>
        </div>
        {dirty && saved && <span className="xs muted">Modifications non enregistrées</span>}
        {form}
      </div>

      <LivePanel p={p} sim={sim} onDetail={() => navigate(`/biens/${p.id}/resultats`)} />

      {/* Mobile persistent results sheet */}
      <div className="sheet" data-testid="result-sheet">
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span className="lbl">Cash-flow mensuel après impôts</span>
          <span className="sheet-cf num" data-testid="sheet-cashflow">{eur(r.monthlyCashflow, { sign: true })}</span>
          <span className="sub">Net-net <b className="num">{pct(r.netNetYield)}</b></span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <CashflowPill verdict={r.verdict} testId="sheet-verdict" />
          <Link to={`/biens/${p.id}/resultats`} className="btn btn-primary" style={{ height: 44 }}>Voir le détail</Link>
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Supprimer ce bien ?"
        confirmLabel="Supprimer"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={() => {
          deleteProperty(p.id)
          navigate('/biens')
        }}
      >
        « {p.name || 'Nouveau bien'} » sera supprimé.
      </ConfirmDialog>
      <Toast message={toast} />
    </div>
  )
}

function LivePanel({ p, sim, onDetail }: { p: Property; sim: SimulationResult; onDetail: () => void }) {
  const { data } = useStore()
  const r = sim.selected
  const before = computeCapacity(data.profile, data.settings)
  const after = computeCapacity(data.profile, data.settings, { loan: r.monthlyCredit, rent: r.furnished ? p.rentFurnished : p.rent })
  const cv = capacityVerdict(after.debtRatio, before.living + r.monthlyCashflow, before.minLiving)
  const v = CF_VERDICT[r.verdict]

  return (
    <aside className="live-panel" aria-label="Résultats en direct" data-testid="live-panel">
      <div className="row-between">
        <span className="eyebrow">Résultats en direct</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}><span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--green-300)' }} />À jour</span>
      </div>
      <div className={`hero-cf v-${r.verdict}`} style={{ padding: 18 }}>
        <span style={{ fontSize: 13 }}>Cash-flow mensuel après impôts</span>
        <span className="big num" style={{ fontSize: 54 }} data-testid="live-cashflow">{eur(r.monthlyCashflow, { sign: true })}</span>
        <span style={{ alignSelf: 'flex-start' }}>
          <Pill tone={v.tone} large>{v.label}{r.monthlyCashflow < 0 ? ` · ${eur(-r.monthlyCashflow)}/mois` : ''}</Pill>
        </span>
      </div>
      <div className="grid-2">
        <Tile label="Net-net" value={pct(r.netNetYield)} refText="viser ≥ 4 %" />
        <Tile label="Mensualité" value={eur(r.monthlyCredit)} refText="assurance incluse" />
      </div>
      <div style={{ border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 14 }}>
        <WaterfallChart b={r.breakdown} compact />
      </div>
      {data.profile.completed && (
        <div className="row-between" style={{ fontSize: 14 }}>
          <span>Endettement <b className="num" style={{ color: 'var(--text-heading)' }}>{pct(before.debtRatio).replace(/\s%$/, '')} → {pct(after.debtRatio)}</b></span>
          <Pill tone={CAP_VERDICT[cv].tone}>{CAP_VERDICT[cv].label}</Pill>
        </div>
      )}
      {sim.warnings.map((w) => <Alert key={w.text} level={w.level}>{w.text}</Alert>)}
      <div style={{ flex: 1 }} />
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={onDetail}>Voir le détail</button>
    </aside>
  )
}
