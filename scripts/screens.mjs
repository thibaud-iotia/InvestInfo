// Dev helper: screenshots of every screen (mobile + desktop) into ./screenshots.
import { chromium } from '@playwright/test'
import { mkdirSync } from 'node:fs'
const base = process.env.BASE ?? 'http://localhost:5173/'
const theme = process.env.THEME ?? 'clair'
const { seed } = await import('../e2e/seed.ts')
seed.settings.theme = theme
mkdirSync('screenshots', { recursive: true })
const browser = await chromium.launch()
const routes = [['home', '#/'], ['profil', '#/profil'], ['biens', '#/biens'], ['simu', '#/biens/p1'], ['resultats', '#/biens/p2/resultats'], ['reglages', '#/reglages'], ['wizard', '#/profil/assistant']]
for (const [vp, size] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 800 }]]) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1 })
  await ctx.addInitScript((d) => { if (!localStorage.getItem('investinfo:v1')) localStorage.setItem('investinfo:v1', JSON.stringify(d)) }, seed)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  for (const [name, hash] of routes) {
    await page.goto(base + hash)
    await page.waitForTimeout(400)
    await page.screenshot({ path: `screenshots/${vp}-${theme}-${name}.png`, fullPage: name === 'resultats' })
  }
  await ctx.close()
}
await browser.close()
console.log('done')
