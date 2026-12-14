export type RentalType = 'nu' | 'meuble' | 'deux'
export type Regime = 'micro-foncier' | 'reel-foncier' | 'micro-bic' | 'lmnp-reel'
export type Theme = 'clair' | 'sombre' | 'auto'
export type IncomeType = 'CDI' | 'Fonctionnaire' | 'Libéral établi' | 'CDD / intérim' | 'Indépendant < 3 ans' | 'Autre'
export type Housing = 'locataire' | 'proprietaire' | 'heberge'
export type Dpe = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'

export interface Income {
  id: string
  label: string
  monthly: number
  type: IncomeType
}

export interface Loan {
  id: string
  label: string
  monthly: number
  /** YYYY-MM */
  endDate: string
}

export interface ExistingProperty {
  id: string
  name: string
  rent: number
  loan: number
  charges: number
}

export interface Profile {
  completed: boolean
  situation: 'seul' | 'couple'
  children: number
  /** null = calculated from situation + children */
  partsOverride: number | null
  tmi: number
  incomes: Income[]
  housing: Housing
  housingCost: number
  loans: Loan[]
  pensions: number
  properties: ExistingProperty[]
  savings: number
  reserveMonths: number
}

export interface Settings {
  theme: Theme
  notaryOld: number
  notaryNew: number
  vacancyMonths: number
  managementPct: number
  gliPct: number
  loanRate: number
  loanYears: number
  insuranceRate: number
  bankRentRetention: number
  minLivingSingle: number
  minLivingCouple: number
  minLivingPerChild: number
}

export interface Property {
  id: string
  createdAt: number
  updatedAt: number
  // Bien
  name: string
  city: string
  surface: number
  kind: string
  dpe: Dpe
  url: string
  // Achat
  price: number
  isNew: boolean
  /** null = computed from price and notary % */
  notaryOverride: number | null
  works: number
  furniture: number
  agencyFees: number
  // Location
  rentalType: RentalType
  rent: number
  rentFurnished: number
  recoverableCharges: number
  vacancyMonths: number
  propertyTax: number
  coproNonRecoverable: number
  pno: number
  gliPct: number
  managementPct: number
  maintenancePct: number
  cfe: number
  accountant: number
  // Financement
  downPayment: number
  loanRate: number
  loanYears: number
  insuranceRate: number
  // Fiscalité
  /** null = take TMI from profile */
  tmiOverride: number | null
  /** null = auto (best) */
  regime: Regime | null
}

export interface SyncMeta {
  /** Last successful sync (ms). null = never synced. */
  lastSyncedAt: number | null
  /** Last local change of profile or settings (ms). */
  stateUpdatedAt: number
  /** Ids of properties deleted locally, to propagate on next sync. */
  deletedIds: string[]
  /** Automatic sync when signed in. */
  enabled: boolean
}

export interface AppData {
  version: 1
  settings: Settings
  profile: Profile
  properties: Property[]
  sync: SyncMeta
}
