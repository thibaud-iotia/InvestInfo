import { useEffect } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import { AccountAuth, AccountManage } from './screens/Account'
import { Home } from './screens/Home'
import { ForgotPassword, ResetPassword } from './screens/PasswordReset'
import { ProfileView, ProfileWizard } from './screens/Profile'
import { PropertyList } from './screens/PropertyList'
import { Results } from './screens/Results'
import { Settings } from './screens/Settings'
import { NewProperty, Simulator } from './screens/Simulator'
import { AccountProvider } from './store/account'
import { StoreProvider, useStore } from './store/store'

function ThemeSync() {
  const { data } = useStore()
  const theme = data.settings.theme
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = theme === 'sombre' || (theme === 'auto' && mq.matches)
      document.documentElement.classList.toggle('theme-dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#08080C' : '#F7F7FB')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
  return null
}

export default function App() {
  return (
    <StoreProvider>
      <AccountProvider>
        <ThemeSync />
        <HashRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<Home />} />
              <Route path="profil" element={<ProfileView />} />
              <Route path="profil/assistant" element={<ProfileWizard />} />
              <Route path="biens" element={<PropertyList />} />
              <Route path="biens/nouveau" element={<NewProperty />} />
              <Route path="biens/:id" element={<Simulator />} />
              <Route path="biens/:id/resultats" element={<Results />} />
              <Route path="reglages" element={<Settings />} />
              <Route path="compte" element={<AccountAuth />} />
              <Route path="compte/gestion" element={<AccountManage />} />
              <Route path="compte/mot-de-passe-oublie" element={<ForgotPassword />} />
              <Route path="compte/nouveau-mot-de-passe" element={<ResetPassword />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </HashRouter>
      </AccountProvider>
    </StoreProvider>
  )
}
