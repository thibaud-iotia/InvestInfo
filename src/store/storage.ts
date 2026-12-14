import { defaultData, defaultSettings, emptyProfile, newProperty } from '../lib/defaults'
import type { AppData, Property } from '../lib/types'

export const STORAGE_KEY = 'investinfo:v1'
export const DRAFT_KEY = 'investinfo:draft'

/** Merge unknown JSON into a valid AppData (fills missing fields with defaults). */
export function normalize(raw: unknown): AppData {
  if (!raw || typeof raw !== 'object') throw new Error('Fichier invalide')
  const r = raw as Partial<AppData>
  if (r.version !== 1) throw new Error('Version de fichier non prise en charge')
  const base = defaultData()
  const settings = { ...defaultSettings, ...(r.settings ?? {}) }
  return {
    version: 1,
    settings,
    profile: { ...emptyProfile, ...(r.profile ?? {}) },
    properties: Array.isArray(r.properties)
      ? (r.properties as Property[]).filter((p) => p && typeof p.id === 'string').map((p) => ({ ...newProperty(settings), ...p }))
      : base.properties,
    sync: { ...base.sync, ...(r.sync ?? {}) },
  }
}

export function load(): AppData {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    if (!s) return defaultData()
    return normalize(JSON.parse(s))
  } catch {
    return defaultData()
  }
}

export function save(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    /* storage full or blocked: keep in memory */
  }
}

export function loadDraft(): Property | null {
  try {
    const s = localStorage.getItem(DRAFT_KEY)
    return s ? (JSON.parse(s) as Property) : null
  } catch {
    return null
  }
}

export function saveDraft(p: Property | null): void {
  try {
    if (p) localStorage.setItem(DRAFT_KEY, JSON.stringify(p))
    else localStorage.removeItem(DRAFT_KEY)
  } catch {
    /* ignore */
  }
}
