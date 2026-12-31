import assert from 'node:assert/strict'
import { linkSync, readdirSync, statSync } from 'node:fs'
import { test } from 'node:test'
import { batch, inWorkspace } from './test-cli.mjs'

const courses = [{ id: 'x', name: '浮岛实践', aliases: ['浮实'], code: 'FD20' }]
const input = (form = 'A') => JSON.stringify({ courses, items: [{ id: 'x1', title: '浮实 ' + form + '卷' }] })
const summary = run => {
  assert.equal(run.status, 0, run.stderr)
  return JSON.parse(run.stdout)
}

test('同批复跑、变更再跑、退回首版，原件与各版均保持字节和写入时间', () => {
  inWorkspace(({ path, read, write, call, cwd }) => {
    const snapshot = name => [read(name), statSync(path(name), { bigint: true }).mtimeNs]
    write('sample.json', input())
    const source = snapshot('sample.json')
    assert.deepEqual(summary(call()), { report: 'report.json', version: 1, reused: false,
      counts: { candidate: 1, review: 0, unknown: 0 }, catalogIssues: 0 })
    const first = snapshot('report.json')
    assert.equal(summary(call()).reused, true)
    assert.deepEqual(snapshot('sample.json'), source)
    assert.deepEqual(snapshot('report.json'), first)
    assert.equal(readdirSync(cwd).length, 2)
    write('sample.json', input('B'))
    const current = summary(call())
    assert.equal(current.report, 'report.2.json')
    assert.equal(current.reused, false)
    assert.equal(JSON.parse(read(current.report)).items[0].form, 'B')
    const second = snapshot(current.report)
    const replay = summary(call())
    assert.equal(replay.version, 2)
    assert.equal(replay.reused, true)
    write('sample.json', input())
    assert.equal(summary(call()).version, 1)
    assert.deepEqual(snapshot('report.json'), first)
    assert.deepEqual(snapshot('report.2.json'), second)
    assert.equal(readdirSync(cwd).length, 3)
  })
})

test('同一输入在独立输出位置得到逐字节相同的报告', () => {
  inWorkspace(({ read, write, call }) => {
    write('sample.json', input())
    summary(call())
    summary(call(['--output', '另 一份.json', '--input', 'sample.json']))
    assert.deepEqual(read('report.json'), read('另 一份.json'))
  })
})

test('已存在的其他文件和中间版本均不覆盖', () => {
  inWorkspace(({ read, write, call }) => {
    write('sample.json', input())
    write('report.json', 'keep')
    write('report.2.json', 'also keep')
    assert.equal(summary(call()).version, 3)
    assert.equal(read('report.json').toString(), 'keep')
    assert.equal(read('report.2.json').toString(), 'also keep')
    assert.equal(summary(call()).reused, true)
  })
})

test('同一文件、硬链接和参数错误不改输入', () => {
  inWorkspace(({ path, read, write, call, cwd }) => {
    write('sample.json', input())
    linkSync(path('sample.json'), path('alias.json'))
    for (const args of [
      ['--input', 'sample.json', '--output', './sample.json'],
      ['--input', 'sample.json', '--output', 'alias.json'],
      ['--input', 'sample.json', '--input', 'other.json', '--output', 'report.json'],
      ['--input', 'sample.json'],
      ['--input', 'missing.json', '--output', 'report.json'],
      ['--input', 'sample.json', '--output', 'missing/report.json'],
      ['--input', 'https://example.invalid/in.json', '--output', 'report.json'],
    ]) {
      const run = call(args)
      assert.equal(run.status, 2)
      assert.equal(run.stdout, '')
      assert.ok(!run.stderr.includes(cwd))
    }
    assert.equal(read('sample.json').toString(), input())
    assert.equal(readdirSync(cwd).length, 2)
  })
})

test('UTF-8 BOM、中文空格路径、文件名与内容不进控制台', () => {
  inWorkspace(({ path, read, write, call, cwd }) => {
    const raw = '\uFEFF' + input().replace('浮实 A卷', '浮实 A卷 省略此段')
    write('样例 甲.json', raw)
    const run = call(['--input', path('样例 甲.json'), '--output', path('report.json')])
    assert.equal(summary(run).counts.candidate, 1)
    assert.equal(read('样例 甲.json').toString(), raw)
    const result = read('report.json').toString()
    for (const fragment of [cwd, '样例 甲', '省略此段']) {
      assert.ok(!(run.stdout + run.stderr + result).includes(fragment))
    }
  })
})

test('文件整体损坏或缺顶层数组时拒绝，诊断不带 JSON 原文', () => {
  inWorkspace(({ write, call, cwd }) => {
    for (const value of ['{"省略这段":', Buffer.from([0xff, 0xfe]), 'null', '{"courses":[]}', '{"items":[]}']) {
      write('sample.json', value)
      const result = call()
      assert.equal(result.status, 2)
      assert.ok(!result.stderr.includes('省略这段'))
      assert.ok(!result.stderr.includes(cwd))
      assert.deepEqual(readdirSync(cwd), ['sample.json'])
    }
  })
})

test('坏项、缺 ID、重复 ID 保留原位，其他项继续', () => {
  const rows = batch(courses, [
    null, 9, [], { title: '浮实' }, { id: 'r', title: '浮实' }, { id: 'r', code: 'FD20' },
    { id: 'bad', title: {}, header: '浮实', footer: false }, { id: 0, title: '浮实' },
  ]).items
  assert.deepEqual(rows.map(r => r.id), [null, null, null, null, 'r', 'r', 'bad', 0])
  assert.deepEqual(rows.map(r => r.index), [1, 2, 3, 4, 5, 6, 7, 8])
  assert.deepEqual(rows.map(r => r.status), [...Array(7).fill('review'), 'candidate'])
  assert.deepEqual(rows[6].conflicts.map(c => c.field), ['title', 'footer'])
  assert.equal(rows[7].candidates[0].id, 'x')
})

test('词表坏项和重复课程 ID 单独报告，重叠简称不得静默放行', () => {
  const report = batch([...courses, null, { name: '平行实践', aliases: ['浮实'] },
    { id: 'same', name: '镜湖导论' }, { id: 'same', name: '极地观察' }], [
    { id: 'ambiguous', title: '浮实' }, { id: 'dup', title: '镜湖导论' }, { id: 'fine', title: '浮岛实践' },
  ])
  assert.deepEqual(report.catalogIssues.map(c => c.index), [2, 3, 4, 5])
  assert.deepEqual(report.items.map(r => r.status), ['review', 'review', 'candidate'])
  assert.ok(report.items[0].conflicts.some(c => c.code === 'invalid_catalog_match'))
  assert.deepEqual(report.items[1].candidates, [])
  assert.deepEqual(report.items[2].candidates.map(c => c.id), ['x'])
})

test('空批次产生有效空报告', () => {
  const result = batch([], [])
  assert.deepEqual(result.items, [])
  assert.deepEqual(result.counts, { candidate: 0, review: 0, unknown: 0 })
})
