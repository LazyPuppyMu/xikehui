import { launch, screenshot } from '../tests/browser.mjs'
import { readFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const url = new URL('../docs/motion/动效分镜.html',import.meta.url)
const spec = JSON.parse(await readFile(new URL('./motion-spec.json',url),'utf8'))
const browser = await launch()
const errors = []
try {
  const p = await browser.newPage({locale:'zh-CN', viewport:{width:1440,height:900},reducedMotion:'no-preference'})
  p.on('pageerror',err=>errors.push(err.message))
  p.on('request',r=>{if(/^https?:/i.test(r.url())) errors.push('external request')})
  p.setDefaultTimeout(4500)
  const id=name=>p.locator('#'+name)
  const click=async name=>id(name).click()
  const gotoMark=i=>p.locator('#chapterList button').nth(i).click()
  const range=id('timeRange')
  const stage=id('xkhStage')
  const take=async name=>screenshot(p,'motion-'+name)
  const read=async()=>Number(await range.inputValue())
  // The GPU compositor can dither a CSS gradient by one color level. Compare the
  // exact drawn bitmap and computed poses before that final compositing pass.
  const frame=async()=>createHash('sha256').update(await stage.evaluate(root=>{
    const nodes=[...root.querySelectorAll('canvas,.stage-nav,.stage-wordmark-wrap,.stage-search-wrap,.paper-sheet,.stage-cloud,.stage-cue')]
    return JSON.stringify([root.querySelector('canvas').toDataURL(),nodes.map(el=>{
      const s=getComputedStyle(el)
      return [s.opacity,s.transform,s.filter,el.textContent?.trim()]
    })])
  })).digest('hex')
  await p.goto(url.href)
  assert.deepEqual(errors,[])
  assert.equal(await id('stageWordmark').locator('svg').count(),1)
  await click('btnPlayPause')
  await gotoMark(6)
  await take('full')
  assert.equal(await read(),4800)
  const digests=[]
  for(let i=0;i<7;i++){
    await gotoMark(i)
    assert.equal(await read(),spec.intro.chapters[i].at)
    digests.push(await frame())
    await screenshot(p,'motion-s'+i,{clip:await stage.boundingBox()})
  }
  assert.equal(new Set(digests).size,7)
  await gotoMark(3)
  assert.equal(await frame(),digests[3], 'revisited frame should be stable')
  await p.locator('[data-speed="0.5"]').click()
  await click('btnPlayPause')
  await p.waitForFunction(()=>document.querySelector('#timeRange').valueAsNumber>2750)
  await click('btnPlayPause')
  const halfway=await read()
  assert.ok(halfway>2700)
  const hash=await frame()
  assert.equal(await frame(),hash)
  console.log('✓ 七个开场节点、重复定位、半速与暂停静帧')
  await click('btnSkip')
  assert.equal(await read(),4800)
  await p.locator('[data-scope-val="exam"]').click()
  assert.equal(await id('scopeSwitch').getAttribute('data-scope'),'exam')
  await click('btnReturning')
  assert.equal(await range.getAttribute('max'),'460')
  await click('btnReturning')
  await p.locator('[data-device="mobile"]').click()
  await gotoMark(6)
  await take('phone-mode')
  assert.equal(await read(),3000)
  await gotoMark(2)
  assert.equal(await read(),Math.round(spec.intro.chapters[2].at*3000/4800))
  await click('btnReduced')
  assert.ok(await range.isDisabled())
  assert.ok(await id('btnPlayPause').isDisabled())
  assert.equal(await id('stageWordmarkWrap').evaluate(e=>getComputedStyle(e).opacity),'1')
  console.log('✓ 搜索示意、跳过、回访、手机 3 秒、静止模式')
  for(const w of [1440,1280,1024,820,768,390,360,320]){
    await p.setViewportSize({width:w,height:w>960?850:844})
    for(const device of ['mobile','desktop']){
      await p.locator('[data-device="'+device+'"]').click()
      const over=await p.evaluate(()=>document.documentElement.scrollWidth - innerWidth)
      if(over>1)errors.push(device+' at '+w+' overflow '+over)
      if([390,320].includes(w))await screenshot(p,'motion-'+device+'-'+w,{fullPage:true})
    }
  }
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.reload()
  await id('btnPlayPause').waitFor()
  assert.ok(await range.isDisabled())
  assert.deepEqual(errors,[])
  console.log('✓ 两种构图 × 八档宽度、系统减少动画和离线检查')
}finally{
  if(errors.length)console.error(errors)
  await browser.close()
}
