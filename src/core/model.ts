export interface Course { id: string; name: string; group: string }
export interface Material {
  id: string; title: string; courseId: string; year: number; category: string
  pages: number; hasAnswer: boolean; date: string; downloads: number; url: string
  subCategory?: string; topics?: string[]; answerMaterialId?: string
}
export interface Question {
  id: string; stem: string; courseId: string; kind: string; source: '真题' | '练习题'
  topics: string[]; choices: string[]; answer: string; explanation: string
  materialId: string; page: number
}
export type VideoKind = 'course' | 'tool' | 'ai'
export interface Video {
  id: string; title: string; courseId?: string; teacher: string; url: string
  subject?: string; group?: string; platform?: string; stage?: string; description?: string; kind?: VideoKind
}
export interface Catalog {
  schemaVersion: 1; courses: Course[]; materials: Material[]; questions: Question[]; videos: Video[]
}

type Row = Record<string, unknown>
const record = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v)
const text = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
const strings = (v: unknown) => Array.isArray(v) && v.every(text)
const positive = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0
function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error('资料目录校验失败 · ' + message)
}
function validDate(d: unknown) {
  if (!text(d) || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
  const date = new Date(d)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === d
}
export function validResourceUrl(input: unknown): input is string {
  if (!text(input) || /[\u0000-\u001f\u007f\\]/.test(input) || input !== input.trim()) return false
  if (input.startsWith('./files/')) {
    return input.slice(8).split('/').every(part => !!part && !/^\.{1,2}$/.test(part) && !/[%:?#]/.test(part))
  }
  if (!/^https:\/\//i.test(input)) return false
  try {
    const url = new URL(input)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch { return false }
}

/** Only reviewed student-facing exports belong in the bundle. No raw ingest files. */
export function validateCatalog(raw: unknown): Catalog {
  check(record(raw) && raw.schemaVersion === 1, 'schemaVersion 必须为 1')
  const tables = ['courses','materials','questions','videos'] as const
  check(Object.keys(raw).every(key => key==='schemaVersion' || tables.some(t => t === key)), '含多余字段')
  const courseIds = new Set<string>()
  const sources = new Map<string, { courseId:string; pages:number }>()
  const fields = {
    courses:'id name group', materials:'id title courseId year category pages hasAnswer date downloads url subCategory topics answerMaterialId',
    questions:'id stem courseId kind source topics choices answer explanation materialId page',
    videos:'id title courseId teacher url subject group platform stage description kind',
  }
  for (const table of tables) {
    const items = raw[table]
    check(Array.isArray(items), table + ' 需要数组')
    const ids = new Set<string>()
    const allowed = new Set(fields[table].split(' '))
    for (const [index, item] of items.entries()) {
      const where = table + '[' + index + ']'
      check(record(item), where + ' 需要对象')
      check(Object.keys(item).every(k => allowed.has(k)), where + ' 含未约定的字段')
      check(text(item.id) && item.id === item.id.trim() && item.id.length <= 100 && !ids.has(item.id), where + ' 编号为空、过长或重复')
      ids.add(item.id)
      if (table === 'courses') {
        check(text(item.name) && text(item.group), where + ' 需要课程名和分类')
        courseIds.add(item.id)
        continue
      }
      if (table === 'videos') {
        if (item.courseId !== undefined) {
          check(text(item.courseId) && courseIds.has(item.courseId), where + ' 课程不存在')
        } else {
          check(text(item.subject) && text(item.group), where + ' 缺少学科或分组信息')
        }
        check(validResourceUrl(item.url) && text(item.title), where + ' 检查标题和链接')
        check(typeof item.teacher === 'string', where + ' 教师字段需为字符串')
        if (item.subject !== undefined) check(text(item.subject), where + ' 学科字段无效')
        if (item.group !== undefined) check(text(item.group), where + ' 分组字段无效')
        if (item.platform !== undefined) check(text(item.platform), where + ' 平台字段无效')
        if (item.stage !== undefined) check(text(item.stage), where + ' 标签字段无效')
        if (item.description !== undefined) check(typeof item.description === 'string', where + ' 简介字段需为字符串')
        if (item.kind !== undefined) check(item.kind === 'course' || item.kind === 'tool' || item.kind === 'ai', where + ' 网课类型无效')
        continue
      }
      check(text(item.courseId) && courseIds.has(item.courseId), where + ' 课程不存在')
      if (table === 'questions') {
        const source = text(item.materialId) && sources.get(item.materialId)
        check(source && source.courseId === item.courseId, where + ' 原卷缺失或课程不符')
        check(positive(item.page) && item.page <= source.pages, where + ' 题目页码超出原卷范围')
        check(text(item.stem) && text(item.kind) && strings(item.topics) && strings(item.choices), where + ' 检查题干、题型、知识点、选项')
        check(item.source === '真题' || item.source === '练习题', where + ' 来源须为真题或练习题')
        check(typeof item.answer === 'string' && typeof item.explanation === 'string', where + ' 需要答案与解析字段')
        continue
      }
      check(validResourceUrl(item.url) && text(item.title), where + ' 检查标题和链接')
      const undated = item.year === 0 && item.category !== '真题'
      check((undated || (positive(item.year) && item.year >= 1900 && item.year <= 9999)) && validDate(item.date), where + ' 检查年份或日期')
      check(positive(item.pages) && (item.downloads === 0 || positive(item.downloads)), where + ' 检查页数或下载量')
      check(typeof item.hasAnswer === 'boolean' && text(item.category) &&
        ['真题','教材','练习题','复习资料','其他资料'].includes(item.category), where + ' 检查资料类别和答案标记')
      if (item.subCategory !== undefined) check(text(item.subCategory), where + ' 细分子类无效')
      if (item.topics !== undefined) check(strings(item.topics), where + ' 知识点标签无效')
      if (item.answerMaterialId !== undefined) check(text(item.answerMaterialId), where + ' 配套答案编号无效')
      sources.set(item.id, {courseId:item.courseId, pages:item.pages})
    }
    if (table === 'materials') {
      for (const [index, item] of items.entries()) {
        if (record(item) && item.answerMaterialId !== undefined) {
          check(sources.has(item.answerMaterialId as string), `materials[${index}] 配套答案不存在`)
        }
      }
    }
  }
  return raw as unknown as Catalog
}

/** The private supplement can extend the course list. Check both catalogs together. */
export function studentCatalog(base:unknown, supplement?:unknown):Catalog {
  const catalog = validateCatalog(base)
  if (supplement === undefined) return catalog
  check(record(supplement) && supplement.schemaVersion === 1 &&
    Object.keys(supplement).every(k => ['schemaVersion','courses','materials','questions'].includes(k)) &&
    (supplement.courses === undefined || Array.isArray(supplement.courses)) &&
    Array.isArray(supplement.materials) && Array.isArray(supplement.questions), '校内补充目录格式有误')
  check(supplement.materials.every(m => record(m) && text(m.url) && m.url.startsWith('./files/campus/')),
    '校内原卷应保存到专用文件夹')
  const combined = validateCatalog({
    ...catalog,
    courses: [...catalog.courses, ...(supplement.courses ?? [])],
    materials: [...supplement.materials, ...catalog.materials],
    questions: [...supplement.questions, ...catalog.questions],
  })
  return combined
}

export function originalLink(url:string, page:number) {
  if (!validResourceUrl(url) || !positive(page)) return undefined
  return /\.pdf(?:$|[?#])/i.test(url) ? url.split('#')[0] + '#page=' + page : url
}

export type Preferences = Record<string, string | undefined>
export interface LocalState { favorites:string[]; basket:string[]; preferences:Preferences }
export function parseLocal(raw: string | null, validIds: string[]): LocalState {
  let obj: unknown
  try { obj = JSON.parse(raw ?? '{}') } catch { obj = {} }
  const state = record(obj) ? obj : {}
  const allowed = new Set(validIds)
  const clean = (value: unknown) => Array.isArray(value)
    ? [...new Set(value.filter((v): v is string => text(v) && allowed.has(v)))] : []
  const preferences: Preferences = {}
  if (record(state.preferences)) {
    for (const [key, value] of Object.entries(state.preferences)) {
      if (typeof value === 'string' && !Object.hasOwn(Object.prototype, key)) preferences[key] = value
    }
  }
  return {favorites:clean(state.favorites),basket:clean(state.basket),preferences}
}

export const toggleId = (list: string[], id: string) =>
  list.includes(id) ? list.filter(v => v !== id) : [...list, id]
