import { ChevronDown, ChevronUp, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { DebtGauge } from '../components/ui'
import { eur, pct } from '../lib/format'
import { useCapacity } from '../store/hooks'
import { useStore } from '../store/store'
import { STEPS, useProfilePatch } from './ProfileSteps'

export function ProfileWizard() {
  const [profile, update] = useProfilePatch()
  const [step, setStep] = useState(0)
  const navigate = useNavigate()
  const S = STEPS[step]
  const last = step === STEPS.length - 1

  return (
    <div className="page page-narrow wizard-page" data-testid="wizard">
      <div className="row-between" style={{ minHeight: 44 }}>
        <button type="button" className="icon-action" aria-label="Fermer l'assistant" onClick={() => navigate(-1)} style={{ color: 'var(--text-heading)' }}>
          <X size={22} />
        </button>
        <span style={{ font: '600 12px var(--font-mono)', color: 'var(--text-muted)', letterSpacing: '.04em' }} data-testid="wizard-step">
          ÉTAPE {step + 1} SUR {STEPS.length}
        </span>
        <span style={{ width: 44 }} />
      </div>
      <div className="steps" aria-hidden>
        {STEPS.map((s, i) => <span key={s.key} className={i <= step ? 'on' : ''} />)}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <h1 style={{ font: '700 26px/1.15 var(--font-display)' }}>{S.title}</h1>
        <span className="muted" style={{ fontSize: 14 }}>{S.sub}</span>
      </div>
      <S.C profile={profile} update={update} />
      <div className="wizard-foot">
        <button type="button" className="btn btn-secondary btn-lg btn-block" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Précédent</button>
        <button
          type="button"
          className="btn btn-primary btn-lg btn-block"
          onClick={() => {
            if (last) {
              update({ completed: true })
              navigate('/')
            } else {
              setStep((s) => s + 1)
              window.scrollTo(0, 0)
            }
          }}
        >
          {last ? 'Terminer' : 'Suivant'}
        </button>
      </div>
    </div>
  )
}

export function ProfileView() {
  const { data } = useStore()
  const [profile, update] = useProfilePatch()
  const cap = useCapacity()
  const [open, setOpen] = useState<string | null>(null)

  if (!data.profile.completed) {
    return (
      <div className="page page-narrow">
        <h1 className="page-title">Mon profil</h1>
        <div className="card">
          <p style={{ margin: 0 }}>Renseignez votre profil en 4 étapes courtes pour connaître votre capacité d'emprunt.</p>
          <Link to="/profil/assistant" className="btn btn-primary btn-lg btn-block">Renseigner mon profil</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page" data-testid="profile">
      <h1 className="page-title">Mon profil</h1>
      <div className="profile-grid">
      <section className="card" aria-label="Résumé">
        <div className="row-between" style={{ alignItems: 'baseline' }}>
          <span style={{ fontSize: 14 }}>Taux d'endettement</span>
          <span className="num" style={{ font: '700 18px var(--font-display)', color: 'var(--text-heading)' }}>{pct(cap.debtRatio)}</span>
        </div>
        <DebtGauge before={cap.debtRatio} />
        <div className="kv"><span>Reste à vivre</span><b className="num">{eur(cap.living)}/mois</b></div>
        <div className="kv"><span>Capacité d'emprunt max</span><b className="num">{eur(cap.maxCapital)}</b></div>
      </section>
      <div className="profile-steps">
      {STEPS.map((S, i) => {
        const isOpen = open === S.key
        return (
          <section key={S.key} className={`acc${isOpen ? ' open' : ''}`}>
            <button type="button" className="acc-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : S.key)}>
              <span className="acc-num">{i + 1}</span>
              <span className="acc-title" style={{ flex: 1 }}>{S.title.replace(/^Vos |^Votre /, '').replace(/^./, (c) => c.toUpperCase())}</span>
              {isOpen ? <ChevronUp size={18} className="chev" /> : <ChevronDown size={18} className="chev" />}
            </button>
            {isOpen && <div className="acc-body"><S.C profile={profile} update={update} /></div>}
          </section>
        )
      })}
      <Link to="/profil/assistant" className="btn btn-ghost">Relancer l'assistant</Link>
      </div>
      </div>
    </div>
  )
}
