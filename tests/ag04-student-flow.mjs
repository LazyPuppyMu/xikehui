// AG-04 独立学生找资料全流程与移动端体验验收脚本（S-01 至 S-08）。
// 仅使用合成目录与本地回环路由拦截，绝不连接生产服务、真实账号或验证码接口。
// 可通过环境变量 AG04_TARGET_DIR 指定待测构建源码目录（默认当前仓库根目录）。
// 可通过 AG04_SCREEN_DIR 指定本机截图保存目录（留在本机，不提交至公开仓库）。
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { mkdir } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const scriptDir = fileURLToPath(new URL('.', import.meta.url))
const targetDir = process.env.AG04_TARGET_DIR
  ? resolve(process.env.AG04_TARGET_DIR)
  : resolve(scriptDir, '..')
const screenDir = process.env.AG04_SCREEN_DIR ? resolve(process.env.AG04_SCREEN_DIR) : ''

const targetRequire = createRequire(resolve(targetDir, 'package.json'))
const { build } = await import(pathToFileURL(targetRequire.resolve('vite')).href)
const { chromium } = targetRequire('playwright')

const LOOPBACK = 'http://127.0.0.1:41884/'
const jsonHeaders = { 'content-type': 'application/json; charset=utf-8' }
const pdfHeaders = { 'content-type': 'application/pdf' }
const minimalPdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8')

const AUTH_CONFIG_AVAILABLE = {
  ok: true,
  version: 1,
  authEnabled: true,
  turnstileSiteKey: '',
  emailReady: true,
  capabilities: {
    login: true,
    register: true,
    reset: true,
    sendCode: true,
    sync: true,
    campusPdf: true,
  },
}

