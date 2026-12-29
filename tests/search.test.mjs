import test from 'node:test'
import assert from 'node:assert/strict'
import { fixture } from './fixture.mjs'
import { validateCatalog } from '../src/core/model.ts'
import { createCatalogSearch } from '../src/core/search.ts'

const sample = fixture()
const courses = ['线性代数', '线性代数A', '线性代数Ｂ', '高等数学A1', '高等数学 A2',
  '高等数学B1', '大学物理B2', '概率论与数理统计', '大学物理B1']
  .map(name => ({ id: name, name, group: '基础课' }))
const paper = (id, course, title, props = {}) => ({
  ...sample.materials[0], id, courseId: courses[course].id, title, date:'2025-02-01', ...props,
})
const files = [
  paper('甲', 2, '常规班期末 A 卷', {hasAnswer:true}),
  paper('乙', 1, '常规班期末 B卷'),
  paper('丙', 0, '自测', {category:'练习题',year:0}),
  paper('丁', 2, '重修班 B卷', {year:2024}),
  paper('戊', 2, '常规班期末 A 卷', {hasAnswer:true}),
  paper('数1', 3, '期末 Taylor', {hasAnswer:true}),
  paper('数2', 4, '复习资料', {category:'复习资料'}),
  paper('数3', 5, '高数A1 对照'),
  paper('物2', 6, 'LX240032 非该课考核依据', {category:'复习资料'}),
  paper('概', 7, '期末考试 Ａ卷', {year:2025}),
  paper('物1', 8, 'B2 专题'),
]
const questions = files.filter(m => ['乙','丙','戊','概'].includes(m.id)).map(m => ({
  ...sample.questions[0], id:m.id+'1', materialId:m.id, courseId:m.courseId,
  source:m.category, choices:['A卷','B'], stem:'行列式计算', explanation:'答案解析',
}))
// The publication fixture excludes the withheld file AND its questions before indexing.
const materials = files.filter(m => m.id !== '戊')
const catalog = validateCatalog({ ...sample, videos:[], courses, materials,
  questions: questions.filter(q => materials.some(m => m.id === q.materialId)) })
const search = createCatalogSearch(catalog)
function expectIds(query, files, items = [], filters = {}) {
  const result = search(query, filters)
  assert.deepEqual(result.materials.map(m => m.id), files, query+' 文件')
  assert.deepEqual(result.questions.map(q => q.id), items, query+' 题目')
}

test('课程先锁定，显式卷别不充当后缀，题干和选项不能替代卷别', () => {
  expectIds('线代', ['甲','乙','丙'], ['乙1','丙1'])
  for (const q of ['线代B','线代 B','线性代数ｂ','线代B真题','线代 B A卷','线代B A卷','线代 Ｂ Ａ 卷']) {
    expectIds(q, ['甲'])
  }
  expectIds('线代 B卷', ['乙'], ['乙1'])
  expectIds('线代A B卷', ['乙'], ['乙1'])
  expectIds('线代A A卷', [])
  expectIds('线代C', [])
  expectIds('线代 B', [], [], {course:'线性代数A'})
  expectIds('线代', ['丙'], ['丙1'], {course:'线性代数'})
  expectIds('线代', ['甲','乙'], ['乙1'], {source:'真题'})
  expectIds('线代', ['丙'], ['丙1'], {source:'练习题'})
  expectIds('线代', ['乙'], ['乙1'], {material:'乙'})
  expectIds('不存在的课程', [])
})

test('课程家族、简称、年份和组合词按课程与起始年判断', () => {
  expectIds('高数A', ['数1','数2'])
  expectIds('高数 A１', ['数1'])
  expectIds('高数 A 2', ['数2'])
  expectIds('大物B2', ['物2'])
  for (const q of ['2025概率论期末试卷','２０２５年概统期末真题','概率统计 2025-2026学年 A卷']) {
    expectIds(q, ['概'], ['概1'])
  }
  expectIds('线代B 2023–2024', ['甲'])
  expectIds('线代B2023年真题', ['甲'])
  expectIds('高数 A1 Taylor', ['数1'])
  expectIds('高数A3', [])
  expectIds('线代B 2025', [])
  expectIds('线代B 2023-2025', [])
  expectIds('LX240032', [])
})

test('按文件判断答案与班型，少量题解不等于文件有答案', () => {
  expectIds('线代B 常规班', ['甲'])
  expectIds('重修', ['丁'])
  expectIds('线代B重修班 B卷 2024', ['丁'])
  expectIds('线代B', ['丁'], [], {material:'丁'})
  expectIds('线代B附参考答案', ['甲'])
  expectIds('线代B 重修 A卷', [])
  expectIds('附答案', ['甲','数1'])
  for (const q of ['高数A1答案','高数Ａ１ 答案','高数A1 含答案']) expectIds(q, ['数1'])
  expectIds('线代A 答案', [])
  expectIds('线代B 无答案', [])
  expectIds('线代 行列式', ['乙','丙'], ['乙1','丙1'])
  expectIds('线代B', [], [], {source:'练习题'})
  expectIds('', ['甲','乙','丙','丁','数1','数2','数3','物2','概','物1'], ['乙1','丙1','概1'])
})
