import { FISCAL, HCSF_MAX_YEARS } from './defaults'
import { firstYearInterest, monthlyInsurance, monthlyPayment } from './finance'
import type { Property, Regime, RentalType, Settings } from './types'

export const REGIME_LABEL: Record<Regime, string> = {
  'micro-foncier': 'Micro-foncier',
  'reel-foncier': 'Réel foncier',
  'micro-bic': 'Micro-BIC',
  'lmnp-reel': 'LMNP réel',
}

export const REGIMES_BY_TYPE: Record<RentalType, Regime[]> = {
  nu: ['micro-foncier', 'reel-foncier'],
  meuble: ['micro-bic', 'lmnp-reel'],
  deux: ['micro-foncier', 'reel-foncier', 'micro-bic', 'lmnp-reel'],
}

export type CashflowVerdict = 'autofinance' | 'modere' | 'important'

/** Monthly effort above which the effort is considered "important". */
export const MODERATE_EFFORT_LIMIT = 150

export function cashflowVerdict(monthly: number): CashflowVerdict {
  if (monthly >= 0) return 'autofinance'
  if (monthly >= -MODERATE_EFFORT_LIMIT) return 'modere'
  return 'important'
}

export function isFurnishedRegime(r: Regime): boolean {
  return r === 'micro-bic' || r === 'lmnp-reel'
}

export function notaryFees(p: Property, s: Settings): number {
  if (p.notaryOverride != null) return p.notaryOverride
  return Math.round((p.price * (p.isNew ? s.notaryNew : s.notaryOld)) / 100)
}

export function notaryRate(p: Property, s: Settings): number {
  return p.isNew ? s.notaryNew : s.notaryOld
}

export interface RegimeResult {
  regime: Regime
  furnished: boolean
  eligible: boolean
  ineligibleReason?: string
  totalCost: number
  loanAmount: number
  monthlyCredit: number
  monthlyLoanOnly: number
  monthlyInsurance: number
  creditCost: number
  annualRent: number
  vacancyLoss: number
  collected: number
  annualCharges: number
  annualTax: number
  annualCashflow: number
  monthlyCashflow: number
  grossYield: number
  netYield: number
  netNetYield: number
  verdict: CashflowVerdict
  breakdown: { rent: number; vacancy: number; charges: number; credit: number; tax: number; cashflow: number }
}

export interface SimulationResult {
  tmi: number
  regimes: RegimeResult[]
  best: RegimeResult
  selected: RegimeResult
  autoSelected: boolean
  notary: number
  warnings: { level: 'info' | 'warning' | 'danger'; text: string }[]
}

