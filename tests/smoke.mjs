import assert from 'node:assert/strict'
import { paths, parseRoute } from '../src/core/routes.ts'
import { originalLink } from '../src/core/model.ts'
import { readCatalog } from '../tools/read-catalog.mjs'
import { launch, load, screenshot } from './browser.mjs'

const catalog = await readCatalog()
const documents = new Map(catalog.materials.map(m => [m.id, m.url]))
const resources = new Set([
  ...documents.values(),
  ...catalog.videos.map(v => v.url),
  ...catalog.questions.map(q => originalLink(documents.get(q.materialId), q.page)),
])
const seenResources = new Set()
const browser = await launch()
const pages = [...paths.filter(path => path !== '/404'), '/compose?mode=manual','/compose?history=1',
  '/vault?tab=contribute','/vault?tab=favorites','/vault?tab=knowledge','/vault?tab=profile',
  '/me?tab=points','/not-a-page']
const sizes = [[1440,900],[1280,720],[1024,768],[820,1180],[768,1024],[390,844],[320,640]]
const captures = new Map(Object.entries({
  '/':'home','/library':'library','/practice':'practice','/compose':'compose','/review':'review',
  '/vault?tab=knowledge':'notes','/vault?tab=contribute':'contribute','/login':'login','/courses':'courses','/agent':'agent',
}))
const issues = new Set()
const links = new Set()
let total = 0
try {
  const page = await browser.newPage({locale:'zh-CN',reducedMotion:'reduce'})
  page.setDefaultTimeout(4400)
  page.on('pageerror', error => issues.add('JS '+error.message))
  page.on('console', msg=>{ if(msg.type()==='error') issues.add('Console '+msg.text()) })
  page.on('request',req=>{ if(/^https?:/.test(req.url())) issues.add('unexpected network request') })
  for (const [width,height] of sizes) {
    await page.setViewportSize({width,height})
    for (const path of pages) {
      await load(page,path)
      const stats = await page.evaluate(()=>{
        const live = (e) => e.getBoundingClientRect().width>0 && getComputedStyle(e).visibility!=='hidden'
        const actions = [...document.querySelectorAll('a,button,input,textarea,select')].filter(live)
        const bare = actions.filter(el=>!el.innerText?.trim() && !el.textContent?.trim() && !el.getAttribute('aria-label') &&
          !el.getAttribute('aria-labelledby') && !el.getAttribute('title') && !el.labels?.length && !el.placeholder)
        return {
          width:document.documentElement.scrollWidth, headings:document.querySelectorAll('main h1').length,
          hits:actions.length, bare:bare.map(e=>e.className||e.tagName),
          links: [...document.querySelectorAll('a')].map(a=>a.getAttribute('href')),
          passwords:document.querySelectorAll('input[type=password]:enabled,input[type=file]:enabled').length,
          text:document.body.innerText,
        }
      })
      if(stats.width > width+1) issues.add('overflow '+path+' @'+width+' ('+stats.width+')')
      if(stats.headings!==1 || stats.hits<4 || !stats.text.trim()) issues.add('empty '+path)
      if(stats.bare.length) issues.add('unnamed '+path+' '+stats.bare.join(','))
      if(stats.passwords) issues.add('unexpected fields '+path)
      if(/Alterjoy|\bNaN\b|undefined|\[object Object\]|TODO|lorem ipsum/i.test(stats.text)) issues.add('text '+path)
      for (const a of stats.links) {
        if (a === '#content') continue
        if (a && resources.has(a)) {
          seenResources.add(a)
          continue
        }
        if (!a?.startsWith('#/') || parseRoute(a).path==='/404') issues.add('bad link '+path+' → '+a)
        links.add(a)
      }
      if (captures.has(path) && [1280,390,320].includes(width)) {
        // Check the whole DOM above. Very tall catalogs exceed the browser bitmap limit.
        const fullPage = await page.evaluate(() => document.documentElement.scrollHeight < 48000)
        await screenshot(page,captures.get(path)+'-'+width, {fullPage})
      }
      total++
    }
    console.log(width + 'px · ' + pages.length + ' 个页面状态')
  }
  for (const url of resources) {
    if (!seenResources.has(url)) issues.add('missing catalog link → ' + url)
  }
  console.log(total + ' 次布局检查，' + links.size + ' 个站内链接，' + seenResources.size + ' 个资料、题源与网课链接。')
  assert.deepEqual([...issues],[])
  console.log('路由、目录、离线和多尺寸检查通过。')
} finally {
  await browser.close()
}
