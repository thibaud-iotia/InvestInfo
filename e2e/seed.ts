/** Demo data matching the mock-ups (Alex & Sam, three properties). */
export const seed = {
  version: 1,
  settings: {
    theme: 'clair',
    notaryOld: 8, notaryNew: 2.5, vacancyMonths: 1, managementPct: 7, gliPct: 3,
    loanRate: 3.8, loanYears: 20, insuranceRate: 0.3, bankRentRetention: 70,
    minLivingSingle: 1000, minLivingCouple: 1500, minLivingPerChild: 300,
  },
  profile: {
    completed: true, situation: 'couple', children: 0, partsOverride: null, tmi: 30,
    incomes: [
      { id: 'i1', label: 'Salaire Alex', monthly: 2450, type: 'CDI' },
      { id: 'i2', label: 'Salaire Sam', monthly: 1900, type: 'CDI' },
    ],
    housing: 'locataire', housingCost: 900,
    loans: [{ id: 'l1', label: 'Crédit auto', monthly: 210, endDate: '2029-12' }],
    pensions: 0, properties: [], savings: 32000, reserveMonths: 6,
  },
  properties: [
    prop('p1', 'Studio Lyon 7e', 'Lyon', 22, 'Studio', 'E', 129000, 8000, 560, 20000, 3, 'nu', 700, 600),
    prop('p2', 'T2 Nantes', 'Nantes', 41, 'T2', 'C', 168000, 0, 810, 30000, 2, 'deux', 900, 950),
    prop('p3', 'T3 Lille', 'Lille', 58, 'T3', 'D', 210000, 15000, 860, 15000, 1, 'meuble', 1100, 1000),
  ],
  sync: { lastSyncedAt: null, stateUpdatedAt: 0, deletedIds: [], enabled: true },
}

function prop(id: string, name: string, city: string, surface: number, kind: string, dpe: string, price: number, works: number, rent: number, downPayment: number, ageMin: number, rentalType: string, propertyTax: number, rentFurnished: number) {
  const t = Date.now() - ageMin * 60_000
  return {
    id, createdAt: t, updatedAt: t, name, city, surface, kind, dpe, url: '',
    price, isNew: false, notaryOverride: null, works, furniture: 5000, agencyFees: 0,
    rentalType, rent, rentFurnished, recoverableCharges: 30, vacancyMonths: 1,
    propertyTax, coproNonRecoverable: 400, pno: 120, gliPct: 0, managementPct: 0, maintenancePct: 2,
    cfe: 200, accountant: 400, downPayment, loanRate: 3.8, loanYears: 20, insuranceRate: 0.3,
    tmiOverride: null, regime: null,
  }
}
