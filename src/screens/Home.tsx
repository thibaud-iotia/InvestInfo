import { Building2, Gift, PiggyBank, Plus, UserCheck, WifiOff } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { PropertyCompact, PropertyTile } from '../components/domain'
import { Logo } from '../components/Shell'
import { DebtGauge, useIsDesktop } from '../components/ui'
import { eur, pct } from '../lib/format'
import { useCapacity, useSimulations } from '../store/hooks'
import { useStore } from '../store/store'

function SimulateButton({ className = 'btn btn-primary btn-pill' }: { className?: string }) {
  return (
    <Link to="/biens/nouveau" className={className} data-testid="simulate-btn">
      <Plus size={16} aria-hidden />Simuler un bien
    </Link>
  )
}

function EmptyHome() {
  const navigate = useNavigate()
  return (
    <div className="page welcome" data-testid="home-empty">
      <Logo />
      <div className="empty-illus" aria-hidden><Building2 size={72} strokeWidth={1.5} /></div>
      <div className="welcome-text">
        <h1>Bienvenue sur InvestInfo</h1>
        <p>Voyez en 2 minutes ce que vous pouvez emprunter et si un bien est rentable. Sans compte, tout reste sur votre appareil.</p>
      </div>
      <div className="welcome-actions">
        <div className="welcome-buttons">
          <button type="button" className="btn btn-primary btn-lg" onClick={() => navigate('/profil/assistant')}>Renseigner mon profil</button>
          <button type="button" className="btn btn-secondary btn-lg" onClick={() => navigate('/biens/nouveau')}>Simuler un bien directement</button>
        </div>
        <div>Vous avez déjà des données ? <Link to="/compte">Créer un compte ou se connecter</Link> · <Link to="/reglages">Importer un fichier</Link></div>
        <div className="welcome-perks">
          <span><Gift size={14} aria-hidden />Gratuit</span>
          <span><UserCheck size={14} aria-hidden />Compte facultatif</span>
          <span><WifiOff size={14} aria-hidden />Hors ligne</span>
        </div>
      </div>
    </div>
  )
}

export function Home() {
  const { data } = useStore()
  const cap = useCapacity()
  const sims = useSimulations()
  const { profile, properties } = data
  const desktop = useIsDesktop()

  if (!profile.completed && properties.length === 0) return <EmptyHome />

  const recent = [...properties].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 3)
  const reservePct = cap.savings > 0 ? Math.min(100, (cap.availableSavings / cap.savings) * 100) : 0

  return (
    <div className="page" data-testid="home">
      <div className="row-between">
        <h1 className="page-title">Accueil</h1>
        <SimulateButton />
      </div>

      <div className="home-grid">
        {profile.completed ? (
          <section className="card" aria-labelledby="cap-title" data-testid="capacity-card">
            <div className="row-between">
              <h2 id="cap-title" className="card-title">Ma capacité</h2>
              <Link to="/profil" style={{ fontSize: 13 }}>Modifier mon profil</Link>
            </div>
            <div className="row-between" style={{ alignItems: 'baseline' }}>
              <span style={{ fontSize: 14 }}>Taux d'endettement actuel</span>
              <span className="num" style={{ font: '700 18px var(--font-display)', color: 'var(--text-heading)' }} data-testid="debt-ratio">{pct(cap.debtRatio)}</span>
            </div>
            <DebtGauge before={cap.debtRatio} />
            <hr className="divider" />
            <div className="grid-2" style={{ gap: 12 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="xs muted">Capacité d'emprunt max</span>
                <span className="big-num num" data-testid="max-capital">{eur(cap.maxCapital)}</span>
                <span className="small">soit {eur(cap.maxMonthly)}/mois</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="xs muted">Reste à vivre</span>
                <span className="big-num num" data-testid="living">{eur(cap.living)}</span>
                <span className="small">par mois</span>
              </div>
            </div>
          </section>
        ) : (
          <section className="card">
            <h2 className="card-title">Ma capacité</h2>
            <p style={{ margin: 0, fontSize: 14 }}>Renseignez vos revenus et charges pour connaître votre capacité d'emprunt.</p>
            <Link to="/profil/assistant" className="btn btn-outline btn-block">Renseigner mon profil</Link>
          </section>
        )}

        <section className="card" data-testid="savings-card">
          {desktop ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div className="icon-tile"><PiggyBank size={20} aria-hidden /></div>
                <h2 className="card-title" style={{ fontSize: 20 }}>Épargne disponible</h2>
              </div>
              <span className="big-num num">{eur(cap.savings)}</span>
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="icon-tile"><PiggyBank size={22} aria-hidden /></div>
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                <span className="xs muted">Épargne disponible</span>
                <span className="num" style={{ font: '700 22px var(--font-display)', letterSpacing: '-0.02em', color: 'var(--text-heading)' }}>{eur(cap.savings)}</span>
              </div>
              <span className="small" style={{ textAlign: 'right', lineHeight: 1.35 }}>
                dont <b style={{ color: 'var(--text-heading)' }}>{eur(cap.availableSavings)}</b><br />après réserve
              </span>
            </div>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ height: 10, borderRadius: 999, background: 'var(--surface-inset)', overflow: 'hidden', display: 'flex' }}>
              <div style={{ width: `${reservePct}%`, background: 'var(--grad-accent)' }} />
            </div>
            <div className="row-between small" style={{ flexWrap: 'wrap' }}>
              <span><b style={{ color: 'var(--text-heading)' }}>{eur(cap.availableSavings)}</b> mobilisables</span>
              <span className="muted">{eur(cap.reserve)} de réserve ({profile.reserveMonths} mois)</span>
            </div>
          </div>
        </section>
      </div>

      <div className="row-between" style={{ marginTop: 4 }}>
        <h2 className="section-title">Mes biens simulés</h2>
        {properties.length > 0 && <Link to="/biens" style={{ fontSize: 13 }}>Tout voir</Link>}
      </div>
      {recent.length === 0 ? (
        <div className="card" style={{ alignItems: 'center', textAlign: 'center' }}>
          <span className="small muted">Aucun bien simulé pour l'instant.</span>
          <SimulateButton className="btn btn-outline" />
        </div>
      ) : (
        <div className="cards-3">
          {recent.map((p) => {
            const sim = sims.get(p.id)
            if (!sim) return null
            return desktop ? <PropertyTile key={p.id} p={p} sim={sim} /> : <PropertyCompact key={p.id} p={p} sim={sim} />
          })}
        </div>
      )}
      <div className="placeholder-v2 sim-desktop-only-v2"><span className="tag-v2">V2</span>Espace réservé : projection sur 20 ans, « quand pourrai-je racheter ? »</div>
    </div>
  )
}
