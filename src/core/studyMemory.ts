export interface StudyMemory {
  recentIds: string[]
  doneIds: string[]
  mistakeIds: string[]
  sepia: boolean
}

export const STUDY_MEMORY_KEY = 'xikehui.study.memory.v1'

const PLACEHOLDER_ANSWER_RE = /^(?:暂无配套标准答案|见本卷配套参考答案|含参考答案或解答)/

export function hasRealAnswer(q: { answer?: string }): boolean {
  const ans = (q.answer ?? '').trim()
  return ans.length > 0 && !PLACEHOLDER_ANSWER_RE.test(ans)
}

export function emptyStudyMemory(): StudyMemory {
  return { recentIds: [], doneIds: [], mistakeIds: [], sepia: false }
}

export function parseStudyMemory(raw: string | null): StudyMemory {
  if (!raw) return emptyStudyMemory()
  try {
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return emptyStudyMemory()
    }
    const rec = parsed as Record<string, unknown>
    const clean = (arr: unknown, max: number) =>
      Array.isArray(arr)
        ? Array.from(new Set(arr.filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 100))).slice(0, max)
        : []
    return {
      recentIds: clean(rec.recentIds, 12),
      doneIds: clean(rec.doneIds, 1000),
      mistakeIds: clean(rec.mistakeIds, 1000),
      sepia: rec.sepia === true,
    }
  } catch {
    return emptyStudyMemory()
  }
}

export function readStudyMemory(): StudyMemory {
  try {
    return parseStudyMemory(localStorage.getItem(STUDY_MEMORY_KEY))
  } catch {
    return emptyStudyMemory()
  }
}

export function writeStudyMemory(mem: StudyMemory): void {
  try {
    localStorage.setItem(STUDY_MEMORY_KEY, JSON.stringify(mem))
  } catch {
    /* ignore storage quota/privacy failures */
  }
}

export function recordRecentMaterial(mem: StudyMemory, id: string, limit = 12): StudyMemory {
  if (!id) return mem
  const next = [id, ...mem.recentIds.filter((x) => x !== id)].slice(0, limit)
  return { ...mem, recentIds: next }
}

export function toggleDoneMaterial(mem: StudyMemory, id: string): StudyMemory {
  if (!id) return mem
  const exists = mem.doneIds.includes(id)
  const next = exists ? mem.doneIds.filter((x) => x !== id) : [id, ...mem.doneIds]
  return { ...mem, doneIds: next }
}

export function toggleMistake(mem: StudyMemory, id: string): StudyMemory {
  if (!id) return mem
  const exists = mem.mistakeIds.includes(id)
  const next = exists ? mem.mistakeIds.filter((x) => x !== id) : [id, ...mem.mistakeIds]
  return { ...mem, mistakeIds: next }
}

export function addMistake(mem: StudyMemory, id: string): StudyMemory {
  if (!id) return mem
  if (mem.mistakeIds.includes(id)) return mem
  return { ...mem, mistakeIds: [id, ...mem.mistakeIds].slice(0, 1000) }
}

export function removeMistake(mem: StudyMemory, id: string): StudyMemory {
  if (!id) return mem
  if (!mem.mistakeIds.includes(id)) return mem
  return { ...mem, mistakeIds: mem.mistakeIds.filter((x) => x !== id) }
}

export function clearMistakes(mem: StudyMemory): StudyMemory {
  if (mem.mistakeIds.length === 0) return mem
  return { ...mem, mistakeIds: [] }
}

export function setSepiaMode(mem: StudyMemory, enabled: boolean): StudyMemory {
  if (mem.sepia === enabled) return mem
  return { ...mem, sepia: enabled }
}
