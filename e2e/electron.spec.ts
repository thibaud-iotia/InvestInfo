import { _electron as electron, expect, test } from '@playwright/test'

// INVESTINFO_PACKAGED: path of a packaged executable to test instead of the local build.
const packaged = process.env.INVESTINFO_PACKAGED
// The very first start of a freshly built executable can take over 30 s on Windows.
const startTimeout = packaged ? 120_000 : 30_000

test('application desktop Electron : se lance et affiche l\'accueil', async () => {
  test.setTimeout(startTimeout + 30_000)
  // Own profile: the test needs an empty app and must not touch the data of an installed one.
  const profile = `--user-data-dir=${test.info().outputPath('profile')}`
  const app = await electron.launch({
    ...(packaged ? { executablePath: packaged, args: [profile] } : { args: [profile, process.cwd()] }),
    timeout: startTimeout,
  })
  const win = await app.firstWindow({ timeout: startTimeout })
  await expect(win.getByRole('heading', { name: 'Bienvenue sur InvestInfo' })).toBeVisible({ timeout: startTimeout })
  await win.getByRole('button', { name: 'Simuler un bien directement' }).click()
  await expect(win.getByTestId('simulator')).toBeVisible()
  await app.close()
})
