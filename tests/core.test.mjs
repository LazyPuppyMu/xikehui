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
  assert.equal(catalog.videos.length, 56)
  assert.equal(catalog.videos.filter(v => v.kind === 'tool').length, 3)
  assert.equal(catalog.videos.filter(v => v.kind === 'ai').length, 3)
  assert.ok(catalog.videos.every(v => !/spm_id_from|vd_source|buvid=/.test(v.url)))
  assert.ok(catalog.videos.every(v => !(v.description ?? '').includes('西财')))
  const empty = { schemaVersion: 1, courses:[], materials:[], questions:[], videos:[] }
  assert.deepEqual(validateCatalog(empty),empty)
})
test('网课扩展字段校验：允许无 courseId 时按学科分组收录，拒绝非法类型与缺省归属', () => {
  const data = fixture()
  data.videos.push({
    id: 'v-ext',
    title: '扩展网课',
    subject: '高等数学',
    group: '理工',
    teacher: 'UP主：测试',
    platform: 'B站',
    stage: '考前急救',
    description: '简介',
    kind: 'course',
    url: 'https://www.bilibili.com/video/BV1Eb411u7Fw',
  })
  assert.equal(validateCatalog(data).videos.length, 2)
  for (const edit of [
    c => { delete c.videos[1].subject },
    c => { c.videos[1].kind = 'invalid' },
    c => { c.videos[1].platform = '  ' },
    c => { c.videos[1].description = 123 },
  ]) {
    const bad = structuredClone(data)
    edit(bad)
    assert.throws(() => validateCatalog(bad))
  }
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

test('SWUST-03: validateCatalog 接受合法 subCategory/topics，拒绝空值或非数组', () => {
  const base = {
    schemaVersion: 1,
    courses: [{ id: 'c1', name: '模拟电子技术B', group: '信息与控制' }],
    materials: [{
      id: 'm1', title: '模拟电子技术B 期末', courseId: 'c1', year: 2024, category: '真题',
      pages: 4, hasAnswer: false, date: '2026-12-31', downloads: 0, url: './files/papers/a.pdf',
      subCategory: '期末真题', topics: ['模拟电子电路', '负反馈'],
    }],
    questions: [], videos: [],
  }
  assert.equal(validateCatalog(base).materials[0].subCategory, '期末真题')
  assert.throws(() => validateCatalog({
    ...base,
    materials: [{ ...base.materials[0], subCategory: '   ' }],
  }))
  assert.throws(() => validateCatalog({
    ...base,
    materials: [{ ...base.materials[0], topics: '模拟电子电路' }],
  }))
})

test('SWUST-03: 课程简称、规范大类与知识点模块分组', async () => {
  const { courseTerms } = await import('../src/core/search.ts')
  const { normalizeCourseGroup, groupTopicsByModule, CANONICAL_GROUPS } = await import('../src/core/taxonomy.ts')
  assert.match(courseTerms('模拟电子技术B'), /模电B/)
  assert.match(courseTerms('物理化学C'), /物化C/)
  assert.match(courseTerms('材料力学A'), /材力A/)

  assert.equal(normalizeCourseGroup('群根目录', '大学物理B1'), '物理基础')
  assert.equal(normalizeCourseGroup('生科综合', '生物化学'), '生命与农学')
  assert.equal(normalizeCourseGroup('土建类（含交通）', '道路勘测'), '土木与建筑')
  assert.ok(CANONICAL_GROUPS.length === 13)

  const input = [
    { label: '二重积分', count: 3 },
    { label: '行列式', count: 2 },
    { label: '电磁感应', count: 2 },
    { label: '特殊未知考点', count: 1 },
  ]
  const mods = groupTopicsByModule(input)
  const totalOut = mods.reduce((s, m) => s + m.count, 0)
  assert.equal(totalOut, 8)
  assert.equal(mods.reduce((s, m) => s + m.items.length, 0), input.length)
})

test('SWUST-04: validateCatalog 校验 answerMaterialId 并拒绝悬空引用', () => {
  const base = {
    schemaVersion: 1,
    courses: [{ id: 'c1', name: '高等数学A1', group: '数学基础' }],
    materials: [
      {
        id: 'm1', title: '高数A1 期末', courseId: 'c1', year: 2024, category: '真题',
        pages: 4, hasAnswer: false, date: '2026-12-31', downloads: 0, url: './files/papers/a.pdf',
        answerMaterialId: 'a1',
      },
      {
        id: 'a1', title: '高数A1 答案', courseId: 'c1', year: 2024, category: '复习资料',
        pages: 2, hasAnswer: true, date: '2026-12-31', downloads: 0, url: './files/study/b.pdf',
      },
    ],
    questions: [], videos: [],
  }
  assert.equal(validateCatalog(base).materials[0].answerMaterialId, 'a1')
  assert.throws(() => validateCatalog({
    ...base,
    materials: [{ ...base.materials[0], answerMaterialId: 'missing' }],
  }))
})

test('SWUST-04: studyMemory 最近看过与已刷完状态纯函数', async () => {
  const { emptyStudyMemory, recordRecentMaterial, toggleDoneMaterial, parseStudyMemory } = await import('../src/core/studyMemory.ts')
  let mem = emptyStudyMemory()
  for (let i = 1; i <= 15; i++) mem = recordRecentMaterial(mem, 'm' + i, 12)
  assert.equal(mem.recentIds.length, 12)
  assert.equal(mem.recentIds[0], 'm15')
  mem = recordRecentMaterial(mem, 'm10', 12)
  assert.equal(mem.recentIds[0], 'm10')
  assert.equal(mem.recentIds.length, 12)
  mem = toggleDoneMaterial(mem, 'm10')
  assert.deepEqual(mem.doneIds, ['m10'])
  assert.deepEqual(parseStudyMemory(JSON.stringify(mem)), mem)
  mem = toggleDoneMaterial(mem, 'm10')
  assert.deepEqual(mem.doneIds, [])
})

test('SWUST-05: studyMemory 错题本、护眼偏好与 hasRealAnswer 校验', async () => {
  const {
    emptyStudyMemory,
    addMistake,
    removeMistake,
    toggleMistake,
    clearMistakes,
    setSepiaMode,
    parseStudyMemory,
    hasRealAnswer,
  } = await import('../src/core/studyMemory.ts')

  let mem = emptyStudyMemory()
  mem = addMistake(mem, 'q1')
  mem = addMistake(mem, 'q1')
  assert.deepEqual(mem.mistakeIds, ['q1'])
  mem = toggleMistake(mem, 'q2')
  assert.deepEqual(mem.mistakeIds, ['q2', 'q1'])
  mem = removeMistake(mem, 'q1')
  assert.deepEqual(mem.mistakeIds, ['q2'])
  mem = setSepiaMode(mem, true)
  assert.equal(mem.sepia, true)
  assert.deepEqual(parseStudyMemory(JSON.stringify(mem)), mem)
  // 旧版本无 mistakeIds/sepia 字段也应兼容
  assert.deepEqual(parseStudyMemory('{"recentIds":["m1"],"doneIds":["m2"]}'), {
    recentIds: ['m1'],
    doneIds: ['m2'],
    mistakeIds: [],
    sepia: false,
  })
  mem = clearMistakes(mem)
  assert.deepEqual(mem.mistakeIds, [])

  assert.equal(hasRealAnswer({ answer: 'A' }), true)
  assert.equal(hasRealAnswer({ answer: '' }), false)
  assert.equal(hasRealAnswer({ answer: '   ' }), false)
  assert.equal(hasRealAnswer({ answer: '暂无配套标准答案，请结合教材与原卷核对' }), false)
  assert.equal(hasRealAnswer({ answer: '见本卷配套参考答案（点击出处可同屏对照）' }), false)
  assert.equal(hasRealAnswer({ answer: '含参考答案或解答，请点击出处查看' }), false)
})
