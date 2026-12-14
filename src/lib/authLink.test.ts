import { describe, expect, it } from 'vitest'
import { parseAuthLink } from './authLink'

const jwt = (payload: unknown) => `h.${btoa(JSON.stringify(payload)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.s`

describe('parseAuthLink', () => {
  it('reads a password reset link', () => {
    const token = jwt({ email: 'alex@exemple.fr' })
    expect(parseAuthLink(`#access_token=${token}&expires_in=3600&refresh_token=r1&token_type=bearer&type=recovery`)).toEqual({
      kind: 'recovery',
      accessToken: token,
      refreshToken: 'r1',
      email: 'alex@exemple.fr',
    })
  })

  it('accepts a token it cannot decode: the server decides', () => {
    expect(parseAuthLink('#access_token=opaque&refresh_token=r1&type=recovery')).toMatchObject({ kind: 'recovery', email: null })
  })

  it('reads an expired link', () => {
    expect(parseAuthLink('#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb=')).toEqual({ kind: 'expired' })
  })

  it.each(['', '#/', '#/biens/p1', '#access_token=a&refresh_token=r&type=signup', '#access_token=a&type=recovery', '#error=access_denied&error_code=bad_oauth_state'])('ignores %j', (hash) => {
    expect(parseAuthLink(hash)).toBeNull()
  })
})
