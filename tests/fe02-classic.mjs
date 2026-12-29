// node tests/fe02-classic.mjs [MVP-02 worktree root]
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { resolve } from 'node:path'
import { after, before, test } from 'node:test'
import { launch } from './browser.mjs'
import { classicHtml, data } from './fe02-fixture.mjs'

let browser, home
const material = id => data.materials.find(m => m.id === id)
const question = id => data.questions.find(q => q.id === id)
const button = (root, name) => root.getByRole('button',{name,exact:true})
const link = (root, name) => root.getByRole('link',{name,exact:true})
const files = new Map()
// Serve actual HTTP responses on loopback, including the browser's own download request.
const server = createServer((req,res) => {
  const file = files.get(req.url)
  if (!file) return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':file.type}).end(file.body)
})

before(async () => {
  const html = await classicHtml(resolve(process.argv[2] || '.'))
  files.set('/',{type:'text/html; charset=utf-8',body:html})
  files.set('/api/auth/me',{type:'application/json',body:'{"user":null}'})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  home = 'http://127.0.0.1:' + server.address().port + '/'
  browser = await launch()
  const source = await browser.newPage()
  for (const {id,url} of data.materials) {
    await source.setContent('<p style="break-after:page">FE-02 ' + id + ' / 1</p><p>FE-02 ' + id + ' / 2</p>')
    files.set(new URL(url,home).pathname,{type:'application/pdf',body:await source.pdf()})
  }
  await source.close()
})
after(async () => {
  await browser?.close()
  server.close()
})

async function fit(page) {
  const [viewport,client,content] = await page.evaluate(() => [
    innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,
  ])
  assert.equal(viewport,page.viewportSize().width)
  assert.ok(content <= client + 1,'横向溢出 ' + (content-client) + 'px ' + page.url())
}

function scenario(name, run) {
  for (const width of [390,1366]) test(width + ' · ' + name, async t => {
    const context = await browser.newContext({viewport:{width,height:840},locale:'zh-CN',reducedMotion:'reduce'})
    t.after(() => context.close())
    const errors = []
    context.setDefaultTimeout(6000)
    await context.route(url => url.origin !== new URL(home).origin,route => route.abort())
    const page = await context.newPage()
    page.on('pageerror',error => errors.push(error.message))
    await page.goto(home)
    await page.locator('.home-hero-frame[data-phase="ready"]').waitFor()
    await fit(page)
    await run(page)
    assert.deepEqual(errors,[])
  })
}

async function search(page,query,ids) {
  await button(page,'真题').click()
  await page.locator('#home-search-query').fill(query)
  await button(page,'搜索').click()
  await page.locator('.res-grid, .res-empty-wrap').waitFor()
  const [path,params] = new URL(page.url()).hash.slice(1).split('?')
  assert.equal(path,'/library')
  assert.equal(new URLSearchParams(params).get('q'),query)
  assert.equal(new URLSearchParams(params).get('category'),'真题')
  const cards = page.locator('.res-card')
  const rows = await cards.evaluateAll(nodes => nodes.map(card => ({
    title:card.querySelector('h3')?.textContent,
    view:card.querySelector('a[target="_blank"]')?.getAttribute('href'),
    download:card.querySelector('a[download]')?.getAttribute('href'),
  })))
  const expected = ids.map(material).map(m => ({title:m.title,view:m.url,download:m.url}))
  const byTitle = (a,b) => a.title.localeCompare(b.title)
  assert.deepEqual(rows.sort(byTitle),expected.sort(byTitle),query)
  await fit(page)
  return cards
}

