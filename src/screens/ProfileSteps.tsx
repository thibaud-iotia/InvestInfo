import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Alert, NumberField, Segmented, SelectField, TextField } from '../components/ui'
import { fiscalParts } from '../lib/capacity'
import { INCOME_TYPES, INCOME_WEIGHT, TMI_OPTIONS, uid } from '../lib/defaults'
import { eur } from '../lib/format'
import type { ExistingProperty, Housing, Income, IncomeType, Loan, Profile } from '../lib/types'
import { useStore } from '../store/store'

type Patch = (p: Partial<Profile>) => void

/* ---------- Step 1: Foyer ---------- */
export function StepFoyer({ profile, update }: { profile: Profile; update: Patch }) {
  const computed = fiscalParts(profile.situation, profile.children)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="field">
        <span className="field-label">Situation</span>
        <Segmented label="Situation" value={profile.situation} onChange={(v) => update({ situation: v })} options={[{ value: 'seul', label: 'Seul' }, { value: 'couple', label: 'Couple' }]} />
      </div>
      <NumberField label="Nombre d'enfants" value={profile.children} onChange={(v) => update({ children: Math.round(v) })} min={0} max={12} />
      <NumberField
        label="Parts fiscales"
        value={profile.partsOverride ?? computed}
        decimals={1}
        onChange={(v) => update({ partsOverride: v === computed ? null : v })}
        hint={profile.partsOverride != null ? `Calculé : ${computed.toString().replace('.', ',')} · modifié` : 'Calculé à partir de votre foyer · modifiable'}
        help="1 part par adulte, 0,5 part pour chacun des deux premiers enfants, 1 part à partir du troisième."
      />
      <div className="field">
        <span className="field-label">Tranche marginale d'imposition (TMI)</span>
        <Segmented label="TMI" value={String(profile.tmi)} onChange={(v) => update({ tmi: Number(v) })} options={TMI_OPTIONS.map((t) => ({ value: String(t), label: `${t} %` }))} />
        <span className="field-hint">Indiquée sur votre avis d'imposition. Sert au calcul de l'impôt sur les loyers.</span>
      </div>
    </div>
  )
}

/* ---------- Generic editable list ---------- */
function EditableList<T extends { id: string }>({
  items, onChange, render, summary, amount, empty, addLabel, title,
}: {
  items: T[]
  onChange: (items: T[]) => void
  render: (item: T, set: (patch: Partial<T>) => void) => React.ReactNode
  summary: (item: T) => { title: string; sub: string }
  amount: (item: T) => string
  empty: () => T
  addLabel: string
  title: (index: number) => string
}) {
  const [editing, setEditing] = useState<string | null>(null)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {items.map((it, i) =>
        editing === it.id ? (
          <div className="edit-card" key={it.id}>
            <div className="row-between">
              <span style={{ font: '700 16px var(--font-display)', color: 'var(--text-heading)' }}>{title(i)}</span>
              <button type="button" className="link-btn" onClick={() => { onChange(items.filter((x) => x.id !== it.id)); setEditing(null) }}>
                <Trash2 size={16} aria-hidden />Supprimer
              </button>
            </div>
            {render(it, (patch) => onChange(items.map((x) => (x.id === it.id ? { ...x, ...patch } : x))))}
            <button type="button" className="btn btn-secondary" onClick={() => setEditing(null)}>Valider</button>
          </div>
        ) : (
          <div className="line-item" key={it.id}>
            <div className="grow">
              <div className="t">{summary(it).title}</div>
              <div className="s">{summary(it).sub}</div>
            </div>
            <span className="amt num">{amount(it)}</span>
            <button type="button" className="icon-action" aria-label={`Modifier ${summary(it).title}`} onClick={() => setEditing(it.id)}><Pencil size={18} /></button>
          </div>
        ),
      )}
      <button
        type="button"
        className="btn btn-outline btn-lg btn-block"
        onClick={() => {
          const n = empty()
          onChange([...items, n])
          setEditing(n.id)
        }}
      >
        <Plus size={18} aria-hidden />{addLabel}
      </button>
    </div>
  )
}

/* ---------- Step 2: Revenus ---------- */
export function StepRevenus({ profile, update }: { profile: Profile; update: Patch }) {
  const total = profile.incomes.reduce((s, i) => s + (i.monthly || 0), 0)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <EditableList<Income>
        items={profile.incomes}
        onChange={(incomes) => update({ incomes })}
        title={(i) => `Revenu ${i + 1}`}
        addLabel="Ajouter un revenu"
        empty={() => ({ id: uid(), label: `Revenu ${profile.incomes.length + 1}`, monthly: 0, type: 'CDI' })}
        summary={(i) => ({ title: i.label || 'Revenu', sub: i.type })}
        amount={(i) => eur(i.monthly)}
        render={(i, set) => (
          <>
            <div className="grid-2">
              <TextField label="Libellé" value={i.label} onChange={(label) => set({ label })} testId="income-label" />
              <NumberField label="Net mensuel" value={i.monthly} onChange={(monthly) => set({ monthly })} unit="€" testId="income-amount" help="Salaire net avant impôt, sur 12 mois (primes régulières comprises)." />
            </div>
            <SelectField<IncomeType> label="Type de revenu" value={i.type} onChange={(type) => set({ type })} options={INCOME_TYPES.map((t) => ({ value: t as IncomeType, label: t }))} />
            {INCOME_WEIGHT[i.type] < 1 && (
              <Alert level="warning">Les banques retiennent moins les revenus {i.type} dans leur calcul ({Math.round(INCOME_WEIGHT[i.type] * 100)} % ici).</Alert>
            )}
          </>
        )}
      />
      <div className="row-between" style={{ alignItems: 'baseline', padding: '0 4px' }}>
        <span style={{ fontSize: 14 }}>Total net mensuel</span>
        <span className="num" style={{ font: '700 20px var(--font-display)', color: 'var(--text-heading)' }} data-testid="income-total">{eur(total)}</span>
      </div>
    </div>
  )
}

