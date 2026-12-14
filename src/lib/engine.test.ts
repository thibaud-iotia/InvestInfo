import { describe, expect, it } from 'vitest'
import { planSync } from '../store/syncEngine'
import { capacityVerdict, computeCapacity, fiscalParts } from './capacity'
import { defaultData, defaultSettings, emptyProfile, newProperty } from './defaults'
import { firstYearInterest, maxCapital, monthlyPayment } from './finance'
import { eur, parseInput, pct } from './format'
import { cashflowVerdict, simulate } from './simulate'
import type { Profile, Property } from './types'

describe('format', () => {
  it('formats euros and percents the French way', () => {
    expect(eur(1234)).toBe('1 234 €')
    expect(eur(-42)).toBe('−42 €')
    expect(eur(18, { sign: true })).toBe('+18 €')
    expect(pct(0.24)).toBe('24,0 %')
  })
  it('parses user input', () => {
    expect(parseInput('129 000')).toBe(129000)
    expect(parseInput('3,8')).toBe(3.8)
    expect(parseInput('')).toBe(0)
  })
})

describe('finance', () => {
  it('computes an amortizing payment', () => {
    // 100 000 € at 3.8 % over 20 years ≈ 595.5 €/month
    expect(monthlyPayment(100_000, 3.8, 20)).toBeCloseTo(595.5, 0)
    expect(monthlyPayment(12_000, 0, 1)).toBe(1000)
  })
  it('first-year interest is below rate × capital', () => {
    const i = firstYearInterest(100_000, 3.8, 20)
    expect(i).toBeLessThan(3800)
    expect(i).toBeGreaterThan(3600)
  })
  it('maxCapital inverts the payment', () => {
    const c = maxCapital(1000, 3.8, 20, 0)
    expect(monthlyPayment(c, 3.8, 20)).toBeCloseTo(1000, 6)
  })
})

describe('capacity', () => {
  const profile: Profile = {
    ...emptyProfile,
    completed: true,
    situation: 'couple',
    incomes: [
      { id: 'a', label: 'A', monthly: 3000, type: 'CDI' },
      { id: 'b', label: 'B', monthly: 2000, type: 'CDD / intérim' },
    ],
    housing: 'locataire',
    housingCost: 900,
    loans: [{ id: 'l', label: 'Auto', monthly: 300, endDate: '2099-12' }],
    savings: 30000,
  }

  it('computes fiscal parts', () => {
    expect(fiscalParts('seul', 0)).toBe(1)
    expect(fiscalParts('couple', 2)).toBe(3)
    expect(fiscalParts('couple', 3)).toBe(4)
  })

  it('weights precarious incomes and ignores rent in the debt ratio', () => {
    const c = computeCapacity(profile, defaultSettings)
    expect(c.bankIncome).toBe(3000 + 2000 * 0.5)
    expect(c.debtRatio).toBeCloseTo(300 / 4000)
    expect(c.living).toBe(5000 - 900 - 300)
    expect(c.maxMonthly).toBeCloseTo(0.35 * 4000 - 300)
  })

  it('ignores loans already finished', () => {
    const c = computeCapacity({ ...profile, loans: [{ id: 'x', label: 'x', monthly: 500, endDate: '2000-01' }] }, defaultSettings)
    expect(c.debtCharges).toBe(0)
  })

  it('adds the new loan and 70 % of the new rent', () => {
    const c = computeCapacity(profile, defaultSettings, { loan: 800, rent: 600 })
    expect(c.debtRatio).toBeCloseTo((300 + 800) / (4000 + 420))
  })

  it('gives a verdict', () => {
    expect(capacityVerdict(0.2, 2000, 1500)).toBe('ok')
    expect(capacityVerdict(0.34, 2000, 1500)).toBe('limit')
    expect(capacityVerdict(0.2, 1000, 1500)).toBe('limit')
    expect(capacityVerdict(0.36, 2000, 1500)).toBe('over')
  })
})

function studio(patch: Partial<Property> = {}): Property {
  return {
    ...newProperty(defaultSettings),
    name: 'Studio',
    price: 129_000,
    works: 8000,
    rent: 560,
    rentFurnished: 650,
    furniture: 5000,
    propertyTax: 700,
    coproNonRecoverable: 400,
    downPayment: 20_000,
    ...patch,
  }
}

