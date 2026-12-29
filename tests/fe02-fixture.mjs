// Synthetic data only. The application under test comes from the selected MVP-02 worktree.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { build } from 'vite'
import { validateCatalog } from '../src/core/model.ts'
import { fixture } from './fixture.mjs'

const names = {
  ma:'高等数学A1', mb:'高等数学B1', la:'线性代数A', lb:'线性代数B',
  p1:'大学物理B1', p2:'大学物理B2', prob:'概率论与数理统计',
}
const seed = fixture()
function paper(id, courseId, year, label = '期末 A卷', category = '真题') {
  // The acquisition date is deliberately independent of the academic year.
  return { ...seed.materials[0], id, courseId, category, title:'合成 ' + id + ' · ' + label,
    year, date:'2026-01-15', url:'./files/' + (category === '真题' ? 'papers/' : '') + id + '.pdf' }
}
const materials = [
  paper('alpha','ma',2025), paper('beta','ma',2024), paper('gamma','mb',2024,'2024–2025 学年期末'),
  paper('delta','la',2025,'期末 B卷'), paper('echo','lb',2025), paper('foxtrot','lb',2024),
  paper('theta','p1',2025), paper('kappa','p2',2025), paper('lambda','p2',2024),
  paper('sigma','prob',2025), paper('tau','prob',2024), paper('extra','ma',2025,'练习','练习题'),
]

function question(id, materialId, choices = []) {
  const m = materials.find(row => row.id === materialId)
  return { ...seed.questions[0], id, materialId, courseId:m.courseId, source:m.category,
    stem:'合成题 ' + id, kind:choices.length ? '单选题' : '计算题', choices,
    answer:choices.length ? 'B' : '参考值 ' + id, explanation:'合成解析 ' + id, page:choices.length ? 1 : 2 }
}
export const data = validateCatalog({
  schemaVersion:1, videos:[], materials,
  courses:Object.entries(names).map(([id,name]) => ({id,name,group:'合成课程'})),
  questions:[
    question('M1','alpha',['选项甲','选项乙']), question('M2','alpha'), question('M3','alpha'),
    question('M4','beta'), question('M5','beta'), question('M6','beta'),
    question('L1','delta'), question('P1','kappa'), question('P2','lambda'),
    question('S1','sigma'), question('X1','extra'),
  ],
})

export async function classicHtml(root) {
  assert.ok(existsSync(resolve(root,'src/pages/QuickPaper.tsx')), '请传入包含 MVP-02 的工作树根目录（#29）')
  const output = await build({
    root, mode:'classic', logLevel:'error', publicDir:false, build:{write:false},
    plugins:[{
      name:'fe02-synthetic-catalog', enforce:'pre',
      load(id) {
        const path = id.replaceAll('\\','/')
        if (path.endsWith('/src/data/catalog.json')) return JSON.stringify(data)
        if (path.endsWith('/src/data/campus.local.json')) return '{"schemaVersion":1,"materials":[],"questions":[]}'
      },
    }],
  })
  const html = [output].flatMap(result => result.output).find(file => file.fileName === 'index.html')?.source
  assert.ok(html?.includes('合成题 M1'), '合成目录未注入')
  return html
}
