import assert from 'node:assert/strict'
import { test } from 'node:test'
import { batch } from './test-cli.mjs'

const courses = [
  { id: 'base', name: '示例数学', aliases: ['例数'], code: 'EX100' },
  { id: 'c1', name: '示例数学B', aliases: ['例数B'], code: 'EX101' },
  { id: 'two', name: '示例数学B2', aliases: ['例数B2'], code: 'EX102' },
  { id: 'sun', name: '日环设计', aliases: ['环设'], code: 'RH201' },
  { id: 'moon', name: '月环设计', aliases: ['环设'], code: 'CH202' },
  { id: 'north', name: '星桥基础', aliases: ['星基'], code: 'SQ11' },
  { id: 'south', name: '星桥基础', aliases: ['星基'], code: 'SQ12' },
  { id: 'high', name: '云岛分析', level: '本科' },
  { id: 'low', name: '云岛分析', level: '专科' },
  { id: 'classic', name: '梦境建模', classType: '普通班' },
  { id: 'lab', name: '梦境建模', classType: '实验班' },
]

const example = { title: '例数B A卷', header: '示例数学B 2022-2023学年第1学期期末 A卷',
  footer: '示例数学B A卷', code: 'EX101' }
const cases = [
  ['任务单 s1', example, ['c1'], { yearStart: 2022, term: 1, examType: '期末', form: 'A', materialType: null }],
  ['后缀本身不是卷别', { title: '例数 B' }, ['c1'], { form: null }],
  ['字母紧接卷字是卷别', { title: '例数 B卷' }, ['base'], { form: 'B' }],
  ['后缀与同字母卷别共存', { title: '例数B B 卷' }, ['c1'], { form: 'B' }],
  ['全角大小写和空格', { header: '例 数 ｂ　Ａ 卷', code: 'ｅｘ１０１' }, ['c1'], { form: 'A' }],
  ['最长合法后缀', { title: '例数Ｂ２期末试题（Ｃ卷）' }, ['two'], { examType: '期末', form: 'C', materialType: '试题' }],
  ['较长陌生后缀不退回短课名', { title: '例数B23' }, [], { form: null }],
  ['卷别标签', { title: '示例数学（B）', footer: '卷别：甲' }, ['c1'], { form: '甲' }],
  ['简称多义', { title: '环设期中' }, ['sun', 'moon'], { examType: '期中' }, 'ambiguous_course'],
  ['全名缩小简称候选', { title: '环设', header: '月环设计' }, ['moon'], {}],
  ['同名不同代码', { title: '星桥基础' }, ['north', 'south'], {}, 'ambiguous_course'],
  ['独立代码消歧', { title: '星基', code: 'SQ12' }, ['south'], {}],
  ['卷首代码消歧', { title: '星基', header: '课程代码：ＳＱ１１' }, ['north'], {}],
  ['代码和题名矛盾', { title: '例数B', code: 'EX100' }, ['base', 'c1'], {}, 'course_mismatch'],
  ['明确但未登记的代码', { title: '例数B', footer: '课号:EX999' }, ['c1'], {}, 'unlisted_code'],
  ['同名不同层次', { title: '云岛分析' }, ['high', 'low'], {}, 'ambiguous_course'],
  ['层次单独给出', { title: '云岛分析', level: '专科' }, ['low'], {}],
  ['卷首层次限定', { header: '云岛分析（本科）' }, ['high'], {}],
  ['层次冲突保留多方', { title: '云岛分析 本科', footer: '专科' }, ['high', 'low'], {}, 'disagreement'],
  ['同名不同班型', { title: '梦境建模' }, ['classic', 'lab'], {}, 'ambiguous_course'],
  ['班型消歧', { title: '梦境建模', classType: '实验班' }, ['lab'], {}],
  ['班型无对应项', { title: '梦境建模', classType: '强化班' }, ['classic', 'lab'], {}, 'qualifier_mismatch'],
  ['起始年不随收录日期变化', { title: '例数B ２０２４—２０２５学年', date: '2026-01-01' }, ['c1'], { yearStart: 2024 }],
  ['单个年份缺学年语境', { title: '例数B 2025期末', footer: '收录于2026年' }, ['c1'], { yearStart: null, examType: '期末' }],
  ['明确单学年和学期', { header: '例数B 2025学年第二学期补考' }, ['c1'], { yearStart: 2025, term: 2, examType: '补考' }],
  ['学年斜杠和学期', { title: '例数B 2022/2023 下学期 期中' }, ['c1'], { yearStart: 2022, term: 2, examType: '期中' }],
  ['年份范围不连续', { title: '例数B 2022-2024学年' }, ['c1'], { yearStart: null }, 'invalid_range'],
  ['新旧学年冲突', { title: '例数B 2024学年', header: '2023至2024学年' }, ['c1'], { yearStart: null }, 'disagreement'],
  ['卷首页脚冲突', { header: '例数B A卷', footer: '例数B B卷' }, ['c1'], { form: null }, 'disagreement'],
  ['同一来源多个卷别', { title: '例数B A/B卷' }, ['c1'], { form: null }, 'disagreement'],
  ['跨来源课程矛盾', { title: '例数B', header: '月环设计' }, ['c1', 'moon'], {}, 'course_mismatch'],
  ['期中与补考冲突', { title: '例数B 期中', footer: '补考' }, ['c1'], { examType: null }, 'disagreement'],
  ['上下学期冲突', { title: '例数B 上学期', header: '第二学期' }, ['c1'], { term: null }, 'disagreement'],
  ['试题不含答案', { title: '例数B期末试题（不含答案）' }, ['c1'], { materialType: '试题' }],
  ['独立答案', { title: '例数B A卷 参考答案' }, ['c1'], { materialType: '参考答案', form: 'A' }],
  ['模拟试卷仅一种材料类型', { title: '例数B 期末模拟试卷' }, ['c1'], { materialType: '模拟卷', examType: '期末' }],
  ['空白试卷模板', { title: '例数B 空白试卷模板' }, ['c1'], { materialType: '空模板' }],
  ['题面与答案分属两侧', { title: '例数B 试题', header: '例数B 参考答案' }, ['c1'], { materialType: null }, 'disagreement'],
  ['同一标题中试题及答案', { title: '例数B 试题及答案' }, ['c1'], { materialType: null }, 'disagreement'],
  ['仅卷别不锁课', { footer: 'B卷' }, [], { form: 'B', yearStart: null }],
  ['未提供字段', {}, [], { yearStart: null, examType: null, term: null, form: null, materialType: null }],
  ['只有未知课程和学年', { header: '奇幻制图 2023学年' }, [], { yearStart: 2023 }],
  ['坏字段不丢其他证据', { title: 123, header: '例数B A卷' }, ['c1'], { form: 'A' }, 'invalid_field'],
  ['坏记录后仍能产出', { title: '例数B', footer: '示例数学B 期末' }, ['c1'], { examType: '期末' }],
]

