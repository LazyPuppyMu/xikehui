// Motion tests use real markup in a fresh offline browser context, never student storage.
import assert from 'node:assert/strict'
import { launch, entry, load } from './browser.mjs'
import { CHAPTERS, SCENE_MS } from '../src/motion/tour/chapters.ts'

const browser = await launch()
const issues = []
const button = (page, name) => page.getByRole('button',{name, exact:true})
const phase = page => page.locator('.home-hero-frame').getAttribute('data-phase')
const ready = async page => {
  await page.locator('.home-hero-frame[data-phase="ready"]').waitFor()
  assert.equal(await page.locator('.home-ink-canvas').count(),0)
  assert.equal(await page.getByRole('searchbox').isEditable(),true)
  for (const sel of ['.home-search','.home-brand-heading','.home-nav-wrap']) {
    assert.equal(await page.locator(sel).evaluate(node=>getComputedStyle(node).opacity),'1',sel)
  }
}
async function open(width = 1280, height = 720, options = {}) {
  const page = await browser.newPage({
    viewport:{width,height}, locale:'zh-CN', reducedMotion:'no-preference',
    hasTouch: width <= 640, ...options
  })
  page.on('pageerror',e=>issues.push(e.message))
  page.on('request',r=>{ if (/^https?:/.test(r.url())) issues.push('Unexpected network request') })
  page.setDefaultTimeout(5200)
  return page
}
async function freeze(page) {
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now()+800))
}
async function switchTab(page, hidden) {
  await page.evaluate(value=>{
    Object.defineProperty(document,'hidden',{value,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden)
}

try {
  for (const [width,height,millis] of [[1440,900,4800],[390,844,3000]]) {
    const page = await open(width,height,{deviceScaleFactor:2})
    await freeze(page)
    await load(page,'/')
    assert.equal(await phase(page),'intro')
    const canvas = page.locator('.home-ink-canvas')
    assert(await canvas.evaluate(el=>el.width/el.clientWidth) <= (width<760 ? 1.26 : 1.51))
    const hero = page.locator('.home-hero-frame')
    const layout = () => page.locator('.home-search').evaluate(el=>[el.offsetWidth,el.offsetHeight,el.offsetTop])
    const box = await layout()
    await page.clock.fastForward(Math.round(millis * .43))
    const pixels = await canvas.evaluate(el=>{
      const data = el.getContext('2d').getImageData(0,0,el.width,el.height).data
      let count = 0
      for(let i=3; i<data.length; i+=4) if(data[i]>96) count++
      return count
    })
    assert.ok(pixels>200,'短句成形时画布应有可见像素')
    await switchTab(page,true)
    await page.clock.fastForward(6000)
    assert.equal(await phase(page),'intro')
    await switchTab(page,false)
    await page.clock.fastForward(Math.round(millis*.54))
    assert.equal(await phase(page),'intro')
    await page.clock.fastForward(Math.ceil(millis*.03)+40)
    await ready(page)
    assert.deepEqual(await layout(),box)
    assert.equal(await hero.getAttribute('data-paused'),'false')
    await page.reload()
    await hero.waitFor()
    assert.equal(await phase(page),'return')
    await page.clock.fastForward(400)
    assert.equal(await phase(page),'return')
    await page.clock.fastForward(100)
    await ready(page)
    await page.close()
  }
  console.log('✓ 桌面 4.8 秒与手机 3 秒、成形、后台冻结、搜索稳定与 460 ms 回访')

  {
    const page = await open()
    await freeze(page)
    await load(page,'/')
    for (const [i,t] of [80,1300,2580,4100].entries()) {
      if (i) await button(page,'重播开场').click()
      assert.equal(await phase(page),'intro')
      await page.clock.fastForward(t)
      if (i%2) await button(page,'跳过入场').click()
      else await page.keyboard.press('Escape')
      await ready(page)
      await page.clock.fastForward(6000)
      await ready(page)
    }
    await button(page,'重播开场').click()
    await switchTab(page,true)
    await page.clock.fastForward(11000)
    await switchTab(page,false)
    await ready(page)
    await button(page,'重播开场').click()
    await page.keyboard.press('Tab')
    await ready(page)
    await page.close()
  }
  console.log('✓ 四个阶段跳过与反复重播、长时间后台恢复、键盘优先')

  {
    const page = await open()
    await load(page,'/')
    await button(page,'真题').click()
    await ready(page)
    const input = page.getByRole('searchbox')
    await input.focus()
    await input.dispatchEvent('compositionstart',{data:''})
    await input.fill('折射')
    await input.press('Enter')
    assert.equal(new URL(page.url()).hash,'#/')
    await input.dispatchEvent('compositionend',{data:'折射'})
    await input.press('Enter')
    await page.waitForURL(/#\/library\?/)
    const params = new URLSearchParams(page.url().split('?')[1])
    assert.deepEqual(Object.fromEntries(params),{category:'真题',q:'折射'})
    await page.close()
  }
  console.log('✓ 开场时切换真题，模拟输入法选字不误提交，检索词与资料分类完整')

  {
    const page = await open()
    await load(page,'/')
    await button(page,'跳过入场').click()
    const hero = page.locator('.home-hero-frame')
    const input = page.getByRole('searchbox')
    await page.locator('.home-hint').waitFor()
    assert.equal(await input.inputValue(),'')
    const stable = await input.boundingBox()
    await page.mouse.move(42,210)
    await page.waitForFunction(()=>parseFloat(document.querySelector('.home-hero-frame').style.getPropertyValue('--wind-x')) < -1)
    assert.deepEqual(await input.boundingBox(),stable)
    await button(page,'暂停背景动画').click()
    await input.focus()
    await input.fill('线性代数')
    await input.blur()
    await switchTab(page,true)
    await switchTab(page,false)
    assert.equal(await hero.getAttribute('data-paused'),'true')
    assert.equal(await page.locator('.home-hint').count(),0)
    await button(page,'继续背景动画').click()
    await button(page,'重播开场').click()
    assert.equal(await phase(page),'intro')
    await page.emulateMedia({reducedMotion:'reduce'})
    await ready(page)
    assert.equal(await input.inputValue(),'线性代数')
    await page.emulateMedia({reducedMotion:'no-preference'})
    await button(page,'暂停背景动画').waitFor()
    await ready(page)
    await page.close()
  }
  console.log('✓ 打字提示不填值，跟随鼠标时输入框不动，主动暂停优先，切换低动效保留输入')

  {
    const page = await open(390,844)
    await load(page,'/')
    await button(page,'打开导航菜单').click()
    const dialog = page.getByRole('dialog')
    await dialog.waitFor()
    await ready(page)
    await page.waitForFunction(()=>[...document.querySelectorAll('dialog[open] .chr-drawer-link')].some(el=>getComputedStyle(el).opacity==='1'))
    await page.keyboard.press('Escape')
    await dialog.waitFor({state:'hidden'})
    assert(await button(page,'打开导航菜单').evaluate(el=>document.activeElement===el))
    await button(page,'暂停背景动画').click()
    await button(page,'打开导航菜单').click()
    await dialog.waitFor()
    await page.waitForFunction(()=> {
      const items = [...document.querySelectorAll('dialog[open] .chr-drawer-link')]
      return items.length>0 && items.every(el=>getComputedStyle(el).opacity==='1')
    })
    await page.keyboard.press('Escape')
    await dialog.waitFor({state:'hidden'})
    await page.close()
  }
  {
    const page = await open()
    await load(page,'/library')
    assert.equal(await page.locator('canvas').count(),0)
    await load(page,'/')
    assert.notEqual(await phase(page),'intro')
    await ready(page)
    for (let i=0; i<10; i++) {
      await button(page,'重播开场').click()
      assert.equal(await page.locator('.home-ink-canvas').count(),1)
      await load(page,'/library')
      assert.equal(await page.locator('.home-ink-canvas').count(),0)
      await load(page,'/')
      assert.notEqual(await phase(page),'intro')
      await ready(page)
    }
    await load(page,'/me')
    await page.getByRole('checkbox',{name:'不再自动播放开场'}).check()
    await page.goto(entry+'#/')
    await page.reload()
    await ready(page)
    await button(page,'重播开场').click()
    assert.equal(await phase(page),'intro')
    await page.keyboard.press('Escape')
    await page.close()
  }
  console.log('✓ 手机菜单与焦点恢复、工具页直达、十次往返无多余画布、关闭自动开场仍可手动重播')

  for (const mode of ['canvas','storage','site','system','both']) {
    const page = await open(320,640,{reducedMotion:mode==='system'||mode==='both'?'reduce':'no-preference'})
    await page.addInitScript(kind=>{
      if (kind==='canvas') HTMLCanvasElement.prototype.getContext = () => null
      if (kind==='storage') Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage unavailable')}})
      if (kind==='site' || kind==='both') localStorage.setItem('xikehui.student.v1',JSON.stringify({preferences:{motion:'reduce'}}))
    },mode)
    await load(page,'/')
    if (mode==='storage') await page.keyboard.press('Escape')
    await ready(page)
    if (['site','system','both'].includes(mode)) {
      assert.equal(await page.locator('.home-hero-frame').evaluate(el=>el.getAnimations({subtree:true}).filter(a=>a.playState==='running').length),0)
      assert.equal(await page.locator('.home-playback').count(),0)
    }
    await page.getByRole('searchbox').fill('复习')
    await button(page,'搜索').click()
    await page.waitForURL(/#\/library\?q=/)
    await page.close()
  }
  console.log('✓ 无画布、禁用存储、站内与系统减少动画各组合，仍可检索')


  {
    const page = await open(390,844,{isMobile:true})
    await freeze(page)
    await load(page,'/')
    await page.clock.fastForward(580)
    await page.setViewportSize({width:844,height:390})
    await page.clock.fastForward(800)
    assert.equal(await phase(page),'intro')
    await page.clock.fastForward(1650)
    await ready(page)
    assert.equal(await page.evaluate(()=>window.scrollY),0)
    await page.setViewportSize({width:390,height:844})
    await page.locator('.x-tour').evaluate(el=>el.scrollIntoView({block:'start'}))
    await page.locator('.xt-tab').nth(2).click()
    await page.locator('.xt-window[data-stopped=false]').waitFor()
    await page.clock.fastForward(1200)
    await button(page,'暂停演示').click()
    const progress=()=>page.locator('.xt-meter i').evaluate(el=>el.style.transform)
    const starting=await progress()
    for (const [width,height] of [[844,390],[736,414],[667,375],[568,320],[390,844],[1440,900],[1280,720],[320,640]]) {
      await page.setViewportSize({width,height})
      await page.clock.fastForward(100)
      await page.waitForFunction(([w,h])=>{
        const rect=s=>document.querySelector(s)?.getBoundingClientRect()
        const pointer=rect('.xt-pointer'), plus=rect('[data-aim="plus"]'), windowBox=rect('.xt-window'), tabs=rect('.xt-tabs')
        if (!plus || innerWidth!==w || innerHeight!==h) return false
        const error=Math.hypot(pointer.left-plus.left-plus.width/2,pointer.top-plus.top-plus.height/2)
        return error<4 && windowBox.top>=-1 && windowBox.bottom<=h+1 && tabs.top>=-1 && tabs.bottom<=h+1 &&
          document.documentElement.scrollWidth<=w+1
      },[width,height],{polling:40,timeout:3400})
      assert.equal(await progress(),starting)
      assert.equal(await page.locator('.xt-window').getAttribute('data-chapter'),'compose')
      assert.equal(await page.locator('.xt-play').getAttribute('aria-label'),'继续演示')
    }
    await page.locator('.xt-tab').nth(3).click()
    assert.equal(await page.locator('.xt-window').getAttribute('data-chapter'),'review')
    await page.clock.fastForward(2000)
    assert.equal(await progress(),'scaleX(0)')
    await button(page,'继续演示').click()
    await page.locator('.xt-window[data-stopped=false]').waitFor()
    await page.clock.fastForward(1300)
    assert.notEqual(await progress(),'scaleX(0)')
    await page.close()
  }
  console.log('✓ 旋转与缩放时保留章节、暂停进度与指针位置，换章后仍可继续')

  for (const [width,height] of [[1440,900],[320,640]]) {
    const page = await open(width,height)
    await freeze(page)
    await load(page,'/')
    await page.keyboard.press('Escape')
    await page.locator('.x-tour').evaluate(el=>el.scrollIntoView({block:'start'}))
    await page.locator('.xt-window[data-stopped=false]').waitFor()
    const stage=page.locator('.xt-stage')
    assert.equal(await stage.locator('svg.xsc').getAttribute('viewBox'),width<=600 ? '0 0 340 224' : '0 0 640 360')
    const progress=()=>page.locator('.xt-meter i').evaluate(el=>el.style.transform)
    await page.clock.fastForward(880)
    await stage.press('Space')
    const before = await progress()
    await page.clock.fastForward(1800)
    assert.equal(await progress(),before)
    await stage.press('Space')
    await page.clock.fastForward(300)
    assert.notEqual(await progress(),before)
    for (const [i,chapter] of CHAPTERS.entries()) {
      if (i) await page.locator('.xt-tab').nth(i).click()
      await page.locator('.xt-window[data-stopped=false]').waitFor()
      assert.equal(await page.locator('.xt-window').getAttribute('data-chapter'),chapter.id)
      const targets=chapter.cues.filter(cue=>cue.aim).map(cue=>cue.aim)
      for(const target of targets) {
        const hit=stage.locator('[data-aim="'+target+'"]')
        assert.equal(await hit.count(),1,chapter.id+'/'+target)
        assert(await hit.evaluate(el=>{
          const rect=el.getBoundingClientRect()
          const box=el.closest('.xt-stage').getBoundingClientRect()
          return rect.width>0 && rect.height>0 && rect.x>=box.x-1 && rect.right<=box.right+1 &&
            rect.top>=box.top-1 && rect.bottom<=box.bottom+1
        }),target+' 目标应在演示画面内')
      }
      if (i) {
        await page.clock.fastForward(1180)
        const distance=await stage.evaluate((el,aim)=>{
          const pointer=el.querySelector('.xt-pointer').getBoundingClientRect()
          const box=el.querySelector('[data-aim="'+aim+'"]').getBoundingClientRect()
          return Math.hypot(pointer.left-box.left-box.width/2,pointer.top-box.top-box.height/2)
        },targets[0])
        assert.ok(distance<5,chapter.id+' 首次指向偏差 '+distance)
      }
      await page.clock.fastForward(SCENE_MS+100)
      await button(page,'重播本步').waitFor()
      assert.equal(await progress(),'scaleX(1)')
      assert.equal(await page.locator('#tour-caption').textContent(),chapter.cues.filter(c=>c.cap).at(-1).cap)
      const y=await page.evaluate(()=>scrollY)
      await page.clock.fastForward(SCENE_MS*2)
      assert.equal(await page.evaluate(()=>scrollY),y)
      assert.equal(await page.locator('.xt-window').getAttribute('data-chapter'),chapter.id)
    }
    await button(page,'重播本步').click()
    await page.clock.fastForward(1150)
    assert.notEqual(await progress(),'scaleX(1)')
    await page.close()
  }
  console.log('✓ 五章指针目标、演示暂停与重播、字幕和进度同步、播完不抢滚动')

  for (const [w,h] of [[1440,900],[1280,720],[1024,640],[820,1180],[768,1024],[736,414],[390,844],[320,640]]) {
    const page = await open(w,h)
    await load(page,'/')
    await button(page,'跳过入场').click()
    await page.locator('.home-tour').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}))
    const tabs = page.locator('.home-tour [role=tab]')
    const selected = page.locator('.home-tour [role=tab][aria-selected=true]')
    assert.equal(await tabs.count(),5)
    const chapter = async i=>{
      await page.waitForFunction(idx=>document.querySelectorAll('.home-tour [role=tab]')[idx].getAttribute('aria-selected')==='true', i)
      assert.equal(await selected.count(),1)
      const edges = await page.evaluate(()=>({
        over:document.documentElement.scrollWidth-innerWidth,
        panel:document.querySelector('.home-tour [role=tabpanel]')?.getBoundingClientRect().width
      }))
      assert.ok(edges.over<=1 && edges.panel>0, w+'px 章节 '+i+' '+JSON.stringify(edges))
    }
    await chapter(0)
    await tabs.nth(2).click()
    await chapter(2)
    await button(page,'下一步').click()
    await chapter(3)
    await button(page,'上一步').click()
    await chapter(2)
    await tabs.nth(2).press('ArrowRight')
    await chapter(3)
    await tabs.nth(3).press('End')
    await chapter(4)
    await tabs.nth(4).press('Home')
    await chapter(0)
    if (w===1440 || w===1280) {
      assert.ok(await page.locator('.home-tour').evaluate(el=>el.classList.contains('is-pinned')))
      for (const [portion,i] of [[.98,4],[.5,2],[0,0]]) {
        await page.locator('.home-tour').evaluate((el,x)=>{
          const top=el.getBoundingClientRect().top+scrollY
          scrollTo({top:top + (el.offsetHeight-innerHeight)*x,behavior:'instant'})
        },portion)
        await chapter(i)
      }
    }
    await button(page,'重放入场').click()
    assert.equal(await phase(page),'intro')
    await page.keyboard.press('Escape')
    await ready(page)
    await page.close()
  }
  console.log('✓ 八档视口，五章导览点选与键盘、桌面正逆滚动、重放入场')
  assert.deepEqual(issues,[])
} finally {
  await browser.close()
}
