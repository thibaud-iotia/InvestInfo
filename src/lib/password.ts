export const MIN_PASSWORD_LENGTH = 8

export interface PasswordValues {
  current: string
  next: string
  confirm: string
}

export type PasswordErrors = Partial<Record<keyof PasswordValues, string>>

/** Where to show a refused password change: under a field, or above the buttons when no field is at fault. */
export interface PasswordChangeError {
  field: 'current' | 'next' | null
  message: string
}

const SAME_PASSWORD = "Choisissez un mot de passe différent de l'actuel."

/** Checks made before calling the server. `needsCurrent` is false for accounts that have no password yet (Google). */
export function validatePasswordForm({ current, next, confirm }: PasswordValues, needsCurrent: boolean): PasswordErrors {
  const errors: PasswordErrors = {}
  if (needsCurrent && !current) errors.current = 'Saisissez votre mot de passe actuel.'
  if (next.length < MIN_PASSWORD_LENGTH) errors.next = `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`
  else if (needsCurrent && next === current) errors.next = SAME_PASSWORD
  if (!confirm) errors.confirm = 'Confirmez le nouveau mot de passe.'
  else if (confirm !== next) errors.confirm = 'Les deux mots de passe ne correspondent pas.'
  return errors
}

/** Maps a Supabase Auth error code to a message; null when the code is not about the password change itself. */
export function passwordChangeError(code: string | undefined): PasswordChangeError | null {
  switch (code) {
    case 'invalid_credentials':
    case 'current_password_invalid':
      return { field: 'current', message: 'Mot de passe actuel incorrect.' }
    case 'current_password_required':
      return { field: 'current', message: 'Saisissez votre mot de passe actuel.' }
    case 'same_password':
      return { field: 'next', message: SAME_PASSWORD }
    case 'weak_password':
      return { field: 'next', message: 'Mot de passe trop faible. Choisissez-en un plus long ou plus varié.' }
    case 'over_request_rate_limit':
      return { field: null, message: 'Trop de tentatives. Réessayez dans quelques minutes.' }
    case 'reauthentication_needed':
      return { field: null, message: 'Par sécurité, déconnectez-vous puis reconnectez-vous avant de définir un mot de passe.' }
    default:
      return null
  }
}

/**
 * Google-only accounts have no password to verify. When the identities are unknown, assume there is one:
 * asking for it is the safe side.
 */
export function hasPassword(identities: { provider: string }[] | undefined): boolean {
  return !identities?.length || identities.some((i) => i.provider === 'email')
}
