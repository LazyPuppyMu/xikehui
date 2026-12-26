import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseOpening, openingClock } from '../src/motion/timeline.ts'

const first = {width: 1440, reduced: false, skip: false, returning: false}

test('完整、窄屏、回访、手动重放与减少动画的优先级', () => {
  assert.deepEqual(chooseOpening(first), {phase:'intro', duration:4800})
  assert.equal(chooseOpening({...first, width:760}).duration, 3000)
  assert.equal(chooseOpening({...first, width:761}).duration, 4800)
  assert.deepEqual(chooseOpening({...first, returning:true}), {phase:'return', duration:460})
  assert.equal(chooseOpening({...first, skip:true}).duration, 0)
  assert.equal(chooseOpening({...first, skip:true, returning:true, replay:true}).duration, 4800)
  assert.equal(chooseOpening({...first, reduced:true, replay:true}).duration, 0)
})

test('窄屏保持同一分镜进度，时钟单调且在终帧封顶', () => {
  const c = openingClock(100, 3000)
  assert.deepEqual(c.tick(1600), {time:2400, done:false})
  assert.equal(c.tick(1400).time, 2400)
  assert.deepEqual(c.tick(3100), {time:4800, done:true})
  assert.deepEqual(c.tick(7900), {time:4800, done:true})
})

test('后台期间冻结，短暂切回不追帧，长时间切回直接显示终态', () => {
  const c = openingClock(100, 4800)
  c.pause(600)
  c.pause(1200)
  assert.equal(c.tick(1700).time, 500)
  c.resume(1800)
  c.resume(1900)
  assert.equal(c.tick(2200).time, 900)
  c.pause(2400)
  c.resume(12401)
  assert.deepEqual(c.tick(12401), {time:4800, done:true})
})