describe('simulate', () => {
  it('computes cost, loan and yields', () => {
    const s = simulate(studio(), defaultSettings, 30)
    const r = s.selected
    expect(s.notary).toBe(10_320)
    expect(r.totalCost).toBe(129_000 + 10_320 + 8000)
    expect(r.loanAmount).toBe(147_320 - 20_000)
    expect(r.grossYield).toBeCloseTo((560 * 12) / 129_000)
    const micro = s.regimes.find((x) => x.regime === 'micro-foncier')!
    expect(micro.netNetYield).toBeLessThan(micro.netYield)
  })

  it('réel foncier deficit lowers tax (negative tax = saving)', () => {
    const r = simulate(studio({ rentalType: 'nu' }), defaultSettings, 30).regimes.find((x) => x.regime === 'reel-foncier')!
    expect(r.annualTax).toBeLessThan(0)
    expect(r.annualTax).toBeGreaterThanOrEqual(-10_700 * 0.3)
  })

  it('nu compares micro-foncier and réel foncier and picks the best', () => {
    const s = simulate(studio({ rentalType: 'nu' }), defaultSettings, 30)
    expect(s.regimes.map((r) => r.regime)).toEqual(['micro-foncier', 'reel-foncier'])
    expect(s.best.monthlyCashflow).toBe(Math.max(...s.regimes.map((r) => r.monthlyCashflow)))
    expect(s.autoSelected).toBe(true)
  })

  it('"les deux" compares the 4 regimes; furnished includes furniture', () => {
    const s = simulate(studio({ rentalType: 'deux' }), defaultSettings, 30)
    expect(s.regimes).toHaveLength(4)
    const nu = s.regimes.find((r) => r.regime === 'micro-foncier')!
    const bic = s.regimes.find((r) => r.regime === 'micro-bic')!
    expect(bic.totalCost - nu.totalCost).toBe(5000)
  })

  it('micro-foncier tax = 70 % of rents × (TMI + 17.2 %)', () => {
    const p = studio({ rentalType: 'nu', vacancyMonths: 0 })
    const r = simulate(p, defaultSettings, 30).regimes.find((x) => x.regime === 'micro-foncier')!
    expect(r.annualTax).toBeCloseTo(560 * 12 * 0.7 * (0.3 + 0.172))
  })

  it('micro-BIC tax = 50 % of rents × (TMI + 18.6 %)', () => {
    const p = studio({ rentalType: 'meuble', vacancyMonths: 0 })
    const r = simulate(p, defaultSettings, 11).regimes.find((x) => x.regime === 'micro-bic')!
    expect(r.annualTax).toBeCloseTo(650 * 12 * 0.5 * (0.11 + 0.186))
  })

  it('LMNP réel is usually tax-free thanks to depreciation', () => {
    const r = simulate(studio({ rentalType: 'meuble' }), defaultSettings, 30).regimes.find((x) => x.regime === 'lmnp-reel')!
    expect(r.annualTax).toBe(0)
  })

  it('micro-foncier becomes ineligible above 15 000 € of rent', () => {
    const s = simulate(studio({ rentalType: 'nu', rent: 1500, vacancyMonths: 0 }), defaultSettings, 30)
    expect(s.regimes.find((r) => r.regime === 'micro-foncier')!.eligible).toBe(false)
    expect(s.best.regime).toBe('reel-foncier')
  })

  it('respects a chosen regime', () => {
    const s = simulate(studio({ rentalType: 'nu', regime: 'micro-foncier' }), defaultSettings, 30)
    expect(s.selected.regime).toBe('micro-foncier')
  })

  it('warns on DPE G and long loans', () => {
    const s = simulate(studio({ dpe: 'G', loanYears: 27 }), defaultSettings, 30)
    expect(s.warnings.map((w) => w.level)).toEqual(['danger', 'warning'])
  })

  it('cash-flow verdicts', () => {
    expect(cashflowVerdict(10)).toBe('autofinance')
    expect(cashflowVerdict(-42)).toBe('modere')
    expect(cashflowVerdict(-300)).toBe('important')
  })
})

describe('sync merge', () => {
  const base = () => ({ ...defaultData(), properties: [] as Property[] })

  it('first sync pushes local and pulls remote', () => {
    const local = { ...base(), properties: [studio({ id: 'a', updatedAt: 10 })] }
    const remote = studio({ id: 'b', updatedAt: 5 })
    const plan = planSync(local, [{ id: 'b', data: remote, updated_at_ms: 5, deleted: false }], null)
    expect(plan.next.properties.map((p) => p.id).sort()).toEqual(['a', 'b'])
    expect(plan.pushProperties.map((p) => p.id)).toEqual(['a'])
    expect(plan.pushState).not.toBeNull()
  })

  it('detects a conflict when both sides changed', () => {
    const local = { ...base(), properties: [studio({ id: 'a', updatedAt: 200, rent: 600 })], sync: { ...base().sync, lastSyncedAt: 100 } }
    const remote = studio({ id: 'a', updatedAt: 150, rent: 700 })
    const plan = planSync(local, [{ id: 'a', data: remote, updated_at_ms: 150, deleted: false }], null)
    expect(plan.conflicts).toHaveLength(1)
  })

  it('propagates local deletions as tombstones', () => {
    const local = { ...base(), sync: { ...base().sync, lastSyncedAt: 100, deletedIds: ['a'] } }
    const plan = planSync(local, [{ id: 'a', data: studio({ id: 'a' }), updated_at_ms: 50, deleted: false }], null)
    expect(plan.pushProperties).toEqual([expect.objectContaining({ id: 'a', deleted: true })])
    expect(plan.next.properties).toHaveLength(0)
  })

  it('applies remote deletions', () => {
    const local = { ...base(), properties: [studio({ id: 'a', updatedAt: 50 })], sync: { ...base().sync, lastSyncedAt: 100 } }
    const plan = planSync(local, [{ id: 'a', data: null, updated_at_ms: 150, deleted: true }], null)
    expect(plan.next.properties).toHaveLength(0)
  })
})
