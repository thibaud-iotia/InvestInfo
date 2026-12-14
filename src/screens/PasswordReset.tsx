import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { PasswordForm } from '../components/PasswordForm'
import { Alert, TextField } from '../components/ui'
import { useAccount } from '../store/account'
import { BackBar } from './Account'

const heading = { font: '700 26px/1.15 var(--font-display)' }

/** Asks for the reset e-mail. Also where expired links land. */
export function ForgotPassword() {
  const acc = useAccount()
  const { state } = useLocation()
  const [email, setEmail] = useState<string>(state?.email ?? '')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!acc.enabled) return <Navigate to="/compte" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    setSentTo(null)
    const to = email.trim()
    if (!/.+@.+\..+/.test(to)) return setError('Saisissez une adresse e-mail valide.')
    setBusy(true)
    const err = await acc.requestPasswordReset(to)
    setBusy(false)
    if (err) setError(err)
    else setSentTo(to)
  }

  return (
    <form className="page page-auth" onSubmit={submit} noValidate data-testid="forgot-password">
      <BackBar title="Mot de passe" to="/compte" label="Compte" />
      <h1 style={heading}>Mot de passe oublié</h1>
      {acc.authLink?.kind === 'expired' && !sentTo && <Alert level="warning">Ce lien a expiré ou a déjà été utilisé. Demandez-en un nouveau.</Alert>}
      <p style={{ margin: 0, fontSize: 14 }}>Recevez par e-mail un lien pour choisir un nouveau mot de passe. Vous pouvez l'ouvrir sur n'importe quel appareil.</p>
      <TextField label="E-mail" type="email" value={email} onChange={setEmail} placeholder="vous@exemple.fr" testId="forgot-email" />
      {error && <Alert level="danger">{error}</Alert>}
      {/* Same message whether the account exists or not, so that the form does not reveal who has one. */}
      {sentTo && <Alert level="info">Si un compte existe pour {sentTo}, un e-mail vient d'être envoyé. Pensez à vérifier les indésirables.</Alert>}
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>{busy ? 'Envoi…' : sentTo ? "Renvoyer l'e-mail" : 'Envoyer le lien'}</button>
    </form>
  )
}

/** Opened by the link of the reset e-mail. */
export function ResetPassword() {
  const acc = useAccount()
  const navigate = useNavigate()
  const [done, setDone] = useState(false)
  const [email] = useState(acc.authLink?.kind === 'recovery' ? acc.authLink.email : null)

  if (!done && acc.authLink?.kind !== 'recovery') return <Navigate to="/compte/mot-de-passe-oublie" replace />

  return (
    <div className="page page-auth" data-testid="reset-password">
      <BackBar title="Mot de passe" to="/compte" label="Compte" />
      <h1 style={heading}>Nouveau mot de passe</h1>
      {done ? (
        <>
          <Alert level="info">Mot de passe modifié. Connectez-vous avec le nouveau, ici ou dans l'app installée.</Alert>
          <Link to="/compte" state={{ email, mode: 'connexion' }} className="btn btn-primary btn-lg btn-block">Se connecter</Link>
        </>
      ) : (
        <>
          {email && <p style={{ margin: 0, fontSize: 14 }}>Pour le compte <b>{email}</b>.</p>}
          <PasswordForm
            email={email}
            needsCurrent={false}
            onCancel={() => navigate('/compte')}
            onSubmit={async (_current, next) => {
              const err = await acc.resetPassword(next)
              if (!err) setDone(true)
              return err
            }}
          />
        </>
      )}
    </div>
  )
}
