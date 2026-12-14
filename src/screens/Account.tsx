import { ChevronLeft, CircleX, Eye, EyeOff, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Alert, ConfirmDialog, Segmented, TextField } from '../components/ui'
import { useAccount } from '../store/account'
import { useStore } from '../store/store'
import { timeAgo } from './Settings'

// Google sign-in redirects back to a web origin, which the desktop app (file://) does not have.
const isElectron = typeof navigator !== 'undefined' && /Electron/i.test(navigator.userAgent)

function BackBar({ title }: { title: string }) {
  const navigate = useNavigate()
  return (
    <div className="topbar">
      <button type="button" className="back" onClick={() => navigate('/reglages')}><ChevronLeft size={22} />Réglages</button>
      <span className="title">{title}</span>
      <span />
    </div>
  )
}

export function AccountAuth() {
  const acc = useAccount()
  const { data } = useStore()
  const navigate = useNavigate()
  const [mode, setMode] = useState<'creer' | 'connexion'>('creer')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [accept, setAccept] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ level: 'info' | 'danger'; text: string } | null>(null)

  if (acc.session) return <Navigate to="/compte/gestion" replace />

  const canSubmit = acc.enabled && /.+@.+\..+/.test(email) && password.length >= 8 && (mode === 'connexion' || accept)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setBusy(true)
    setMsg(null)
    const err = mode === 'creer' ? await acc.signUp(email, password) : await acc.signIn(email, password)
    setBusy(false)
    if (err === 'CONFIRM_EMAIL') setMsg({ level: 'info', text: `Un e-mail de confirmation a été envoyé à ${email}. Cliquez sur le lien puis connectez-vous.` })
    else if (err) setMsg({ level: 'danger', text: err })
    else navigate('/reglages')
  }

  const count = data.properties.length

  return (
    <form className="page page-auth" onSubmit={submit} data-testid="account-auth">
      <BackBar title="Compte" />
      <h1 style={{ font: '700 26px/1.15 var(--font-display)' }}>Sauvegardez et synchronisez</h1>
      <p style={{ margin: 0, fontSize: 14 }}>Un compte est facultatif : l'app marche aussi sans. Il sert à retrouver vos données sur tous vos appareils.</p>
      {!acc.enabled && (
        <Alert level="warning" title="Comptes pas encore activés">
          Cette version de l'app n'est pas reliée au service de comptes. Vos données restent enregistrées sur cet appareil.
          {import.meta.env.DEV && ' Développeur : renseignez VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY dans .env.local (voir README).'}
        </Alert>
      )}
      <fieldset className="auth-fields" disabled={!acc.enabled}>
      <Segmented label="Mode" value={mode} onChange={setMode} options={[{ value: 'creer', label: 'Créer un compte' }, { value: 'connexion', label: 'Se connecter' }]} />
      <TextField label="E-mail" type="email" value={email} onChange={setEmail} placeholder="vous@exemple.fr" testId="auth-email" />
      <div className="field">
        <label className="field-label" htmlFor="auth-password">Mot de passe</label>
        <div className="control">
          <input id="auth-password" data-testid="auth-password" type={show ? 'text' : 'password'} autoComplete={mode === 'creer' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" className="help-btn" aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} onClick={() => setShow((v) => !v)}>{show ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </div>
        <span className="field-hint">8 caractères minimum</span>
      </div>
      {mode === 'creer' && (
        <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start', fontSize: 13, cursor: 'pointer' }}>
          <input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} style={{ width: 20, height: 20, marginTop: 1, accentColor: 'var(--red-500)' }} />
          J'accepte les conditions et la politique de confidentialité
        </label>
      )}
      {msg && <Alert level={msg.level}>{msg.text}</Alert>}
      <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!canSubmit || busy}>{mode === 'creer' ? 'Créer mon compte' : 'Se connecter'}</button>
      {!isElectron && (
        <>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12, color: 'var(--text-muted)' }}><hr className="divider" style={{ flex: 1 }} />ou<hr className="divider" style={{ flex: 1 }} /></div>
          <button type="button" className="btn btn-secondary btn-lg btn-block" onClick={async () => { const e = await acc.signInWithGoogle(); if (e) setMsg({ level: 'danger', text: e }) }}>
            <b style={{ fontFamily: 'var(--font-display)' }}>G</b>Continuer avec Google
          </button>
        </>
      )}
      </fieldset>
      {acc.enabled && count > 0 && <Alert level="info">Vos données actuelles (profil, {count} bien{count > 1 ? 's' : ''}) seront envoyées vers votre compte.</Alert>}
      <button type="button" className="btn btn-ghost btn-lg" onClick={() => navigate('/reglages')}>Continuer sans compte</button>
    </form>
  )
}

