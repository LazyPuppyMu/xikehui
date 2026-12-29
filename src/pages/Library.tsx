import { useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowUpRight,
  BookMarked,
  BookOpen,
  Calendar,
  Check,
  ClipboardList,
  CloudUpload,
  Download,
  FileText,
  Folder,
  Layers,
  Lock,
  RotateCcw,
} from 'lucide-react'
import { Empty, Page, SearchBox, href, useSite } from '../core/Site'
import { courseTerms, matchesSearchTokens } from '../core/search'
import {
  ActiveFilterBar,
  ResourceFilters,
  formatSafeDate,
  getSafeExternalUrl,
  getUrlHostLabel,
  getYearRangeLabel,
  matchesYearRange,
  normalizeYearRange,
} from './ResourceFilters'
import type { FilterChip, YearRange } from './ResourceFilters'
import './resources.css'

type SpecificCategory = '教材' | '真题' | '练习题' | '复习资料' | '其他资料'
type CategoryValue = '' | SpecificCategory
type SortValue = '' | 'latest' | 'downloads'

interface CategoryTab {
  value: CategoryValue
  label: string
  icon: typeof Layers
}

const CATEGORY_TABS: ReadonlyArray<CategoryTab> = [
  { value: '', label: '全部资料', icon: Layers },
  { value: '教材', label: '教材', icon: BookOpen },
  { value: '真题', label: '真题', icon: FileText },
  { value: '练习题', label: '练习题', icon: ClipboardList },
  { value: '复习资料', label: '复习资料', icon: BookMarked },
  { value: '其他资料', label: '其他资料', icon: Folder },
]

const SORT_OPTIONS: ReadonlyArray<{ value: SortValue; label: string }> = [
  { value: '', label: '默认' },
  { value: 'latest', label: '最新' },
  { value: 'downloads', label: '下载最多' },
]

function normalizeMaterialCategory(raw: string): SpecificCategory {
  const trimmed = raw.trim()
  if (
    trimmed === '教材' ||
    trimmed === '真题' ||
    trimmed === '练习题' ||
    trimmed === '复习资料'
  ) {
    return trimmed
  }
  return '其他资料'
}

function parseCategoryParam(raw: string | undefined): CategoryValue {
  if (
    raw === '教材' ||
    raw === '真题' ||
    raw === '练习题' ||
    raw === '复习资料' ||
    raw === '其他资料'
  ) {
    return raw
  }
  return ''
}

function parseSortParam(raw: string | undefined): SortValue {
  if (raw === 'latest' || raw === 'downloads') return raw
  return ''
}

function parseDateTimestamp(raw: string): number {
  const formatted = formatSafeDate(raw)
  if (!formatted) return 0
  const normalized = formatted.length === 7 ? `${formatted}-01` : formatted
  const time = Date.parse(`${normalized}T00:00:00Z`)
  return Number.isNaN(time) ? 0 : time
}

