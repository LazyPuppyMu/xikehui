// 独立账号四态与权限回归测试（T-01 至 T-15）。
// 仅使用本地隔离路由拦截与合成数据，绝不访问正式站、真实账号或验证码服务。
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'vite'
import { fixture } from './fixture.mjs'
import { launch, load } from './browser.mjs'

const fixtures = JSON.parse(
  await readFile(new URL('./fixtures/auth-config-v1.json', import.meta.url), 'utf8')
)
const builtHtml = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')

// 构造含两条合成校内资料的内存单页，用于 T-14 逐项权限验证（绝不改写磁盘文件）
const campusData = fixture()
campusData.materials.push(
  {
    ...campusData.materials[0],
    id: 'campus-a',
    title: '合成校内卷甲',
    category: '真题',
    url: './files/campus/demo-a.pdf',
  },
  {
    ...campusData.materials[0],
    id: 'campus-b',
    title: '合成校内卷乙',
    category: '真题',
    url: './files/campus/demo-b.pdf',
  }
)
campusData.questions.push(
  {
    ...campusData.questions[0],
    id: 'q-campus-a',
    stem: '合成校内题甲',
    materialId: 'campus-a',
    page: 1,
  },
  {
    ...campusData.questions[0],
    id: 'q-campus-b',
    stem: '合成校内题乙',
    materialId: 'campus-b',
    page: 1,
  }
)

const memBuild = await build({
  logLevel: 'error',
  build: { write: false },
  plugins: [
    {
      name: 'auth-flow-synthetic-campus',
      enforce: 'pre',
      transform(_code, id) {
        if (id.endsWith('/src/data/campus.local.json')) {
          return { code: '{"schemaVersion":1,"materials":[],"questions":[]}', map: null }
        }
        if (id.endsWith('/src/data/catalog.json')) {
          return { code: JSON.stringify(campusData), map: null }
        }
      },
    },
  ],
})
const campusHtml = [memBuild]
  .flat()
  .flatMap((r) => r.output)
  .find((e) => e.fileName === 'index.html')?.source
assert.ok(campusHtml && campusHtml.includes('合成校内卷甲'), '合成校内构建失败')

const LOOPBACK = 'http://127.0.0.1:41882/'
const PUBLIC_HTTP = 'http://public.example.test/'
const jsonHeaders = { 'content-type': 'application/json; charset=utf-8' }
const passwordSelector = 'input[type=password]:enabled,input[type=file]:enabled'

