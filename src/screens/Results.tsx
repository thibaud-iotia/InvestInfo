import { ArrowRight, ChevronLeft, ChevronRight, Star } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { CAP_VERDICT, CashflowPill } from '../components/domain'
import { Alert, DebtGauge, Pill, Tile, Toast, useToast } from '../components/ui'
import { WaterfallChart } from '../components/Waterfall'
import { capacityVerdict, computeCapacity } from '../lib/capacity'
import { FISCAL_RULES_YEAR } from '../lib/defaults'
import { eur, pct, pctValue } from '../lib/format'
import { REGIME_LABEL, type RegimeResult } from '../lib/simulate'
import { useSimulation } from '../store/hooks'
import { useStore } from '../store/store'

function explanation(r: RegimeResult): string {
  const effort = eur(-r.monthlyCashflow)
  if (r.verdict === 'autofinance') return `Le bien se paie seul et dégage ${eur(r.monthlyCashflow)}/mois après impôts.`
  if (r.verdict === 'modere') return `Effort d'épargne de ${effort}/mois. Le bien ne se paie pas seul, mais l'effort reste modéré.`
  return `Effort d'épargne de ${effort}/mois. Vérifiez que ce montant tient dans votre budget sur toute la durée du crédit.`
}

export function Results() {
  const { id } = useParams()
  const { data, draft, saveDraftToList } = useStore()
  const navigate = useNavigate()
  const p = draft?.id === id ? draft : data.properties.find((x) => x.id === id)
  const sim = useSimulation(p)
  const [toast, showToast] = useToast()
  if (!p || !sim) return <Navigate to="/biens" replace />

  const r = sim.selected
  const showRegimes = sim.regimes.length > 1
  const cap = computeCapacity(data.profile, data.settings)
  const after = computeCapacity(data.profile, data.settings, { loan: r.monthlyCredit, rent: r.furnished ? p.rentFurnished : p.rent })
  const livingAfter = cap.living + r.monthlyCashflow
  const savingsLeft = cap.savings - p.downPayment
  const cv = capacityVerdict(after.debtRatio, livingAfter, cap.minLiving)
  const rentShown = r.furnished ? p.rentFurnished : p.rent

  return (
    <div className="page" data-testid="results">
      <div className="topbar">
        <button type="button" className="back" onClick={() => navigate(`/biens/${p.id}`)}><ChevronLeft size={22} />Simulateur</button>
        <span className="title">{p.name || 'Nouveau bien'}</span>
        <span className="actions">
          <button type="button" className="text-action" onClick={() => { saveDraftToList(); showToast('Bien enregistré') }}>Enregistrer</button>
        </span>
      </div>

      <div className="results-grid">
      <div className="results-col">
      <section className={`hero-cf v-${r.verdict}`} aria-label="Synthèse">
        <span className="eyebrow" style={{ color: 'var(--text-body)' }}>Cash-flow mensuel après impôts</span>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <span className="big num" data-testid="results-cashflow">{eur(r.monthlyCashflow, { sign: true })}</span>
          <span style={{ marginBottom: 6 }}><CashflowPill verdict={r.verdict} large testId="results-verdict" /></span>
        </div>
        <span className="expl">{explanation(r)}</span>
      </section>

      <h2 className="section-title" style={{ marginTop: 6 }}>Rendements</h2>
      <div className="tiles">
        <Tile label="Brut" value={pct(r.grossYield)} refText="repère 6 %" refOk={r.grossYield >= 0.06} testId="tile-brut" />
        <Tile label="Net de charges" value={pct(r.netYield)} refText="repère 5 %" refOk={r.netYield >= 0.05} testId="tile-net" />
        <Tile label="Net-net" value={pct(r.netNetYield)} refText="viser ≥ 4 %" refOk={r.netNetYield >= 0.04} testId="tile-netnet" />
      </div>

      <h2 className="section-title" style={{ marginTop: 6 }}>Décomposition mensuelle</h2>
      <div className="card"><WaterfallChart b={r.breakdown} /></div>

      {showRegimes && (
        <>
          <h2 className="section-title" style={{ marginTop: 6 }}>Comparaison des régimes</h2>
          <div className="regime-table" data-testid="regime-table">
            {sim.regimes.length > 2 ? (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Régime</th>
                    <th scope="col">Impôt / an</th>
                    <th scope="col">Cash-flow</th>
                    <th scope="col">Net-net</th>
                  </tr>
                </thead>
                <tbody>
                  {sim.regimes.map((x) => {
                    const best = x.regime === sim.best.regime
                    return (
                      <tr key={x.regime} className={best ? 'best' : ''} data-testid={best ? 'best-regime' : undefined}>
                        <th scope="row" style={{ textAlign: 'left', paddingLeft: 14, color: 'var(--text-heading)' }}>
                          {REGIME_LABEL[x.regime]}
                          {best && <span className="best-tag" style={{ justifyContent: 'flex-start' }}><Star size={11} aria-hidden />Meilleur</span>}
                          {!x.eligible && <span className="ineligible" style={{ display: 'block' }}>{x.ineligibleReason}</span>}
                        </th>
                        <td className="num">{x.eligible ? eur(x.annualTax) : '—'}</td>
                        <td className="num">{x.eligible ? eur(x.monthlyCashflow, { sign: true }) : '—'}</td>
                        <td className="num">{x.eligible ? pct(x.netNetYield) : '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ) : (
            <table>
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">Indicateur</span></th>
                  {sim.regimes.map((x) => (
                    <th key={x.regime} scope="col" className={x.regime === sim.best.regime ? 'best' : ''} data-testid={x.regime === sim.best.regime ? 'best-regime' : undefined}>
                      {REGIME_LABEL[x.regime]}
                      {x.regime === sim.best.regime && <span className="best-tag"><Star size={11} aria-hidden />Meilleur</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>Impôt / an</td>
                  {sim.regimes.map((x) => <td key={x.regime} className={`num ${x.regime === sim.best.regime ? 'best' : ''}`}>{x.eligible ? eur(x.annualTax) : <span className="ineligible">{x.ineligibleReason}</span>}</td>)}
                </tr>
                <tr>
                  <td>Cash-flow</td>
                  {sim.regimes.map((x) => <td key={x.regime} className={`num ${x.regime === sim.best.regime ? 'best' : ''}`}>{x.eligible ? eur(x.monthlyCashflow, { sign: true }) : '—'}</td>)}
                </tr>
                <tr>
                  <td>Net-net</td>
                  {sim.regimes.map((x) => <td key={x.regime} className={`num ${x.regime === sim.best.regime ? 'best' : ''}`}>{x.eligible ? pct(x.netNetYield) : '—'}</td>)}
                </tr>
              </tbody>
            </table>
            )}
          </div>
          {r.regime !== sim.best.regime && <span className="xs muted">Vous avez choisi {REGIME_LABEL[r.regime]} : les chiffres ci-dessus l'utilisent.</span>}
        </>
      )}

      </div>
      <div className="results-col">
      <h2 className="section-title">Impact sur ma capacité</h2>
      {data.profile.completed ? (
        <section className="card" data-testid="capacity-impact">
          <div className="row-between">
            <span style={{ fontSize: 14 }}>Taux d'endettement</span>
            <Pill tone={CAP_VERDICT[cv].tone} testId="capacity-verdict">{CAP_VERDICT[cv].label}</Pill>
          </div>
          <div className="num" style={{ display: 'flex', alignItems: 'baseline', gap: 8, font: '700 24px var(--font-display)', color: 'var(--text-heading)' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: 18 }}>{pct(cap.debtRatio)}</span>
            <ArrowRight size={18} style={{ color: 'var(--text-muted)' }} aria-hidden />
            <span>{pct(after.debtRatio)}</span>
          </div>
          <DebtGauge before={cap.debtRatio} after={after.debtRatio} showLegend />
          <hr className="divider" />
          <div className="kv"><span>Reste à vivre après achat</span><b className="num">{eur(livingAfter)}/mois</b></div>
          <div className="kv"><span>Épargne restante (apport)</span><b className="num">{eur(savingsLeft)}</b></div>
          {savingsLeft < cap.reserve && <Alert level="warning">L'apport entame votre réserve de précaution ({eur(cap.reserve)}).</Alert>}
        </section>
      ) : (
        <div className="card">
          <span className="small">Renseignez votre profil pour voir l'effet de ce bien sur votre taux d'endettement.</span>
          <Link to="/profil/assistant" className="btn btn-outline">Renseigner mon profil</Link>
        </div>
      )}

      <h2 className="section-title" style={{ marginTop: 6 }}>Hypothèses</h2>
      <div className="kv-list">
        <div className="kv"><span>Prix · apport</span><span className="num">{eur(p.price)} · {eur(p.downPayment)}</span></div>
        <div className="kv"><span>Crédit</span><span>{pctValue(p.loanRate)} · {p.loanYears} ans</span></div>
        <div className="kv"><span>Loyer HC</span><span>{eur(rentShown)}/mois · vacance {String(p.vacancyMonths).replace('.', ',')} mois</span></div>
        <div className="kv"><span>Fiscalité</span><span>{REGIME_LABEL[r.regime]} · TMI {sim.tmi} %</span></div>
        <Link to={`/biens/${p.id}`} style={{ display: 'flex', alignItems: 'center', gap: 4, minHeight: 44, fontSize: 14 }}>Modifier les hypothèses<ChevronRight size={16} aria-hidden /></Link>
      </div>
      {sim.warnings.map((w) => <Alert key={w.text} level={w.level}>{w.text}</Alert>)}
      <Alert level="info">Outil indicatif, ne remplace pas un conseil. Règles fiscales {FISCAL_RULES_YEAR}.</Alert>
      </div>
      </div>
      <Toast message={toast} />
    </div>
  )
}
