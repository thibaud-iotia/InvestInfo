import { expect, test, type Page } from '@playwright/test'
import { isDesktop, nav, withSeed } from './helpers'

// The service worker would hide requests from page.route().
test.use({ serviceWorkers: 'block' })

const APP = 'http://localhost:4174/'
const user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'alex@exemple.fr', identities: [{ id: 'x' }], app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' }

/** Stands in for the Supabase project; returns the properties pushed by the sync. */
async function fakeSupabase(page: Page, { confirmEmail }: { confirmEmail: boolean }) {
  const pushed: { id: string }[] = []
  const json = (body: unknown, status = 200) => ({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: JSON.stringify(body) })
  await page.route('https://supabase.test/**', async (route) => {
    const req = route.request()
    const { pathname } = new URL(req.url())
    if (pathname === '/auth/v1/signup') {
      expect(req.postDataJSON()).toMatchObject({ email: user.email, password: 'motdepasse1' })
      const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url')
      const exp = Math.floor(Date.now() / 1000) + 3600
      const access_token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, exp })}.c2ln`
      return route.fulfill(json(confirmEmail ? user : { access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user }))
    }
    if (pathname === '/rest/v1/properties' && req.method() === 'POST') pushed.push(...req.postDataJSON())
    return route.fulfill(json([], req.method() === 'POST' ? 201 : 200))
  })
  return pushed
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
  await page.getByTestId('auth-password').fill('motdepasse1')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
}

test('créer un compte : connecté, et les biens locaux sont envoyés', async ({ page }) => {
  const pushed = await fakeSupabase(page, { confirmEmail: false })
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
