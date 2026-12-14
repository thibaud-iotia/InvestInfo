import { expect, test } from '@playwright/test'
import { nav } from './helpers'

test.describe('Parcours A — première ouverture', () => {
  test('écran vide puis assistant profil en 4 étapes', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByTestId('home-empty')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Bienvenue sur InvestInfo' })).toBeVisible()

    await page.getByRole('button', { name: 'Renseigner mon profil' }).click()
    await expect(page.getByTestId('wizard-step')).toHaveText('ÉTAPE 1 SUR 4')

    // Step 1: couple, TMI 30 %
    await page.getByRole('radio', { name: 'Couple' }).click()
    await page.getByRole('radio', { name: '30 %' }).click()
    await page.getByRole('button', { name: 'Suivant' }).click()

    // Step 2: two incomes
    await expect(page.getByTestId('wizard-step')).toHaveText('ÉTAPE 2 SUR 4')
    await page.getByRole('button', { name: 'Ajouter un revenu' }).click()
    await page.getByTestId('income-label').fill('Salaire Alex')
    await page.getByTestId('income-amount').fill('2450')
    await page.getByRole('button', { name: 'Valider' }).click()
    await page.getByRole('button', { name: 'Ajouter un revenu' }).click()
    await page.getByTestId('income-amount').fill('1900')
    await page.getByLabel('Type de revenu').selectOption('CDD / intérim')
    await expect(page.getByText('Les banques retiennent moins les revenus CDD / intérim')).toBeVisible()
    await page.getByRole('button', { name: 'Valider' }).click()
    await expect(page.getByTestId('income-total')).toHaveText('4 350 €')
    await page.getByRole('button', { name: 'Suivant' }).click()

    // Step 3: tenant, one car loan
    await page.getByLabel('Loyer mensuel').fill('900')
    await page.getByRole('button', { name: 'Suivant' }).click()

    // Step 4: savings
    await page.getByTestId('savings').fill('32000')
    await page.getByRole('button', { name: 'Terminer' }).click()

    await expect(page.getByTestId('capacity-card')).toBeVisible()
    await expect(page.getByTestId('debt-ratio')).toHaveText('0,0 %')
    await expect(page.getByTestId('living')).toHaveText('3 450 €')

    // Persisted after reload
    await page.reload()
    await expect(page.getByTestId('capacity-card')).toBeVisible()
    await nav(page, 'Mon profil').click()
    await expect(page.getByTestId('profile')).toBeVisible()
  })

  test('simuler un bien directement sans profil', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Simuler un bien directement' }).click()
    await expect(page.getByTestId('simulator')).toBeVisible()
  })
})
