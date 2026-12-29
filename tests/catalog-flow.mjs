// Inject a tiny test catalog into an in-memory build. Never writes dist/ or src/data.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'vite'
import { fixture } from './fixture.mjs'
import { validateCatalog } from '../src/core/model.ts'
import { href, parseRoute } from '../src/core/routes.ts'
import { launch, load } from './browser.mjs'

const readCatalog = () => readFile(new URL('../src/data/catalog.json',import.meta.url),'utf8')
const readSite = () => readFile(new URL('../dist/index.html',import.meta.url),'utf8')
const original = await readCatalog()
const delivery = await readSite()
const data = fixture()
data.courses.push({id:'b',name:'校验课程乙',group:'测试'})
data.materials.push({...data.materials[0], id:'n', courseId:'b', title:'校验资料乙', category:'练习题', year:2025})
data.questions.push({...data.questions[0],id:'r',courseId:'b',stem:'校验条目乙',source:'练习题',materialId:'n',topics:['标签乙']})
data.courses.push({id:'linear-b',name:'线性代数B',group:'测试'})
data.materials.push({...data.materials[0],id:'no-drills',courseId:'linear-b',title:'期末 A卷',year:2025})
validateCatalog(data)
const result = await build({logLevel:'error',build:{write:false},plugins:[{
  name:'test-in-memory-student-catalog', enforce:'pre',
  transform(_code,id) {
    if(id.endsWith('/src/data/campus.local.json')) return {code:'{"schemaVersion":1,"materials":[],"questions":[]}',map:null}
    if(id.endsWith('/src/data/catalog.json')) return {code:JSON.stringify(data),map:null}
  },
}]})
const doc = [result].flat().flatMap(r=>r.output).find(e=>e.fileName === 'index.html')?.source
assert.ok(doc && doc.includes('校验条目甲'), '测试数据未注入临时构建')
const browser = await launch()
const url='http://127.0.0.1:41881/'
try {
  const page = await browser.newPage({locale:'zh-CN',reducedMotion:'reduce'})
  const errors = []
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(4000)
  await page.route('**/*',r=>r.request().url()===url ? r.fulfill({contentType:'text/html; charset=utf-8',body:doc}) : r.abort())
  const goto = route => load(page,route,url)
  const main=page.locator('main')
  const action = name => main.getByRole('button',{name,exact:true})
  await goto('/library?q=课程甲')
  await main.getByText('校验资料甲',{exact:true}).waitFor()
  assert.equal(await main.getByText('校验资料乙',{exact:true}).count(),0)
  assert.equal(await main.getByRole('link',{name:'查看资料'}).getAttribute('href'),'./files/test.pdf')
  await main.getByRole('link',{name:'校验资料甲，练 1 题'}).click()
  await main.getByText('校验条目甲',{exact:true}).waitFor()
  assert.equal(await main.locator('.a3-q-card').count(),1)
  await page.reload()
  await action('取消仅看本卷').click()
  await main.getByText('校验条目乙',{exact:true}).waitFor()
  await goto('/practice?source=真题&q=标签甲')
  await main.getByText('校验条目甲',{exact:true}).waitFor()
  assert.equal(await main.getByText('校验条目乙',{exact:true}).count(),0)
  await action('查看答案与解析').click()
  await main.getByText('校验答案甲',{exact:true}).waitFor()
  await page.emulateMedia({reducedMotion:'no-preference'})
  const toggle = main.locator('.a3-q-toggle-btn')
  await toggle.evaluate(el=>{el.click(); el.click(); el.click()})
  await main.getByText('校验答案甲',{exact:true}).waitFor({state:'hidden'})
  await toggle.press('Enter')
  await main.getByText('校验答案甲',{exact:true}).waitFor()
  assert.equal(await toggle.getAttribute('aria-expanded'),'true')
  const bookmark = main.locator('.a3-q-action-btn').last()
  await bookmark.evaluate(el=>{el.click(); el.click()})
  await action('收藏').waitFor()
  assert.equal(await main.getByRole('link',{name:/校验资料甲 第 2 页/}).getAttribute('href'),'./files/test.pdf#page=2')
  await action('收藏').click()
  await action('加入组卷').click()
  await goto('/compose?mode=manual')
  await main.getByText('校验条目甲',{exact:true}).waitFor()
  await page.reload()
  await action('移出备选').click()
  await main.getByText('还没有挑选题目',{exact:true}).waitFor()
  await goto('/vault?tab=favorites')
  await main.getByText('校验条目甲',{exact:true}).waitFor()
  await action('移出收藏').click()
  await main.getByText('还没有收藏题目',{exact:true}).waitFor()
  await goto('/knowledge')
  await main.getByRole('link',{name:/标签甲/}).click()
  await main.getByText('校验条目甲',{exact:true}).waitFor()
  assert.equal(await main.getByText('校验条目乙',{exact:true}).count(),0)
  await goto('/courses')
  await main.getByText('校验视频甲',{exact:true}).waitFor()
  for (const width of [390,1366]) {
    await page.setViewportSize({width,height:width===390 ? 844 : 768})
    await goto('/')
    await action('真题').click()
    const input=main.getByRole('searchbox')
    await input.fill('线代Ｂ')
    await input.press('Enter')
    await main.getByText('期末 A卷',{exact:true}).waitFor()
    const route=()=>parseRoute(new URL(page.url()).hash)
    assert.deepEqual(route(),{path:'/library',params:{q:'线代Ｂ',category:'真题'}})
    assert.equal(await main.locator('.res-card').count(),1)
    assert.equal(await main.locator('.res-paper-drill').count(),0)
    const checkWidth=async()=>assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false)
    await checkWidth()
    const q='线代 Ｂ A卷 2025'
    await goto('/practice?source=真题&q='+encodeURIComponent(q))
    await main.getByText('真题资料 1 份',{exact:true}).waitFor()
    await main.getByText('有真题资料，暂无匹配的摘题',{exact:true}).waitFor()
    assert.equal(await main.locator('.a3-result-count').innerText(),'0')
    assert.equal(await main.getByRole('searchbox').inputValue(),q)
    await checkWidth()
    const params={source:'真题',course:'a',material:'m',kind:'填空题',topic:'标签甲',q:'校验课程甲'}
    await goto(href('/practice',params).slice(1))
    await page.reload()
    await main.getByText('校验条目甲',{exact:true}).waitFor()
    assert.deepEqual(route().params,params)
    assert.equal(await main.locator('.a3-q-card').count(),1)
    await checkWidth()
    await action('取消仅看本卷').click()
    await page.waitForURL(url=>!url.hash.includes('material='))
    await page.goBack()
    await action('取消仅看本卷').waitFor()
    assert.deepEqual(route().params,params)
  }
  console.log('✓ 390 / 1366 首页真题文件、零摘题、旧六参数题库链接、刷新和返回')
  assert.deepEqual(errors,[])
  assert.equal(original,await readCatalog())
  assert.equal(delivery,await readSite())
  assert.equal(delivery.includes('校验条目甲'),false)
  console.log('✓ 独立内存构建通过资料、来源页码、解析、收藏、手动组卷、考点和网课关联校验。交付文件未变。')
} finally { await browser.close() }
