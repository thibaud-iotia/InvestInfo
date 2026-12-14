// Renders public/icon.svg to the PNG icons the PWA, iOS and Electron need.
import { chromium } from '@playwright/test'
import { readFileSync } from 'node:fs'

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8')
const targets = [
  ['public/pwa-192.png', 192, 0],
  ['public/pwa-512.png', 512, 0],
  ['public/apple-touch-icon.png', 180, 1],
  ['public/pwa-maskable-512.png', 512, 1],
  ['electron/icon.png', 512, 0],
]
const browser = await chromium.launch()
const page = await browser.newPage()
for (const [file, size, square] of targets) {
  const src = square ? svg.replace('rx="112"', 'rx="0"') : svg
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0;background:transparent">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`)
  await page.screenshot({ path: file, omitBackground: true })
  console.log('wrote', file)
}
await browser.close()
