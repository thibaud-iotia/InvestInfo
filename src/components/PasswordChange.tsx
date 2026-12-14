import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAccount } from '../store/account'
import { PasswordForm } from './PasswordForm'
import { Alert } from './ui'

/** "Mot de passe" line of the account screen, with its form. */
export function PasswordChange() {
  const acc = useAccount()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState<string | null>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)

  const close = () => {
    setOpen(false)
    toggleRef.current?.focus()
  }

  const submit = async (current: string | null, next: string) => {
    const hadPassword = acc.hasPassword
    setBusy(true)
    const err = await acc.changePassword(current, next)
    setBusy(false)
    if (err) return err
    setSuccess(`Mot de passe ${hadPassword ? 'modifié' : 'défini'}. Vos autres appareils devront se reconnecter.`)
    close()
    return null
  }

  return (
    <>
      <div className="kv">
        <span className="muted">Mot de passe</span>
        <span>
          {acc.hasPassword ? '••••••••••' : 'Non défini'} ·{' '}
          <button ref={toggleRef} type="button" className="link-btn" aria-expanded={open} disabled={busy} onClick={() => { if (open) close(); else { setSuccess(null); setOpen(true) } }}>
            {acc.hasPassword ? 'Modifier' : 'Définir'}
          </button>
        </span>
      </div>
      {open && !acc.hasPassword && <p className="small" style={{ margin: 0 }}>Vous vous connectez avec Google. Un mot de passe vous permettra aussi de vous connecter avec votre e-mail.</p>}
      {open && (
        <PasswordForm
          email={acc.email}
          needsCurrent={acc.hasPassword}
          onSubmit={submit}
          onCancel={close}
          currentAside={<Link to="/compte/mot-de-passe-oublie" state={{ email: acc.email }} className="link-btn" style={{ alignSelf: 'flex-start' }}>Mot de passe oublié ?</Link>}
        />
      )}
      {success && <Alert level="info">{success}</Alert>}
    </>
  )
}
