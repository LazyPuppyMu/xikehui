import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { href, parseRoute, paths } from '../src/core/routes.ts'
import { validateCatalog, parseLocal, toggleId, originalLink, studentCatalog } from '../src/core/model.ts'
import { courseTerms, matchesSearchTokens } from '../src/core/search.ts'
import { fixture } from './fixture.mjs'

const catalog = JSON.parse(readFileSync(new URL('../src/data/catalog.json', import.meta.url)))

test('所有注册入口可以往返，空路由和错误路由可恢复', () => {
  for (const path of paths) assert.equal(parseRoute(href(path)).path, path)
  assert.equal(parseRoute('').path, '/')
  assert.equal(parseRoute('#/not-a-page').path, '/404')
  assert.equal(parseRoute('#//example.org').path, '/404')
  assert.equal(parseRoute('#/practice?q=光学').params.q, '光学')
})
test('保留中文空格、斜线和符号，丢弃空条件和危险键', () => {
  const q = '光学 / 50% + #1 & 2?'
  const route = parseRoute(href('/practice', { q, source: '真题', skip:'', missing:undefined }))
  assert.deepEqual(route.params, { q, source:'真题' })
  assert.deepEqual(parseRoute('#/compose?mode=manual&__proto__=a&constructor=b').params, {mode:'manual'})
})
test('当前学生目录通过契约校验，空目录也可以使用', () => {
  assert.equal(validateCatalog(catalog).schemaVersion, 1)
  const empty = { schemaVersion: 1, courses:[], materials:[], questions:[], videos:[] }
  assert.deepEqual(validateCatalog(empty),empty)
})
test('检索兼容课程简称、全角字母和多条件，区分 A1 和 A2', () => {
  const fields = [courseTerms('高等数学A1'), '微积分', '2024']
  assert.ok(matchesSearchTokens('高数Ａ１ 微积分', fields))
  assert.ok(matchesSearchTokens('高等数学 a1 ２０２４', fields))
  assert.equal(matchesSearchTokens('高数A2', fields), false)
  assert.ok(matchesSearchTokens('线代', [courseTerms('线性代数')]))
  assert.ok(matchesSearchTokens('概统', [courseTerms('概率论与数理统计')]))
  assert.ok(matchesSearchTokens('计组', [courseTerms('计算机组成原理')]))
  assert.equal(matchesSearchTokens('大物', [courseTerms('大学化学')]), false)
})
test('本地目录可选，合并不改写基础目录，拒绝重复、越界和无效关联', () => {
  const data = fixture()
  const local = {
    schemaVersion: 1,
    materials: [{...data.materials[0], id:'ml', url:'./files/campus/paper.pdf'}],
    questions: [{...data.questions[0], id:'ql', materialId:'ml'}],
  }
  assert.deepEqual(studentCatalog(data), data)
  assert.deepEqual(studentCatalog(data, local).questions.map(q => q.id), ['ql', 'q'])
  const extended = structuredClone(local)
  extended.courses = [{ id: 'local-only', name: '校内课程', group: '本地' }]
  extended.materials[0].courseId = extended.questions[0].courseId = 'local-only'
  assert.equal(studentCatalog(data, extended).courses.length, 2)
  extended.materials[0].year = 0
  assert.throws(() => studentCatalog(data, extended))
  extended.materials[0].category = '复习资料'
  assert.equal(studentCatalog(data, extended).materials[0].year, 0)
  assert.throws(() => studentCatalog(data, {...local, courses: data.courses}))
  assert.deepEqual(data, fixture())
  for (const edit of [
    d=>d.courses={}, d=>d.materials[0].id='m', d=>d.questions[0].id='q',
    d=>d.materials[0].url='./files/sample.pdf', d=>d.materials[0].courseId='unknown',
    d=>d.questions[0].page=3, d=>d.questions[0].materialId='missing',
  ]) {
    const invalid = structuredClone(local)
    edit(invalid)
    assert.throws(() => studentCatalog(data, invalid))
  }
})
test('跳转原卷保留本地路径或 HTTPS 查询，仅 PDF 添加页码', () => {
  assert.equal(originalLink('./files/试卷 A.pdf',2),'./files/试卷 A.pdf#page=2')
  assert.equal(originalLink('https://example.org/a.PDF?v=2#old',3),'https://example.org/a.PDF?v=2#page=3')
  assert.equal(originalLink('https://example.org/a.png',2),'https://example.org/a.png')
  assert.equal(originalLink('./files/../unpublished.pdf',1),undefined)
})
test('单门课程能关联多个资源，输入对象不会被替换或改写', () => {
  const data = fixture()
  assert.deepEqual(validateCatalog(data), data)
})
test('拒绝重复 ID、悬空关联、错误页码和跨课程串题', () => {
  for (const edit of [
    c=>c.courses.push({...c.courses[0]}), c=>c.questions[0].materialId='missing',
    c=>c.materials[0].courseId='missing', c=>c.questions[0].page=3,
    c=>{c.courses.push({id:'b',name:'B',group:'测试'});c.questions[0].courseId='b'},
    c=>c.videos[0].courseId='missing',
  ]) {
    const data = fixture()
    edit(data)
    assert.throws(()=>validateCatalog(data))
  }
})
test('拒绝未支持的版本、非法日期、数字、字段类型或非学生端数据', () => {
  for (const edit of [
    c=>c.schemaVersion=2,c=>c.questions=null,c=>c.courses[0].id='  ',c=>c.questions[0].topics=[2],
    c=>c.materials[0].downloads=-1,c=>c.materials[0].pages=1.5,c=>c.materials[0].date='2024-02-31',
    c=>c.materials[0].hasAnswer='yes', c=>c.questions[0].source='未知', c=>c.questions[0].status='pending',
  ]) {
    const data = fixture()
    edit(data)
    assert.throws(()=>validateCatalog(data))
  }
})
test('资料仅允许 HTTPS 地址或指定相对目录', () => {
  for(const url of ['data:text/plain,sample','javascript:alert(1)','//example.org','file:///C:/abc','http://example.org','https://user:password@example.org/','./files/../secret', './files/%2e%2e/private','./files/..\\x','./files/']) {
    const data = fixture()
    data.materials[0].url=url
    assert.throws(()=>validateCatalog(data), url)
  }
})
test('偏好设置可容忍旧缓存，去掉失效题号和重复项',()=>{
  const fallback = { favorites:[], basket:[], preferences:{} }
  for(const raw of [null,'null','{bad json','[1]', '{"preferences":1,"favorites":false}']) {
    assert.deepEqual(parseLocal(raw, []), fallback)
  }
  const state = parseLocal('{"favorites":["q","q","z"],"basket":["q",4],"preferences":{"motion":"reduce","n":3,"__proto__":"1"}}', ['q'])
  assert.deepEqual(state,{ favorites:['q'],basket:['q'],preferences:{motion:'reduce'} })
  assert.deepEqual(toggleId(['q'],'q'),[])
  assert.deepEqual(toggleId(['q'],'q2'),['q','q2'])
})
