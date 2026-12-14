import { describe, expect, it } from 'vitest'
import { hasPassword, passwordChangeError, validatePasswordForm } from './password'

const ok = { current: 'ancien-mdp', next: 'nouveau-mdp', confirm: 'nouveau-mdp' }

describe('validatePasswordForm', () => {
  it('accepts a valid change', () => {
    expect(validatePasswordForm(ok, true)).toEqual({})
  })

  it('requires the current password, unless the account has none', () => {
    expect(validatePasswordForm({ ...ok, current: '' }, true)).toEqual({ current: 'Saisissez votre mot de passe actuel.' })
    expect(validatePasswordForm({ ...ok, current: '' }, false)).toEqual({})
  })

  it('requires 8 characters', () => {
    expect(validatePasswordForm({ ...ok, next: '1234567', confirm: '1234567' }, true)).toHaveProperty('next')
    expect(validatePasswordForm({ ...ok, next: '12345678', confirm: '12345678' }, true)).toEqual({})
  })

  it('refuses the same password', () => {
    expect(validatePasswordForm({ current: ok.next, next: ok.next, confirm: ok.next }, true)).toEqual({ next: "Choisissez un mot de passe différent de l'actuel." })
  })

  it('requires a matching confirmation', () => {
    expect(validatePasswordForm({ ...ok, confirm: '' }, true)).toEqual({ confirm: 'Confirmez le nouveau mot de passe.' })
    expect(validatePasswordForm({ ...ok, confirm: 'nouveau-mdq' }, true)).toEqual({ confirm: 'Les deux mots de passe ne correspondent pas.' })
  })

  it('reports every field at once', () => {
    expect(Object.keys(validatePasswordForm({ current: '', next: '', confirm: '' }, true))).toEqual(['current', 'next', 'confirm'])
  })
})

describe('passwordChangeError', () => {
  it.each([
    ['invalid_credentials', 'current'],
    ['current_password_invalid', 'current'],
    ['current_password_required', 'current'],
    ['same_password', 'next'],
    ['weak_password', 'next'],
    ['over_request_rate_limit', null],
    ['reauthentication_needed', null],
  ])('%s is shown on %s', (code, field) => {
    expect(passwordChangeError(code)?.field).toBe(field)
  })

  it('leaves other errors to the caller', () => {
    expect(passwordChangeError('unexpected_failure')).toBeNull()
    expect(passwordChangeError(undefined)).toBeNull()
  })
})

describe('hasPassword', () => {
  it('is false only for accounts known to use another provider', () => {
    expect(hasPassword([{ provider: 'google' }])).toBe(false)
    expect(hasPassword([{ provider: 'google' }, { provider: 'email' }])).toBe(true)
    expect(hasPassword([])).toBe(true)
    expect(hasPassword(undefined)).toBe(true)
  })
})
