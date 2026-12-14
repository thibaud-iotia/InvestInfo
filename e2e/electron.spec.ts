import { _electron as electron, expect, test } from '@playwright/test'

test('application desktop Electron : se lance et affiche l\'accueil', async () => {
  const app = await electron.launch({ args: [process.cwd()] })
  const win = await app.firstWindow()
  await expect(win.getByRole('heading', { name: 'Bienvenue sur InvestInfo' })).toBeVisible()
  await win.getByRole('button', { name: 'Simuler un bien directement' }).click()
  await expect(win.getByTestId('simulator')).toBeVisible()
  await app.close()
})
