import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { launch } from './browser.mjs'

const html = await readFile(new URL('../dist/index.html', import.meta.url))
const base = 'https://xikehui.net/'

const browser = await launch()
try {
  // Desktop verification (1366x840)
  {
    const errors = []
    const page = await browser.newPage({ viewport: { width: 1366, height: 840 }, reducedMotion: 'reduce' })
    page.setDefaultTimeout(15000)
    page.on('pageerror', err => errors.push(err.message))
    await page.route('**/api/**', r => r.fulfill({ json: { user: null } }))
    await page.route(base, r => r.fulfill({ body: html, contentType: 'text/html; charset=utf-8' }))

    await page.goto(base + '#/courses')
    await page.getByRole('heading', { name: '精选网课', level: 1 }).waitFor()
    assert.equal(await page.locator('.crs-card').count(), 56, 'expected 56 total courses')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'desktop overflow')

    // Type tabs
    await page.getByRole('tab', { name: /效率工具/ }).click()
    assert.equal(await page.locator('.crs-card').count(), 3, 'expected 3 tool items')
    await page.getByRole('tab', { name: /AI实战/ }).click()
    assert.equal(await page.locator('.crs-card').count(), 3, 'expected 3 ai items')
    await page.getByRole('tab', { name: /全部网课/ }).click()
    assert.equal(await page.locator('.crs-card').count(), 56)

    // Hot keywords
    await page.getByRole('button', { name: '宋浩老师', exact: true }).click()
    assert.equal(await page.locator('.crs-card').count(), 3, 'expected 3 Song Hao courses')
    await page.getByRole('button', { name: '公式编辑器', exact: true }).click()
    assert.equal(await page.locator('.crs-card').count(), 1, 'expected 1 formula editor item')
    await page.getByRole('button', { name: '公式编辑器', exact: true }).click()
    assert.equal(await page.locator('.crs-card').count(), 56)

    // Sidebar subject filter
    await page.locator('aside').getByRole('button', { name: /高等数学\s*5/ }).click()
    assert.equal(await page.locator('.crs-card').count(), 5, 'expected 5 高等数学 courses')

    // Detail modal & Share modal
    await page.locator('.crs-card').first().getByRole('button', { name: '详情' }).click()
    await page.getByRole('dialog', { name: '课程详情' }).waitFor()
    await page.getByRole('dialog', { name: '课程详情' }).getByRole('button', { name: '分享' }).click()
    await page.getByRole('dialog', { name: '分享网课' }).waitFor()
    await page.keyboard.press('Escape')
    assert.equal(await page.getByRole('dialog').count(), 0)

    assert.deepEqual(errors, [])
    await page.context().close()
    console.log('✓ 1366 桌面端网课页验收通过（56 项、Tab、热搜、侧栏、详情与分享弹窗）')
  }

  // Mobile & narrow viewports (390px and 320px)
  for (const width of [390, 320]) {
    const errors = []
    const page = await browser.newPage({ viewport: { width, height: 840 }, reducedMotion: 'reduce' })
    page.setDefaultTimeout(15000)
    page.on('pageerror', err => errors.push(err.message))
    await page.route('**/api/**', r => r.fulfill({ json: { user: null } }))
    await page.route(base, r => r.fulfill({ body: html, contentType: 'text/html; charset=utf-8' }))

    await page.goto(base + '#/courses')
    await page.locator('.crs-card').first().waitFor()
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `mobile overflow ${width}`)

    // Open mobile course picker
    await page.locator('.res-mobile-toggle').click()
    const picker = page.getByRole('dialog', { name: '选择课程' })
    await picker.waitFor()
    await picker.getByRole('button', { name: /线性代数/ }).click()
    assert.equal(await page.locator('.crs-card').count(), 3, 'expected 3 线性代数 courses')
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `mobile filtered overflow ${width}`)

    assert.deepEqual(errors, [])
    await page.context().close()
    console.log(`✓ ${width} 移动端网课页验收通过（无横向溢出、课程抽屉筛选正常）`)
  }
} finally {
  await browser.close()
}
