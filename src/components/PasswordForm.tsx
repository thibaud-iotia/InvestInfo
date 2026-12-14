import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { MIN_PASSWORD_LENGTH, validatePasswordForm, type PasswordChangeError, type PasswordErrors, type PasswordValues } from '../lib/password'
import { Alert, PasswordField } from './ui'

const EMPTY: PasswordValues = { current: '', next: '', confirm: '' }

interface PasswordFormProps {
  email: string | null
  /** Ask for the current password. The server can also ask for it: the field then appears. */
  needsCurrent: boolean
  /** Saves the password; `current` is null when it was not asked. The parent removes the form on success. */
  onSubmit: (current: string | null, next: string) => Promise<PasswordChangeError | null>
  onCancel: () => void
  /** Shown under the current password. */
  currentAside?: ReactNode
}

export function PasswordForm({ email, needsCurrent, onSubmit, onCancel, currentAside }: PasswordFormProps) {
  const [form, setForm] = useState<PasswordValues>(EMPTY)
  const [errors, setErrors] = useState<PasswordErrors>({})
  const [failure, setFailure] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [focus, setFocus] = useState<{ field: keyof PasswordValues } | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  // Runs once the fields are enabled again: a disabled field cannot take the focus.
  useEffect(() => {
    if (focus && !busy) formRef.current?.querySelector<HTMLInputElement>(`input[name="${focus.field}"]`)?.focus()
  }, [focus, busy])

  const askCurrent = needsCurrent || errors.current !== undefined || form.current !== ''

  const edit = (field: keyof PasswordValues) => (value: string) => {
    setForm((f) => ({ ...f, [field]: value }))
    // Keep the key so that a field shown because of its error stays on screen.
    setErrors((e) => (e[field] ? { ...e, [field]: '' } : e))
    setFailure(null)
  }

  const showErrors = (next: PasswordErrors) => {
    setErrors(next)
    const first = (['current', 'next', 'confirm'] as const).find((f) => next[f])
    if (first) setFocus({ field: first })
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setFailure(null)
    const invalid = validatePasswordForm(form, askCurrent)
    if (Object.keys(invalid).length) return showErrors(invalid)
    setErrors({})
    setBusy(true)
    const err = await onSubmit(askCurrent ? form.current : null, form.next)
    setBusy(false)
    if (err?.field) showErrors({ [err.field]: err.message })
    else if (err) setFailure(err.message)
  }

  return (
    <form ref={formRef} onSubmit={submit} noValidate data-testid="password-form">
      <fieldset className="auth-fields" disabled={busy}>
        {/* Tells password managers which account to update. */}
        <input type="text" name="username" autoComplete="username" value={email ?? ''} readOnly hidden />
        {askCurrent && <PasswordField label="Mot de passe actuel" name="current" autoComplete="current-password" value={form.current} onChange={edit('current')} error={errors.current} autoFocus />}
        {askCurrent && currentAside}
        <PasswordField label="Nouveau mot de passe" name="next" autoComplete="new-password" value={form.next} onChange={edit('next')} error={errors.next} hint={`${MIN_PASSWORD_LENGTH} caractères minimum`} autoFocus={!askCurrent} />
        <PasswordField label="Confirmer le nouveau mot de passe" name="confirm" autoComplete="new-password" value={form.confirm} onChange={edit('confirm')} error={errors.confirm} />
        {failure && <Alert level="danger">{failure}</Alert>}
        <div className="grid-2">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>Annuler</button>
          <button type="submit" className="btn btn-primary">{busy ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </fieldset>
    </form>
  )
}