async function newIsolatedPage(browser) {
  const ctx = await browser.newContext({ locale: 'zh-CN', reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.setDefaultTimeout(5000)
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  return { ctx, page, errors }
}

const browser = await launch()
try {
  // === T-01 & T-02：离线 file:// 零网络请求、禁密码框、跨页文案一致且无硬编码数量 ===
  {
    const { ctx, page, errors } = await newIsolatedPage(browser)
    const netReqs = []
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) netReqs.push(req.url())
    })
    for (const p of ['/login', '/register', '/reset']) {
      await load(page, p)
      assert.equal(await page.locator(passwordSelector).count(), 0, `${p} 离线不应启用密码框`)
      await page.getByText('离线版不支持在线账号').waitFor()
    }
    await load(page, '/me')
    const meText = await page.locator('main').innerText()
    assert.ok(meText.includes('离线本机模式'), '/me 应显示离线本机模式')
    assert.ok(!meText.includes('396') && !meText.includes('207'), '/me 不得包含硬编码线上数量')

    await load(page, '/help')
    assert.ok((await page.locator('main').innerText()).includes('离线版'), '/help 应体现离线口径')

    await load(page, '/vault?tab=profile')
    assert.ok((await page.locator('main').innerText()).includes('离线版'), '/vault 档案应体现离线口径')

    await page.getByRole('button', { name: '使用帮助', exact: true }).click()
    assert.ok((await page.getByRole('dialog').innerText()).includes('离线版'), '顶栏帮助弹窗应体现离线口径')
    await page.keyboard.press('Escape')

    assert.deepEqual(netReqs, [], '离线模式不得发起任何 HTTP(S) 请求')
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('✓ T-01 / T-02：离线零请求、无启用密码框、跨页文案一致且无硬编码数量')
  }

  // === T-03 / T-04 / T-05 / T-12：静态 404、200 HTML、异常 JSON、总开关关闭与旧版 legacy ===
  {
    const cases = [
      { label: 'T-03 静态 404', status: 404, headers: jsonHeaders, body: '{"error":"not found"}' },
      { label: 'T-04 200 HTML 回退页', status: 200, headers: { 'content-type': 'text/html' }, body: '<html><body>SPA</body></html>' },
      { label: 'T-05 畸形 JSON', status: 200, headers: jsonHeaders, body: '{bad-json' },
      { label: 'T-05 总开关关闭 paused', status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.paused) },
      { label: 'T-12 旧版配置 legacy', status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.legacy) },
    ]
    for (const c of cases) {
      const { ctx, page, errors } = await newIsolatedPage(browser)
      let meCalled = false
      await page.route('**/*', (route) => {
        const u = route.request().url()
        if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
        if (u.endsWith('/api/auth/config')) return route.fulfill({ status: c.status, headers: c.headers, body: c.body })
        if (u.endsWith('/api/auth/me')) {
          meCalled = true
          return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"user":null}' })
        }
        return route.abort()
      })
      await load(page, '/login', LOOPBACK)
      await page.getByText('账号服务暂不可用', { exact: true }).waitFor()
      assert.equal(await page.locator(passwordSelector).count(), 0, `${c.label} 不应启用密码框`)
      assert.equal(meCalled, false, `${c.label} 降级后不应请求 /api/auth/me`)
      assert.deepEqual(errors, [])
      await ctx.close()
    }
    console.log('✓ T-03 / T-04 / T-05 / T-12：404、200 HTML、畸形 JSON、paused 与 legacy 均安全降级')
  }

  // === T-06：公网明文 HTTP 零认证请求、禁用表单、保留公开浏览 ===
  {
    const { ctx, page, errors } = await newIsolatedPage(browser)
    const apiCalls = []
    await page.route('**/*', (route) => {
      const u = route.request().url()
      if (u === PUBLIC_HTTP) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.includes('/api/')) apiCalls.push(u)
      return route.abort()
    })
    await load(page, '/login', PUBLIC_HTTP)
    await page.getByText('当前连接不安全，已停用账号功能').waitFor()
    assert.equal(await page.locator(passwordSelector).count(), 0)
    assert.equal(await page.getByRole('button', { name: '重新检查服务' }).count(), 0, '明文 HTTP 不应提供明文重试')
    await page.keyboard.press('Enter')
    assert.deepEqual(apiCalls, [], '公网明文 HTTP 严禁发起任何 /api/* 请求')
    await load(page, '/library', PUBLIC_HTTP)
    assert.ok((await page.locator('.res-card').count()) > 0, '公网明文 HTTP 应保留公开资料浏览')
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('✓ T-06：公网明文 HTTP 零认证请求、禁密码框并保留公开资料浏览')
  }

  // === T-07：checking 态不挂载密码框、不闪现表单、回车不触发提交 ===
  {
    const { ctx, page, errors } = await newIsolatedPage(browser)
    let postCalled = false
    let releaseConfig
    const configGate = new Promise((r) => { releaseConfig = r })
    await page.route('**/*', async (route) => {
      const u = route.request().url()
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.endsWith('/api/auth/config')) {
        await configGate
        return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.account) })
      }
      if (u.endsWith('/api/auth/me')) {
        return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"user":null}' })
      }
      if (route.request().method() === 'POST') postCalled = true
      return route.abort()
    })
    await load(page, '/login', LOOPBACK)
    await page.getByText('正在确认账号服务', { exact: true }).waitFor()
    assert.equal(await page.locator(passwordSelector).count(), 0, 'checking 态不得渲染密码框')
    await page.keyboard.press('Enter')
    assert.equal(postCalled, false, 'checking 态回车不得触发提交')
    releaseConfig()
    await page.locator('input[type=password]:enabled').waitFor()
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('✓ T-07：checking 态防表单闪现且回车无法绕过提交')
  }

  // === T-08：超时、迟到响应被丢弃、手动重试恢复 ===
  {
    const { ctx, page, errors } = await newIsolatedPage(browser)
    await page.addInitScript(() => { window.__XKH_AUTH_TIMEOUT_MS__ = 180 })
    let attempt = 0
    await page.route('**/*', async (route) => {
      const u = route.request().url()
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.endsWith('/api/auth/config')) {
        attempt += 1
        if (attempt === 1) {
          await new Promise((r) => setTimeout(r, 380))
          return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.account) })
        }
        return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.account) })
      }
      if (u.endsWith('/api/auth/me')) {
        return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"user":null}' })
      }
      return route.abort()
    })
    await load(page, '/login', LOOPBACK)
    await page.getByText('账号服务暂不可用', { exact: true }).waitFor()
    // 等待第 1 次迟到响应彻底到达，确认不会把 unavailable 覆盖成 available
    await page.waitForTimeout(320)
    assert.equal(await page.locator(passwordSelector).count(), 0, '超时后的迟到响应不得覆盖状态')
    await page.getByRole('button', { name: '重新检查服务' }).click()
    await page.locator('input[type=password]:enabled').waitFor()
    assert.equal(attempt, 2)
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('✓ T-08：超时降级、迟到响应被丢弃、手动重试后恢复可用')
  }

  // === T-09 & T-10：部分能力（noMail / login 关闭仍恢复已有会话）+ 游客与 401 过期不误判故障 ===
  {
    // T-09a：noMail -> 登录可用，注册与重置禁用
    const { ctx, page, errors } = await newIsolatedPage(browser)
    await page.route('**/*', (route) => {
      const u = route.request().url()
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.noMail) })
      if (u.endsWith('/api/auth/me')) return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"user":null}' })
      return route.abort()
    })
    await load(page, '/login', LOOPBACK)
    await page.locator('input[type=password]:enabled').waitFor()
    await load(page, '/register', LOOPBACK)
    assert.equal(await page.locator(passwordSelector).count(), 0, 'noMail 时 /register 不应启用密码框')
    await page.getByText('注册暂未开放').waitFor()
    await load(page, '/reset', LOOPBACK)
    assert.equal(await page.locator(passwordSelector).count(), 0, 'noMail 时 /reset 不应启用密码框')
    assert.deepEqual(errors, [])
    await ctx.close()

    // T-09b：login=false 但已有会话仍可通过 /api/auth/me 恢复
    const s2 = await newIsolatedPage(browser)
    const loginPaused = {
      ...fixtures.account,
      capabilities: { ...fixtures.account.capabilities, login: false },
    }
    await s2.page.route('**/*', (route) => {
      const u = route.request().url()
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(loginPaused) })
      if (u.endsWith('/api/auth/me')) {
        return route.fulfill({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({ user: { id: 'u1', email: 'a@example.invalid', nickname: '测试同学', createdAt: 1 } }),
        })
      }
      if (u.endsWith('/api/sync')) return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"state":null}' })
      return route.abort()
    })
    await load(s2.page, '/me', LOOPBACK)
    await s2.page.getByText('a@example.invalid').waitFor()
    assert.deepEqual(s2.errors, [])
    await s2.ctx.close()

    // T-10：/api/auth/me 返回 401（过期会话）不误判为服务不可用
    const s3 = await newIsolatedPage(browser)
    await s3.page.addInitScript(() => localStorage.setItem('xikehui.auth.token.v1', 'expired-token'))
    await s3.page.route('**/*', (route) => {
      const u = route.request().url()
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.account) })
      if (u.endsWith('/api/auth/me')) return route.fulfill({ status: 401, headers: jsonHeaders, body: '{"error":"expired"}' })
      return route.abort()
    })
    await load(s3.page, '/me', LOOPBACK)
    await s3.page.getByText('会话已过期（游客）').waitFor()
    await load(s3.page, '/login', LOOPBACK)
    await s3.page.locator('input[type=password]:enabled').waitFor()
    assert.deepEqual(s3.errors, [])
    await s3.ctx.close()
    console.log('✓ T-09 / T-10：部分能力隔离、新登录暂停不踢出已有会话、游客与 401 不误判宕机')
  }

  // === T-11：合成登录、同步成功与同步读取失败不覆盖云端且保留本机资料 ===
  {
    const { ctx, page, errors } = await newIsolatedPage(browser)
    let syncFail = false
    let putCountDuringFail = 0
    await page.route('**/*', (route) => {
      const u = route.request().url()
      const method = route.request().method()
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.account) })
      if (u.endsWith('/api/auth/me')) return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"user":null}' })
      if (u.endsWith('/api/auth/login') && method === 'POST') {
        return route.fulfill({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({
            user: { id: 'u-sync', email: 'sync@example.invalid', nickname: '同步用户', createdAt: 1 },
            sessionToken: 'syn-tok',
          }),
        })
      }
      if (u.endsWith('/api/sync')) {
        if (syncFail) {
          if (method === 'PUT') putCountDuringFail += 1
          return route.fulfill({ status: 500, headers: jsonHeaders, body: '{"error":"sync down"}' })
        }
        if (method === 'GET') return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"state":null}' })
        if (method === 'PUT') return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"ok":true}' })
      }
      return route.abort()
    })
    await load(page, '/practice', LOOPBACK)
    await page.getByRole('button', { name: '收藏', exact: true }).first().click()
    await load(page, '/login', LOOPBACK)
    await page.locator('#sup-email').fill('sync@example.invalid')
    await page.locator('#sup-pass').fill('synthetic-pass-123')
    await page.getByRole('button', { name: '登录', exact: true }).click()
    await page.waitForURL(/#\/me$/)
    await page.getByText('已云端同步').first().waitFor()

    // 触发同步读取失败：不应误把失败当空白写回 PUT，且本机收藏保留
    syncFail = true
    await page.getByRole('button', { name: '立即同步' }).click()
    await page.getByText('同步失败，记录已保留在本机').first().waitFor()
    assert.equal(putCountDuringFail, 0, 'GET /api/sync 失败绝不可触发 PUT 覆写云端')
    await load(page, '/vault?tab=favorites', LOOPBACK)
    assert.ok((await page.locator('main').innerText()).includes('移出收藏'), '同步失败后本机收藏必须保留')
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('✓ T-11：合成登录、云同步成功、同步失败不覆盖云端并保留本机数据')
  }

  // === T-13：会话竞态 —— 退出登录后，迟到的 /api/sync 响应不得混写笔记或恢复旧身份 ===
  {
    const { ctx, page, errors } = await newIsolatedPage(browser)
    let releaseSlowSync
    const slowSyncGate = new Promise((r) => { releaseSlowSync = r })
    let putAfterLogout = 0
    let loggedOut = false
    await page.route('**/*', async (route) => {
      const u = route.request().url()
      const method = route.request().method()
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.account) })
      if (u.endsWith('/api/auth/me')) {
        return route.fulfill({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({
            user: { id: 'u-old', email: 'old@example.invalid', nickname: '旧用户', createdAt: 1 },
          }),
        })
      }
      if (u.endsWith('/api/auth/logout')) {
        loggedOut = true
        return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"ok":true}' })
      }
      if (u.endsWith('/api/sync') && method === 'GET') {
        await slowSyncGate
        return route.fulfill({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({
            state: {
              favorites: [],
              basket: [],
              preferences: {
                'vault.notes': JSON.stringify([
                  { id: 'n-old', title: '旧用户云端机密笔记', content: '不应混写', courseId: '', updatedAt: '2026-12-29' },
                ]),
              },
            },
          }),
        })
      }
      if (u.endsWith('/api/sync') && method === 'PUT') {
        if (loggedOut) putAfterLogout += 1
        return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"ok":true}' })
      }
      return route.abort()
    })
    await load(page, '/me', LOOPBACK)
    await page.getByRole('button', { name: '退出登录' }).click()
    await page.getByText('游客模式').waitFor()
    releaseSlowSync()
    await page.waitForTimeout(200)
    assert.equal(putAfterLogout, 0, '退出后迟到的同步不得触发 PUT 写回')
    await load(page, '/vault?tab=knowledge', LOOPBACK)
    assert.equal(await page.getByText('旧用户云端机密笔记').count(), 0, '退出后迟到的云端笔记不得混写入本机')
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('✓ T-13：退出后迟到同步响应被代次拦截，未恢复旧身份、未混写笔记')
  }

  // === T-14：逐项访问控制（访客 / 已登录无权 / 仅授权甲 / 过期 / 撤回），资料卡与题目来源一致 ===
  {
    const campusCfg = { ...fixtures.account, capabilities: { ...fixtures.account.capabilities, campusPdf: true } }
    const scenarios = [
      {
        name: '访客',
        meStatus: 200,
        meBody: { user: null },
        expectA: { type: 'login', text: '登录后查看' },
        expectB: { type: 'login', text: '登录后查看' },
      },
      {
        name: '已登录无权',
        meStatus: 200,
        meBody: { user: { id: 'u2', email: 'u2@example.invalid', nickname: '无权用户', createdAt: 1 }, campusAccess: 'denied' },
        expectA: { type: 'blocked', text: '当前账号暂无权限' },
        expectB: { type: 'blocked', text: '当前账号暂无权限' },
      },
      {
        name: '已获准（仅甲）',
        meStatus: 200,
        meBody: {
          user: { id: 'u3', email: 'u3@example.invalid', nickname: '获准用户', createdAt: 1 },
          campusAccess: 'granted',
          allowedMaterials: ['campus-a'],
          pdfPass: 'syn-pass-1',
        },
        expectA: { type: 'open', text: '查看资料' },
        expectB: { type: 'blocked', text: '该资料未在授权范围' },
      },
      {
        name: '会话过期',
        meStatus: 401,
        meBody: { error: 'expired' },
        seedToken: true,
        expectA: { type: 'login', text: '重新登录后查看' },
        expectB: { type: 'login', text: '重新登录后查看' },
      },
      {
        name: '权限撤回',
        meStatus: 200,
        meBody: { user: { id: 'u4', email: 'u4@example.invalid', nickname: '撤回用户', createdAt: 1 }, campusAccess: 'revoked' },
        expectA: { type: 'blocked', text: '访问权限已撤回' },
        expectB: { type: 'blocked', text: '访问权限已撤回' },
      },
    ]

    for (const sc of scenarios) {
      const { ctx, page, errors } = await newIsolatedPage(browser)
      if (sc.seedToken) {
        await page.addInitScript(() => localStorage.setItem('xikehui.auth.token.v1', 'old-tok'))
      }
      await page.route('**/*', (route) => {
        const u = route.request().url()
        if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: campusHtml })
        if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(campusCfg) })
        if (u.endsWith('/api/auth/me')) return route.fulfill({ status: sc.meStatus, headers: jsonHeaders, body: JSON.stringify(sc.meBody) })
        if (u.endsWith('/api/sync')) return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"state":null}' })
        return route.abort()
      })
      await load(page, '/library', LOOPBACK)
      const cardA = page.locator('.res-card', { hasText: '合成校内卷甲' })
      const cardB = page.locator('.res-card', { hasText: '合成校内卷乙' })
      await cardA.getByText(sc.expectA.text).waitFor()
      await cardB.getByText(sc.expectB.text).waitFor()
      if (sc.expectA.type === 'open') {
        const hrefA = await cardA.getByRole('link', { name: '查看资料' }).getAttribute('href')
        assert.ok(hrefA?.includes('./files/campus/demo-a.pdf'), '获准资料应生成访问链接')
      } else {
        assert.equal(await cardA.locator('a[href*="./files/campus/"]').count(), 0, `${sc.name} 资料甲不得暴露裸链`)
      }
      assert.equal(await cardB.locator('a[href*="./files/campus/"]').count(), 0, `${sc.name} 资料乙不得暴露裸链`)

      // 同场景检查题库 PaperQuestionCard 来源链接一致
      await load(page, '/practice', LOOPBACK)
      const qCardA = page.locator('.a3-q-card', { hasText: '合成校内题甲' })
      const qCardB = page.locator('.a3-q-card', { hasText: '合成校内题乙' })
      if (sc.expectA.type === 'open') {
        assert.equal(await qCardA.locator('a[href*="./files/campus/demo-a.pdf"]').count(), 1)
      } else {
        assert.equal(await qCardA.locator('a[href*="./files/campus/"]').count(), 0)
        assert.ok((await qCardA.innerText()).includes(sc.expectA.text))
      }
      assert.equal(await qCardB.locator('a[href*="./files/campus/"]').count(), 0)
      assert.ok((await qCardB.innerText()).includes(sc.expectB.text))

      assert.deepEqual(errors, [])
      await ctx.close()
    }
    console.log('✓ T-14：访客/无权/逐项获准/过期/撤回五态下，资料卡与题目来源统一判定')
  }

  // === T-15：部分功能可用（邮件不可用登录仍独立工作、无校内权限、本机存储不可用诚实提示） ===
  {
    const { ctx, page, errors } = await newIsolatedPage(browser)
    await page.addInitScript(() => {
      Object.defineProperty(window, 'localStorage', {
        get() { throw new Error('storage disabled') },
      })
    })
    await page.route('**/*', (route) => {
      const u = route.request().url()
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: campusHtml })
      if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.noMail) })
      if (u.endsWith('/api/auth/me')) return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"user":null}' })
      if (u.endsWith('/api/auth/login')) {
        return route.fulfill({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({ user: { id: 'u5', email: 'nm@example.invalid', nickname: '仅登录用户', createdAt: 1 } }),
        })
      }
      if (u.endsWith('/api/sync')) return route.fulfill({ status: 500, headers: jsonHeaders, body: '{"error":"err"}' })
      return route.abort()
    })
    // 1. 邮件不可用时登录仍可独立工作
    await load(page, '/login', LOOPBACK)
    await page.locator('#sup-email').fill('nm@example.invalid')
    await page.locator('#sup-pass').fill('synthetic-pass-123')
    await page.getByRole('button', { name: '登录', exact: true }).click()
    await page.waitForURL(/#\/me$/)
    // 2. 存储不可用时明确提示，同步失败时不宣称已云端同步
    await page.getByText('本机浏览器存储不可用').waitFor()
    assert.equal(await page.getByText('已云端同步').count(), 0)
    // 3. campusPdf=false 时校内资料明确提示暂未开放访问
    await load(page, '/library', LOOPBACK)
    await page.locator('.res-card', { hasText: '合成校内卷甲' }).getByText('暂未开放访问').waitFor()
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('✓ T-15：邮件不可用登录独立工作、无校内权限与本机存储受限均无错误承诺')
  }

  // === T-16：慢请求切换用户（User A -> User B），确认不串号、不混写笔记、不误写云端 ===
  {
    const { ctx, page, errors } = await newIsolatedPage(browser)
    let releaseUserASync
    const userASyncGate = new Promise((r) => { releaseUserASync = r })
    let putPayloads = []
    await page.route('**/*', async (route) => {
      const u = route.request().url()
      const method = route.request().method()
      const auth = route.request().headers()['authorization'] || ''
      if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: builtHtml })
      if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(fixtures.account) })
      if (u.endsWith('/api/auth/me')) {
        return route.fulfill({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({
            user: { id: 'u-a', email: 'user-a@example.invalid', nickname: '用户甲', createdAt: 1 },
            sessionToken: 'tok-a',
          }),
        })
      }
      if (u.endsWith('/api/auth/logout')) {
        return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"ok":true}' })
      }
      if (u.endsWith('/api/auth/login') && method === 'POST') {
        return route.fulfill({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({
            user: { id: 'u-b', email: 'user-b@example.invalid', nickname: '用户乙', createdAt: 2 },
            sessionToken: 'tok-b',
          }),
        })
      }
      if (u.endsWith('/api/sync') && method === 'GET') {
        if (auth.includes('tok-a')) {
          await userASyncGate
          return route.fulfill({
            status: 200,
            headers: jsonHeaders,
            body: JSON.stringify({
              state: {
                favorites: [],
                basket: [],
                preferences: {
                  'vault.notes': JSON.stringify([
                    { id: 'note-a', title: '用户甲专属笔记', content: '不应串号到用户乙', courseId: '', updatedAt: '2026-12-29' },
                  ]),
                },
              },
            }),
          })
        }
        return route.fulfill({
          status: 200,
          headers: jsonHeaders,
          body: JSON.stringify({
            state: {
              favorites: [],
              basket: [],
              preferences: {
                'vault.notes': JSON.stringify([
                  { id: 'note-b', title: '用户乙专属笔记', content: '正常属于用户乙', courseId: '', updatedAt: '2026-12-29' },
                ]),
              },
            },
          }),
        })
      }
      if (u.endsWith('/api/sync') && method === 'PUT') {
        putPayloads.push({ auth, body: route.request().postData() || '' })
        return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"ok":true}' })
      }
      return route.abort()
    })

    // 1. 用户甲初始会话恢复中（其 GET /api/sync 被慢门挂起）
    await load(page, '/me', LOOPBACK)
    await page.getByText('user-a@example.invalid').waitFor()
    // 2. 迅速退出并切换登录用户乙
    await page.getByRole('button', { name: '退出登录' }).click()
    await load(page, '/login', LOOPBACK)
    await page.locator('#sup-email').fill('user-b@example.invalid')
    await page.locator('#sup-pass').fill('synthetic-pass-b')
    await page.getByRole('button', { name: '登录', exact: true }).click()
    await page.waitForURL(/#\/me$/)
    await page.getByText('user-b@example.invalid').waitFor()
    await page.getByText('已云端同步').first().waitFor()
    // 3. 此时释放用户甲的迟到慢请求
    releaseUserASync()
    await page.waitForTimeout(250)
    // 4. 校验仍为用户乙、无用户甲笔记混写、无 tok-a 写回
    await page.getByText('user-b@example.invalid').waitFor()
    assert.equal(await page.getByText('user-a@example.invalid').count(), 0, '迟到响应不得串回用户甲身份')
    assert.equal(putPayloads.filter((p) => p.auth.includes('tok-a')).length, 0, '用户甲迟到响应不得触发 PUT')
    assert.equal(putPayloads.filter((p) => p.body.includes('用户甲专属笔记')).length, 0, '用户乙云端不得混入用户甲笔记')
    await load(page, '/vault?tab=knowledge', LOOPBACK)
    await page.getByText('用户乙专属笔记').waitFor()
    assert.equal(await page.getByText('用户甲专属笔记').count(), 0, '本机学习库不得混入用户甲笔记')
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log('✓ T-16：慢请求切换用户（甲→乙）不串号、不混写笔记、不误写云端')
  }

  // === T-17：390px 与 1366px 视口下的账号四态与受限资料布局无溢出校验 ===
  {
    const campusCfg = { ...fixtures.account, capabilities: { ...fixtures.account.capabilities, campusPdf: true } }
    for (const [width, height] of [[390, 844], [1366, 900]]) {
      // 17a: unavailable 态（/login、/me、/library、/practice）
      {
        const { ctx, page, errors } = await newIsolatedPage(browser)
        await page.setViewportSize({ width, height })
        await page.route('**/*', (route) => {
          const u = route.request().url()
          if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: campusHtml })
          if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 503, headers: jsonHeaders, body: '{"error":"down"}' })
          return route.abort()
        })
        for (const p of ['/login', '/me', '/library', '/practice']) {
          await load(page, p, LOOPBACK)
          const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
          assert.ok(over <= 1, `unavailable ${p} @${width}px 横向溢出 ${over}px`)
        }
        assert.deepEqual(errors, [])
        await ctx.close()
      }
      // 17b: available 态已获准（仅甲，/login、/me、/library、/practice）
      {
        const { ctx, page, errors } = await newIsolatedPage(browser)
        await page.setViewportSize({ width, height })
        await page.route('**/*', (route) => {
          const u = route.request().url()
          if (u === LOOPBACK) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: campusHtml })
          if (u.endsWith('/api/auth/config')) return route.fulfill({ status: 200, headers: jsonHeaders, body: JSON.stringify(campusCfg) })
          if (u.endsWith('/api/auth/me')) {
            return route.fulfill({
              status: 200,
              headers: jsonHeaders,
              body: JSON.stringify({
                user: { id: 'u-vp', email: 'vp@example.invalid', nickname: '视口检查', createdAt: 1 },
                campusAccess: 'granted',
                allowedMaterials: ['campus-a'],
                pdfPass: 'vp-pass',
              }),
            })
          }
          if (u.endsWith('/api/sync')) return route.fulfill({ status: 200, headers: jsonHeaders, body: '{"state":null}' })
          return route.abort()
        })
        for (const p of ['/login', '/me', '/library', '/practice']) {
          await load(page, p, LOOPBACK)
          const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
          assert.ok(over <= 1, `available ${p} @${width}px 横向溢出 ${over}px`)
        }
        assert.deepEqual(errors, [])
        await ctx.close()
      }
    }
    console.log('✓ T-17：390px 与 1366px 视口下账号降级态与受限资料页均无横向溢出')
  }

  console.log('全部账号四态与权限回归用例（T-01 至 T-17）通过。')
} finally {
  await browser.close()
}
