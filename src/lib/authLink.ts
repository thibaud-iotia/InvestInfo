/** What an e-mail link from Supabase brought back in the URL fragment. */
export type AuthLink = { kind: 'recovery'; accessToken: string; refreshToken: string; email: string | null } | { kind: 'expired' }

/** Only used for display: the server is the one that checks the token. */
function emailOf(jwt: string): string | null {
  try {
    const payload = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as { email?: unknown }
    return typeof payload.email === 'string' ? payload.email : null
  } catch {
    return null
  }
}

/** Returns null for app routes ("#/biens") and for anything that is not a password reset or an expired link. */
export function parseAuthLink(hash: string): AuthLink | null {
  const params = new URLSearchParams(hash.replace(/^#/, ''))
  const accessToken = params.get('access_token')
  const refreshToken = params.get('refresh_token')
  if (params.get('type') === 'recovery' && accessToken && refreshToken) return { kind: 'recovery', accessToken, refreshToken, email: emailOf(accessToken) }
  if (params.get('error_code') === 'otp_expired') return { kind: 'expired' }
  return null
}
