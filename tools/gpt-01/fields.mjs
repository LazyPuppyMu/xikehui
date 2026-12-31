// Only normalized, matched fragments go into the report. Never concatenate sources.
export function normalize(text) {
  return text.normalize('NFKC').toUpperCase().replace(/\s+/gu, ' ').trim()
}

export function conflict(field, code, sources, reason) {
  return { field, code, sources: [...new Set(sources)], reason }
}

export function consensus(field, evidence, conflicts) {
  const clues = evidence.filter(e => e.field === field)
  const values = new Set(clues.map(e => e.value))
  if (values.size > 1) {
    conflicts.push(conflict(field, 'disagreement', clues.map(e => e.source), '同一字段有多个不同读数'))
  }
  return conflicts.some(c => c.field === field) ? null : clues[0]?.value ?? null
}

const termNumbers = { 一: 1, 二: 2, 三: 3, 上: 1, 下: 2 }
const kinds = [
  ['空模板', /(?:空白|空)?(?:考试卷|试题|试卷|答题卡|答题纸)?(?:空白)?模[板版]|空白(?:试题|试卷|卷|答题卡|答题纸)/gu],
  ['模拟卷', /模拟(?:考试)?(?:试卷|试题|题|卷)|样卷/gu],
  ['参考答案', /参考答案|标准答案|答案|参考解答|评分标准/gu],
  ['试题', /真题|试题|试卷|题面|考试卷/gu],
]

const span = String.raw`\s*年?\s*(?:[-‐‑‒–—―]+|[~〜至到/])\s*`
const academic = String.raw`\s*年?\s*学年度?`
const dateLabel = String.raw`(?:收录|上传|入库|归档|学年结束年|学年末年)(?:日期|时间|年份|年度|年|于)?\s*:?\s*`
const dateHint = new RegExp(dateLabel + '(\\d{4})(?!\\d)(?:' + span + '\\d{4}(?!\\d))?', 'gu')
const yearRange = new RegExp('(?<!\\d)(\\d{4})' + span + '(\\d{4})(?!\\d)(?:' + academic + ')?', 'gu')
const partialRange = new RegExp('(?<!\\d)(\\d{2,})' + span + '(\\d{2,})' + academic, 'gu')

function years(text, source, add, conflicts) {
  function invalid(match, left, right) {
    conflicts.push(conflict('yearStart', 'invalid_range', [source], '学年两端应为连续的四位年份'))
    add('yearRange', [left, right], match)
    // A run like B12023 may contain a course suffix. Removing all the digits
    // would wrongly turn this into a match for the shorter course B.
    return left.length > 4 ? left + '|' : '|'
  }
  text = text.replace(dateHint, (match, digits) => add('yearHint', Number(digits), match))
  // Consume both endpoints before checking for a standalone academic year.
  text = text.replace(yearRange, (match, start, end) => {
    const first = Number(start), last = Number(end)
    if (first < 1000 || last !== first + 1) return invalid(match, start, end)
    return add('yearStart', first, match, { yearEnd: last })
  })
  text = text.replace(partialRange, invalid)
  text = text.replace(/(?<!\d)([1-9]\d{3})\s*学年度?|(?:学年起始年|起始学年|学年\s*[:=])\s*:?\s*([1-9]\d{3})(?!\d)/gu,
    (match, a, b) => add('yearStart', Number(a ?? b), match))
  return text.replace(/(?<![A-Z0-9])([1-9]\d{3})(?![A-Z0-9])/gu,
    (match, digits) => add('yearHint', Number(digits), match))
}

// Consume qualifiers before matching names. A consumed span is a boundary, so
// removing a year or a form never joins two unrelated fragments into an alias.
export function extractFields(raw, source, evidence, conflicts) {
  let text = normalize(raw)
  const add = (field, value, match, extra) => {
    evidence.push({ source, field, value, match, ...extra })
    return '|'
  }

  text = years(text, source, add, conflicts)
  text = text.replace(/第\s*([一二三123])\s*学期|([上下])\s*学期|学期\s*[:=]\s*([一二三123])(?!\d)/gu,
    (match, a, b, c) => {
      const term = a ?? b ?? c
      return add('term', termNumbers[term] ?? Number(term), match)
    })
  text = text.replace(/(?:期末|期中)\s*(?:考试\s*)?(补考|缓考)|期末|期中|补考|缓考|重修/gu,
    (match, specific) => add('examType', specific ?? match, match))

  // Keep the material label when the form follows it in parentheses.
  text = text.replace(/(试卷|试题|模拟卷|样卷)\s*[(【]\s*([A-D甲乙丙丁])\s*[)】]/gu,
    (match, label, form) => label + add('form', form, match))

  // Record every explicit form, including both sides of "A/B 卷".
  text = text.replace(/([A-D甲乙丙丁])\s*[/、和及与]\s*([A-D甲乙丙丁])\s*卷/gu,
    (match, left, right) => {
      add('form', left, match)
      return add('form', right, match)
    })
  text = text.replace(/(?:卷别|卷型)\s*:?\s*[(【]?\s*([A-D甲乙丙丁])\s*[)】]?(?:\s*卷)?|(?:\(\s*([A-D甲乙丙丁])\s*\)|([A-D甲乙丙丁]))\s*卷/gu,
    (match, a, b, c) => add('form', a ?? b ?? c, match))

  // Do not count the 试卷 inside 模拟试卷 or 空白试卷模板 as a second kind.
  text = text.replace(/(?:无|不含|未附|不附|不带|没有)\s*(?:参考|标准)?答案/gu, '|')
  text = text.replace(/(?:附带?|内?含|带)有?\s*(?:参考|标准)?答案/gu, match => {
    conflicts.push(conflict('materialType', 'includes_answers', [source], '附带答案，不能当作独立答案件'))
    return add('attachment', '答案', match)
  })
  for (const [kind, pattern] of kinds) {
    text = text.replace(pattern, match => add('materialType', kind, match))
  }
  return text
}