export function AccountManage() {
  const acc = useAccount()
  const { data, mutate } = useStore()
  const [pwd, setPwd] = useState<string | null>(null)
  const [pwdMsg, setPwdMsg] = useState<{ level: 'info' | 'danger'; text: string } | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteErr, setDeleteErr] = useState<string | null>(null)
  const navigate = useNavigate()

  if (!acc.enabled) return <Navigate to="/reglages" replace />
  if (!acc.session) return <Navigate to="/compte" replace />

  return (
    <div className="page page-narrow" data-testid="account-manage">
      <BackBar title="Mon compte" />
      <section className="card">
        <h2 className="card-title" style={{ fontSize: 16 }}>Identité</h2>
        <div className="kv"><span className="muted">E-mail</span><b>{acc.email}</b></div>
        <div className="kv">
          <span className="muted">Mot de passe</span>
          <span>•••••••••• · <button type="button" className="link-btn" onClick={() => setPwd('')}>Modifier</button></span>
        </div>
        {pwd !== null && (
          <form
            style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            onSubmit={async (e) => {
              e.preventDefault()
              const err = await acc.updatePassword(pwd)
              setPwdMsg(err ? { level: 'danger', text: err } : { level: 'info', text: 'Mot de passe modifié.' })
              if (!err) setPwd(null)
            }}
          >
            <TextField label="Nouveau mot de passe" type="password" value={pwd} onChange={setPwd} />
            <button type="submit" className="btn btn-secondary" disabled={pwd.length < 8}>Enregistrer</button>
          </form>
        )}
        {pwdMsg && <Alert level={pwdMsg.level}>{pwdMsg.text}</Alert>}
      </section>

      <section className="card">
        <div className="row-between">
          <h2 className="card-title" style={{ fontSize: 16 }}>Synchronisation</h2>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 13 }}>
            <input type="checkbox" role="switch" checked={data.sync.enabled} onChange={(e) => mutate((d) => ({ ...d, sync: { ...d.sync, enabled: e.target.checked } }))} style={{ width: 20, height: 20, accentColor: 'var(--green-400)' }} />
            {data.sync.enabled ? 'Activée' : 'Désactivée'}
          </label>
        </div>
        <div className="kv"><span className="muted">Dernière synchro</span><b>{timeAgo(data.sync.lastSyncedAt)}</b></div>
        {acc.error && <Alert level="danger">{acc.error}</Alert>}
        <button type="button" className="btn btn-secondary btn-block" disabled={acc.status === 'syncing'} onClick={() => void acc.syncNow()}>
          <RefreshCw size={16} aria-hidden />{acc.status === 'syncing' ? 'Synchronisation…' : 'Synchroniser maintenant'}
        </button>
      </section>

      {acc.conflicts.map((c) => (
        <section key={c.id} className="alert-danger" style={{ borderRadius: 'var(--radius-lg)', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }} data-testid="conflict">
          <span style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 13, color: 'var(--text-heading)' }}>
            <CircleX size={16} style={{ color: 'var(--red-600)' }} aria-hidden />
            <span><b>Conflit</b> sur « {c.name} » : modifié sur 2 appareils.</span>
          </span>
          <div className="grid-2">
            <button type="button" className="btn btn-secondary" onClick={() => acc.resolveConflict(c.id, 'local')}>Garder cet appareil</button>
            <button type="button" className="btn btn-secondary" onClick={() => acc.resolveConflict(c.id, 'remote')}>Garder le cloud</button>
          </div>
        </section>
      ))}

      <button type="button" className="btn btn-secondary btn-lg btn-block" onClick={async () => { await acc.signOut(); navigate('/reglages') }}>Se déconnecter</button>

      <section className="card" style={{ border: '1.5px solid var(--red-500)' }}>
        <h2 className="card-title" style={{ fontSize: 16, color: 'var(--red-600)' }}>Zone sensible</h2>
        <p style={{ margin: 0, fontSize: 13 }}>Supprime le compte et les données en ligne. Les données sur cet appareil restent.</p>
        <button type="button" className="btn btn-outline btn-block" onClick={() => setConfirmDelete(true)}>Supprimer mon compte</button>
        {deleteErr && <Alert level="danger">{deleteErr}</Alert>}
      </section>

      <ConfirmDialog
        open={confirmDelete}
        title="Supprimer votre compte ?"
        confirmLabel="Supprimer définitivement"
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setConfirmDelete(false)
          const err = await acc.deleteAccount()
          if (err) setDeleteErr(err)
          else navigate('/reglages')
        }}
      >
        Le compte et toutes les données en ligne seront supprimés. Cette action est irréversible.
      </ConfirmDialog>
    </div>
  )
}
