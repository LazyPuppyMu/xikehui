import {launch} from './browser.mjs'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const live=process.argv.includes('--live')
const base='https://xikehui.net/'
const current=await readFile('.work/classic/index.html')
const before=process.env.XKH_ORIGINAL_HTML
const browser=await launch()
try {
  for (const width of [390,1366,320]){
    const errors=[]
    const page=await browser.newPage({viewport:{width,height:840},reducedMotion:'reduce'})
    page.setDefaultTimeout(16000)
    page.on('pageerror',err=>errors.push(err.message))
    page.on('dialog',dialog=>dialog.accept())
    await page.route('**/api/**',route=>route.fulfill({json:{user:null}}))
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow '+width+' '+page.url())
    const home=async()=>{
      await page.goto(base)
      await page.locator('#home-search-query').waitFor()
      await page.evaluate(()=>document.fonts.ready)
      await page.waitForFunction(()=>document.querySelector('.home-hero-frame')?.dataset.phase==='ready')
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true)))))
      await fit()
      return page.screenshot({animations:'disabled'})
    }
    let ref
    if(before){
      await page.route(base,r=>r.fulfill({path:before,contentType:'text/html; charset=utf-8'}))
      ref=await home()
      await page.goto('about:blank')
      await page.unroute(base)
    }
    if(!live) await page.route(base,r=>r.fulfill({body:current,contentType:'text/html; charset=utf-8'}))
    const screen=await home()
    if(ref) console.log(width,'home pixel identical',ref.equals(screen))
    assert.equal(await page.locator('.pp-nav').count(),0)
    await page.getByRole('button',{name:'真题',exact:true}).click()
    await page.locator('#home-search-query').fill('大物B1')
    await page.locator('.home-search-submit').click()
    await page.locator('.res-grid a[download]').first().waitFor()
    assert.equal(new URLSearchParams(page.url().split('?')[1]).get('category'),'真题')
    await fit()
    await page.goto(base+'#/library?category='+encodeURIComponent('真题'))
    await page.waitForFunction(()=>document.querySelectorAll('.res-grid a[download]').length===207)
    const links=await page.locator('.res-card-footer').evaluateAll(rows=>rows.map(row=>[row.querySelector('a[download]')?.href,row.querySelector('a[target="_blank"]')?.href]))
    assert.equal(new Set(links.map(r=>r[0])).size,207)
    assert.ok(links.every(([a,b])=>a===b&&a.startsWith('https://xikehui.net/files/papers/')))
    const first=page.locator('.res-card').first()
    await first.screenshot({path:'.work/screens/classic-card-'+width+'.png'})
    const [resp,popup]=await Promise.all([page.context().waitForEvent('response',{predicate:r=>r.url()===links[0][0]}),page.waitForEvent('popup'),first.locator('a[target="_blank"]').click()])
    assert.match(resp.headers()['content-type'],/application\/pdf/)
    await popup.close()
    const [dl]=await Promise.all([page.waitForEvent('download'),first.locator('a[download]').click()])
    const pdf=await readFile(await dl.path())
    assert.ok(pdf.subarray(0,1024).includes('%PDF-'))
    await page.goto(base+'#/practice?source='+encodeURIComponent('真题'))
    await page.getByText('加入组卷',{exact:true}).first().click()
    await page.goto(base+'#/compose?mode=manual')
    await page.getByText('用已选题组卷与打印').click()
    await page.getByText('用已选题组卷',{exact:true}).click()
    await page.locator('.pp-sheet').waitFor()
    await fit()
    await page.getByText('交卷查看答案').click()
    await page.locator('.pp-result').waitFor()
    await page.emulateMedia({media:'print'})
    assert.equal(await page.locator('.pp-result:visible,.pp-controls:visible,.xkh-mast:visible').count(),0)
    await page.emulateMedia({media:'screen'})
    await page.getByText('重新组卷',{exact:true}).click()
    await page.getByText('生成试卷',{exact:true}).click()
    await page.locator('.pp-sheet').waitFor()
    assert.deepEqual(errors,[])
    await page.context().close()
    console.log(width,'OK: originals, open, download, manual, print, random')
  }
}finally{await browser.close()}
