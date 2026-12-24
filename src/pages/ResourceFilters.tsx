import { useMemo, useState } from 'react'
import { validResourceUrl } from '../core/model'
import type { ReactNode } from 'react'
import { ChevronDown, ChevronUp, RotateCcw, SlidersHorizontal, X } from 'lucide-react'

export interface CourseItem {
  id: string
  name: string
  group: string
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

export function matchesSearchTokens(
  query: string | undefined,
  fields: ReadonlyArray<string | undefined>,
): boolean {
  const cleaned = query?.trim().toLowerCase() ?? ''
  if (!cleaned) return true
  const tokens = cleaned.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return true
  const haystack = fields
    .filter((value): value is string => Boolean(value))
    .join(' ')
    .toLowerCase()
  return tokens.every((token) => haystack.includes(token))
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
}): ReactNode {
  const { total, unit, chips, onClearAll, clearLabel = '清除筛选' } = props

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
      {chips.length > 0 && (
        <button type="button" className="text-link res-clear-link" onClick={onClearAll}>
          <RotateCcw size={13} aria-hidden="true" />
          <span>{clearLabel}</span>
        </button>
      )}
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
  showYearFilter?: boolean
  selectedYear?: YearRange
  onSelectYear?: (year: YearRange) => void
  showAnswerToggle?: boolean
  answerFirst?: boolean
  onToggleAnswerFirst?: (checked: boolean) => void
  activeFilterCount: number
  onClearAll: () => void
  clearLabel?: string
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
    showYearFilter = false,
    selectedYear = '',
    onSelectYear,
    showAnswerToggle = false,
    answerFirst = false,
    onToggleAnswerFirst,
    activeFilterCount,
    onClearAll,
    clearLabel = '清除筛选',
  } = props

  const [mobileOpen, setMobileOpen] = useState(false)

  const groups = useMemo(() => extractCourseGroups(courses), [courses])

  const visibleCourses = useMemo(() => {
    if (!selectedGroup) return courses
    return courses.filter((course) => course.group.trim() === selectedGroup)
  }, [courses, selectedGroup])

  const groupedVisibleCourses = useMemo(() => {
    if (showGroupFilter || selectedGroup || groups.length <= 1) return null
    const map = new Map<string, CourseItem[]>()
    for (const course of visibleCourses) {
      const key = course.group.trim() || '其他课程'
      const list = map.get(key)
      if (list) {
        list.push(course)
      } else {
        map.set(key, [course])
      }
    }
    return Array.from(map.entries())
  }, [showGroupFilter, selectedGroup, groups.length, visibleCourses])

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

      <aside
        id={panelId}
        className={`sidebar res-sidebar${mobileOpen ? ' is-open' : ''}`}
        aria-label="筛选条件"
      >
        {showGroupFilter && groups.length > 0 && onSelectGroup && (
          <section className="res-filter-section" aria-label="课程分组">
            <h2 className="res-filter-heading">课程分组</h2>
            <div className="res-filter-list">
              <button
                type="button"
                className={`res-filter-item${!selectedGroup ? ' active' : ''}`}
                aria-pressed={!selectedGroup}
                onClick={() => onSelectGroup('')}
              >
                <span className="res-filter-item-name">全部分组</span>
                <span className="res-filter-item-count">{totalInAllGroups}</span>
              </button>
              {groups.map((groupName) => {
                const isActive = selectedGroup === groupName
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
                    <span className="res-filter-item-count">{groupCounts?.get(groupName) ?? 0}</span>
                  </button>
                )
              })}
            </div>
          </section>
        )}

        <section className="res-filter-section" aria-label="课程">
          <h2 className="res-filter-heading">课程</h2>
          {courses.length === 0 ? (
            <p className="res-filter-empty">暂未录入课程</p>
          ) : visibleCourses.length === 0 ? (
            <p className="res-filter-empty">该分组下暂未录入课程</p>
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

              {groupedVisibleCourses
                ? groupedVisibleCourses.map(([groupName, items]) => (
                    <div key={groupName}>
                      <div className="res-filter-group-label">{groupName}</div>
                      {items.map((course) => {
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
                    </div>
                  ))
                : visibleCourses.map((course) => {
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
            </div>
          )}
        </section>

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
      </aside>
    </div>
  )
}