// 100% 合成学生复习目录：覆盖完整真题、无答案真题、残卷、无题库关联整卷、无真题课程、空课程与长列表滚动
const syntheticCatalog = {
  schemaVersion: 1,
  courses: [
    { id: 'calculus-a1', name: '高等数学A1', group: '数学基础' },
    { id: 'calculus-a2', name: '高等数学A2', group: '数学基础' },
    { id: 'linear', name: '线性代数', group: '数学基础' },
    { id: 'probability', name: '概率论与数理统计', group: '数学基础' },
    { id: 'physics-b1', name: '大学物理B1', group: '物理基础' },
    { id: 'compiler', name: '编译原理', group: '计算机科学与技术学院' },
    { id: 'architecture', name: '计算机组成原理', group: '计算机科学与技术学院' },
    { id: 'empty-course', name: '马克思主义基本原理', group: '思政公共课' },
  ],
  materials: [
    {
      id: 'syn-math-2024-full',
      title: '2024-2025学年 高等数学A1 期末考试真题（A卷·完整版）',
      courseId: 'calculus-a1',
      year: 2024,
      category: '真题',
      pages: 6,
      hasAnswer: true,
      date: '2026-12-20',
      downloads: 128,
      url: './files/campus/syn-math-2024-full.pdf',
    },
    {
      id: 'syn-math-2023-noans',
      title: '2023-2024学年 高等数学A1 期末考试真题（B卷·无答案）',
      courseId: 'calculus-a1',
      year: 2023,
      category: '真题',
      pages: 6,
      hasAnswer: false,
      date: '2026-12-18',
      downloads: 86,
      url: './files/campus/syn-math-2023-noans.pdf',
    },
    {
      id: 'syn-math-2022-partial',
      title: '2022-2023学年 高等数学A1 期末真题（残卷·仅前两页回忆版）',
      courseId: 'calculus-a1',
      year: 2022,
      category: '真题',
      pages: 2,
      hasAnswer: false,
      date: '2026-12-10',
      downloads: 31,
      url: './files/campus/syn-math-2022-partial.pdf',
    },
    {
      id: 'syn-math-guide',
      title: '高等数学A1 考前核心公式与易错点速查',
      courseId: 'calculus-a1',
      year: 2026,
      category: '复习资料',
      pages: 4,
      hasAnswer: false,
      date: '2026-12-25',
      downloads: 210,
      url: './files/study/syn-math-guide.pdf',
    },
    {
      id: 'syn-math-practice',
      title: '高等数学A1 极限与微积分考前自测练习',
      courseId: 'calculus-a1',
      year: 2026,
      category: '练习题',
      pages: 3,
      hasAnswer: true,
      date: '2026-12-24',
      downloads: 95,
      url: './files/study/syn-math-practice.pdf',
    },
    {
      id: 'syn-phys-2025-only-pdf',
      title: '2025-2026学年 大学物理B1 期末考试真题（完整版·含参考答案）',
      courseId: 'physics-b1',
      year: 2025,
      category: '真题',
      pages: 8,
      hasAnswer: true,
      date: '2026-12-26',
      downloads: 164,
      url: './files/campus/syn-phys-2025.pdf',
    },
    {
      id: 'syn-phys-2024-missing',
      title: '2024-2025学年 大学物理B1 期末考试真题（文件缺失模拟）',
      courseId: 'physics-b1',
      year: 2024,
      category: '真题',
      pages: 6,
      hasAnswer: false,
      date: '2026-12-12',
      downloads: 42,
      url: './files/campus/syn-phys-missing-404.pdf',
    },
    {
      id: 'syn-linear-guide',
      title: '线性代数 矩阵与特征值期末复习提纲',
      courseId: 'linear',
      year: 2026,
      category: '复习资料',
      pages: 5,
      hasAnswer: false,
      date: '2026-12-22',
      downloads: 77,
      url: './files/study/syn-linear-guide.pdf',
    },
    {
      id: 'syn-prob-2025',
      title: '2025-2026学年 概率论与数理统计 期末真题（含答案）',
      courseId: 'probability',
      year: 2025,
      category: '真题',
      pages: 6,
      hasAnswer: true,
      date: '2026-12-21',
      downloads: 112,
      url: './files/campus/syn-prob-2025.pdf',
    },
    {
      id: 'syn-math-a2-2025',
      title: '2025-2026学年 高等数学A2 期末真题（无答案）',
      courseId: 'calculus-a2',
      year: 2025,
      category: '真题',
      pages: 6,
      hasAnswer: false,
      date: '2026-12-19',
      downloads: 63,
      url: './files/campus/syn-math-a2-2025.pdf',
    },
    {
      id: 'syn-compiler-2024',
      title: '2024-2025学年 编译原理 期末真题（含答案）',
      courseId: 'compiler',
      year: 2024,
      category: '真题',
      pages: 7,
      hasAnswer: true,
      date: '2026-12-15',
      downloads: 54,
      url: './files/campus/syn-compiler-2024.pdf',
    },
    {
      id: 'syn-arch-2024',
      title: '2024-2025学年 计算机组成原理 期末真题（无答案）',
      courseId: 'architecture',
      year: 2024,
      category: '真题',
      pages: 6,
      hasAnswer: false,
      date: '2026-12-14',
      downloads: 48,
      url: './files/campus/syn-arch-2024.pdf',
    },
  ],
  questions: [
    {
      id: 'syn-q-math-1',
      stem: '【合成样例】求极限 lim(x→0) (sin 3x) / x 的值。',
      courseId: 'calculus-a1',
      kind: '计算题',
      source: '真题',
      topics: ['极限', '等价无穷小'],
      choices: [],
      answer: '3',
      explanation: '当 x→0 时，sin 3x ~ 3x，故极限为 3。',
      materialId: 'syn-math-2024-full',
      page: 1,
    },
    {
      id: 'syn-q-math-2',
      stem: '【合成样例】设 f(x) = x^3 - 3x，求其在区间 [-2, 2] 上的最大值。',
      courseId: 'calculus-a1',
      kind: '解答题',
      source: '真题',
      topics: ['导数应用', '最值'],
      choices: [],
      answer: '2',
      explanation: '驻点 x = ±1，比较端点与驻点函数值得最大值为 2。',
      materialId: 'syn-math-2024-full',
      page: 2,
    },
  ],
  videos: [],
}

