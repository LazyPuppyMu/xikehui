const aliases = [
  ['高等数学', '高数'],
  ['线性代数', '线代'],
  ['概率论与数理统计', '概率统计', '概统'],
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

export function matchesSearchTokens(query: string, fields: ReadonlyArray<string | undefined>): boolean {
  const cleaned = query.trim().normalize('NFKC').toLowerCase()
  if (!cleaned) return true
  const haystack = fields.join(' ').normalize('NFKC').toLowerCase()
  return cleaned.split(/\s+/).every(token => haystack.includes(token))
}
