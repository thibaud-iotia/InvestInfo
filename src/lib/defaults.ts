import type { AppData, Profile, Property, Settings } from './types'

export const FISCAL_RULES_YEAR = 2026
export { version as APP_VERSION } from '../../package.json'

/** Fiscal constants (règles 2026). */
export const FISCAL = {
  microFoncierAbatement: 0.3,
  microFoncierCeiling: 15_000,
  microBicAbatement: 0.5,
  microBicCeiling: 77_700,
  socialFoncier: 0.172,
  socialLmnp: 0.186,
  deficitFoncierCap: 10_700,
  /** share of price attributed to the building (rest = land, not depreciable) */
  buildingShare: 0.85,
  buildingYears: 30,
  furnitureYears: 7,
  worksYears: 15,
}

export const HCSF_MAX_RATE = 0.35
export const HCSF_MAX_YEARS = 25

/** Share of each income type the banks keep in their calculation. */
export const INCOME_WEIGHT: Record<string, number> = {
  CDI: 1,
  Fonctionnaire: 1,
  'Libéral établi': 1,
  'CDD / intérim': 0.5,
  'Indépendant < 3 ans': 0.5,
  Autre: 0.7,
}

export const INCOME_TYPES = Object.keys(INCOME_WEIGHT) as Array<keyof typeof INCOME_WEIGHT>

export const TMI_OPTIONS = [0, 11, 30, 41, 45]

export const defaultSettings: Settings = {
  theme: 'auto',
  notaryOld: 8,
  notaryNew: 2.5,
  vacancyMonths: 1,
  managementPct: 7,
  gliPct: 3,
  loanRate: 3.8,
  loanYears: 20,
  insuranceRate: 0.3,
  bankRentRetention: 70,
  minLivingSingle: 1000,
  minLivingCouple: 1500,
  minLivingPerChild: 300,
}

export const emptyProfile: Profile = {
  completed: false,
  situation: 'seul',
  children: 0,
  partsOverride: null,
  tmi: 30,
  incomes: [],
  housing: 'locataire',
  housingCost: 0,
  loans: [],
  pensions: 0,
  properties: [],
  savings: 0,
  reserveMonths: 6,
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
}

export function newProperty(settings: Settings): Property {
  const now = Date.now()
  return {
    id: uid(),
    createdAt: now,
    updatedAt: now,
    name: '',
    city: '',
    surface: 0,
    kind: 'T2',
    dpe: 'D',
    url: '',
    price: 0,
    isNew: false,
    notaryOverride: null,
    works: 0,
    furniture: 0,
    agencyFees: 0,
    rentalType: 'nu',
    rent: 0,
    rentFurnished: 0,
    recoverableCharges: 0,
    vacancyMonths: settings.vacancyMonths,
    propertyTax: 0,
    coproNonRecoverable: 0,
    pno: 120,
    gliPct: 0,
    managementPct: 0,
    maintenancePct: 2,
    cfe: 200,
    accountant: 400,
    downPayment: 0,
    loanRate: settings.loanRate,
    loanYears: settings.loanYears,
    insuranceRate: settings.insuranceRate,
    tmiOverride: null,
    regime: null,
  }
}

export const defaultSync = (): AppData['sync'] => ({ lastSyncedAt: null, stateUpdatedAt: 0, deletedIds: [], enabled: true })

export function defaultData(): AppData {
  return {
    version: 1,
    settings: { ...defaultSettings },
    profile: { ...emptyProfile },
    properties: [],
    sync: defaultSync(),
  }
}
