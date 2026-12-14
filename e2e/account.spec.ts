import { expect, test, type Page } from '@playwright/test'
import { isDesktop, nav, withSeed } from './helpers'

// The service worker would hide requests from page.route().
test.use({ serviceWorkers: 'block' })

const APP = 'http://localhost:4174/'
const PASSWORD = 'motdepasse1'
const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'alex@exemple.fr', identities: [{ id: 'x', provider: 'email' }], app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }

/** Stands in for the Supabase project; returns the properties pushed by the sync, the password changes and the reset requests. */
async function fakeSupabase(page: Page, { confirmEmail = false, provider = 'email', updateError, recoverError, linkDead = false }: { confirmEmail?: boolean; provider?: string; updateError?: string; recoverError?: string; linkDead?: boolean } = {}) {
  const pushed: { id: string }[] = []
  const passwordUpdates: { password: string; current_password?: string }[] = []
  const recoverRequests: { email: string; redirectTo: string | null; codeChallenge: string | null }[] = []
  let identities = [{ id: 'x', provider }]
  const json = (body: unknown, status = 200) => ({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('https://supabase.test/**', async (route) => {
    const req = route.request()
    const { pathname, searchParams } = new URL(req.url())
    const session = () => {
      const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
      const exp = Math.floor(Date.now() / 1000) + 3600
      const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp })}.c2ln`
      return { access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user: { ...user, identities } }
    }
    if (pathname === '/auth/v1/signup') {
      expect(req.postDataJSON()).toMatchObject({ email: user.email, password: PASSWORD })
      return route.fulfill(json(confirmEmail ? user : session()))
    }
    if (pathname === '/auth/v1/token') {
      const { email, password } = req.postDataJSON()
      if (email === user.email && password === PASSWORD) return route.fulfill(json(session()))
      return route.fulfill(json({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400))
    }
    if (pathname === '/auth/v1/recover') {
      const body = req.postDataJSON()
      recoverRequests.push({ email: body.email, redirectTo: searchParams.get('redirect_to'), codeChallenge: body.code_challenge })
      return route.fulfill(recoverError ? json({ code: 429, error_code: recoverError, msg: recoverError }, 429) : json({}))
    }
    if (pathname === '/auth/v1/user' && req.method() === 'GET') {
      return route.fulfill(linkDead ? json({ code: 403, error_code: 'session_not_found', msg: 'Session not found' }, 403) : json({ ...user, identities }))
    }
    if (pathname === '/auth/v1/user' && req.method() === 'PUT') {
      if (updateError) return route.fulfill(json({ code: 422, error_code: updateError, msg: updateError }, 422))
      passwordUpdates.push(req.postDataJSON())
      identities = [{ id: 'x', provider: 'email' }]
      return route.fulfill(json({ ...user, identities }))
    }
    if (pathname === '/rest/v1/properties' && req.method() === 'POST') pushed.push(...req.postDataJSON())
    return route.fulfill(json([], req.method() === 'POST' ? 201 : 200))
  })
  return { pushed, passwordUpdates, recoverRequests }
}

async function openSignUp(page: Page) {
  if (isDesktop(page)) await page.getByTestId('sidebar-account').click()
  else {
    await nav(page, 'Réglages').click()
    await page.getByTestId('account-row').click()
  }
  await expect(page.getByTestId('account-auth')).toBeVisible()
}

async function fillSignUp(page: Page) {
  await page.getByTestId('auth-email').fill(user.email)
  await page.getByTestId('auth-password').fill(PASSWORD)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
}

test('créer un compte : connecté, et les biens locaux sont envoyés', async ({ page }) => {
  const { pushed } = await fakeSupabase(page)
  await withSeed(page)
  await page.goto(APP)
  await openSignUp(page)
  await fillSignUp(page)
  await expect(page.getByTestId('account-manage')).toContainText(user.email)
  await expect.poll(() => pushed.map((p) => p.id).sort()).toEqual(['p1', 'p2', 'p3'])
})

test('créer un compte : demande de confirmer l\'e-mail', async ({ page }) => {
  await fakeSupabase(page, { confirmEmail: true })
  await withSeed(page)
  await page.goto(APP)
  await openSignUp(page)
  await fillSignUp(page)
  await expect(page.getByText(`Un e-mail de confirmation a été envoyé à ${user.email}`)).toBeVisible()
})

test('l\'entrée compte est visible même sans Supabase configuré, dès l\'accueil vide', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'Créer un compte ou se connecter' }).first().click()
  await expect(page.getByTestId('account-auth')).toBeVisible()
})

test.describe('changer le mot de passe', () => {
  const NEW = 'nouveau-mdp-2'
  const field = (page: Page, label: string) => page.getByLabel(label, { exact: true })

  async function openForm(page: Page, button = 'Modifier') {
    await withSeed(page)
    await page.goto(APP)
    await openSignUp(page)
    await fillSignUp(page)
    await page.getByTestId('account-manage').getByRole('button', { name: button, exact: true }).click()
    await expect(page.getByTestId('password-form')).toBeVisible()
  }

  async function fillForm(page: Page, { current, next = NEW, confirm = next }: { current?: string; next?: string; confirm?: string }) {
    if (current !== undefined) await field(page, 'Mot de passe actuel').fill(current)
    await field(page, 'Nouveau mot de passe').fill(next)
    await field(page, 'Confirmer le nouveau mot de passe').fill(confirm)
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  }

  test('avec le bon mot de passe actuel', async ({ page }) => {
    const { passwordUpdates } = await fakeSupabase(page)
    await openForm(page)
    await expect(field(page, 'Mot de passe actuel')).toBeFocused()
    await fillForm(page, { current: PASSWORD })
    await expect(page.getByText('Mot de passe modifié. Vos autres appareils devront se reconnecter.')).toBeVisible()
    await expect(page.getByTestId('password-form')).toBeHidden()
    expect(passwordUpdates).toHaveLength(1)
    expect(passwordUpdates[0]).toMatchObject({ password: NEW, current_password: PASSWORD })
  })

  test('mauvais mot de passe actuel : refusé, sans perdre la saisie ni la session, puis corrigé', async ({ page }) => {
    const { passwordUpdates } = await fakeSupabase(page)
    await openForm(page)
    await fillForm(page, { current: 'pas-le-bon' })
    await expect(page.getByText('Mot de passe actuel incorrect.')).toBeVisible()
    await expect(field(page, 'Mot de passe actuel')).toBeFocused()
    await expect(field(page, 'Nouveau mot de passe')).toHaveValue(NEW)
    await expect(page.getByTestId('account-manage')).toContainText(user.email)
    expect(passwordUpdates).toEqual([])

    await field(page, 'Mot de passe actuel').fill(PASSWORD)
    await expect(page.getByText('Mot de passe actuel incorrect.')).toBeHidden()
    await page.keyboard.press('Enter')
    await expect(page.getByText('Mot de passe modifié.')).toBeVisible()
    expect(passwordUpdates).toHaveLength(1)
  })

  test('erreurs de saisie affichées sous les champs, sans appel au serveur', async ({ page }) => {
    const { passwordUpdates } = await fakeSupabase(page)
    await openForm(page)
    await fillForm(page, { next: 'court', confirm: 'autre' })
    await expect(field(page, 'Mot de passe actuel')).toHaveAccessibleDescription('Saisissez votre mot de passe actuel.')
    await expect(field(page, 'Nouveau mot de passe')).toHaveAccessibleDescription('Le mot de passe doit contenir au moins 8 caractères.')
    await expect(field(page, 'Confirmer le nouveau mot de passe')).toHaveAccessibleDescription('Les deux mots de passe ne correspondent pas.')
    expect(passwordUpdates).toEqual([])
  })

  test('nouveau mot de passe refusé par le serveur', async ({ page }) => {
    await fakeSupabase(page, { updateError: 'weak_password' })
    await openForm(page)
    await fillForm(page, { current: PASSWORD })
    await expect(field(page, 'Nouveau mot de passe')).toHaveAccessibleDescription(/Mot de passe trop faible/)
    await expect(field(page, 'Nouveau mot de passe')).toBeFocused()
  })

  test('afficher la saisie, puis annuler efface tout', async ({ page }) => {
    await fakeSupabase(page)
    await openForm(page)
    await field(page, 'Nouveau mot de passe').fill(NEW)
    await page.getByRole('button', { name: 'Afficher : Nouveau mot de passe', exact: true }).click()
    await expect(field(page, 'Nouveau mot de passe')).toHaveAttribute('type', 'text')
    await page.getByRole('button', { name: 'Annuler' }).click()
    await expect(page.getByTestId('password-form')).toBeHidden()
    await page.getByRole('button', { name: 'Modifier', exact: true }).click()
    await expect(field(page, 'Nouveau mot de passe')).toHaveValue('')
  })

  test('compte Google : définit un premier mot de passe, sans demander l\'ancien', async ({ page }) => {
    const { passwordUpdates } = await fakeSupabase(page, { provider: 'google' })
    await openForm(page, 'Définir')
    await expect(field(page, 'Mot de passe actuel')).toHaveCount(0)
    await fillForm(page, {})
    await expect(page.getByText('Mot de passe défini.')).toBeVisible()
    expect(passwordUpdates[0]).not.toHaveProperty('current_password')
    await expect(page.getByRole('button', { name: 'Modifier', exact: true })).toBeVisible()
  })

  test('compte pris pour un compte Google : le serveur exige l\'ancien, le champ apparaît', async ({ page }) => {
    await fakeSupabase(page, { provider: 'google', updateError: 'current_password_required' })
    await openForm(page, 'Définir')
    await fillForm(page, {})
    await expect(field(page, 'Mot de passe actuel')).toBeFocused()
    await expect(field(page, 'Mot de passe actuel')).toHaveAccessibleDescription('Saisissez votre mot de passe actuel.')
  })
})

test.describe('mot de passe oublié', () => {
  const NEW = 'nouveau-mdp-2'
  const field = (page: Page, label: string) => page.getByLabel(label, { exact: true })

  /** Where Supabase sends the browser after a click on the link of the e-mail. */
  function resetLink() {
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const exp = Math.floor(Date.now() / 1000) + 3600
    return `${APP}#access_token=${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, email: user.email, exp })}.c2ln&expires_in=3600&refresh_token=r2&token_type=bearer&type=recovery`
  }

  async function fillNew(page: Page) {
    await field(page, 'Nouveau mot de passe').fill(NEW)
    await field(page, 'Confirmer le nouveau mot de passe').fill(NEW)
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click()
  }

  test('demander le lien depuis la connexion', async ({ page }) => {
    const { recoverRequests } = await fakeSupabase(page)
    await withSeed(page)
    await page.goto(APP)
    await openSignUp(page)
    await expect(page.getByRole('link', { name: 'Mot de passe oublié ?' })).toHaveCount(0)
    await page.getByRole('radio', { name: 'Se connecter' }).click()
    await page.getByTestId('auth-email').fill(user.email)
    await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click()
    await expect(page.getByTestId('forgot-email')).toHaveValue(user.email)
    await page.getByRole('button', { name: 'Envoyer le lien' }).click()
    await expect(page.getByText(`Si un compte existe pour ${user.email}`)).toBeVisible()
    await expect(page.getByRole('button', { name: "Renvoyer l'e-mail" })).toBeVisible()
    // No PKCE challenge: the link has to open on any device.
    expect(recoverRequests).toEqual([{ email: user.email, redirectTo: APP, codeChallenge: null }])
  })

  test('demander le lien depuis le changement de mot de passe', async ({ page }) => {
    await fakeSupabase(page)
    await withSeed(page)
    await page.goto(APP)
    await openSignUp(page)
    await fillSignUp(page)
    await page.getByRole('button', { name: 'Modifier', exact: true }).click()
    await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click()
    await expect(page.getByTestId('forgot-email')).toHaveValue(user.email)
  })

  test('e-mail invalide, puis trop de demandes', async ({ page }) => {
    const { recoverRequests } = await fakeSupabase(page, { recoverError: 'over_email_send_rate_limit' })
    await page.goto(`${APP}#/compte/mot-de-passe-oublie`)
    await page.getByTestId('forgot-email').fill('alex')
    await page.getByRole('button', { name: 'Envoyer le lien' }).click()
    await expect(page.getByText('Saisissez une adresse e-mail valide.')).toBeVisible()
    expect(recoverRequests).toEqual([])
    await page.getByTestId('forgot-email').fill(user.email)
    await page.getByRole('button', { name: 'Envoyer le lien' }).click()
    await expect(page.getByText('Trop de demandes. Réessayez dans quelques minutes.')).toBeVisible()
  })

  test('ouvrir le lien sur un appareil neuf, choisir un mot de passe, puis se connecter', async ({ page }) => {
    const { pushed, passwordUpdates } = await fakeSupabase(page)
    await withSeed(page)
    await page.goto(resetLink())
    await expect(page.getByTestId('reset-password')).toContainText(user.email)
    expect(page.url()).toBe(`${APP}#/compte/nouveau-mot-de-passe`)
    await expect(field(page, 'Mot de passe actuel')).toHaveCount(0)
    await fillNew(page)
    await expect(page.getByText('Mot de passe modifié. Connectez-vous avec le nouveau')).toBeVisible()
    expect(passwordUpdates).toHaveLength(1)
    expect(passwordUpdates[0]).toMatchObject({ password: NEW })
    // The link alone must not sign the app in, nor send the local data.
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('sb-')))).toEqual([])
    expect(pushed).toEqual([])
    await page.getByRole('link', { name: 'Se connecter', exact: true }).click()
    await expect(page.getByTestId('auth-email')).toHaveValue(user.email)
    await expect(page.getByRole('radio', { name: 'Se connecter' })).toBeChecked()
  })

  test('appareil déjà connecté au compte : déconnecté après la réinitialisation', async ({ page }) => {
    await fakeSupabase(page)
    await withSeed(page)
    await page.goto(APP)
    await openSignUp(page)
    await fillSignUp(page)
    await expect(page.getByTestId('account-manage')).toBeVisible()
    await page.goto('about:blank')
    await page.goto(resetLink())
    await fillNew(page)
    await page.getByRole('link', { name: 'Se connecter', exact: true }).click()
    await expect(page.getByTestId('account-auth')).toBeVisible()
  })

  test("lien expiré : propose d'en demander un autre", async ({ page }) => {
    await fakeSupabase(page)
    await page.goto(`${APP}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb=`)
    await expect(page.getByTestId('forgot-password')).toContainText('Ce lien a expiré ou a déjà été utilisé.')
  })

  test("lien révoqué entre-temps : refusé à l'enregistrement", async ({ page }) => {
    const { passwordUpdates } = await fakeSupabase(page, { linkDead: true })
    await page.goto(resetLink())
    await fillNew(page)
    await expect(page.getByRole('alert')).toContainText('Ce lien a expiré ou a déjà été utilisé.')
    expect(passwordUpdates).toEqual([])
  })

  test('écran de réinitialisation sans lien : renvoie vers la demande', async ({ page }) => {
    await fakeSupabase(page)
    await page.goto(`${APP}#/compte/nouveau-mot-de-passe`)
    await expect(page.getByTestId('forgot-password')).toBeVisible()
  })
})