/* ---------- Step 3: Charges et crédits ---------- */
export function StepCharges({ profile, update }: { profile: Profile; update: Patch }) {
  const housingLabel: Record<Housing, string> = { locataire: 'Loyer mensuel', proprietaire: 'Mensualité de crédit', heberge: '' }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="field">
        <span className="field-label">Logement actuel</span>
        <Segmented<Housing> label="Logement actuel" value={profile.housing} onChange={(housing) => update({ housing })} options={[{ value: 'locataire', label: 'Locataire' }, { value: 'proprietaire', label: 'Propriétaire' }, { value: 'heberge', label: 'Hébergé' }]} />
      </div>
      {profile.housing !== 'heberge' && (
        <NumberField label={housingLabel[profile.housing]} value={profile.housingCost} onChange={(housingCost) => update({ housingCost })} unit="€" />
      )}
      <span className="section-title" style={{ fontSize: 16 }}>Crédits en cours</span>
      <EditableList<Loan>
        items={profile.loans}
        onChange={(loans) => update({ loans })}
        title={(i) => `Crédit ${i + 1}`}
        addLabel="Ajouter un crédit"
        empty={() => ({ id: uid(), label: 'Crédit', monthly: 0, endDate: `${new Date().getFullYear() + 3}-12` })}
        summary={(l) => ({ title: l.label || 'Crédit', sub: `fin ${l.endDate ? l.endDate.split('-').reverse().join('/') : '—'}` })}
        amount={(l) => `${eur(l.monthly)}/mois`}
        render={(l, set) => (
          <>
            <TextField label="Libellé" value={l.label} onChange={(label) => set({ label })} />
            <div className="grid-2">
              <NumberField label="Mensualité" value={l.monthly} onChange={(monthly) => set({ monthly })} unit="€" />
              <TextField label="Date de fin" type="month" value={l.endDate} onChange={(endDate) => set({ endDate })} />
            </div>
          </>
        )}
      />
      <NumberField label="Pensions versées" value={profile.pensions} onChange={(pensions) => update({ pensions })} unit="€/mois" />
    </div>
  )
}

/* ---------- Step 4: Biens existants et épargne ---------- */
export function StepPatrimoine({ profile, update }: { profile: Profile; update: Patch }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <span className="section-title" style={{ fontSize: 16 }}>Biens locatifs déjà détenus</span>
      <EditableList<ExistingProperty>
        items={profile.properties}
        onChange={(properties) => update({ properties })}
        title={(i) => `Bien ${i + 1}`}
        addLabel="Ajouter un bien"
        empty={() => ({ id: uid(), name: 'Bien locatif', rent: 0, loan: 0, charges: 0 })}
        summary={(b) => ({ title: b.name || 'Bien', sub: `mensualité ${eur(b.loan)} · charges ${eur(b.charges)}` })}
        amount={(b) => `${eur(b.rent)}/mois`}
        render={(b, set) => (
          <>
            <TextField label="Nom" value={b.name} onChange={(name) => set({ name })} />
            <div className="grid-2">
              <NumberField label="Loyer mensuel" value={b.rent} onChange={(rent) => set({ rent })} unit="€" />
              <NumberField label="Mensualité" value={b.loan} onChange={(loan) => set({ loan })} unit="€" />
            </div>
            <NumberField label="Charges mensuelles" value={b.charges} onChange={(charges) => set({ charges })} unit="€" />
          </>
        )}
      />
      <NumberField label="Épargne disponible" value={profile.savings} onChange={(savings) => update({ savings })} unit="€" testId="savings" />
      <NumberField label="Réserve de précaution" value={profile.reserveMonths} onChange={(reserveMonths) => update({ reserveMonths })} unit="mois" help="Épargne à garder de côté, en mois de dépenses (charges fixes + reste à vivre minimum). 6 mois est un bon repère." />
    </div>
  )
}

export const STEPS = [
  { key: 'foyer', title: 'Votre foyer', sub: 'Pour calculer vos parts et votre impôt.', C: StepFoyer },
  { key: 'revenus', title: 'Vos revenus nets mensuels', sub: 'Une ligne par personne et par source.', C: StepRevenus },
  { key: 'charges', title: 'Vos charges et crédits', sub: 'Ce que vous payez déjà chaque mois.', C: StepCharges },
  { key: 'patrimoine', title: 'Vos biens et votre épargne', sub: 'Biens locatifs détenus et épargne disponible.', C: StepPatrimoine },
] as const

export function useProfilePatch(): [Profile, Patch] {
  const { data, updateProfile } = useStore()
  return [data.profile, updateProfile]
}