const searches = [
  ['高数',['alpha','beta','gamma']], ['高数B 2024',['gamma']],
  ['高数A',['alpha','beta']], ['2025高数 A1真题',['alpha']],
  ['线代',['delta','echo','foxtrot']], ['线代B真题',['echo','foxtrot']], ['线代 B 2025',['echo']],
  ['大物',['theta','kappa','lambda']], ['大物Ｂ２',['kappa','lambda']], ['大物B2 2024',['lambda']],
  ['概率',['sigma','tau']], ['概统 2024',['tau']], ['2025概率论期末试卷',['sigma']],
]
scenario('四科简称、后缀与学年命中完整原卷集合',async page => {
  for (const [query,ids] of searches) {
    await search(page,query,ids)
    await page.goBack()
    await page.locator('#home-search-query').waitFor()
  }
})

scenario('年份按起始年筛选，标题里的学年结束年不应单独命中',async page => {
  await search(page,'高数B 2025',[])
})

scenario('收录年无匹配，清除筛选恢复目录',async page => {
  await search(page,'线代 2026',[])
  const empty = page.locator('.res-empty-wrap')
  await empty.getByText('没有找到符合条件的资料').waitFor()
  await button(empty,'清除筛选').click()
  await page.locator('.res-grid').waitFor()
  assert.equal(await page.locator('.res-card').count(),data.materials.length)
  assert.equal(new URL(page.url()).hash,'#/library')
})

async function openPdf(page,anchor,url) {
  const [response,popup] = await Promise.all([
    page.context().waitForEvent('response',r => r.url() === url),page.waitForEvent('popup'),anchor.click(),
  ])
  assert.ok(response.ok())
  assert.equal(response.headers()['content-type'],'application/pdf')
  await popup.close()
}

scenario('无摘题与有摘题均可查看和下载，只有后者可练习',async page => {
  for (const [query,id] of [['线代B真题 2025','echo'],['高数A1 2025','alpha']]) {
    const card = await search(page,query,[id])
    const m = material(id)
    const url = new URL(m.url,home).href
    const view = link(card,'查看原卷')
    const save = link(card,'下载')
    assert.equal(await view.getAttribute('href'),m.url)
    assert.equal(await save.getAttribute('href'),m.url)
    assert.equal(await card.locator('.res-paper-drill').count(),id === 'echo' ? 0 : 1)
    await openPdf(page,view,url)
    const [file] = await Promise.all([page.waitForEvent('download'),save.click()])
    assert.equal(file.suggestedFilename(),m.title + '.pdf')
    assert.equal(file.url(),url)
    assert.deepEqual(await readFile(await file.path()),files.get(new URL(url).pathname).body)
    await file.delete()
    if (id === 'echo') {
      await page.goBack()
      await page.locator('#home-search-query').waitFor()
    } else {
      await link(card,m.title + '，练 3 题').click()
      await page.locator('.a3-q-card').first().waitFor()
      assert.deepEqual((await page.locator('.a3-q-stem').allTextContents()).sort(),['M1','M2','M3'].map(id => question(id).stem))
      await fit(page)
    }
  }
})


async function findQuestions(page) {
  const menu = button(page,'打开导航菜单')
  if (await menu.isVisible()) {
    await menu.click()
    await link(page.locator('dialog[open]'),'找题组卷').click()
  } else {
    await link(page.locator('.chr-nav'),'找题组卷').click()
  }
  await page.locator('.a3-q-card').first().waitFor()
  await fit(page)
}

async function openQuick(page) {
  await findQuestions(page)
  await link(page.locator('.a3-subnav'),'智能组卷').click()
  await link(page.locator('main'),'快速成卷').click()
  await page.getByLabel('组卷课程').waitFor()
  await fit(page)
}

// Match all displayed stems, including an explicit length check before comparing unique IDs.
async function checkSheet(page, ids, count = ids.length) {
  const titles = page.locator('.pp-sheet h3')
  await titles.first().waitFor()
  const stems = (await titles.allTextContents()).map(s => s.replace(/^\d+\. /,''))
  assert.equal(stems.length,count)
  assert.equal(new Set(stems).size,count)
  const pool = ids.map(id => question(id).stem)
  for (const stem of stems) assert.ok(pool.includes(stem),'非本卷题目 ' + stem)
  await fit(page)
  return stems
}

