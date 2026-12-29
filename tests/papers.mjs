// Browser checks against a private build, the synthetic demo, or a specified HTTPS site.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {readFile, readdir} from 'node:fs/promises'
import {launch} from './browser.mjs'

const demo=process.argv.includes('--demo')
const dir=demo?'.work/paper-demo':'.work/papers'
const keys=await readdir(dir+'/files/papers')
const files=new Set(keys.map(k=>'/files/papers/'+k))
const remote=process.argv.find(s=>s.startsWith('https://'))
const server=createServer(async(req,res)=>{
  try{
    const key=req.url.split('?')[0]
    if(key!=='/'&&!files.has(key)){res.writeHead(404).end();return}
    const data=await readFile(dir+(key==='/'?'/index.html':key))
    res.writeHead(200,{'content-type':key==='/'?'text/html; charset=utf-8':'application/pdf'})
    res.end(data)
  }catch{res.writeHead(500).end()}
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const base=remote||'http://127.0.0.1:'+server.address().port+'/'
const browser=await launch()
try{
  for(const width of [390,1366,320]){
    const page=await browser.newPage({viewport:{width,height:850},acceptDownloads:true,reducedMotion:'reduce'})
    page.setDefaultTimeout(18000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/'))errors.push('unexpected API')})
    page.on('dialog',dialog=>dialog.accept())
    if(remote && process.argv.includes('--stage')){
      await page.route(base,route=>route.fulfill({path:dir+'/index.html',contentType:'text/html; charset=utf-8'}))
    }
    const click=async text=>page.getByText(text,{exact:true}).first().click()
    const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'horizontal overflow '+width+' '+page.url())
    await page.goto(base)
    await page.locator('#home-search-query').fill('高数')
    await fit()
    await page.locator('.home-search-submit').click()
    const cards=page.locator('.pp-grid article')
    await cards.first().waitFor()
    await fit()
    assert.ok(await cards.count()>0)
    await click('清空筛选')
    await page.waitForFunction(n=>document.querySelectorAll('.pp-grid article').length===n,files.size)
    const links=await page.locator('.pp-grid a[download]').evaluateAll(nodes=>nodes.map(a=>new URL(a.href).pathname))
    assert.deepEqual(new Set(links),files)
    const first=demo?cards.first():cards.filter({hasNot:page.locator('.pp-link')}).first()
    const url=await first.locator('a[download]').getAttribute('href')
    assert.equal(await first.locator('a[target="_blank"]').getAttribute('href'),url)
    const [view]=await Promise.all([page.waitForResponse(r=>r.url()===new URL(url,base).href),page.evaluate(src=>fetch(src).then(r=>r.arrayBuffer().then(b=>b.byteLength)),url)])
    assert.equal(view.status(),200)
    assert.match(view.headers()['content-type'],/application\/pdf/)
    const original=await readFile(dir+'/'+url)
    assert.ok(original.equals(await view.body()),'preview bytes')
    const [download]=await Promise.all([page.waitForEvent('download'),first.locator('a[download]').click()])
    assert.match(download.suggestedFilename(),/\.pdf$/)
    assert.ok(original.equals(await readFile(await download.path())),'download bytes')
    const year=page.getByLabel('年份')
    await year.selectOption({index:1})
    await cards.first().waitFor()
    assert.ok(await cards.count()>0)
    await page.locator('nav a[href="#/practice"]').click()
    await click('加入组卷')
    await click('加入组卷')
    await fit()
    await page.locator('nav a[href="#/compose"]').click()
    await click('用已选题组卷')
    await page.locator('.pp-sheet').waitFor()
    assert.equal(await page.locator('.pp-sheet section').count(),2)
    await page.locator('input[type=radio]').first().check()
    await page.reload()
    await page.locator('.pp-sheet').waitFor()
    assert.ok(await page.locator('input[type=radio]').first().isChecked())
    assert.equal(await page.locator('.pp-result').count(),0)
    await click('交卷查看答案')
    assert.equal(await page.locator('.pp-result').count(),2)
    await fit()
    await page.emulateMedia({media:'print'})
    assert.equal(await page.locator('.pp-result:visible,textarea:visible,.pp-controls:visible,input:visible').count(),0)
    assert.ok((await page.pdf({format:'A4'})).length>1000)
    await page.emulateMedia({media:'screen'})
    await click('重新组卷')
    await click('移除')
    assert.equal(await page.locator('.pp-row').count(),1)
    await click('清空已选')
    assert.equal(await page.locator('.pp-row').count(),0)
    const amount=Number(await page.getByLabel('题量').inputValue())
    await click('生成试卷')
    const titles=await page.locator('.pp-sheet h3').allTextContents()
    assert.equal(new Set(titles.map(t=>t.replace(/^\d+\.\s*/,''))).size,amount)
    await fit()
    assert.deepEqual(errors,[])
    console.log(width,'OK: search, PDF bytes, download, basket, restore, submit, print, random')
    await page.context().close()
  }
}finally{
  await browser.close()
  server.close()
}
