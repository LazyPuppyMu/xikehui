import assert from 'node:assert/strict'
import { launch, load, screenshot } from './browser.mjs'
import { href, parseRoute } from '../src/core/routes.ts'

const browser=await launch()
const widths=[320,360,390,600,641,768,900,920,1024,1121,1366,1440]
const issues=new Set()
const query='光学 '+'X'.repeat(300)+' 100% #+'
const preview=['/','/library','/practice','/compose','/review','/vault?tab=contribute']
try {
  const page=await browser.newPage({locale:'zh-CN',reducedMotion:'reduce'})
  page.setDefaultTimeout(4000)
  page.on('pageerror',e=>issues.add(e.message))
  const check=async label=>{
    const metrics=await page.evaluate(()=>{
      const over=document.documentElement.scrollWidth-window.innerWidth
      const hit=[];
      for(const el of document.querySelectorAll('main a,main button,main input,main textarea')) {
        const rect=el.getBoundingClientRect()
        if(!rect.width||el.closest('dialog:not([open])')) continue
        if(rect.left >= -1 && rect.right <= innerWidth+1) continue
        let scroll=false
        for(let node=el.parentElement; node&&node!==document.body; node=node.parentElement) {
          if (['scroll','auto'].includes(getComputedStyle(node).overflowX)) { scroll=true;break }
        }
        if (!scroll) hit.push(el.className||el.tagName)
      }
      return {over,hit:[...new Set(hit)]}
    })
    if(metrics.over>1||metrics.hit.length) issues.add(label+' '+JSON.stringify(metrics))
  }
  await load(page,'/')
  const linkSet=new Set(await page.locator('a[href^="#/"]').evaluateAll(els=>els.map(a=>a.getAttribute('href'))))
  for(const id of linkSet) {
    assert.notEqual(parseRoute(id).path,'/404')
    await load(page,id.slice(1))
    assert.equal(await page.locator('main h1').count(),1)
  }
  console.log('✓ 首页、菜单与页脚的 '+linkSet.size+' 个独立链接均有匹配页面')
  for(const width of widths) {
    await page.setViewportSize({width,height:width<=600 ? 820 : 900})
    for(const route of ['/','/library','/practice','/courses','/knowledge','/help']) {
      await load(page,route==='/' ? '/' : href(route,{q:query}).slice(1))
      await check(route+' @'+width)
    }
    await load(page,'/compose')
    await page.getByRole('button',{name:'调整结构', exact:true}).click()
    await check('/compose edit @'+width)
    if(width===320 || width===390) await screenshot(page,'compose-edit-'+width,{fullPage:true})
    await load(page,'/vault?tab=knowledge')
    await page.getByRole('button',{name:'新建笔记',exact:true}).click()
    await check('/vault edit @'+width)
  }
  console.log('已完成 '+widths.length+' 种宽度的长查询、组卷编辑与笔记编辑检查')
  for(const [width,height] of [[1440,900],[390,844]]) {
    await page.setViewportSize({width,height})
    for(const [i,route] of preview.entries()) {
      await load(page,route)
      await screenshot(page,'view-'+i+'-'+width)
      if(route==='/') {
        const edge=await page.locator('.home-hero-frame').boundingBox()
        assert.ok(Math.abs(edge.height-height)<1,'首页首屏应完整占满窗口')
        const input=page.getByRole('searchbox')
        await input.focus()
        const visible=await input.evaluate(el=>getComputedStyle(el).outlineStyle!=='none')
        assert.ok(visible,'搜索缺少可见焦点')
      }
    }
  }
  console.log('✓ 首屏高度、键盘焦点与预览输出')
  assert.deepEqual([...issues],[])
} finally {await browser.close()}
