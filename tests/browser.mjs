import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { parseRoute, viewTitle } from '../src/core/routes.ts'

export const entry = new URL('../dist/index.html', import.meta.url).href
export const folder = fileURLToPath(new URL('../.work/screens/', import.meta.url))
export async function launch() {
  await mkdir(folder, { recursive:true })
  const chrome = process.env.XKH_BROWSER ||
    ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
  return chromium.launch({headless:true, ...(chrome ? {executablePath:chrome} : {})})
}

export async function load(page, path, url=entry) {
  await page.goto(url + '#' + path)
  const title = '习课会 · ' + viewTitle(parseRoute('#' + path))
  await page.waitForFunction(expected => document.title === expected, title, {timeout:4500})
  await page.locator('main h1').waitFor({timeout:4500})
}

export async function screenshot(page, name, options={}) {
  await page.screenshot({ path:resolve(folder,name+'.png'), animations:'disabled', ...options })
}
