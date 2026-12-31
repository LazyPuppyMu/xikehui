import { conflict, consensus, extractFields, normalize } from './fields.mjs'

const words = s => typeof s === 'string' && s.trim().length > 0
export const validId = value => words(value) || Number.isSafeInteger(value)
export const isRecord = x => x !== null && typeof x === 'object' && !Array.isArray(x)

export function duplicateIds(rows) {
  const seen = new Set(), duplicates = new Set()
  for (const row of rows) {
    if (!validId(row?.id)) continue
    if (seen.has(row.id)) duplicates.add(row.id)
    seen.add(row.id)
  }
  return duplicates
}

const key = text => normalize(text).replace(/[\s_]+/gu, '').replace(/\(([A-Z]\d*)\)/gu, '$1')

function index(map, token, row) {
  if (!token) return
  if (!map.has(token)) map.set(token, new Set())
  map.get(token).add(row)
}

function alternatives(tokens) {
  const names = [...tokens].sort((a, b) => b.length - a.length)
  return names.length ? new RegExp(names.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'gu') : null
}

export function buildCatalog(courses) {
  const names = new Map(), codes = new Map(), rows = [], issues = []
  const levels = new Set(['本科', '专科', '硕士', '博士', '研究生'])
  const classes = new Set(['实验班', '普通班'])
  const duplicates = duplicateIds(courses)
  for (const [i, course] of courses.entries()) {
    const { id, name, code, aliases = [], level, classType } = course ?? {}
    const valid = isRecord(course) && validId(id) && !duplicates.has(id) && words(name)
      && Array.isArray(aliases) && aliases.every(words)
      && [code, level, classType].every(value => value == null || words(value))
    const row = { id, name, code: code ?? null, level: level ?? null, classType: classType ?? null }
    if (valid) {
      rows.push(row)
      if (level) levels.add(normalize(level))
      if (classType) classes.add(normalize(classType))
    } else {
      issues.push({ index: i + 1, id: validId(id) ? id : null,
        code: duplicates.has(id) ? 'duplicate_id' : 'invalid_course' })
    }
    // Keep recognizable clues of rejected entries. Dropping them silently could
    // turn an ambiguous short name into a seemingly unique course.
    for (const alias of [name, ...(Array.isArray(aliases) ? aliases : [])]) {
      if (words(alias)) index(names, key(alias), valid ? row : null)
    }
    if (words(code)) index(codes, key(code), valid ? row : null)
  }
  // A stem is only a way to notice an unknown suffix. It is never an inferred alias.
  const tokens = new Set(names.keys()), suffixes = new Set()
  for (const name of names.keys()) {
    const suffix = name.match(/(?<=\p{Script=Han})[A-Z]\d*$/u)?.[0]
    if (suffix) {
      suffixes.add(suffix)
      tokens.add(name.slice(0, -suffix.length))
    }
  }
  const freeText = values => alternatives([...values].filter(s => s.length > 1 && /\p{Script=Han}/u.test(s)))
  return { rows, issues, names, codes, suffixes, pattern: alternatives(tokens),
    level: freeText(levels), classType: freeText(classes) }
}

export function resolveCourses(item, catalog, evidence, conflicts) {
  const groups = []
  function clue(source, field, value, rows) {
    const ids = [...rows].filter(Boolean).map(row => row.id)
    evidence.push({ source, field, value, courseIds: ids })
    if (rows.has(null)) {
      conflicts.push(conflict('course', 'invalid_catalog_match', [source], '线索涉及无效课程条目'))
    }
    if (!rows.size) {
      conflicts.push(conflict(field, 'unlisted_' + field, [source], '词表中没有对应条目'))
    } else {
      groups.push({ source, rows })
    }
    return '|'
  }

  function readCode(source, value) {
    const code = key(value)
    return clue(source, 'code', code, catalog.codes.get(code) ?? new Set())
  }

  for (const source of ['title', 'header', 'footer']) {
    if (!item[source]) continue
    let text = normalize(item[source])
    text = text.replace(/(?:课程代码|课程编码|课程编号|课程号|课号)\s*[:=]?\s*([A-Z0-9]+(?:[-.](?![A-D]\s*卷)[A-Z0-9]+)*)/gu,
      (_, value) => readCode(source, value))
    text = extractFields(text, source, evidence, conflicts)
    // A plain number may be a year. A token such as B1 may be a registered
    // suffix. In either case require a code label or the separate code field.
    text = text.replace(/[A-Z0-9]+(?:[-.][A-Z0-9]+)*/gu, token => {
      if (!/[A-Z]/.test(token) || !/\d/.test(token) || catalog.suffixes.has(token)) return token
      return catalog.codes.has(token) ? readCode(source, token) : token
    })
    text = text.replace(/(层次|班型)\s*[:=]\s*([A-Z0-9-]+|[\p{Script=Han}]+)/gu,
      (_, label, value) => {
        evidence.push({ source, field: label === '层次' ? 'level' : 'classType', value })
        return '|'
      })
    for (const field of ['level', 'classType']) {
      text = text.replace(catalog[field], value => {
        evidence.push({ source, field, value })
        return '|'
      })
    }
    const compact = key(text)
    let found = false
    if (catalog.pattern) {
      for (const match of compact.matchAll(catalog.pattern)) {
        const token = match[0]
        const before = compact[match.index - 1] ?? ''
        const rest = compact.slice(match.index + token.length)
        if (/^[A-Z0-9]/.test(token) && /[A-Z0-9]/.test(before)) continue
        if (/^[A-Z0-9]/.test(rest)) {
          const suffix = rest.match(/^(?:[A-Z]\d*|\d+)(?![A-Z0-9])/u)
          if (suffix) evidence.push({ source, field: 'courseHint', value: token + suffix[0] })
          continue
        }
        if (!catalog.names.has(token)) continue
        clue(source, 'course', token, catalog.names.get(token))
        found = true
      }
    }
    if (!found && /(?:课程名称|科目|课程名)\s*[:=]/u.test(text)) {
      clue(source, 'course', null, new Set())
    }
  }
  if (item.code) readCode('code', item.code)

  const qualifiers = {}
  for (const field of ['level', 'classType']) {
    if (item[field]) evidence.push({ source: field, field, value: normalize(item[field]) })
    qualifiers[field] = consensus(field, evidence, conflicts)
  }
  if (!groups.length) return []
  const sources = groups.map(group => group.source)
  const unknown = evidence.filter(e => e.field === 'courseHint')
  if (unknown.length) {
    conflicts.push(conflict('course', 'unlisted_variant', [...sources, ...unknown.map(e => e.source)],
      '另有未登记的课程后缀，不能只按已知课程归类'))
  }
  const union = catalog.rows.filter(row => groups.some(group => group.rows.has(row)))
  const common = union.filter(row => groups.every(group => group.rows.has(row)))
  if (!common.length) {
    conflicts.push(conflict('course', 'course_mismatch', sources, '课程名、简称或代码无法指向同一条有效课程'))
    return union
  }
  const filtered = common.filter(row => Object.entries(qualifiers).every(([field, value]) =>
    value == null || (row[field] && normalize(row[field]) === value)))
  if (!filtered.length) {
    const extra = evidence.filter(e => e.field in qualifiers).map(e => e.source)
    conflicts.push(conflict('course', 'qualifier_mismatch', [...sources, ...extra], '层次或班型与课程词表不符'))
    return common
  }
  if (filtered.length > 1) {
    conflicts.push(conflict('course', 'ambiguous_course', sources, '仍有多条候选，请核对课程代码、层次和班型'))
  }
  return filtered
}