async function confirmAction(page, name, message, accept = true) {
  const [dialog] = await Promise.all([
    page.waitForEvent('dialog').then(async d => {
      if (accept) await d.accept()
      else await d.dismiss()
      return d
    }),button(page,name).click(),
  ])
  assert.equal(dialog.type(),'confirm')
  assert.match(dialog.message(),message)
}
const reset = page => confirmAction(page,'重新组卷',/本次作答/)

scenario('按课抽取、限定题量，切换至小题池不重复补题',async page => {
  await openQuick(page)
  const course = page.getByLabel('组卷课程')
  const size = page.getByLabel('题量',{exact:true})
  const generate = button(page,'生成试卷')
  const values = select => select.locator('option').evaluateAll(options => options.map(o => o.value))
  assert.deepEqual((await values(course)).sort(),['la','ma','p2','prob'])
  const maths = ['M1','M2','M3','M4','M5','M6']
  await course.selectOption('ma')
  assert.equal(await size.inputValue(),'5')
  await generate.click()
  await checkSheet(page,maths,5)
  await reset(page)
  await course.selectOption('ma')
  await size.selectOption('6')
  await generate.click()
  await checkSheet(page,maths)
  await reset(page)
  await course.selectOption('p2')
  assert.deepEqual(await values(size),['1','2'])
  assert.equal(await size.inputValue(),'2')
  await generate.click()
  await checkSheet(page,['P1','P2'])
  await reset(page)
  await course.selectOption('la')
  assert.deepEqual(await values(size),['1'])
  await generate.click()
  await checkSheet(page,['L1'])
})


async function manual(page,ids) {
  await findQuestions(page)
  await button(page.locator('.a3-toolbar'),'真题').click()
  await page.getByText(question('X1').stem,{exact:true}).waitFor({state:'hidden'})
  for (const id of ids) {
    const card = page.locator('.a3-q-card').filter({has:page.getByText(question(id).stem,{exact:true})})
    await button(card,'加入组卷').click()
    await button(card,'已入卷').waitFor()
  }
  const filters = page.getByRole('button',{name:/题型与知识点筛选/})
  if (await filters.isVisible()) await filters.click()
  await link(page,'去手动挑题').click()
  await link(page,'用已选题组卷与打印').click()
  await page.locator('.pp-row').first().waitFor()
  await fit(page)
}

async function basket(page,ids) {
  assert.deepEqual(await page.locator('.pp-row span').allTextContents(),
    ids.map((id,i) => (i+1) + '. ' + question(id).stem))
  await page.getByRole('heading',{name:'手动组卷 · 已选 ' + ids.length + ' 题'}).waitFor()
}

scenario('跨卷挑题，移除只影响选中项，撤销与确认清空',async page => {
  await manual(page,['M1','L1','P1'])
  await basket(page,['M1','L1','P1'])
  await button(page.locator('.pp-row').filter({hasText:question('L1').stem}),'移除').click()
  await basket(page,['M1','P1'])
  await button(page,'用已选题组卷').click()
  await checkSheet(page,['M1','P1'])
  await reset(page)
  await basket(page,['M1','P1'])
  await confirmAction(page,'清空已选',/清空已选/,false)
  await basket(page,['M1','P1'])
  await confirmAction(page,'清空已选',/清空已选/)
  await basket(page,[])
  assert.equal(await button(page,'用已选题组卷').count(),0)
  await link(page,'去挑题').click()
  await page.locator('.a3-q-card').first().waitFor()
  assert.equal(await button(page,'已入卷').count(),0)
  assert.equal(await button(page,'加入组卷').count(),data.questions.filter(q => q.source === '真题').length)
})


