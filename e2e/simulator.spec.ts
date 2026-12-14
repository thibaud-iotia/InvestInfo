import { expect, test } from '@playwright/test'
import { clickSave, isDesktop, liveCashflow, nav, openSection, withSeed } from './helpers'

test.describe('Parcours B — analyser une annonce', () => {
  test.beforeEach(async ({ page }) => {
    await withSeed(page)
  })

  test('saisie, résultats en direct, enregistrement', async ({ page }) => {
    await page.goto('/#/biens/nouveau')
    await expect(page.getByTestId('simulator')).toBeVisible()

    await page.getByTestId('prop-name').fill('T2 Bordeaux')
    await page.getByTestId('prop-city').fill('Bordeaux')
    await openSection(page, 'achat')
    await page.getByTestId('prop-price').fill('150000')
    await expect(page.getByTestId('prop-notary')).toHaveValue('12 000')
    await expect(page.getByTestId('total-cost')).toHaveText('162 000 €')

    await openSection(page, 'location')
    await page.getByTestId('prop-rent').fill('700')
    const before = await liveCashflow(page).textContent()
    await page.getByTestId('prop-rent').fill('900')
    await expect(liveCashflow(page)).not.toHaveText(before ?? '')

    await openSection(page, 'financement')
    await page.getByTestId('prop-down').fill('30000')
    await expect(page.getByTestId('monthly-credit')).toContainText('€')

    await clickSave(page)
    await expect(page.getByText('Bien enregistré')).toBeVisible()

    // Mobile: the simulator is full screen, go back with the top bar.
    if (isDesktop(page)) await nav(page, 'Biens').click()
    else await page.locator('.topbar .back').click()
    await expect(page.getByTestId('property-card').filter({ hasText: 'T2 Bordeaux' })).toBeVisible()
  })

  test('nu / meublé / les deux : compare les 4 régimes et met en avant le meilleur', async ({ page }) => {
    await page.goto('/#/biens/p1')
    await openSection(page, 'location')
    await page.getByRole('radiogroup', { name: 'Type de location' }).getByRole('radio', { name: 'Les deux' }).click()
    await expect(page.getByTestId('prop-rent-furnished')).toBeVisible()

    await openSection(page, 'fiscalite')
    const regimes = page.getByRole('radiogroup', { name: 'Régime fiscal' }).getByRole('radio')
    await expect(regimes).toHaveCount(4)
    await expect(page.getByText('· le plus favorable')).toHaveCount(1)

    if (isDesktop(page)) await page.getByRole('button', { name: 'Voir le détail' }).click()
    else await page.getByTestId('result-sheet').getByRole('link', { name: 'Voir le détail' }).click()

    await expect(page.getByTestId('results')).toBeVisible()
    const table = page.getByTestId('regime-table')
    for (const name of ['Micro-foncier', 'Réel foncier', 'Micro-BIC', 'LMNP réel']) await expect(table).toContainText(name)
    await expect(table.getByTestId('best-regime')).toContainText('Meilleur')
    await expect(page.getByTestId('tile-netnet')).toContainText('%')
    await expect(page.getByTestId('capacity-impact')).toBeVisible()
    await expect(page.getByTestId('capacity-verdict')).toHaveText(/Finançable|Limite|Au-dessus des 35 %/)
  })

  test('choisir un autre régime que le meilleur', async ({ page }) => {
    await page.goto('/#/biens/p1')
    await openSection(page, 'fiscalite')
    const radios = page.getByRole('radiogroup', { name: 'Régime fiscal' }).getByRole('radio')
    const states = await radios.evaluateAll((els) => els.map((e) => e.getAttribute('aria-checked')))
    const target = radios.nth(states.indexOf('false'))
    await target.click()
    await expect(target).toHaveAttribute('aria-checked', 'true')
  })

  test('alerte DPE G bloquante', async ({ page }) => {
    await page.goto('/#/biens/p1')
    await openSection(page, 'bien')
    await page.getByTestId('prop-dpe').selectOption('G')
    await expect(page.getByRole('alert').filter({ hasText: 'Location interdite en G' }).first()).toBeVisible()
  })

  test('verdict toujours porté par une icône et un mot', async ({ page }) => {
    await page.goto('/#/biens/p2/resultats')
    await expect(page.getByTestId('results-verdict')).toHaveText(/Autofinancé|Effort modéré|Effort important/)
    await expect(page.getByTestId('results-verdict').locator('svg')).toHaveCount(1)
  })
})
