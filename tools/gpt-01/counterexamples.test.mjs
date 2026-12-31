// A second vocabulary and independently specified expectations. Exercise the CLI only.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { batch } from './test-cli.mjs'

const dictionary = [
  { id: 'g', name: '纸舟几何', aliases: ['舟几'], code: 'ZG01' },
  { id: 'b', name: '纸舟几何B', aliases: ['舟几B'], code: 'ZG02' },
  { id: 'q', name: '纸舟几何B1', aliases: ['舟几B1'], code: 'ZG03' },
  { id: 't', name: '纸舟几何专题', aliases: ['舟专'], code: 'ZG04' },
  { id: 'u', name: '月影构成', aliases: ['影构'], code: 'MY01', level: '本科', classType: '普通班' },
  { id: 'v', name: '月影构成', aliases: ['影构'], code: 'MY02', level: '本科', classType: '实验班' },
  { id: 'w', name: '月影构成', aliases: ['影构'], code: 'MY03', level: '专科', classType: '实验班' },
]

const rows = [
  { id: 'year', title: '舟几B 2023年—2024学年第2学期' },
  { id: 'end', title: '舟几B 2025年', header: '2024～2025 学年度', footer: '收录年：2026' },
  { id: 'reverse', title: '舟几B 2025—2024学年' },
  { id: 'parenthesis', title: '舟几B期末试卷（Ａ）' },
  { id: 'template', title: '纸舟几何B 试题空白模板' },
  { id: 'makeup', header: '纸舟几何B 第一学期期末补考 B卷' },
  { id: 'negation', title: '舟几B 试题 未附参考答案' },
  { id: 'suffix', title: '舟几B A卷', header: '纸舟几何C A卷' },
  { id: 'long', title: '纸舟几何专题期末 乙卷' },
  { id: 'label', title: '舟几B', footer: '考试科目：别的学科' },
  { id: 'embedded', title: '舟几B', header: '纸舟几何B1 A卷', code: 'ZG02' },
  { id: 'two-codes', title: '舟几B', header: '课程号：ZG02', footer: '课程代码：ZG03' },
  { id: 'file', title: 'MY02-A卷_月影构成_2021-2022学年' },
  { id: 'pair', title: '影构', header: '本科', footer: '实验班' },
  { id: 'no-merge', title: '影构实验班', code: 'MY01' },
  { id: 'dispute', title: '舟几B', header: '2024学年第一学期 期末 A卷 试题',
    footer: '2025学年第二学期 期中 B卷 参考答案' },
]
const records = Object.fromEntries(batch(dictionary, rows).items.map(r => [r.id, r]))

function unique(id, expected, fields) {
  const r = records[id]
  assert.equal(r.status, 'candidate', JSON.stringify(r.conflicts))
  assert.deepEqual(r.candidates.map(c => c.id), [expected])
  for (const [key, value] of Object.entries(fields)) assert.equal(r[key], value, key)
}

test('学年两端间有年字也不能提取末年', () => unique('year', 'b', { yearStart: 2023, term: 2 }))
test('题名孤立年份和页脚收录年不覆盖卷首', () => unique('end', 'b', { yearStart: 2024 }))
test('倒置学年不能产出年份', () => {
  assert.equal(records.reverse.status, 'review')
  assert.equal(records.reverse.yearStart, null)
})
test('试卷括号内字母是卷别，课名仍保留 B', () =>
  unique('parenthesis', 'b', { form: 'A', materialType: '试题' }))
test('试题空白模板不当作试题', () => unique('template', 'b', { materialType: '空模板' }))
test('同一短语中期末补考按补考处理', () => unique('makeup', 'b', { term: 1, examType: '补考', form: 'B' }))
test('未附参考答案不算答案件', () => unique('negation', 'b', { materialType: '试题' }))
test('卷首出现词表外的相邻后缀时不得无视', () => {
  assert.equal(records.suffix.status, 'review')
  assert.ok(records.suffix.evidence.some(e => e.source === 'header' && e.value === '纸舟几何C'))
})
test('长中文全名不会同时命中前缀课程', () => unique('long', 't', { form: '乙' }))
test('有标签但不在词表的科目需要复核', () => assert.equal(records.label.status, 'review'))
test('名称冲突不被多数来源覆盖', () => {
  assert.equal(records.embedded.status, 'review')
  assert.deepEqual(records.embedded.candidates.map(c => c.id), ['b', 'q'])
})
test('不同来源的代码逐条保留', () => {
  assert.equal(records['two-codes'].status, 'review')
  assert.deepEqual(records['two-codes'].evidence.filter(e => e.field === 'code').map(e => e.value),
    ['ZG02', 'ZG03'])
})
test('文件标题中连字符分隔卷别与代码', () => unique('file', 'v', { form: 'A', yearStart: 2021 }))
test('层次和班型取交集', () => unique('pair', 'v', {}))
test('班型与代码矛盾须复核', () => assert.equal(records['no-merge'].status, 'review'))
test('同一份记录五种矛盾均保留两方证据', () => {
  const r = records.dispute
  assert.equal(r.status, 'review')
  for (const field of ['yearStart', 'term', 'examType', 'form', 'materialType']) {
    assert.equal(r[field], null)
    assert.deepEqual(r.conflicts.find(c => c.field === field).sources, ['header', 'footer'])
    assert.deepEqual(r.evidence.filter(e => e.field === field).map(e => e.source), ['header', 'footer'])
  }
})
test('其他课程的单字母班型不得吞掉课程后缀或明确卷别', () => {
  const report = batch([...dictionary, { id: 'z', name: '纸轮模型', classType: 'B' }], [
    { id: 'plain', title: '舟几B A卷' }, { id: 'typed', title: '纸轮模型 班型：B' },
  ])
  assert.deepEqual(report.items.map(r => r.candidates.map(c => c.id)), [['b'], ['z']])
  assert.deepEqual(report.items.map(r => r.status), ['candidate', 'candidate'])
  assert.equal(report.items[0].form, 'A')
  assert.ok(report.items[1].evidence.some(e => e.field === 'classType' && e.value === 'B'))
})

