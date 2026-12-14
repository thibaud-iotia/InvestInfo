import { HCSF_MAX_RATE, INCOME_WEIGHT } from './defaults'
import { maxCapital } from './finance'
import type { Profile, Settings } from './types'

export function fiscalParts(situation: Profile['situation'], children: number): number {
  let parts = situation === 'couple' ? 2 : 1
  for (let i = 0; i < children; i++) parts += i < 2 ? 0.5 : 1
  return parts
}

export function profileParts(p: Profile): number {
  return p.partsOverride ?? fiscalParts(p.situation, p.children)
}

/** Loans still running at the given date. */
export function activeLoans(p: Profile, now = new Date()): number {
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  return p.loans.filter((l) => !l.endDate || l.endDate >= ym).reduce((s, l) => s + (l.monthly || 0), 0)
}

export function minLiving(p: Profile, s: Settings): number {
  return (p.situation === 'couple' ? s.minLivingCouple : s.minLivingSingle) + p.children * s.minLivingPerChild
}

export type CapacityVerdict = 'ok' | 'limit' | 'over'

export interface Capacity {
  netIncome: number
  bankIncome: number
  debtCharges: number
  debtRatio: number
  maxMonthly: number
  maxCapital: number
  fixedCharges: number
  living: number
  minLiving: number
  reserve: number
  savings: number
  availableSavings: number
  hasIncome: boolean
}

export interface ExtraLoan {
  /** monthly credit + insurance of the new property */
  loan: number
  /** monthly rent (hors charges, before vacancy) of the new property */
  rent: number
}

/**
 * HCSF-style capacity. Debt ratio = loan charges / bank-weighted income, where rental income
 * is retained at `bankRentRetention` %.
 */
export function computeCapacity(p: Profile, s: Settings, extra?: ExtraLoan, now = new Date()): Capacity {
  const retention = s.bankRentRetention / 100
  const salaries = p.incomes.reduce((sum, i) => sum + (i.monthly || 0), 0)
  const weighted = p.incomes.reduce((sum, i) => sum + (i.monthly || 0) * (INCOME_WEIGHT[i.type] ?? 1), 0)
  const rents = p.properties.reduce((sum, b) => sum + (b.rent || 0), 0)
  const propLoans = p.properties.reduce((sum, b) => sum + (b.loan || 0), 0)
  const propCharges = p.properties.reduce((sum, b) => sum + (b.charges || 0), 0)
  const loans = activeLoans(p, now)
  const ownerLoan = p.housing === 'proprietaire' ? p.housingCost || 0 : 0
  const rentPaid = p.housing === 'locataire' ? p.housingCost || 0 : 0

  const bankIncome = weighted + rents * retention + (extra ? extra.rent * retention : 0)
  const debtCharges = loans + propLoans + ownerLoan + (p.pensions || 0) + (extra ? extra.loan : 0)
  const debtRatio = bankIncome > 0 ? debtCharges / bankIncome : debtCharges > 0 ? Infinity : 0
  const maxMonthly = Math.max(0, HCSF_MAX_RATE * bankIncome - debtCharges)

  const netIncome = salaries + rents
  const fixedCharges = loans + propLoans + propCharges + ownerLoan + rentPaid + (p.pensions || 0)
  const living = netIncome - fixedCharges
  const ml = minLiving(p, s)
  const reserve = Math.round(p.reserveMonths * (fixedCharges + ml))
  const savings = p.savings || 0

  return {
    netIncome,
    bankIncome,
    debtCharges,
    debtRatio,
    maxMonthly,
    maxCapital: maxCapital(maxMonthly, s.loanRate, s.loanYears, s.insuranceRate),
    fixedCharges,
    living,
    minLiving: ml,
    reserve,
    savings,
    availableSavings: Math.max(0, savings - reserve),
    hasIncome: salaries > 0,
  }
}

export function capacityVerdict(debtRatio: number, living: number, minLivingAmount: number): CapacityVerdict {
  if (debtRatio > HCSF_MAX_RATE) return 'over'
  if (debtRatio > 0.33 || living < minLivingAmount) return 'limit'
  return 'ok'
}
