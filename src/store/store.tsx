import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { defaultData, newProperty, uid } from '../lib/defaults'
import type { AppData, Profile, Property, Settings } from '../lib/types'
import { load, loadDraft, save, saveDraft } from './storage'

interface Store {
  data: AppData
  /** Property being edited in the simulator (not yet saved). */
  draft: Property | null
  updateSettings: (patch: Partial<Settings>) => void
  updateProfile: (patch: Partial<Profile>) => void
  startDraft: (id?: string) => Property
  updateDraft: (patch: Partial<Property>) => void
  saveDraftToList: () => Property | null
  discardDraft: () => void
  duplicateProperty: (id: string) => Property | null
  deleteProperty: (id: string) => void
  replaceAll: (data: AppData) => void
  /** Apply a function to the whole data (used by sync). */
  mutate: (fn: (d: AppData) => AppData) => void
  clearAll: () => void
}

const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => load())
  const [draft, setDraft] = useState<Property | null>(() => loadDraft())

  useEffect(() => save(data), [data])
  useEffect(() => saveDraft(draft), [draft])

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch }, sync: { ...d.sync, stateUpdatedAt: Date.now() } }))
  }, [])

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setData((d) => ({ ...d, profile: { ...d.profile, ...patch }, sync: { ...d.sync, stateUpdatedAt: Date.now() } }))
  }, [])

  const startDraft = useCallback(
    (id?: string) => {
      if (id && draft?.id === id) return draft
      const existing = id ? data.properties.find((p) => p.id === id) : undefined
      const p = existing ? { ...existing } : newProperty(data.settings)
      setDraft(p)
      return p
    },
    [data.properties, data.settings, draft],
  )

  const updateDraft = useCallback((patch: Partial<Property>) => {
    setDraft((d) => (d ? { ...d, ...patch } : d))
  }, [])

  const saveDraftToList = useCallback(() => {
    if (!draft) return null
    const saved: Property = { ...draft, name: draft.name.trim() || 'Bien sans nom', updatedAt: Date.now() }
    setData((d) => {
      const exists = d.properties.some((p) => p.id === saved.id)
      return {
        ...d,
        properties: exists ? d.properties.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...d.properties],
      }
    })
    setDraft(saved)
    return saved
  }, [draft])

  const discardDraft = useCallback(() => setDraft(null), [])

  const duplicateProperty = useCallback(
    (id: string) => {
      const src = data.properties.find((p) => p.id === id) ?? (draft?.id === id ? draft : undefined)
      if (!src) return null
      const now = Date.now()
      const copy: Property = { ...src, id: uid(), name: `${src.name} (copie)`, createdAt: now, updatedAt: now }
      setData((d) => ({ ...d, properties: [copy, ...d.properties] }))
      return copy
    },
    [data.properties, draft],
  )

  const deleteProperty = useCallback((id: string) => {
    setData((d) => ({
      ...d,
      properties: d.properties.filter((p) => p.id !== id),
      sync: d.properties.some((p) => p.id === id) ? { ...d.sync, deletedIds: [...d.sync.deletedIds, id] } : d.sync,
    }))
    setDraft((d) => (d?.id === id ? null : d))
  }, [])

  const replaceAll = useCallback((next: AppData) => {
    setData(next)
    setDraft(null)
  }, [])

  const mutate = useCallback((fn: (d: AppData) => AppData) => setData(fn), [])

  const clearAll = useCallback(() => {
    setData(defaultData())
    setDraft(null)
  }, [])

  const value = useMemo<Store>(
    () => ({
      data,
      draft,
      updateSettings,
      updateProfile,
      startDraft,
      updateDraft,
      saveDraftToList,
      discardDraft,
      duplicateProperty,
      deleteProperty,
      replaceAll,
      mutate,
      clearAll,
    }),
    [data, draft, updateSettings, updateProfile, startDraft, updateDraft, saveDraftToList, discardDraft, duplicateProperty, deleteProperty, replaceAll, mutate, clearAll],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore outside StoreProvider')
  return s
}
