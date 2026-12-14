import { Building2, CloudCheck, House, Settings, UserRound } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAccount } from '../store/account'

const NAV = [
  { to: '/', label: 'Accueil', icon: House, end: true },
  { to: '/profil', label: 'Mon profil', icon: UserRound },
  { to: '/biens', label: 'Biens', icon: Building2 },
  { to: '/reglages', label: 'Réglages', icon: Settings },
]

export function Logo() {
  return (
    <div className="logo">
      <div className="logo-mark" aria-hidden>i</div>
      <span className="logo-text">Invest<span>Info</span></span>
    </div>
  )
}

function AccountLink() {
  const { session, email, status } = useAccount()
  const sync = status === 'syncing' ? 'Synchronisation…' : status === 'error' ? 'Erreur de synchro' : status === 'offline' ? 'Hors ligne' : 'Compte connecté'
  const Icon = session ? CloudCheck : UserRound
  return (
    <NavLink to={session ? '/compte/gestion' : '/compte'} className="account-link" data-testid="sidebar-account">
      <Icon size={20} aria-hidden />
      <span><b>{session ? email : 'Créer un compte'}</b>{session ? sync : 'ou se connecter'}</span>
    </NavLink>
  )
}

export function Shell() {
  const { pathname } = useLocation()
  // Full-screen flows hide the mobile tab bar.
  const hideTabs = pathname.startsWith('/profil/assistant') || /^\/biens\/[^/]+$/.test(pathname)
  return (
    <div className="shell">
      <aside className="sidebar">
        <Logo />
        <nav aria-label="Navigation principale">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={20} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <AccountLink />
      </aside>
      <div className="main">
        <Outlet />
      </div>
      {!hideTabs && (
        <nav className="tabbar" aria-label="Navigation">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon size={22} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