const report = batch(courses, cases.map(([, item], i) => ({ id: 's' + (i + 1), ...item })))
for (const [i, [label, , ids, fields, reason]] of cases.entries()) {
  test(label, () => {
    const row = report.items[i]
    assert.equal(row.index, i + 1)
    assert.equal(row.id, 's' + (i + 1))
    assert.equal(row.status, reason ? 'review' : ids.length ? 'candidate' : 'unknown')
    assert.deepEqual(row.candidates.map(c => c.id), ids)
    for (const [field, value] of Object.entries(fields)) assert.equal(row[field], value, field)
    if (reason) assert.ok(row.conflicts.some(c => c.code === reason), reason)
    else assert.deepEqual(row.conflicts, [])
  })
}

test('卷别和材料类型的矛盾同时存在，三处证据全部保留', () => {
  const { items: [row] } = batch(courses, [{ id: 'multi', title: '例数B A卷 试题',
    header: '示例数学B C卷', footer: '示例数学B B卷 参考答案' }])
  assert.equal(row.status, 'review')
  assert.deepEqual(row.conflicts.map(c => c.field), ['form', 'materialType'])
  assert.deepEqual(row.evidence.filter(e => e.field === 'form').map(e => [e.source, e.value]),
    [['title', 'A'], ['header', 'C'], ['footer', 'B']])
  assert.equal(row.form, null)
  assert.equal(row.materialType, null)
})

test('#31 四位学年只命中起始年，排除学年末年、孤立年份和收录日期', () => {
  const { items } = batch(courses, [
    { id: 'previous', title: '例数B 2024–2025学年', date: '2025-12-31' },
    { id: 'current', title: '例数B 2025–2026学年' },
    { id: 'undated', title: '例数B 2025' },
    { id: 'collected', title: '例数B 收录于 2025 年' },
  ])
  assert.deepEqual(items.filter(i => i.yearStart === 2025).map(i => i.id), ['current'])
  assert.deepEqual(items.filter(i => i.yearStart === 2024).map(i => i.id), ['previous'])
  assert.equal(items[0].evidence.find(e => e.field === 'yearStart').yearEnd, 2025)
})