function simulateRegime(p: Property, s: Settings, regime: Regime, tmiPct: number): RegimeResult {
  const furnished = isFurnishedRegime(regime)
  const tmi = tmiPct / 100
  const notary = notaryFees(p, s)
  const furniture = furnished ? p.furniture : 0
  const totalCost = p.price + notary + p.works + furniture + p.agencyFees

  const loanAmount = Math.max(0, totalCost - p.downPayment)
  const monthlyLoanOnly = monthlyPayment(loanAmount, p.loanRate, p.loanYears)
  const monthlyIns = monthlyInsurance(loanAmount, p.insuranceRate)
  const monthlyCredit = monthlyLoanOnly + monthlyIns
  const creditCost = Math.max(0, monthlyCredit * p.loanYears * 12 - loanAmount)

  const rent = furnished ? p.rentFurnished : p.rent
  const annualRent = rent * 12
  const vacancyLoss = rent * p.vacancyMonths
  const collected = annualRent - vacancyLoss
  const pctCharges = (collected * (p.gliPct + p.managementPct + p.maintenancePct)) / 100
  const annualCharges =
    p.propertyTax + p.coproNonRecoverable + p.pno + pctCharges + (furnished ? p.cfe + p.accountant : 0)

  const interest = firstYearInterest(loanAmount, p.loanRate, p.loanYears)
  const insuranceAnnual = monthlyIns * 12

  let eligible = true
  let ineligibleReason: string | undefined
  let annualTax = 0

  switch (regime) {
    case 'micro-foncier': {
      if (collected > FISCAL.microFoncierCeiling) {
        eligible = false
        ineligibleReason = 'Loyers > 15 000 €/an'
      }
      annualTax = collected * (1 - FISCAL.microFoncierAbatement) * (tmi + FISCAL.socialFoncier)
      break
    }
    case 'reel-foncier': {
      // Loan costs are deducted first; their excess only carries forward.
      const afterLoanCosts = collected - interest - insuranceAnnual
      if (afterLoanCosts >= 0) {
        const result = afterLoanCosts - annualCharges
        if (result >= 0) annualTax = result * (tmi + FISCAL.socialFoncier)
        else annualTax = -Math.min(-result, FISCAL.deficitFoncierCap) * tmi
      } else {
        annualTax = -Math.min(annualCharges, FISCAL.deficitFoncierCap) * tmi
      }
      break
    }
    case 'micro-bic': {
      if (collected > FISCAL.microBicCeiling) {
        eligible = false
        ineligibleReason = 'Loyers > 77 700 €/an'
      }
      annualTax = collected * (1 - FISCAL.microBicAbatement) * (tmi + FISCAL.socialLmnp)
      break
    }
    case 'lmnp-reel': {
      const depreciation =
        ((p.price + notary + p.agencyFees) * FISCAL.buildingShare) / FISCAL.buildingYears +
        p.furniture / FISCAL.furnitureYears +
        p.works / FISCAL.worksYears
      const result = collected - annualCharges - interest - insuranceAnnual
      const taxable = Math.max(0, result - depreciation)
      annualTax = taxable * (tmi + FISCAL.socialLmnp)
      break
    }
  }

  const annualCashflow = collected - annualCharges - monthlyCredit * 12 - annualTax
  const monthlyCashflow = annualCashflow / 12

  return {
    regime,
    furnished,
    eligible,
    ineligibleReason,
    totalCost,
    loanAmount,
    monthlyCredit,
    monthlyLoanOnly,
    monthlyInsurance: monthlyIns,
    creditCost,
    annualRent,
    vacancyLoss,
    collected,
    annualCharges,
    annualTax,
    annualCashflow,
    monthlyCashflow,
    grossYield: p.price > 0 ? annualRent / p.price : 0,
    netYield: totalCost > 0 ? (collected - annualCharges) / totalCost : 0,
    netNetYield: totalCost > 0 ? (collected - annualCharges - annualTax) / totalCost : 0,
    verdict: cashflowVerdict(monthlyCashflow),
    breakdown: {
      rent: annualRent / 12,
      vacancy: vacancyLoss / 12,
      charges: annualCharges / 12,
      credit: monthlyCredit,
      tax: annualTax / 12,
      cashflow: monthlyCashflow,
    },
  }
}

export function effectiveTmi(p: Property, profileTmi: number): number {
  return p.tmiOverride ?? profileTmi
}

export function simulate(p: Property, s: Settings, profileTmi: number): SimulationResult {
  const tmi = effectiveTmi(p, profileTmi)
  const regimes = REGIMES_BY_TYPE[p.rentalType].map((r) => simulateRegime(p, s, r, tmi))
  const eligible = regimes.filter((r) => r.eligible)
  const pool = eligible.length ? eligible : regimes
  const best = pool.reduce((a, b) => (b.monthlyCashflow > a.monthlyCashflow ? b : a))
  const chosen = p.regime ? regimes.find((r) => r.regime === p.regime && r.eligible) : undefined
  const selected = chosen ?? best

  const warnings: SimulationResult['warnings'] = []
  if (p.dpe === 'G') warnings.push({ level: 'danger', text: 'Location interdite en DPE G depuis 2025, en F dès 2028. Loyers gelés.' })
  else if (p.dpe === 'F') warnings.push({ level: 'danger', text: 'DPE F : location interdite dès 2028, loyers gelés. Travaux à prévoir.' })
  else if (p.dpe === 'E') warnings.push({ level: 'warning', text: 'DPE E : location interdite à partir de 2034 sans travaux.' })
  if (p.loanYears > HCSF_MAX_YEARS) warnings.push({ level: 'warning', text: 'Durée supérieure à 25 ans : refus probable.' })

  return { tmi, regimes, best, selected, autoSelected: !chosen, notary: notaryFees(p, s), warnings }
}