// Verify the same sheet under print media and render to an in-memory A4 PDF.
async function blankPrint(page) {
  await page.emulateMedia({media:'print'})
  const body = page.locator('body')
  assert.equal(await body.locator('.pp-sheet h3:visible').count(),2)
  assert.equal(await body.locator('.pp-choice:visible').count(),2)
  assert.equal(await body.locator('.pp-space:visible').count(),1)
  for (const selector of ['.pp-result','.pp-controls','.pp-sheet textarea','.pp-sheet input','.xkh-mast','footer']) {
    assert.equal(await body.locator(selector + ':visible').count(),0,selector)
  }
  assert.doesNotMatch(await body.innerText(),/参考答案|参考值|合成解析|我的作答/)
  const colors = await page.locator('.pp-choice').evaluateAll(rows => rows.map(row => {
    const style = getComputedStyle(row)
    return [style.backgroundColor,style.color]
  }))
  assert.deepEqual(colors[0],colors[1],'打印时不应高亮所选项')
  const pdf = await page.pdf({format:'A4'})
  assert.equal(pdf.subarray(0,5).toString(),'%PDF-')
  await page.emulateMedia({media:'screen'})
}

scenario('混合题型作答、交卷解析及原卷页码，交卷前后都能打印空白卷',async page => {
  const ids = ['M1','P1']
  await manual(page,ids)
  await button(page,'用已选题组卷').click()
  assert.deepEqual(await checkSheet(page,ids),ids.map(id => question(id).stem))
  const choice = page.getByRole('radio',{name:'A. 选项甲'})
  const free = page.getByLabel('第2题作答')
  await choice.check()
  await free.fill('我的作答')
  assert.equal(await page.locator('.pp-result').count(),0)
  await blankPrint(page)
  assert.ok(await choice.isChecked())
  assert.equal(await free.inputValue(),'我的作答')
  await button(page,'交卷查看答案').click()
  await page.locator('.pp-result').first().waitFor()
  assert.equal(await page.locator('.pp-result').count(),ids.length)
  for (const [i,id] of ids.entries()) {
    const q = question(id)
    const result = page.locator('.pp-result').nth(i)
    assert.equal(await result.locator('strong').textContent(),'参考答案　' + q.answer)
    assert.equal(await result.locator('p').textContent(),q.explanation)
    const source = result.locator('a')
    const path = material(q.materialId).url
    assert.equal(await source.getAttribute('href'),path + '#page=' + q.page)
    await openPdf(page,source,new URL(path,home).href)
  }
  assert.ok(await choice.isDisabled())
  assert.equal(await free.isEditable(),false)
  await fit(page)
  await blankPrint(page)
  await button(page,'再做一遍').click()
  assert.equal(await choice.isChecked(),false)
  assert.equal(await free.inputValue(),'')
  assert.equal(await page.locator('.pp-result').count(),0)

  // Native print preview can stay open in headless Chrome. Exercise this button last.
  await page.evaluate(() => window.addEventListener('beforeprint',() => { window.printStarted = true },{once:true}))
  await button(page,'打印空白卷').click()
  await page.waitForFunction(() => window.printStarted)
})

scenario('有未答题时可取消交卷，确认后标明未作答并展示解析',async page => {
  await openQuick(page)
  await page.getByLabel('组卷课程').selectOption('la')
  await button(page,'生成试卷').click()
  await checkSheet(page,['L1'])
  const answer = page.getByLabel('第1题作答')
  await confirmAction(page,'交卷查看答案',/未答题目/,false)
  assert.ok(await answer.isEditable())
  assert.equal(await page.locator('.pp-result').count(),0)
  await confirmAction(page,'交卷查看答案',/未答题目/)
  await page.locator('.pp-result').waitFor()
  assert.equal(await page.locator('.pp-result strong').textContent(),'未作答 · 参考答案　' + question('L1').answer)
  assert.equal(await page.locator('.pp-result p').textContent(),question('L1').explanation)
  assert.equal(await answer.isEditable(),false)
  await fit(page)
})