export default function Library(): ReactNode {
  const { params, update, catalog, user, campusFileHref } = useSite()
  const isOnlineHttp = typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.protocol === 'http:')
  const currentYear = new Date().getFullYear()

  const query = params.q?.trim() ?? ''
  const selectedCategory = parseCategoryParam(params.category)
  const selectedSort = parseSortParam(params.sort)
  const selectedGroup = params.group?.trim() ?? ''
  const selectedCourse = params.course?.trim() ?? ''
  const selectedYear = normalizeYearRange(params.year)
  const answerFirst = params.answer === '1'

  const courseMap = useMemo(() => {
    return new Map(catalog.courses.map((course) => [course.id, course]))
  }, [catalog.courses])

  const paperIndex = useMemo(() => {
    const index = new Map<string, { count: number; terms: string[] }>()
    for (const q of catalog.questions) {
      const entry = index.get(q.materialId) ?? { count: 0, terms: [] }
      entry.count++
      entry.terms.push(...q.topics, q.stem)
      index.set(q.materialId, entry)
    }
    return index
  }, [catalog.questions])

  const searchFiltered = useMemo(() => {
    if (!query) return catalog.materials
    const terms = import.meta.env.MODE === 'classic'
        ? query.normalize('NFKC').replace(/历年|真题|试卷|原卷/g, ' ').replace(/([\u4e00-\u9fa5])\s+([ABC](?:\d+)?)(?![a-z\d]|\s*卷)/gi,'$1$2').replace(/(期末|半期|期中|[AB]卷|\d{4})/gi,' $1 ')
        : query
    return catalog.materials.filter((material) => {
      const course = courseMap.get(material.courseId)
      if (import.meta.env.MODE === 'classic' && /真题|原卷|试卷/.test(query) && material.category !== '真题') return false
      return matchesSearchTokens(terms, [
        material.title,
        material.category,
        Number.isFinite(material.year) && material.year > 0 ? String(material.year) : undefined,
        courseTerms(course?.name),
        course?.group,
        material.hasAnswer ? '含答案 参考答案' : undefined,
        material.url.startsWith('./files/campus/') ? '西南科技大学 西南科大 西科大 SWUST 校内' : undefined,
        getUrlHostLabel(material.url) ?? undefined,
        paperIndex.get(material.id)?.terms.join(' '),
      ])
    })
  }, [catalog.materials, courseMap, paperIndex, query])

  const categoryCounts = useMemo(() => {
    const counts = new Map<CategoryValue, number>([
      ['', 0],
      ['教材', 0],
      ['真题', 0],
      ['练习题', 0],
      ['复习资料', 0],
      ['其他资料', 0],
    ])
    for (const material of searchFiltered) {
      const course = courseMap.get(material.courseId)
      if (selectedGroup && course?.group.trim() !== selectedGroup) continue
      if (selectedCourse && material.courseId !== selectedCourse) continue
      if (!matchesYearRange(material.year, selectedYear, currentYear)) continue

      const cat = normalizeMaterialCategory(material.category)
      counts.set('', (counts.get('') ?? 0) + 1)
      counts.set(cat, (counts.get(cat) ?? 0) + 1)
    }
    return counts
  }, [searchFiltered, courseMap, selectedGroup, selectedCourse, selectedYear, currentYear])

  const { groupCounts, totalInAllGroups, courseCounts, totalInAllCourses } = useMemo(() => {
    const gCounts = new Map<string, number>()
    const cCounts = new Map<string, number>()
    let allGroupsTotal = 0
    let allCoursesTotal = 0

    for (const material of searchFiltered) {
      if (selectedCategory && normalizeMaterialCategory(material.category) !== selectedCategory) {
        continue
      }
      if (!matchesYearRange(material.year, selectedYear, currentYear)) continue

      const course = courseMap.get(material.courseId)
      const groupName = course?.group.trim() ?? ''

      allGroupsTotal += 1
      if (groupName) {
        gCounts.set(groupName, (gCounts.get(groupName) ?? 0) + 1)
      }

      if (selectedGroup && groupName !== selectedGroup) continue
      allCoursesTotal += 1
      if (material.courseId) {
        cCounts.set(material.courseId, (cCounts.get(material.courseId) ?? 0) + 1)
      }
    }

    return {
      groupCounts: gCounts,
      totalInAllGroups: allGroupsTotal,
      courseCounts: cCounts,
      totalInAllCourses: allCoursesTotal,
    }
  }, [searchFiltered, selectedCategory, selectedYear, currentYear, courseMap, selectedGroup])

  const filteredMaterials = useMemo(() => {
    const list = searchFiltered
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => {
        if (selectedCategory && normalizeMaterialCategory(item.category) !== selectedCategory) {
          return false
        }
        const course = courseMap.get(item.courseId)
        if (selectedGroup && course?.group.trim() !== selectedGroup) return false
        if (selectedCourse && item.courseId !== selectedCourse) return false
        if (!matchesYearRange(item.year, selectedYear, currentYear)) return false
        return true
      })

    list.sort((a, b) => {
      if (answerFirst && a.item.hasAnswer !== b.item.hasAnswer) {
        return a.item.hasAnswer ? -1 : 1
      }
      if (selectedSort === 'latest') {
        const timeDiff = parseDateTimestamp(b.item.date) - parseDateTimestamp(a.item.date)
        if (timeDiff !== 0) return timeDiff
        const yearDiff = (b.item.year || 0) - (a.item.year || 0)
        if (yearDiff !== 0) return yearDiff
      } else if (selectedSort === 'downloads') {
        const dlDiff = (b.item.downloads || 0) - (a.item.downloads || 0)
        if (dlDiff !== 0) return dlDiff
        const timeDiff = parseDateTimestamp(b.item.date) - parseDateTimestamp(a.item.date)
        if (timeDiff !== 0) return timeDiff
      }
      return a.index - b.index
    })

    return list.map(({ item }) => item)
  }, [
    searchFiltered,
    selectedCategory,
    courseMap,
    selectedGroup,
    selectedCourse,
    selectedYear,
    currentYear,
    answerFirst,
    selectedSort,
  ])

  const handleSelectGroup = (group: string) => {
    const currentCourseObj = selectedCourse ? courseMap.get(selectedCourse) : undefined
    const shouldDropCourse =
      Boolean(group) && Boolean(selectedCourse) && currentCourseObj?.group.trim() !== group
    update({
      group: group || undefined,
      course: shouldDropCourse ? undefined : selectedCourse || undefined,
    })
  }

  const handleSelectCourse = (courseId: string) => {
    if (!courseId) {
      update({ course: undefined })
      return
    }
    const targetCourse = courseMap.get(courseId)
    const nextGroup =
      selectedGroup && targetCourse && targetCourse.group.trim() !== selectedGroup
        ? targetCourse.group.trim() || undefined
        : selectedGroup || undefined
    update({
      course: courseId,
      group: nextGroup,
    })
  }

  const handleSelectYear = (year: YearRange) => {
    update({ year: year || undefined })
  }

  const handleToggleAnswerFirst = (checked: boolean) => {
    update({ answer: checked ? '1' : undefined })
  }

  const clearAllFilters = () => {
    update({
      q: undefined,
      category: undefined,
      group: undefined,
      course: undefined,
      year: undefined,
      answer: undefined,
      sort: undefined,
    })
  }

  const chips: FilterChip[] = []
  if (query) {
    chips.push({
      key: 'q',
      label: `关键词 ${query}`,
      onRemove: () => update({ q: undefined }),
    })
  }
  if (selectedCategory) {
    chips.push({
      key: 'category',
      label: selectedCategory,
      onRemove: () => update({ category: undefined }),
    })
  }
  if (selectedGroup) {
    chips.push({
      key: 'group',
      label: selectedGroup,
      onRemove: () => handleSelectGroup(''),
    })
  }
  if (selectedCourse) {
    const courseName = courseMap.get(selectedCourse)?.name ?? selectedCourse
    chips.push({
      key: 'course',
      label: courseName,
      onRemove: () => update({ course: undefined }),
    })
  }
  if (selectedYear) {
    chips.push({
      key: 'year',
      label: getYearRangeLabel(selectedYear),
      onRemove: () => update({ year: undefined }),
    })
  }
  if (answerFirst) {
    chips.push({
      key: 'answer',
      label: '有答案的靠前',
      onRemove: () => update({ answer: undefined }),
    })
  }

  const sidebarFilterCount =
    (selectedGroup ? 1 : 0) +
    (selectedCourse ? 1 : 0) +
    (selectedYear ? 1 : 0) +
    (answerFirst ? 1 : 0)

  const hasAnyCriteria = chips.length > 0 || Boolean(selectedSort)
  const isCatalogEmpty = catalog.materials.length === 0
  const showDownloads = selectedSort === 'downloads' || catalog.materials.some(m => m.downloads > 0)

  return (
    <Page
      title="全部资料"
      sub={
        <div className="res-sub">
          <a className="btn res-contribute-btn" href={href('/vault', { tab: 'contribute' })}>
            <CloudUpload size={15} aria-hidden="true" />
            <span>贡献资料</span>
          </a>
          <span className="res-sub-note">
            {isCatalogEmpty ? '在线上传暂未开放，可先查看投稿说明'
              : `${new Set(catalog.materials.map(m => m.courseId)).size} 门课程 · 试卷按学年起始年份筛选`}
          </span>
        </div>
      }
      right={<SearchBox placeholder="搜课程、考点或年份，如高数 A1" label="搜索" />}
    >
      <div className="res-topbar">
        <div className="res-tabs-scroll">
          <div className="tabs res-tabs" role="tablist" aria-label="资料分类">
            {CATEGORY_TABS.map((tab) => {
              const Icon = tab.icon
              const isActive = selectedCategory === tab.value
              return (
                <button
                  key={tab.value || 'all'}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`res-tab-btn${isActive ? ' active' : ''}`}
                  onClick={() => update({ category: tab.value || undefined })}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{tab.label}</span>
                  <span className="res-tab-count">{categoryCounts.get(tab.value) ?? 0}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="res-topbar-right">
          <div className="segmented" role="group" aria-label="资料排序">
            {SORT_OPTIONS.map((option) => {
              if (!showDownloads && option.value === 'downloads') return null
              const isActive = selectedSort === option.value
              return (
                <button
                  key={option.value || 'default'}
                  type="button"
                  className={`res-sort-btn${isActive ? ' active' : ''}`}
                  aria-pressed={isActive}
                  onClick={() => update({ sort: option.value || undefined })}
                >
                  {option.label}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className="res-layout">
        <ResourceFilters
          panelId="library-filter-panel"
          courses={catalog.courses}
          selectedGroup={selectedGroup}
          selectedCourse={selectedCourse}
          groupCounts={groupCounts}
          courseCounts={courseCounts}
          totalInAllGroups={totalInAllGroups}
          totalInAllCourses={totalInAllCourses}
          showGroupFilter={true}
          onSelectGroup={handleSelectGroup}
          onSelectCourse={handleSelectCourse}
          showYearFilter={true}
          selectedYear={selectedYear}
          onSelectYear={handleSelectYear}
          showAnswerToggle={true}
          answerFirst={answerFirst}
          onToggleAnswerFirst={handleToggleAnswerFirst}
          activeFilterCount={sidebarFilterCount}
          onClearAll={clearAllFilters}
          clearLabel="清除筛选"
        />

        <div className="res-main">
          {(!isCatalogEmpty || chips.length > 0) && (
            <ActiveFilterBar
              total={filteredMaterials.length}
              unit="份资料"
              chips={chips}
              onClearAll={clearAllFilters}
            />
          )}

          {isCatalogEmpty ? (
            <div className="res-empty-wrap">
              <Empty
                title="暂未收录学习资料"
                detail="当前还没有收录学习资料，在线上传暂未开放，可先查看投稿说明"
              >
                <div className="res-empty-actions">
                  <a
                    className="btn primary res-empty-btn"
                    href={href('/vault', { tab: 'contribute' })}
                  >
                    <CloudUpload size={15} aria-hidden="true" />
                    <span>贡献资料</span>
                  </a>
                  {hasAnyCriteria && (
                    <button
                      type="button"
                      className="btn res-empty-btn"
                      onClick={clearAllFilters}
                    >
                      <RotateCcw size={15} aria-hidden="true" />
                      <span>清除筛选</span>
                    </button>
                  )}
                </div>
              </Empty>
            </div>
          ) : filteredMaterials.length === 0 ? (
            <div className="res-empty-wrap">
              <Empty
                title="没有找到符合条件的资料"
                detail="可以放宽课程、年份或关键词条件，也可查看投稿说明"
              >
                <div className="res-empty-actions">
                  <button
                    type="button"
                    className="btn primary res-empty-btn"
                    onClick={clearAllFilters}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    <span>清除筛选</span>
                  </button>
                  <a
                    className="btn res-empty-btn"
                    href={href('/vault', { tab: 'contribute' })}
                  >
                    <CloudUpload size={15} aria-hidden="true" />
                    <span>贡献资料</span>
                  </a>
                </div>
              </Empty>
            </div>
          ) : (
            <div className="res-grid">
              {filteredMaterials.map((material) => {
                const course = courseMap.get(material.courseId)
                const categoryLabel = normalizeMaterialCategory(material.category)
                const safeUrl = getSafeExternalUrl(material.url)
                const hostLabel = safeUrl ? getUrlHostLabel(safeUrl) : null
                const questionCount = paperIndex.get(material.id)?.count ?? 0
                const formattedDate = formatSafeDate(material.date)
                const hasValidYear =
                  Number.isFinite(material.year) && material.year > 1900 && material.year < 2200
                const hasValidPages = Number.isFinite(material.pages) && material.pages > 0
                const hasValidDownloads =
                  Number.isFinite(material.downloads) && material.downloads > 0

                return (
                  <article key={material.id} className="res-card">
                    <div className="res-doc-cover" aria-hidden="true">
                      <div className="res-cover-top">
                        <span className="res-cover-tag">{categoryLabel}</span>
                        {material.hasAnswer && (
                          <span className="res-answer-tag">
                            <Check size={12} />
                            <span>含答案</span>
                          </span>
                        )}
                      </div>
                      <div className="res-paper">
                        <span className="res-paper-rule accent" />
                        <span className="res-paper-rule" />
                        <span className="res-paper-rule mid" />
                        <span className="res-paper-rule short" />
                      </div>
                      {hasValidYear && <span className="res-cover-year">{material.year}</span>}
                    </div>

                    <div className="res-card-body">
                      <h3 className="res-card-title" title={material.title}>
                        {material.title}
                      </h3>

                      {course && (
                        <div className="res-card-course">
                          <BookOpen size={14} aria-hidden="true" />
                          <span className="res-card-course-name" title={course.name}>
                            {course.name}
                          </span>
                          {questionCount > 0 && (
                            <a className="res-paper-drill" href={href('/practice', {material: material.id})}
                              aria-label={`${material.title}，练 ${questionCount} 题`}>
                              <ClipboardList size={14} aria-hidden="true" />
                              练 {questionCount} 题
                            </a>
                          )}
                        </div>
                      )}

                      <div className="res-card-meta">
                        {hasValidYear && (
                          <span className="res-meta-item">
                            <Calendar size={13} aria-hidden="true" />
                            <span>{material.year} 年</span>
                          </span>
                        )}
                        {hasValidPages && (
                          <span className="res-meta-item">
                            <FileText size={13} aria-hidden="true" />
                            <span>{Math.floor(material.pages)} 页</span>
                          </span>
                        )}
                        {hasValidDownloads && (
                          <span className="res-meta-item">
                            <Download size={13} aria-hidden="true" />
                            <span>{Math.floor(material.downloads)} 次下载</span>
                          </span>
                        )}
                        {formattedDate && <span className="res-meta-item">收录于 {formattedDate}</span>}
                      </div>
                    </div>

                    <div className="res-card-footer">
                      <span className="res-card-host" title={hostLabel ?? undefined}>
                        {hostLabel ?? (material.hasAnswer ? '含参考答案' : categoryLabel)}
                      </span>
                      {safeUrl?.startsWith('./files/papers/') ? (
                        <>
                          <a className="res-card-link" href={safeUrl} target="_blank" rel="noopener noreferrer">
                            <span>查看原卷</span><ArrowUpRight size={14} aria-hidden="true" />
                          </a>
                          <a className="res-card-link" href={safeUrl} download={material.title.replace(/[\\/:*?"<>|]/g, '-') + '.pdf'}>
                            <Download size={14} aria-hidden="true" /><span>下载</span>
                          </a>
                        </>
                      ) : safeUrl ? (
                        isOnlineHttp && !user && safeUrl.startsWith('./files/campus/') ? (
                          <a
                            className="res-card-link"
                            href={href('/login', { needAuth: '1' })}
                          >
                            <Lock size={14} aria-hidden="true" />
                            <span>登录后查看</span>
                          </a>
                        ) : (
                          <a
                            className="res-card-link"
                            href={campusFileHref(safeUrl)}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span>查看资料</span>
                            <ArrowUpRight size={14} aria-hidden="true" />
                          </a>
                        )
                      ) : (
                        <span className="res-card-link-disabled" aria-disabled="true">
                          暂未提供链接
                        </span>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Page>
  )
}
