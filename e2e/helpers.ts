import { expect, type Page } from '@playwright/test'
import { seed } from './seed'

export async function withSeed(page: Page, data: unknown = seed) {
  await page.addInitScript((d) => {
    if (!sessionStorage.getItem('seeded')) {
      localStorage.setItem('investinfo:v1', JSON.stringify(d))
      localStorage.removeItem('investinfo:draft')
      sessionStorage.setItem('seeded', '1')
    }
  }, data)
}

export function isDesktop(page: Page): boolean {
  return (page.viewportSize()?.width ?? 0) >= 1024
}

/** Cash-flow shown live in the simulator (bottom sheet on mobile, right panel on desktop). */
export function liveCashflow(page: Page) {
  return isDesktop(page) ? page.getByTestId('live-cashflow') : page.getByTestId('sheet-cashflow')
}

/** On mobile the simulator is an accordion: open a section by its title. */
export async function openSection(page: Page, title: string) {
  if (isDesktop(page)) return
  const section = page.getByTestId(`section-${title}`)
  const head = section.locator('.acc-head')
  if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click()
  await expect(head).toHaveAttribute('aria-expanded', 'true')
}

export async function clickSave(page: Page) {
  await page.getByTestId(isDesktop(page) ? 'save-btn-desktop' : 'save-btn').click()
}

export function nav(page: Page, label: string) {
  return isDesktop(page)
    ? page.locator('.sidebar').getByRole('link', { name: label })
    : page.locator('.tabbar').getByRole('link', { name: label })
}
