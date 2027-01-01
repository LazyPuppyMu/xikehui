import { useMemo, useState } from 'react'
import { validResourceUrl } from '../core/model'
import type { ReactNode } from 'react'
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal, X } from 'lucide-react'
import { groupSortRank } from '../core/taxonomy'

export interface CourseItem {
  id: string
  name: string
  group: string
}

export interface CountOption {
  label: string
  count: number
}

export type YearRange = '' | 'this-year' | '3y' | '5y'

export const YEAR_OPTIONS: ReadonlyArray<{ value: YearRange; label: string }> = [
  { value: '', label: '不限' },
  { value: 'this-year', label: '今年' },
  { value: '3y', label: '近三年' },
  { value: '5y', label: '近五年' },
]

export function normalizeYearRange(raw: string | undefined): YearRange {
  if (raw === 'this-year' || raw === '3y' || raw === '5y') return raw
  return ''
}

export function getYearRangeLabel(range: YearRange): string {
  const found = YEAR_OPTIONS.find((item) => item.value === range)
  return found ? found.label : '不限'
}

export function matchesYearRange(year: number, range: YearRange, currentYear: number): boolean {
  if (!range) return true
  if (!Number.isFinite(year) || year <= 0 || year > currentYear) return false
  if (range === 'this-year') return year === currentYear
  if (range === '3y') return year >= currentYear - 2
  return year >= currentYear - 4
}

export function getSafeExternalUrl(raw: string | undefined): string | null {
  return validResourceUrl(raw) ? raw : null
}

export function getUrlHostLabel(safeUrl: string): string | null {
  if (safeUrl.startsWith('./files/campus/study/')) return '校内资料 · 参考'
  if (safeUrl.startsWith('./files/campus/')) return '西南科大 · 原卷'
  if (safeUrl.startsWith('./files/study/')) return '学习资料 · PDF'
  if (safeUrl.startsWith('./files/papers/')) return '西南科大 · 原卷'
  if (safeUrl.startsWith('./files/')) return '站内文件'
  try {
    const parsed = new URL(safeUrl)
    return parsed.hostname.replace(/^www\./i, '') || null
  } catch {
    return null
  }
}

export function formatSafeDate(raw: string | undefined): string {
  if (!raw) return ''
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 40) return ''

  const ymd = /^(\d{4})[-/.](\d{1,2})(?:[-/.](\d{1,2}))?(?:[T\s].*)?$/.exec(trimmed)
  if (ymd) {
    const year = Number(ymd[1])
    const month = Number(ymd[2])
    const day = ymd[3] ? Number(ymd[3]) : null
    if (year < 1970 || year > 2100 || month < 1 || month > 12) return ''
    const mm = String(month).padStart(2, '0')
    if (day === null) return `${year}-${mm}`
    if (day < 1 || day > 31) return ''
    const check = new Date(Date.UTC(year, month - 1, day))
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return ''
    }
    const dd = String(day).padStart(2, '0')
    return `${year}-${mm}-${dd}`
  }

  const parsed = new Date(trimmed)
  if (Number.isNaN(parsed.getTime())) return ''
  const year = parsed.getFullYear()
  if (year < 1970 || year > 2100) return ''
  const mm = String(parsed.getMonth() + 1).padStart(2, '0')
  const dd = String(parsed.getDate()).padStart(2, '0')
  return `${year}-${mm}-${dd}`
}

export function extractCourseGroups(courses: ReadonlyArray<CourseItem>): string[] {
  const seen = new Set<string>()
  const groups: string[] = []
  for (const course of courses) {
    const name = course.group.trim()
    if (name && !seen.has(name)) {
      seen.add(name)
      groups.push(name)
    }
  }
  groups.sort((a, b) => groupSortRank(a) - groupSortRank(b) || a.localeCompare(b, 'zh-CN'))
  return groups
}

export interface FilterChip {
  key: string
  label: string
  onRemove: () => void
}

