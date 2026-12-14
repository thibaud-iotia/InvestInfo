import { expect, test } from '@playwright/test'
import { isDesktop, withSeed } from './helpers'

test('desktop : barre latérale et résultats en direct à droite', async ({ page }) => {
  test.skip(!isDesktop(page), 'desktop only')
  await withSeed(page)
  await page.goto('/#/biens/p1')
  await expect(page.locator('.sidebar')).toBeVisible()
  await expect(page.locator('.tabbar')).toBeHidden()
  await expect(page.getByTestId('live-panel')).toBeVisible()
  // All sections are visible at once on desktop.
  await expect(page.getByTestId('prop-price')).toBeVisible()
  await expect(page.getByTestId('prop-rent')).toBeVisible()
})

test('mobile : barre d\'onglets et bandeau de résultats', async ({ page }) => {
  test.skip(isDesktop(page), 'mobile only')
  await withSeed(page)
  await page.goto('/')
  await expect(page.locator('.tabbar')).toBeVisible()
  await page.goto('/#/biens/p1')
  await expect(page.getByTestId('result-sheet')).toBeVisible()
  await expect(page.getByTestId('sheet-verdict')).toBeVisible()
})

for (const width of [1024, 1280, 1920, 2560]) {
  test(`desktop ${width}px : écrans centrés, sans débordement`, async ({ page }) => {
    test.skip(!isDesktop(page), 'desktop only')
    await withSeed(page)
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['', 'profil', 'profil/assistant', 'biens', 'biens/p1', 'biens/p2/resultats', 'reglages', 'compte']) {
      await page.goto(`/#/${path}`)
      await expect(page.locator('.page')).toBeVisible()
      const m = await page.evaluate(() => {
        const el = document.querySelector('.page')!
        const box = el.getBoundingClientRect()
        // The simulator shares the window with the live results panel.
        const area = (el.closest('.sim-wrap') ?? el.closest('.main')!).getBoundingClientRect()
        const panel = el.closest('.sim-wrap')?.querySelector('.live-panel')?.getBoundingClientRect().width ?? 0
        const spill = [...el.querySelectorAll('.card, .prop-card, .acc, .btn')].filter((c) => c.getBoundingClientRect().right > box.right + 1 || c.scrollWidth > c.clientWidth + 1).length
        return { left: box.left - area.left, right: area.right - panel - box.right, spill }
      })
      expect(Math.abs(m.left - m.right), `/${path} centré`).toBeLessThanOrEqual(2)
      expect(m.spill, `/${path} débordement`).toBe(0)
    }
  })
}

test('desktop : le menu d\'un bien n\'est pas coupé par sa carte', async ({ page }) => {
  test.skip(!isDesktop(page), 'desktop only')
  await withSeed(page)
  await page.goto('/#/biens')
  await page.getByRole('button', { name: 'Actions pour T3 Lille' }).click()
  const item = page.getByRole('menuitem', { name: 'Supprimer' })
  const onTop = await item.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))
  })
  expect(onTop).toBe(true)
})
