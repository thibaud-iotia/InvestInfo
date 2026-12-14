import type { Session } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import type { AppData, Property } from '../lib/types'
import { useStore } from './store'
import { planSync, type Conflict, type RemoteProperty, type RemoteState } from './syncEngine'

type SyncStatus = 'idle' | 'syncing' | 'error' | 'offline'

interface Account {
  enabled: boolean
  session: Session | null
  email: string | null
  status: SyncStatus
  error: string | null
  conflicts: Conflict[]
  syncNow: () => Promise<void>
  resolveConflict: (id: string, keep: 'local' | 'remote') => void
  signUp: (email: string, password: string) => Promise<string | null>
  signIn: (email: string, password: string) => Promise<string | null>
  signInWithGoogle: () => Promise<string | null>
  signOut: () => Promise<void>
  updatePassword: (password: string) => Promise<string | null>
  deleteAccount: () => Promise<string | null>
}

const Ctx = createContext<Account | null>(null)

function frError(message: string): string {
  if (/Invalid login credentials/i.test(message)) return 'E-mail ou mot de passe incorrect.'
  if (/already registered/i.test(message)) return 'Un compte existe déjà avec cet e-mail.'
  if (/Password should be at least/i.test(message)) return 'Le mot de passe doit contenir au moins 8 caractères.'
  if (/Email not confirmed/i.test(message)) return 'Confirmez votre e-mail avec le lien reçu avant de vous connecter.'
  if (/Failed to fetch|NetworkError/i.test(message)) return 'Connexion impossible. Vérifiez votre réseau.'
  return message
}

export function AccountProvider({ children }: { children: ReactNode }) {
  const { data, mutate } = useStore()
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState<SyncStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const [conflicts, setConflicts] = useState<Conflict[]>([])
  const dataRef = useRef<AppData>(data)
  useEffect(() => {
    dataRef.current = data
  }, [data])
  const running = useRef(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data: d }) => setSession(d.session))
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id ?? null

  const syncNow = useCallback(async () => {
    if (!supabase || !userId || running.current) return
    if (!navigator.onLine) {
      setStatus('offline')
      return
    }
    running.current = true
    setStatus('syncing')
    setError(null)
    try {
      const [propsRes, stateRes] = await Promise.all([
        supabase.from('properties').select('id, data, updated_ms, deleted').eq('user_id', userId),
        supabase.from('user_state').select('settings, profile, updated_ms').eq('user_id', userId).maybeSingle(),
      ])
      if (propsRes.error) throw propsRes.error
      if (stateRes.error) throw stateRes.error
      const remoteProps: RemoteProperty[] = (propsRes.data ?? []).map((r) => ({
        id: r.id as string,
        data: r.data as Property | null,
        updated_at_ms: Number(r.updated_ms),
        deleted: Boolean(r.deleted),
      }))
      const remoteState: RemoteState | null = stateRes.data
        ? { settings: stateRes.data.settings, profile: stateRes.data.profile, updated_at_ms: Number(stateRes.data.updated_ms) }
        : null

      const plan = planSync(dataRef.current, remoteProps, remoteState)

      if (plan.pushProperties.length) {
        const { error: e } = await supabase.from('properties').upsert(
          plan.pushProperties.map((p) => ({ user_id: userId, id: p.id, data: p.data, updated_ms: p.updated_at_ms, deleted: p.deleted })),
          { onConflict: 'user_id,id' },
        )
        if (e) throw e
      }
      if (plan.pushState) {
        const { error: e } = await supabase.from('user_state').upsert(
          { user_id: userId, settings: plan.pushState.settings, profile: plan.pushState.profile, updated_ms: plan.pushState.updated_at_ms },
          { onConflict: 'user_id' },
        )
        if (e) throw e
      }
      const now = Date.now()
      mutate(() => ({ ...plan.next, sync: { ...plan.next.sync, lastSyncedAt: now } }))
      setConflicts(plan.conflicts)
      setStatus('idle')
    } catch (e) {
      setError(frError((e as Error).message ?? String(e)))
      setStatus('error')
    } finally {
      running.current = false
    }
  }, [userId, mutate])

  // Sync on sign-in, then (debounced) after each local change.
  const fingerprint = useMemo(
    () => JSON.stringify([data.properties.map((p) => [p.id, p.updatedAt]), data.sync.stateUpdatedAt, data.sync.deletedIds]),
    [data.properties, data.sync.stateUpdatedAt, data.sync.deletedIds],
  )
  useEffect(() => {
    if (!userId || !data.sync.enabled) return
    const t = window.setTimeout(() => void syncNow(), 1500)
    return () => window.clearTimeout(t)
  }, [userId, data.sync.enabled, fingerprint, syncNow])

  useEffect(() => {
    const on = () => void syncNow()
    window.addEventListener('online', on)
    return () => window.removeEventListener('online', on)
  }, [syncNow])

  const resolveConflict = useCallback(
    (id: string, keep: 'local' | 'remote') => {
      const c = conflicts.find((x) => x.id === id)
      if (!c) return
      const chosen: Property = { ...(keep === 'local' ? c.local : c.remote), updatedAt: Date.now() }
      mutate((d) => ({ ...d, properties: d.properties.map((p) => (p.id === id ? chosen : p)) }))
      setConflicts((cs) => cs.filter((x) => x.id !== id))
    },
    [conflicts, mutate],
  )

  const value = useMemo<Account>(
    () => ({
      enabled: supabase !== null,
      session,
      email: session?.user.email ?? null,
      status,
      error,
      conflicts,
      syncNow,
      resolveConflict,
      signUp: async (email, password) => {
        if (!supabase) return 'Compte indisponible'
        const { data: d, error: e } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin + window.location.pathname } })
        if (e) return frError(e.message)
        if (!d.session) return 'CONFIRM_EMAIL'
        return null
      },
      signIn: async (email, password) => {
        if (!supabase) return 'Compte indisponible'
        const { error: e } = await supabase.auth.signInWithPassword({ email, password })
        return e ? frError(e.message) : null
      },
      signInWithGoogle: async () => {
        if (!supabase) return 'Compte indisponible'
        const { error: e } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin + window.location.pathname } })
        return e ? frError(e.message) : null
      },
      signOut: async () => {
        if (!supabase) return
        await supabase.auth.signOut()
        setConflicts([])
        mutate((d) => ({ ...d, sync: { ...d.sync, lastSyncedAt: null } }))
      },
      updatePassword: async (password) => {
        if (!supabase) return 'Compte indisponible'
        const { error: e } = await supabase.auth.updateUser({ password })
        return e ? frError(e.message) : null
      },
      deleteAccount: async () => {
        if (!supabase) return 'Compte indisponible'
        const { error: e } = await supabase.rpc('delete_my_account')
        if (e) return frError(e.message)
        await supabase.auth.signOut()
        mutate((d) => ({ ...d, sync: { ...d.sync, lastSyncedAt: null } }))
        return null
      },
    }),
    [session, status, error, conflicts, syncNow, resolveConflict, mutate],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAccount(): Account {
  const a = useContext(Ctx)
  if (!a) throw new Error('useAccount outside AccountProvider')
  return a
}