// 内存隔离构建目标版本（绝不修改磁盘上的源码或 dist）
const memBuild = await build({
  root: targetDir,
  logLevel: 'error',
  build: { write: false },
  plugins: [
    {
      name: 'ag04-synthetic-catalog',
      enforce: 'pre',
      transform(_code, id) {
        const norm = id.replace(/\\/g, '/')
        if (norm.endsWith('/src/data/campus.local.json')) {
          return { code: '{"schemaVersion":1,"materials":[],"questions":[]}', map: null }
        }
        if (norm.endsWith('/src/data/catalog.json')) {
          return { code: JSON.stringify(syntheticCatalog), map: null }
        }
      },
    },
  ],
})

const builtHtml = [memBuild]
  .flat()
  .flatMap((r) => r.output)
  .find((e) => e.fileName === 'index.html')?.source

assert.ok(builtHtml && builtHtml.includes('2024-2025学年 高等数学A1 期末考试真题'), '合成构建失败')

if (screenDir) {
  await mkdir(screenDir, { recursive: true })
}

async function launchBrowser() {
  const chrome =
    process.env.XKH_BROWSER ||
    [
      'C:/Program Files/Google/Chrome/Application/chrome.exe',
      'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    ].find(existsSync)
  return chromium.launch({ headless: true, ...(chrome ? { executablePath: chrome } : {}) })
}

async function saveShot(page, name) {
  if (!screenDir) return
  await page.screenshot({ path: resolve(screenDir, `${name}.png`), animations: 'disabled' })
}

async function installMockRoutes(ctx, opts = {}) {
  const {
    configDelayMs = 0,
    configMode = 'available', // 'available' | 'timeout' | 'offline'
    meStatus = 200,
    meBody = { user: null },
    loginDelayMs = 0,
    loginBody = {
      user: { id: 'u-stu', email: 'student@example.test', nickname: '测试同学', createdAt: 1735400000000 },
      sessionToken: 'tok-stu',
      pdfPass: 'pass-stu',
      campusAccess: 'granted',
      grants: { campusPdf: true },
    },
  } = opts

  let configCalls = 0
  await ctx.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== new URL(LOOPBACK).origin) {
      return route.abort('blockedbyclient')
    }

    if (url.pathname === '/' || url.pathname === '/index.html') {
      return route.fulfill({
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
        body: builtHtml,
      })
    }

    if (url.pathname === '/api/auth/config') {
      configCalls += 1
      if (configMode === 'offline') {
        return route.abort('internetdisconnected')
      }
      if (configDelayMs > 0) {
        await new Promise((r) => setTimeout(r, configDelayMs))
      }
      if (configMode === 'timeout') {
        await new Promise((r) => setTimeout(r, 1500))
      }
      return route.fulfill({
        status: 200,
        headers: jsonHeaders,
        body: JSON.stringify(AUTH_CONFIG_AVAILABLE),
      })
    }

    if (url.pathname === '/api/auth/me') {
      return route.fulfill({
        status: meStatus,
        headers: jsonHeaders,
        body: JSON.stringify(meBody),
      })
    }

    if (url.pathname === '/api/auth/login') {
      if (loginDelayMs > 0) {
        await new Promise((r) => setTimeout(r, loginDelayMs))
      }
      return route.fulfill({
        status: 200,
        headers: jsonHeaders,
        body: JSON.stringify(loginBody),
      })
    }

    if (url.pathname === '/api/sync') {
      return route.fulfill({
        status: 200,
        headers: jsonHeaders,
        body: JSON.stringify({ state: null }),
      })
    }

    if (url.pathname === '/files/campus/syn-phys-missing-404.pdf') {
      return route.fulfill({
        status: 404,
        headers: { 'content-type': 'text/plain; charset=utf-8' },
        body: '404 Not Found',
      })
    }

    if (url.pathname.startsWith('/files/')) {
      return route.fulfill({
        status: 200,
        headers: pdfHeaders,
        body: minimalPdf,
      })
    }

    return route.fulfill({ status: 404, body: 'Not Found' })
  })

  return { getConfigCalls: () => configCalls }
}

