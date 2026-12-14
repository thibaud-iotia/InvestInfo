import { expect, test } from '@playwright/test'
import { nav, withSeed } from './helpers'

test.beforeEach(async ({ page }) => {
  await withSeed(page)
})

test('accueil rempli : capacité, épargne et 3 derniers biens', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByTestId('capacity-card')).toBeVisible()
  await expect(page.getByTestId('savings-card')).toContainText('32 000 €')
  await expect(page.getByTestId('property-compact')).toHaveCount(3)
})

test('liste : recherche, filtre, duplication et suppression', async ({ page }) => {
  await page.goto('/#/biens')
  await expect(page.getByTestId('property-card')).toHaveCount(3)

  await page.getByLabel('Rechercher un bien').fill('lille')
  await expect(page.getByTestId('property-card')).toHaveCount(1)
  await page.getByLabel('Rechercher un bien').fill('')

  await page.getByRole('radio', { name: 'Meublé' }).click()
  await expect(page.getByTestId('property-card')).toHaveCount(2) // meublé + les deux
  await page.getByRole('radio', { name: 'Tous' }).click()

  await page.getByRole('button', { name: 'Actions pour T3 Lille' }).click()
  await page.getByRole('menuitem', { name: 'Dupliquer' }).click()
  await expect(page.getByTestId('property-card')).toHaveCount(4)

  await page.getByRole('button', { name: 'Actions pour T3 Lille (copie)' }).click()
  await page.getByRole('menuitem', { name: 'Supprimer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click()
  await expect(page.getByTestId('property-card')).toHaveCount(3)
})

test('réglages : thème sombre, export, import, tout effacer', async ({ page }) => {
  await page.goto('/#/reglages')
  await page.getByRole('radio', { name: 'Sombre' }).click()
  await expect(page.locator('html')).toHaveClass(/theme-dark/)
  await page.getByRole('radio', { name: 'Clair' }).click()
  await expect(page.locator('html')).not.toHaveClass(/theme-dark/)

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-btn').click()])
  expect(download.suggestedFilename()).toMatch(/^investinfo-.*\.json$/)
  const path = await download.path()

  await page.getByRole('button', { name: 'Tout effacer' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Tout effacer' }).click()
  await nav(page, 'Accueil').click()
  await expect(page.getByTestId('home-empty')).toBeVisible()

  await page.goto('/#/reglages')
  await page.getByTestId('import-input').setInputFiles(path)
  await expect(page.getByText('Import réussi : 3 bien(s)')).toBeVisible()
  await nav(page, 'Biens').click()
  await expect(page.getByTestId('property-card')).toHaveCount(3)
})

test('modifier une valeur par défaut', async ({ page }) => {
  await page.goto('/#/reglages')
  await page.getByRole('button', { name: /Vacance locative/ }).click()
  await page.getByLabel('Vacance', { exact: true }).fill('2')
  await expect(page.getByRole('button', { name: /Vacance locative/ })).toContainText('2 mois/an')
})

test('PWA : manifest et service worker présents', async ({ page }) => {
  await page.goto('/')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(href).toBeTruthy()
  const res = await page.request.get(href!)
  const manifest = await res.json()
  expect(manifest.display).toBe('standalone')
  expect(manifest.icons.length).toBeGreaterThan(1)
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1)
})