export function ActiveFilterBar(props: {
  total: number
  unit: string
  chips: ReadonlyArray<FilterChip>
  onClearAll: () => void
  clearLabel?: string
  extraAction?: ReactNode
}): ReactNode {
  const { total, unit, chips, onClearAll, clearLabel = '清除筛选', extraAction } = props

  return (
    <div className="res-status-bar" aria-live="polite">
      <div className="res-status-left">
        <span className="res-result-count">
          共 <strong>{total}</strong> {unit}
        </span>
        {chips.map((chip) => (
          <span key={chip.key} className="res-chip">
            <span className="res-chip-text" title={chip.label}>
              {chip.label}
            </span>
            <button
              type="button"
              className="res-chip-remove"
              onClick={chip.onRemove}
              aria-label={`移除条件 ${chip.label}`}
            >
              <X size={12} aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>
      <div className="res-status-right">
        {extraAction}
        {chips.length > 0 && (
          <button type="button" className="text-link res-clear-link" onClick={onClearAll}>
            <RotateCcw size={13} aria-hidden="true" />
            <span>{clearLabel}</span>
          </button>
        )}
      </div>
    </div>
  )
}

export interface ResourceFiltersProps {
  panelId: string
  courses: ReadonlyArray<CourseItem>
  selectedGroup: string
  selectedCourse: string
  groupCounts?: ReadonlyMap<string, number>
  courseCounts: ReadonlyMap<string, number>
  totalInAllGroups?: number
  totalInAllCourses: number
  showGroupFilter?: boolean
  onSelectGroup?: (group: string) => void
  onSelectCourse: (courseId: string) => void
  subCategories?: ReadonlyArray<CountOption>
  selectedSubCategory?: string
  onSelectSubCategory?: (sub: string) => void
  topics?: ReadonlyArray<CountOption>
  selectedTopic?: string
  onSelectTopic?: (topic: string) => void
  showYearFilter?: boolean
  selectedYear?: YearRange
  onSelectYear?: (year: YearRange) => void
  showAnswerToggle?: boolean
  answerFirst?: boolean
  onToggleAnswerFirst?: (checked: boolean) => void
  activeFilterCount: number
  onClearAll: () => void
  clearLabel?: string
  hasQuery?: boolean
  resultCount?: number
}

export function ResourceFilters(props: ResourceFiltersProps): ReactNode {
  const {
    panelId,
    courses,
    selectedGroup,
    selectedCourse,
    groupCounts,
    courseCounts,
    totalInAllGroups = 0,
    totalInAllCourses,
    showGroupFilter = false,
    onSelectGroup,
    onSelectCourse,
    subCategories,
    selectedSubCategory = '',
    onSelectSubCategory,
    topics,
    selectedTopic = '',
    onSelectTopic,
    showYearFilter = false,
    selectedYear = '',
    onSelectYear,
    showAnswerToggle = false,
    answerFirst = false,
    onToggleAnswerFirst,
    activeFilterCount,
    onClearAll,
    clearLabel = '清除筛选',
    hasQuery = false,
    resultCount,
  } = props

  const [mobileOpen, setMobileOpen] = useState(false)
  const [courseQuery, setCourseQuery] = useState('')
  const [showAllCourses, setShowAllCourses] = useState(false)
  const [topicQuery, setTopicQuery] = useState('')
  const [showAllTopics, setShowAllTopics] = useState(false)

  const groups = useMemo(() => extractCourseGroups(courses), [courses])

  const visibleCourses = useMemo(() => {
    const base = !selectedGroup
      ? courses
      : courses.filter((course) => course.group.trim() === selectedGroup)
    const filteredByQuery = hasQuery
      ? base.filter((c) => c.id === selectedCourse || (courseCounts.get(c.id) ?? 0) > 0)
      : base
    const sorted = [...filteredByQuery].sort((a, b) => {
      if (a.id === selectedCourse) return -1
      if (b.id === selectedCourse) return 1
      const dc = (courseCounts.get(b.id) ?? 0) - (courseCounts.get(a.id) ?? 0)
      return dc !== 0 ? dc : a.name.localeCompare(b.name, 'zh-CN')
    })
    const q = courseQuery.trim().normalize('NFKC').toLowerCase()
    if (!q) return sorted
    return sorted.filter((c) => c.name.normalize('NFKC').toLowerCase().includes(q))
  }, [courses, selectedGroup, selectedCourse, courseCounts, courseQuery, hasQuery])

  const courseLimit = 14
  const displayedCourses =
    showAllCourses || courseQuery.trim() ? visibleCourses : visibleCourses.slice(0, courseLimit)
  const hiddenCourseCount = Math.max(0, visibleCourses.length - displayedCourses.length)

  const visibleTopics = useMemo(() => {
    if (!topics) return []
    const q = topicQuery.trim().normalize('NFKC').toLowerCase()
    if (!q) return topics
    return topics.filter((t) => t.label.normalize('NFKC').toLowerCase().includes(q))
  }, [topics, topicQuery])

  const topicLimit = 12
  const displayedTopics =
    showAllTopics || topicQuery.trim() ? visibleTopics : visibleTopics.slice(0, topicLimit)
  const hiddenTopicCount = Math.max(0, visibleTopics.length - displayedTopics.length)

  return (
    <div className="res-sidebar-wrap">
      <div className="res-mobile-bar">
        <button
          type="button"
          className="btn res-mobile-toggle"
          aria-expanded={mobileOpen}
          aria-controls={panelId}
          onClick={() => setMobileOpen((open) => !open)}
        >
          <SlidersHorizontal size={15} aria-hidden="true" />
          <span>{mobileOpen ? '收起筛选' : '筛选'}</span>
          {activeFilterCount > 0 && <span className="res-badge">{activeFilterCount}</span>}
          {mobileOpen ? (
            <ChevronUp size={15} aria-hidden="true" />
          ) : (
            <ChevronDown size={15} aria-hidden="true" />
          )}
        </button>
        {activeFilterCount > 0 && (
          <button type="button" className="text-link res-clear-link" onClick={onClearAll}>
            <RotateCcw size={13} aria-hidden="true" />
            <span>{clearLabel}</span>
          </button>
        )}
      </div>

      {mobileOpen && (
        <div
          className="res-drawer-backdrop"
          aria-hidden="true"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside
        id={panelId}
        className={`sidebar res-sidebar${mobileOpen ? ' is-open' : ''}`}
        aria-label="筛选条件"
      >
        <div className="res-drawer-scroll">
        {showGroupFilter && groups.length > 0 && onSelectGroup && (
          <section className="res-filter-section" aria-label="学科大类">
            <h2 className="res-filter-heading">学科大类</h2>
            <div className="res-filter-list">
              <button
                type="button"
                className={`res-filter-item${!selectedGroup ? ' active' : ''}`}
                aria-pressed={!selectedGroup}
                onClick={() => onSelectGroup('')}
              >
                <span className="res-filter-item-name">全部大类</span>
                <span className="res-filter-item-count">{totalInAllGroups}</span>
              </button>
              {groups.map((groupName) => {
                const isActive = selectedGroup === groupName
                const cnt = groupCounts?.get(groupName) ?? 0
                if (cnt === 0 && !isActive) return null
                return (
                  <button
                    key={groupName}
                    type="button"
                    className={`res-filter-item${isActive ? ' active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => onSelectGroup(groupName)}
                  >
                    <span className="res-filter-item-name" title={groupName}>
                      {groupName}
                    </span>
                    <span className="res-filter-item-count">{cnt}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {subCategories && subCategories.length > 0 && onSelectSubCategory && (
          <section className="res-filter-section" aria-label="资料细类">
            <h2 className="res-filter-heading">资料细类</h2>
            <div className="res-topic-list">
              <button
                type="button"
                className={`res-topic-pill${!selectedSubCategory ? ' active' : ''}`}
                aria-pressed={!selectedSubCategory}
                onClick={() => onSelectSubCategory('')}
              >
                全部
              </button>
              {subCategories.map((sub) => {
                const isActive = selectedSubCategory === sub.label
                return (
                  <button
                    key={sub.label}
                    type="button"
                    className={`res-topic-pill${isActive ? ' active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => onSelectSubCategory(isActive ? '' : sub.label)}
                  >
                    <span>{sub.label}</span>
                    <span className="res-topic-count">{sub.count}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        <section className="res-filter-section" aria-label="课程">
          <h2 className="res-filter-heading">课程</h2>
          {courses.length > 12 && (
            <input
              type="search"
              className="res-mini-input"
              value={courseQuery}
              onChange={(e) => setCourseQuery(e.target.value)}
              placeholder="快速筛课程名..."
              aria-label="快速筛选课程"
            />
          )}
          {courses.length === 0 ? (
            <p className="res-filter-empty">暂未录入课程</p>
          ) : visibleCourses.length === 0 ? (
            <p className="res-filter-empty">没有匹配的课程</p>
          ) : (
            <div className="res-filter-list">
              <button
                type="button"
                className={`res-filter-item${!selectedCourse ? ' active' : ''}`}
                aria-pressed={!selectedCourse}
                onClick={() => onSelectCourse('')}
              >
                <span className="res-filter-item-name">全部课程</span>
                <span className="res-filter-item-count">{totalInAllCourses}</span>
              </button>

              {displayedCourses.map((course) => {
                const isActive = selectedCourse === course.id
                return (
                  <button
                    key={course.id}
                    type="button"
                    className={`res-filter-item${isActive ? ' active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => onSelectCourse(course.id)}
                  >
                    <span className="res-filter-item-name" title={course.name}>
                      {course.name}
                    </span>
                    <span className="res-filter-item-count">
                      {courseCounts.get(course.id) ?? 0}
                    </span>
                  </button>
                )
              })}

              {(hiddenCourseCount > 0 || (showAllCourses && visibleCourses.length > courseLimit)) && !courseQuery.trim() && (
                <button
                  type="button"
                  className="text-link res-expand-btn"
                  onClick={() => setShowAllCourses((prev) => !prev)}
                >
                  {showAllCourses ? '收起课程列表' : `展开其余 ${hiddenCourseCount} 门课程`}
                </button>
              )}
            </div>
          )}
        </section>

        {topics && topics.length > 0 && onSelectTopic && (
          <section className="res-filter-section" aria-label="知识点与主题">
            <h2 className="res-filter-heading">知识点 / 主题</h2>
            {topics.length > 10 && (
              <input
                type="search"
                className="res-mini-input"
                value={topicQuery}
                onChange={(e) => setTopicQuery(e.target.value)}
                placeholder="筛知识点..."
                aria-label="筛选知识点"
              />
            )}
            <div className="res-topic-list">
              <button
                type="button"
                className={`res-topic-pill${!selectedTopic ? ' active' : ''}`}
                aria-pressed={!selectedTopic}
                onClick={() => onSelectTopic('')}
              >
                全部
              </button>
              {displayedTopics.map((topic) => {
                const isActive = selectedTopic === topic.label
                return (
                  <button
                    key={topic.label}
                    type="button"
                    className={`res-topic-pill${isActive ? ' active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => onSelectTopic(isActive ? '' : topic.label)}
                  >
                    <span>{topic.label}</span>
                    <span className="res-topic-count">{topic.count}</span>
                  </button>
                )
              })}
            </div>
            {(hiddenTopicCount > 0 || (showAllTopics && visibleTopics.length > topicLimit)) && !topicQuery.trim() && (
              <button
                type="button"
                className="text-link res-expand-btn"
                onClick={() => setShowAllTopics((prev) => !prev)}
              >
                {showAllTopics ? '收起知识点' : `展开其余 ${hiddenTopicCount} 个知识点`}
              </button>
            )}
          </section>
        )}

        {showYearFilter && onSelectYear && (
          <section className="res-filter-section" aria-label="按年份">
            <h2 className="res-filter-heading">按年份</h2>
            <div className="res-year-grid" role="group" aria-label="按年份筛选">
              {YEAR_OPTIONS.map((option) => {
                const isActive = selectedYear === option.value
                return (
                  <button
                    key={option.value || 'all'}
                    type="button"
                    className={`res-year-btn${isActive ? ' active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => onSelectYear(option.value)}
                  >
                    {option.label}
                  </button>
                )
              })}
            </div>
          </section>
        )}

        {showAnswerToggle && onToggleAnswerFirst && (
          <section className="res-filter-section" aria-label="答案排序">
            <label className="res-checkbox-label">
              <input
                type="checkbox"
                className="res-checkbox"
                checked={answerFirst}
                onChange={(event) => onToggleAnswerFirst(event.target.checked)}
              />
              <span>有答案的靠前</span>
            </label>
          </section>
        )}

        {activeFilterCount > 0 && (
          <section className="res-filter-section">
            <button
              type="button"
              className="btn res-sidebar-clear"
              onClick={onClearAll}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>{clearLabel}</span>
            </button>
          </section>
        )}
        </div>
        <div className="res-drawer-foot">
          <button type="button" className="btn" onClick={onClearAll}>
            重置筛选
          </button>
          <button type="button" className="btn primary" onClick={() => setMobileOpen(false)}>
            查看 {typeof resultCount === 'number' ? resultCount : totalInAllCourses} 份资料
          </button>
        </div>
      </aside>
    </div>
  )
}
