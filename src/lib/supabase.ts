import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { parseAuthLink, type AuthLink } from './authLink'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * Reads a password reset link and replaces it with an app route. Runs before the main client is created (it would
 * reject the link) and before HashRouter starts, and takes the tokens out of the address bar and the history.
 */
function takeAuthLink(): AuthLink | null {
  const link = parseAuthLink(window.location.hash)
  if (link) window.history.replaceState(null, '', `${window.location.pathname}#/compte/${link.kind === 'recovery' ? 'nouveau-mot-de-passe' : 'mot-de-passe-oublie'}`)
  return link
}

export const initialAuthLink = url && anonKey ? takeAuthLink() : null

/** null when the app is built without Supabase config: the account form is then shown disabled, with an explanation. */
export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          // PKCE returns "?code=" instead of a "#access_token" fragment, which keeps HashRouter working.
          flowType: 'pkce',
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null

/**
 * Separate client for password resets.
 * - "implicit": a PKCE link only opens in the browser that asked for it, so it would fail from the iPhone home-screen
 *   app (the link opens in Safari) and from Electron (it opens on the web).
 * - Nothing is stored and the main client never sees these tokens: a forged link cannot sign the app in to someone
 *   else's account and make it sync the local data there.
 */
export const recoveryClient: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'investinfo-recovery' },
      })
    : null

export const supabaseEnabled = supabase !== null