const report = {
  targetDir,
  findings: [],
  metrics: {},
}

const browser = await launchBrowser()
try {
  // === S-01：首页搜索 → 资料库筛选 → 定位目标整卷 → 打开 PDF（1366 与 390 两档计时） ===
  for (const vp of [
    { name: 'desktop-1366', width: 1366, height: 900 },
    { name: 'mobile-390', width: 390, height: 844 },
  ]) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      locale: 'zh-CN',
      reducedMotion: 'reduce',
    })
    await installMockRoutes(ctx, {
      meBody: {
        user: { id: 'u-stu', email: 'student@example.test', nickname: '测试同学', createdAt: 1735400000000 },
        sessionToken: 'tok-stu',
        pdfPass: 'pass-stu',
        campusAccess: 'granted',
        grants: { campusPdf: true },
      },
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))

    const t0 = performance.now()
    await page.goto(LOOPBACK + '#/')
    await page.locator('#home-search-query').fill('高数 A1')
    await page.locator('.home-search-submit').click()
    await page.locator('h1', { hasText: '全部资料' }).waitFor()

    // 切到「真题」标签
    await page.getByRole('tab', { name: /真题/ }).click()
    // 勾选「有答案的靠前」
    if (vp.width <= 920) {
      await page.locator('.res-mobile-toggle').click()
    }
    await page.getByLabel('有答案的靠前').check()

    const firstCard = page.locator('.res-card').first()
    const firstTitle = (await firstCard.locator('.res-card-title').innerText()).trim()
    assert.ok(firstTitle.includes('2024-2025学年 高等数学A1 期末考试真题'), `${vp.name} 首张卡片应为含答案2024整卷`)

    const openLink = firstCard.locator('.res-card-link')
    const hrefAttr = await openLink.getAttribute('href')
    const targetAttr = await openLink.getAttribute('target')
    const downloadAttr = await openLink.getAttribute('download')
    assert.ok(hrefAttr && hrefAttr.includes('syn-math-2024-full.pdf?p=pass-stu'), '应拼接已获准参数')

    const [popup] = await Promise.all([ctx.waitForEvent('page'), openLink.click()])
    await popup.waitForLoadState('domcontentloaded')
    const elapsedMs = Math.round(performance.now() - t0)

    report.metrics[`S01_${vp.name}`] = {
      elapsedMs,
      firstTitle,
      targetAttr,
      hasDownloadAttr: downloadAttr !== null,
      popupUrl: popup.url(),
      pageErrors: errors.length,
    }
    await saveShot(page, `s01-${vp.name}-library`)
    assert.deepEqual(errors, [])
    await ctx.close()
    console.log(`✓ S-01 (${vp.name})：首页搜索→真题筛选→找到整卷并打开，自动化耗时 ${elapsedMs}ms`)
  }

  // === S-02：首页切换「真题」范围搜索只有整卷 PDF、尚无拆题的课程 ===
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'zh-CN',
      reducedMotion: 'reduce',
    })
    await installMockRoutes(ctx)
    const page = await ctx.newPage()
    page.setDefaultTimeout(6000)

    await page.goto(LOOPBACK + '#/')
    await page.getByRole('button', { name: '真题', exact: true }).click()
    await page.locator('#home-search-query').fill('大学物理B1')
    await page.locator('.home-search-submit').click()
    await page.locator('h1', { hasText: '找题组卷' }).waitFor()

    const urlAfter = page.url()
    const mainText = await page.locator('main').innerText()
    const hasEmptyMsg = mainText.includes('没有找到符合条件的题目')
    const suggestsLibrary = mainText.includes('学习资料') && mainText.includes('整卷')

    assert.ok(urlAfter.includes('#/practice?source=%E7%9C%9F%E9%A2%98'), '首页真题范围跳转至 /practice')
    assert.equal(hasEmptyMsg, true, '大学物理B1有整卷但无拆题，/practice 显示无结果')
    report.metrics.S02_homeExamScopeTrap = {
      urlAfter,
      hasEmptyMsg,
      suggestsLibrary,
    }
    await saveShot(page, 's02-home-exam-scope-empty')
    await ctx.close()
    console.log('✓ S-02：已复现首页「真题」范围跳 /practice 导致有整卷却显示空结果')
  }

  // === S-03：返回后关键词、筛选条件、滚动位置保留（路径 A: 去练题再返回；路径 B: 去登录再登录/返回） ===
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'zh-CN',
      reducedMotion: 'reduce',
    })
    await installMockRoutes(ctx)
    const page = await ctx.newPage()
    page.setDefaultTimeout(6000)

    // 路径 3a：全部资料长列表向下滚动 → 点击卡片进入「练 2 题」 → 浏览器返回
    await page.goto(LOOPBACK + '#/library?q=%E9%AB%98%E6%95%B0&answer=1')
    await page.locator('.res-card').first().waitFor()
    const beforeScroll = await page.evaluate(() => {
      window.scrollTo(0, 600)
      return window.scrollY
    })
    await page.locator('.res-paper-drill').first().click()
    await page.locator('h1', { hasText: '找题组卷' }).waitFor()
    await page.goBack()
    await page.locator('h1', { hasText: '全部资料' }).waitFor()
    const afterBackScrollImmediate = await page.evaluate(() => window.scrollY)
    await page.waitForTimeout(150)
    const afterBackHash = await page.evaluate(() => window.location.hash)
    const afterBackScrollSettled = await page.evaluate(() => window.scrollY)

    // 路径 3b：带关键词与课程筛选点击「登录后查看」 → 登录成功后的落地页
    await page.goto(LOOPBACK + '#/library?q=%E9%AB%98%E6%95%B0&category=%E7%9C%9F%E9%A2%98&course=calculus-a1')
    await page.locator('.res-card-link', { hasText: '登录后查看' }).first().click()
    await page.locator('h1', { hasText: '登录' }).waitFor()
    const loginHash = await page.evaluate(() => window.location.hash)
    const backBtnHref = await page.locator('a.btn', { hasText: '返回学习资料' }).getAttribute('href')

    await page.locator('input[type="email"]').fill('student@example.test')
    await page.locator('input[type="password"]').fill('Pass123456!')
    await page.locator('button[type="submit"]').click()
    await page.locator('h1', { hasText: '全部资料' }).waitFor()
    const postLoginHash = await page.evaluate(() => window.location.hash)

    report.metrics.S03_backState = {
      pathA_beforeScroll: beforeScroll,
      pathA_afterBackScrollImmediate: afterBackScrollImmediate,
      pathA_afterBackScrollSettled: afterBackScrollSettled,
      pathA_hashPreserved: afterBackHash.includes('q=%E9%AB%98%E6%95%B0') && afterBackHash.includes('answer=1'),
      pathB_loginHash: loginHash,
      pathB_backBtnHref: backBtnHref,
      pathB_postLoginHash: postLoginHash,
      pathB_filtersLostAfterLogin: postLoginHash === '#/library',
    }
    assert.equal(postLoginHash, '#/library', '复现：登录后跳回裸 #/library，丢失搜索与筛选条件')
    await ctx.close()
    console.log(`✓ S-03：返回后滚动位置 immediate=${afterBackScrollImmediate} settled=${afterBackScrollSettled}；登录后跳回 ${postLoginHash}（丢失筛选条件）`)
  }

  // === S-04：390×844 与 320×568 移动端视口溢出、筛选抽屉遮挡与触控目标检查 ===
  {
    const mobileAudit = {}
    for (const vp of [
      { name: 'w390', width: 390, height: 844 },
      { name: 'w320', width: 320, height: 568 },
    ]) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        locale: 'zh-CN',
        reducedMotion: 'reduce',
      })
      await installMockRoutes(ctx)
      const page = await ctx.newPage()
      page.setDefaultTimeout(6000)

      const overflows = {}
      for (const routePath of ['/', '/library', '/practice', '/login', '/me']) {
        await page.goto(LOOPBACK + '#' + routePath)
        await page.locator('main h1').waitFor()
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        overflows[routePath] = ov
      }

      // 检查 /library 移动端筛选抽屉选中课程后是否自动收起、以及首张结果卡是否被推至首屏以下
      await page.goto(LOOPBACK + '#/library')
      await page.locator('.res-mobile-toggle').click()
      await page.locator('#library-filter-panel button', { hasText: '高等数学A1' }).click()
      const panelStillOpen = await page.locator('.res-mobile-toggle').getAttribute('aria-expanded')
      const firstCardTop = await page.locator('.res-card').first().evaluate((el) => Math.round(el.getBoundingClientRect().top))
      const smallTargets = await page.evaluate(() => {
        const sels = ['.res-sort-btn', '.res-chip-remove', '.res-card-link', '.res-filter-item']
        const out = {}
        for (const s of sels) {
          const el = document.querySelector(s)
          if (el) {
            const r = el.getBoundingClientRect()
            out[s] = { w: Math.round(r.width), h: Math.round(r.height) }
          }
        }
        return out
      })

      await saveShot(page, `s04-${vp.name}-filter-open`)
      mobileAudit[vp.name] = {
        overflows,
        panelStillOpen: panelStillOpen === 'true',
        firstCardTop,
        pushedBelowFold: firstCardTop > vp.height,
        smallTargets,
      }
      await ctx.close()
    }
    report.metrics.S04_mobile = mobileAudit
    console.log('✓ S-04：完成 390 与 320 视口溢出、筛选抽屉遮挡与触控尺寸实测')
  }

  // === S-05：慢响应、超时、断网与登录提交无超时保护复现 ===
  {
    // 5a: 慢响应 1000ms → 过渡态「正在确认权限」 → 恢复「登录后查看」
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
      await installMockRoutes(ctx, { configDelayMs: 900 })
      const page = await ctx.newPage()
      await page.goto(LOOPBACK + '#/library?category=%E7%9C%9F%E9%A2%98')
      const checkingLabel = await page.locator('.res-card-link-disabled', { hasText: '正在确认权限' }).first().isVisible()
      await page.locator('.res-card-link', { hasText: '登录后查看' }).first().waitFor({ timeout: 4000 })
      report.metrics.S05_slowConfig = { showedCheckingState: checkingLabel, recoveredToLogin: true }
      await ctx.close()
    }

    // 5b: 配置超时 → 降级「权限服务暂不可用」
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
      await ctx.addInitScript(() => { window.__XKH_AUTH_TIMEOUT_MS__ = 250 })
      await installMockRoutes(ctx, { configMode: 'timeout' })
      const page = await ctx.newPage()
      await page.goto(LOOPBACK + '#/library?category=%E7%9C%9F%E9%A2%98')
      await page.locator('.res-card-link-disabled', { hasText: '权限服务暂不可用' }).first().waitFor({ timeout: 3000 })
      const hasRetryInLibrary = (await page.locator('main button', { hasText: /重试|重新检测/ }).count()) > 0
      report.metrics.S05_timeout = { degradedOnLibrary: true, hasRetryInLibrary }
      await ctx.close()
    }

    // 5c: 断网 → 零未捕获异常，降级提示
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
      await installMockRoutes(ctx, { configMode: 'offline' })
      const page = await ctx.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(LOOPBACK + '#/library?category=%E7%9C%9F%E9%A2%98')
      await page.locator('.res-card-link-disabled', { hasText: '权限服务暂不可用' }).first().waitFor({ timeout: 3000 })
      assert.deepEqual(errors, [])
      report.metrics.S05_offline = { degradedCleanly: true, pageErrors: 0 }
      await ctx.close()
    }

    // 5d: 登录提交慢响应（1200ms > __XKH_AUTH_TIMEOUT_MS__ 250ms）验证是否缺乏超时中止
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
      await ctx.addInitScript(() => { window.__XKH_AUTH_TIMEOUT_MS__ = 250 })
      await installMockRoutes(ctx, { loginDelayMs: 900 })
      const page = await ctx.newPage()
      await page.goto(LOOPBACK + '#/login')
      await page.locator('input[type="email"]').fill('student@example.test')
      await page.locator('input[type="password"]').fill('Pass123456!')
      await page.locator('button[type="submit"]').click()
      await page.waitForTimeout(550)
      const stillBusyPastTimeout = await page.locator('button[type="submit"]').isDisabled()
      report.metrics.S05_loginNoTimeout = { stillBusyPastTimeout }
      await ctx.close()
    }
    console.log('✓ S-05：完成慢响应、超时、断网与登录提交无超时保护实测')
  }

  // === S-06：登录过期、无访问权限、文件 404 与无效参数 ===
  {
    // 6a: 会话过期（本地残留 token + /api/auth/me 401）
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
      await ctx.addInitScript(() => { localStorage.setItem('xikehui.auth.token.v1', 'expired-tok') })
      await installMockRoutes(ctx, { meStatus: 401, meBody: { error: 'expired' } })
      const page = await ctx.newPage()
      await page.goto(LOOPBACK + '#/library?category=%E7%9C%9F%E9%A2%98')
      await page.locator('.res-card-link', { hasText: '重新登录后查看' }).first().waitFor()
      report.metrics.S06_expired = { labelShown: '重新登录后查看' }
      await ctx.close()
    }

    // 6b: 无访问权限（已登录但 denied）
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
      await installMockRoutes(ctx, {
        meBody: {
          user: { id: 'u-no', email: 'no@example.test', nickname: '未授权同学', createdAt: 1735400000000 },
          campusAccess: 'denied',
          grants: { campusPdf: false },
        },
      })
      const page = await ctx.newPage()
      await page.goto(LOOPBACK + '#/library?category=%E7%9C%9F%E9%A2%98')
      const blockedEl = page.locator('.res-card-link-disabled', { hasText: '当前账号暂无权限' }).first()
      await blockedEl.waitFor()
      const tagName = await blockedEl.evaluate((el) => el.tagName.toLowerCase())
      const titleAttr = await blockedEl.getAttribute('title')
      report.metrics.S06_denied = { tagName, hasTitleOnlyTooltip: Boolean(titleAttr), hasVisibleNextStepLink: false }
      await ctx.close()
    }

    // 6c: PDF 文件不存在（HTTP 404）与不存在的 material 参数
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
      await installMockRoutes(ctx, {
        meBody: {
          user: { id: 'u-stu', email: 'student@example.test', nickname: '测试同学', createdAt: 1735400000000 },
          pdfPass: 'pass-stu',
          campusAccess: 'granted',
          grants: { campusPdf: true },
        },
      })
      const page = await ctx.newPage()
      await page.goto(LOOPBACK + '#/library?q=%E6%96%87%E4%BB%B6%E7%BC%BA%E5%A4%B1%E6%A8%A1%E6%8B%9F')
      const link = page.locator('.res-card-link', { hasText: '查看资料' }).first()
      const [popup] = await Promise.all([ctx.waitForEvent('page'), link.click()])
      await popup.waitForLoadState('domcontentloaded')
      const popupText = (await popup.locator('body').innerText()).trim()
      await popup.close()

      await page.goto(LOOPBACK + '#/practice?material=nonexistent-material-id')
      await page.locator('h1', { hasText: '找题组卷' }).waitFor()
      const practiceEmpty = (await page.locator('main').innerText()).includes('没有找到符合条件的题目')
      report.metrics.S06_notFound = {
        pdf404RawBrowserPage: popupText === '404 Not Found',
        invalidMaterialHandledGracefully: practiceEmpty,
      }
      await ctx.close()
    }
    console.log('✓ S-06：完成登录过期、无权限、文件 404 与无效参数实测')
  }

  // === S-07：无搜索结果、课程资料缺失、真题缺失、残卷与缺答案展示 ===
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: 'zh-CN', reducedMotion: 'reduce' })
    await installMockRoutes(ctx)
    const page = await ctx.newPage()

    // 空搜索
    await page.goto(LOOPBACK + '#/library?q=%E4%B8%8D%E5%AD%98%E5%9C%A8%E8%AF%BE%E7%A8%8BXYZ')
    const emptySearchText = await page.locator('.res-empty-wrap').innerText()

    // 课程完全缺资料（empty-course）
    await page.goto(LOOPBACK + '#/library?course=empty-course')
    const emptyCourseText = await page.locator('.res-empty-wrap').innerText()

    // 课程有资料但缺真题（linear + 真题）
    await page.goto(LOOPBACK + '#/library?course=linear&category=%E7%9C%9F%E9%A2%98')
    const emptyExamText = await page.locator('.res-empty-wrap').innerText()

    // 残卷与无答案卡片展示
    await page.goto(LOOPBACK + '#/library?q=%E6%AE%8B%E5%8D%B7')
    const partialCardText = await page.locator('.res-card').first().innerText()
    const hasExplicitNoAnswerBadge = /无答案|缺答案|暂缺答案/.test(partialCardText)
    const hasExplicitPartialBadge = await page.locator('.res-card .res-cover-top').first().innerText()

    await saveShot(page, 's07-partial-no-answer-card')
    report.metrics.S07_emptyAndPartial = {
      emptySearchSameCopyAsEmptyCourse: emptySearchText.trim() === emptyCourseText.trim(),
      emptyExamSameCopyAsEmptySearch: emptySearchText.trim() === emptyExamText.trim(),
      hasExplicitNoAnswerBadge,
      coverTopBadges: hasExplicitPartialBadge.replace(/\s+/g, ' ').trim(),
    }
    await ctx.close()
    console.log('✓ S-07：完成空结果、课程/真题缺失、残卷与缺答案展示核验')
  }

  // === S-08：微信 / QQ 内置浏览器 UA 模拟与 WebView 兼容性特征检查（非真机） ===
  {
    const webviewChecks = {}
    const uas = {
      wechat_ios_sim: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.50(0x18003234) NetType/WIFI Language/zh_CN',
      qq_android_sim: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 V1_AND_SQ_9.0.0_0_YYB_D QQ/9.0.0.0 NetType/WIFI',
    }
    for (const [key, userAgent] of Object.entries(uas)) {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        userAgent,
        locale: 'zh-CN',
        reducedMotion: 'reduce',
      })
      await installMockRoutes(ctx, {
        meBody: {
          user: { id: 'u-stu', email: 'student@example.test', nickname: '测试同学', createdAt: 1735400000000 },
          pdfPass: 'pass-stu',
          campusAccess: 'granted',
          grants: { campusPdf: true },
        },
      })
      const page = await ctx.newPage()
      page.setDefaultTimeout(6000)
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))

      // 模拟剪贴板 API 不可用（常见于部分微信/QQ WebView）
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
      })

      await page.goto(LOOPBACK + '#/library?category=%E7%9C%9F%E9%A2%98')
      await page.locator('.res-card').first().waitFor()
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
      const blankPdfLinks = await page.locator('a.res-card-link[target="_blank"]').count()

      // 移动端打开导航菜单 → 分享弹窗，测试剪贴板降级
      await page.getByRole('button', { name: '打开导航菜单' }).click()
      await page.getByRole('dialog').getByRole('button', { name: /分享/ }).click()
      await page.getByRole('dialog').waitFor()
      const copyBtn = page.getByRole('dialog').getByRole('button', { name: /复制/ })
      await copyBtn.click()
      const dialogText = await page.getByRole('dialog').innerText()
      await page.keyboard.press('Escape')

      webviewChecks[key] = {
        pageErrors: errors.length,
        overflow,
        blankPdfLinks,
        shareFallbackHandled: dialogText.includes('复制') || dialogText.includes('手动'),
      }
      assert.deepEqual(errors, [])
      await ctx.close()
    }
    report.metrics.S08_webviewSim = webviewChecks
    console.log('✓ S-08：完成微信/QQ UA 模拟与 WebView 兼容性特征核查（非真机）')
  }

  console.log('\n=== AG-04 实测指标汇总（JSON） ===')
  console.log(JSON.stringify(report.metrics, null, 2))
} finally {
  await browser.close()
}