test('带答案的卷不能归成独立参考答案', () => {
  const { items } = batch(dictionary, [
    { id: 1, title: '舟几B 期末 A卷（含参考答案）' },
    { id: 2, title: '舟几B 试题 附答案' },
    { id: 3, title: '舟几B A卷 参考答案' },
  ])
  assert.deepEqual(items.map(i => i.status), ['review', 'review', 'candidate'])
  assert.deepEqual(items.map(i => i.materialType), [null, null, '参考答案'])
  for (const item of items.slice(0, 2)) {
    assert.ok(item.evidence.some(e => e.field === 'attachment'))
    assert.ok(item.conflicts.some(c => c.field === 'materialType'))
  }
})

test('同形的数字后缀与课号只能按各自的上下文使用', () => {
  const { items } = batch([...dictionary, { id: 'other', name: '浮灯设计', code: 'B1' }], [
    { id: 1, title: '舟几B1 A卷' },
    { id: 2, title: '舟几 Ｂ１ 期末' },
    { id: 3, title: '浮灯设计', header: '课程编号：B1' },
    { id: 4, title: '舟几B1', code: 'B1' },
  ])
  assert.deepEqual(items.map(i => i.status), ['candidate', 'candidate', 'candidate', 'review'])
  assert.deepEqual(items.map(i => i.candidates.map(c => c.id)), [['q'], ['q'], ['other'], ['q', 'other']])
})

test('带标签的代码和用连字符分隔的卷别', () => {
  const { items: [row] } = batch(dictionary, [{ id: 1, header: '课程号：MY02-A卷 月影构成' }])
  assert.equal(row.status, 'candidate')
  assert.equal(row.form, 'A')
  assert.deepEqual(row.candidates.map(c => c.id), ['v'])
})

test('三个字段、三种后缀、四个卷别、三种学年写法共 108 组', () => {
  const expected = []
  const inputs = []
  for (const source of ['title', 'header', 'footer']) {
    for (const [name, id] of [['舟几', 'g'], ['纸舟几何Ｂ', 'b'], ['舟几Ｂ１', 'q']]) {
      for (const form of ['A', 'B', '甲', '乙']) {
        for (const year of ['２０２３－２０２４学年', '2023年 至 2024 年度', '2023学年度']) {
          const text = [name, form + ' 卷', year, '第 2 学期', '期中', '试题'].join(' ')
          inputs.push({ id: inputs.length, [source]: text })
          expected.push(['candidate', [id], form, 2023, 2, '期中', '试题'])
        }
      }
    }
  }
  const { items } = batch(dictionary, inputs)
  assert.equal(items.length, 108)
  for (const [i, row] of items.entries()) {
    assert.deepEqual([row.status, row.candidates.map(c => c.id), row.form, row.yearStart,
      row.term, row.examType, row.materialType], expected[i], 'combination ' + i)
  }
})

test('三个来源的六种安排均不得按位置或多数表决消除冲突', () => {
  const a = '舟几B 2024–2025学年 A卷 试题'
  const b = '舟几B1 2025–2026学年 B卷 参考答案'
  const c = '纸舟几何B 2024学年 A卷 试题'
  const orders = [[a,b,c], [a,c,b], [b,a,c], [b,c,a], [c,a,b], [c,b,a]]
  const { items } = batch(dictionary, orders.map(([title, header, footer], id) => ({ id, title, header, footer })))
  for (const row of items) {
    assert.equal(row.status, 'review')
    assert.deepEqual(row.candidates.map(c => c.id), ['b', 'q'])
    assert.deepEqual([row.yearStart, row.form, row.materialType], [null, null, null])
    for (const field of ['course', 'yearStart', 'form', 'materialType']) {
      assert.deepEqual(row.conflicts.find(c => c.field === field).sources, ['title', 'header', 'footer'])
    }
  }
})

test('不完整学年、与课程数字连写的范围和收录范围不能提取末年', () => {
  const { items } = batch(dictionary, [
    { id: 'left', title: '舟几B1 23-2024学年' },
    { id: 'right', title: '舟几B1 2024-25学年' },
    { id: 'joined', title: '舟几B12023-2024学年' },
    { id: 'collection', title: '舟几B1 收录年2026-2027学年' },
    { id: 'usual', title: '舟几B1-2023-2024学年' },
    { id: 'date', title: '舟几B1 收录于2025-03-12' },
  ])
  assert.deepEqual(items.map(r => r.yearStart), [null, null, null, null, 2023, null])
  assert.deepEqual(items.slice(0, 3).map(r => r.status), ['review', 'review', 'review'])
  assert.deepEqual(items[2].candidates, [])
  assert.deepEqual(items[4].candidates.map(c => c.id), ['q'])
  assert.equal(items[5].status, 'candidate')
})
