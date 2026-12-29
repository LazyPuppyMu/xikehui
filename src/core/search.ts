import type { Catalog, Course, Material, Question } from './model'

const aliases = [
  ['高等数学', '高数'],
  ['线性代数', '线代'],
  ['概率论与数理统计', '概率统计', '概统', '概率论'],
  ['大学物理', '大物'],
  ['计算机组成原理', '计组'],
  ['编译原理', '编原'],
  ['软件工程', '软工'],
] as const

/** Keep the original name and the section suffix, e.g. 高等数学A1 → 高数A1. */
export function courseTerms(name = ''): string {
  const group = aliases.find(([full]) => name.startsWith(full))
  if (!group) return name
  const suffix = name.slice(group[0].length)
  return group.map(term => term + suffix).join(' ')
}

type Scope = { course?: string; material?: string; source?: Question['source'] | '' }

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().trim()
const compact = (text: string) => normalize(text).replace(/\s+/g, '')
const edition = /([a-d])\s*卷/
const schoolYear = /(?<!\d)((?:19|20)\d{2})(?:\s*[-–—~至/]\s*(\d{4}))?(?:学年|年)?(?!\d)/

// Match against catalogue course names, never a letter in a title or a choice.
function courseIndex(courses: Course[]) {
  const names = new Map<string, Set<string>>()
  for (const course of courses) {
    const name = compact(course.name)
    const stem = name.replace(/(?<=[\u4e00-\u9fff])[a-z]\d*$/, '')
    const terms = aliases.find(([full]) => full === stem) ?? [stem]
    const suffix = name.slice(stem.length)
    for (const term of terms) {
      for (const part of new Set(['', suffix.slice(0, 1), suffix])) {
        const key = term + part
        if (!names.has(key)) names.set(key, new Set())
        names.get(key)!.add(course.id)
      }
    }
  }
  const longest = [...names.keys()].filter(Boolean).sort((a, b) => b.length - a.length)
  return (text: string) => {
    const chars = [...text.matchAll(/\S/g)]
    const joined = chars.map(match => match[0]).join('')
    const name = longest.find(term => joined.includes(term))
    if (!name) return { rest: text }
    const start = joined.indexOf(name)
    const end = chars[start + name.length - 1].index + 1
    const tail = text.slice(end)
    // Reject unknown levels without swallowing a separate keyword such as "Taylor".
    if (/^\s*(?:[a-z]\d*|\d+)(?![a-z0-9])/.test(tail)) return { ids: new Set<string>(), rest: '' }
    const rest = text.slice(0, chars[start].index) + ' ' + tail
    return { ids: names.get(name), rest }
  }
}

function parseQuery(input: string, findCourse: ReturnType<typeof courseIndex>) {
  let text = normalize(input)
  const paper = text.match(edition)?.[1]
  text = text.replace(edition, ' ')
  const year = text.match(schoolYear)
  if (year) text = text.replace(year[0], ' ')
  const answer = text.match(/(?:不含|无|含|附|有)?(?:参考)?答案/)?.[0]
  const group = text.match(/(重修|常规)班?/)
  const exam = /真题|试卷|原卷/.test(text)
  if (answer) text = text.replace(answer, ' ')
  if (group) text = text.replace(group[0], ' ')
  const { ids, rest } = findCourse(text.replace(/真题|试卷|原卷/g, ' '))
  return {
    ids, paper, exam,
    year: year ? Number(year[1]) : undefined,
    invalid: Boolean(year?.[2] && Number(year[2]) !== Number(year[1]) + 1) || /[a-z]{2,}\d{5,}/.test(text),
    withAnswer: answer ? !/^(不含|无)/.test(answer) : undefined,
    group: group?.[1], terms: rest.split(/\s+/).filter(Boolean),
  }
}

/** Index only the published catalogue. File and question hits are separate sets. */
export function createCatalogSearch(catalog: Catalog) {
  const findCourse = courseIndex(catalog.courses)
  const courses = new Map(catalog.courses.map(c => [c.id, c]))
  const topics = new Map<string, string[]>()
  const questions = catalog.questions.map(item => {
    const terms = topics.get(item.materialId) ?? []
    terms.push(item.stem, ...item.topics)
    topics.set(item.materialId, terms)
    return { item, text: normalize([item.stem, item.kind, item.source, ...item.topics, ...item.choices].join(' ')) }
  })
  const files = catalog.materials.map(item => {
    const course = courses.get(item.courseId)
    const title = normalize(item.title)
    const common = [title, courseTerms(course?.name), item.category].join(' ')
    return {
      item, title, paper: title.match(edition)?.[1],
      common: normalize(common),
      text: normalize([common, course?.group, ...(topics.get(item.id) ?? [])].join(' ')),
    }
  })

  return (input: string, scope: Scope = {}) => {
    const q = parseQuery(input, findCourse)
    const materials: Material[] = []
    const matches: Question[] = []
    const eligible = new Map<string, string>()
    if (q.invalid) return { materials, questions: matches }
    for (const { item, title, paper, common, text } of files) {
      if (scope.course && item.courseId !== scope.course) continue
      if (scope.material && item.id !== scope.material) continue
      if (q.ids && !q.ids.has(item.courseId)) continue
      if ((q.exam || q.paper) && item.category !== '真题') continue
      if (q.paper && q.paper !== paper) continue
      if (q.year && item.year !== q.year) continue
      if (q.withAnswer !== undefined && item.hasAnswer !== q.withAnswer) continue
      if (q.group && !title.includes(q.group)) continue
      if (!q.group && q.ids && !scope.material && title.includes('重修')) continue
      eligible.set(item.id, common)
      if (scope.source && item.category !== scope.source) continue
      if (q.terms.every(term => text.includes(term))) materials.push(item)
    }
    for (const { item, text } of questions) {
      const common = eligible.get(item.materialId)
      if (common === undefined || (scope.source && scope.source !== item.source)) continue
      if ((q.exam || q.paper) && item.source !== '真题') continue
      if (q.terms.every(term => text.includes(term) || common.includes(term))) matches.push(item)
    }
    return { materials, questions: matches }
  }
}

export function matchesSearchTokens(query: string, fields: ReadonlyArray<string | undefined>): boolean {
  const cleaned = query.trim().normalize('NFKC').toLowerCase()
  if (!cleaned) return true
  const haystack = fields.join(' ').normalize('NFKC').toLowerCase()
  return cleaned.split(/\s+/).every(token => haystack.includes(token))
}
