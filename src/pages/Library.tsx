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

const PAGE_SIZE = 24

function parsePageParam(raw: string | undefined): number {
  const n = Number.parseInt(raw || '1', 10)
  return Number.isFinite(n) && n >= 1 ? n : 1
}

function buildPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1)
  const pages: Array<number | 'ellipsis'> = [1]
  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  if (start > 2) pages.push('ellipsis')
  for (let i = start; i <= end; i += 1) pages.push(i)
  if (end < total - 1) pages.push('ellipsis')
  pages.push(total)
  return pages
}

export default function Library(): ReactNode {
  const { params, update, catalog, catalogLoading, recentIds, doneIds, user, campusFileHref } = useSite()
  const isOnlineHttp = typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.protocol === 'http:')
  const currentYear = new Date().getFullYear()

  const query = params.q?.trim() ?? ''
  const selectedCategory = parseCategoryParam(params.category)
  const selectedSort = parseSortParam(params.sort)
  const selectedGroup = params.group?.trim() ?? ''
  const selectedCourse = params.course?.trim() ?? ''
  const selectedSubCategory = params.sub?.trim() ?? ''
  const selectedTopic = params.topic?.trim() ?? ''
  const selectedYear = normalizeYearRange(params.year)
  const answerFirst = params.answer === '1'
  const hideDone = params.hideDone === '1'
  const doneSet = useMemo(() => new Set(doneIds), [doneIds])
  const recentMaterials = useMemo(() => {
    const byId = new Map(catalog.materials.map((m) => [m.id, m]))
    return recentIds.map((id) => byId.get(id)).filter((m): m is NonNullable<typeof m> => Boolean(m)).slice(0, 6)
  }, [recentIds, catalog.materials])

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
      if (import.meta.env.MODE === 'classic' && /真题|原卷|试卷/.test(query) && !/答案|解析|笔记|参考/.test(query) && material.category !== '真题') return false
      return matchesSearchTokens(terms, [
        material.title,
        material.category,
        material.subCategory,
        ...(material.topics ?? []),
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
      if (selectedSubCategory && material.subCategory !== selectedSubCategory) continue
      if (selectedTopic && !(material.topics ?? []).includes(selectedTopic)) continue
      if (!matchesYearRange(material.year, selectedYear, currentYear)) continue

      const cat = normalizeMaterialCategory(material.category)
      counts.set('', (counts.get('') ?? 0) + 1)
      counts.set(cat, (counts.get(cat) ?? 0) + 1)
    }
    return counts
  }, [searchFiltered, courseMap, selectedGroup, selectedCourse, selectedSubCategory, selectedTopic, selectedYear, currentYear])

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

  const { subCategoryOptions, topicOptions, hotTopics } = useMemo(() => {
    const sCounts = new Map<string, number>()
    const tCounts = new Map<string, number>()
    for (const material of searchFiltered) {
      if (selectedCategory && normalizeMaterialCategory(material.category) !== selectedCategory) continue
      if (!matchesYearRange(material.year, selectedYear, currentYear)) continue
      const course = courseMap.get(material.courseId)
      if (selectedGroup && course?.group.trim() !== selectedGroup) continue
      if (selectedCourse && material.courseId !== selectedCourse) continue
      if (material.subCategory && (!selectedTopic || (material.topics ?? []).includes(selectedTopic))) {
        sCounts.set(material.subCategory, (sCounts.get(material.subCategory) ?? 0) + 1)
      }
      if (!selectedSubCategory || material.subCategory === selectedSubCategory) {
        for (const t of material.topics ?? []) {
          tCounts.set(t, (tCounts.get(t) ?? 0) + 1)
        }
      }
    }
    const subs = Array.from(sCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'zh-CN'))
    const topics = Array.from(tCounts.entries())
      .map(([label, count]) => ({ label, count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'zh-CN'))
    return { subCategoryOptions: subs, topicOptions: topics, hotTopics: topics.slice(0, 10) }
  }, [searchFiltered, selectedCategory, selectedYear, currentYear, courseMap, selectedGroup, selectedCourse, selectedSubCategory, selectedTopic])

  const linkedPractice = useMemo(() => {
    if (!selectedCourse && !selectedTopic) return null
    let count = 0
    let matchTopic = false
    if (selectedTopic) {
      const tMatches = catalog.questions.filter(
        (q) => (!selectedCourse || q.courseId === selectedCourse) && q.topics.some((t) => t.includes(selectedTopic) || selectedTopic.includes(t)),
      )
      if (tMatches.length > 0) {
        count = tMatches.length
        matchTopic = true
      }
    }
    if (count === 0 && selectedCourse) {
      count = catalog.questions.filter((q) => q.courseId === selectedCourse).length
    }
    if (count === 0) return null
    return {
      count,
      url: href('/practice', {
        course: selectedCourse || undefined,
        q: matchTopic && selectedTopic ? selectedTopic : undefined,
      }),
    }
  }, [catalog.questions, selectedCourse, selectedTopic])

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
        if (selectedSubCategory && item.subCategory !== selectedSubCategory) return false
        if (selectedTopic && !(item.topics ?? []).includes(selectedTopic)) return false
        if (hideDone && doneSet.has(item.id)) return false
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
    selectedSubCategory,
    selectedTopic,
    selectedYear,
    currentYear,
    answerFirst,
    hideDone,
    doneSet,
    selectedSort,
  ])

  const handleSelectGroup = (group: string) => {
    const currentCourseObj = selectedCourse ? courseMap.get(selectedCourse) : undefined
    const shouldDropCourse =
      Boolean(group) && Boolean(selectedCourse) && currentCourseObj?.group.trim() !== group
    update({
      group: group || undefined,
      course: shouldDropCourse ? undefined : selectedCourse || undefined,
      page: undefined,
    })
  }

  const handleSelectCourse = (courseId: string) => {
    if (!courseId) {
      update({ course: undefined, page: undefined })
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
      page: undefined,
    })
  }

  const handleSelectYear = (year: YearRange) => {
    update({ year: year || undefined, page: undefined })
  }

  const handleToggleAnswerFirst = (checked: boolean) => {
    update({ answer: checked ? '1' : undefined, page: undefined })
  }

  const handleSelectSubCategory = (sub: string) => {
    update({ sub: sub || undefined, page: undefined })
  }

  const handleSelectTopic = (topic: string) => {
    update({ topic: topic || undefined, page: undefined })
  }

  const clearAllFilters = () => {
    update({
      q: undefined,
      category: undefined,
      group: undefined,
      course: undefined,
      sub: undefined,
      topic: undefined,
      year: undefined,
      answer: undefined,
      hideDone: undefined,
      sort: undefined,
      page: undefined,
    })
  }

  const totalPages = Math.max(1, Math.ceil(filteredMaterials.length / PAGE_SIZE))
  const currentPage = Math.min(parsePageParam(params.page), totalPages)
  const pagedMaterials = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredMaterials.slice(start, start + PAGE_SIZE)
  }, [filteredMaterials, currentPage])

  const goToPage = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage))
    update({ page: clamped <= 1 ? undefined : String(clamped) })
    window.scrollTo({ top: 0, behavior: 'smooth' })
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
  if (selectedSubCategory) {
    chips.push({
      key: 'sub',
      label: `细类 ${selectedSubCategory}`,
      onRemove: () => update({ sub: undefined }),
    })
  }
  if (selectedTopic) {
    chips.push({
      key: 'topic',
      label: `#${selectedTopic}`,
      onRemove: () => update({ topic: undefined }),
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
  if (hideDone) {
    chips.push({
      key: 'hideDone',
      label: '隐藏已刷完',
      onRemove: () => update({ hideDone: undefined }),
    })
  }

  const sidebarFilterCount =
    (selectedGroup ? 1 : 0) +
    (selectedCourse ? 1 : 0) +
    (selectedSubCategory ? 1 : 0) +
    (selectedTopic ? 1 : 0) +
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
      right={<SearchBox placeholder="搜课程、简称、考点或年份，如模电、二重积分" label="搜索" />}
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
                  onClick={() => update({ category: tab.value || undefined, page: undefined })}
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
                  onClick={() => update({ sort: option.value || undefined, page: undefined })}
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
          subCategories={subCategoryOptions}
          selectedSubCategory={selectedSubCategory}
          onSelectSubCategory={handleSelectSubCategory}
          topics={topicOptions}
          selectedTopic={selectedTopic}
          onSelectTopic={handleSelectTopic}
          showYearFilter={true}
          selectedYear={selectedYear}
          onSelectYear={handleSelectYear}
          showAnswerToggle={true}
          answerFirst={answerFirst}
          onToggleAnswerFirst={handleToggleAnswerFirst}
          activeFilterCount={sidebarFilterCount}
          onClearAll={clearAllFilters}
          clearLabel="清除筛选"
          hasQuery={Boolean(query)}
          resultCount={filteredMaterials.length}
        />

        <div className="res-main">
          {catalogLoading && (
            <div className="res-loading-bar" role="status">
              正在同步完整资料与题库目录...
            </div>
          )}

          {recentMaterials.length > 0 && (
            <div className="res-recent-bar" role="region" aria-label="最近看过">
              <span className="res-hot-label">最近看过：</span>
              <div className="res-hot-scroll">
                {recentMaterials.map((rm) => (
                  <a
                    key={rm.id}
                    className="res-topic-pill res-recent-pill"
                    href={href('/reader', { id: rm.id })}
                    title={rm.title}
                  >
                    {rm.title.length > 18 ? rm.title.slice(0, 18) + '…' : rm.title}
                  </a>
                ))}
              </div>
            </div>
          )}

          {hotTopics.length > 0 && (
            <div className="res-hot-topics" role="region" aria-label="热门知识点与专题">
              <span className="res-hot-label">专题/考点：</span>
              <div className="res-hot-scroll">
                {hotTopics.map((t) => {
                  const active = selectedTopic === t.label
                  return (
                    <button
                      key={t.label}
                      type="button"
                      className={`res-topic-pill${active ? ' active' : ''}`}
                      aria-pressed={active}
                      onClick={() => handleSelectTopic(active ? '' : t.label)}
                    >
                      <span>{t.label}</span>
                      <span className="res-topic-count">{t.count}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {(!isCatalogEmpty || chips.length > 0) && (
            <ActiveFilterBar
              total={filteredMaterials.length}
              unit="份资料"
              chips={chips}
              onClearAll={clearAllFilters}
              extraAction={
                <div className="res-extra-actions">
                  {doneIds.length > 0 && (
                    <label className="res-hide-done">
                      <input
                        type="checkbox"
                        checked={hideDone}
                        onChange={(e) => update({ hideDone: e.target.checked ? '1' : undefined, page: undefined })}
                      />
                      <span>隐藏已刷完（{doneIds.length}）</span>
                    </label>
                  )}
                  {linkedPractice && (
                    <a className="text-link res-link-practice" href={linkedPractice.url}>
                      <ClipboardList size={13} aria-hidden="true" />
                      <span>去题库刷相关题（{linkedPractice.count}）</span>
                    </a>
                  )}
                </div>
              }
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
            <>
            <div className="res-grid">
              {pagedMaterials.map((material) => {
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
                        <div className="res-cover-badges">
                          {doneSet.has(material.id) && (
                            <span className="res-done-tag">
                              <Check size={12} />
                              <span>已刷完</span>
                            </span>
                          )}
                          {(material.hasAnswer || material.answerMaterialId) && (
                            <span className="res-answer-tag">
                              <Check size={12} />
                              <span>含答案</span>
                            </span>
                          )}
                        </div>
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
                        {material.subCategory && (
                          <span className="res-subcat-badge">{material.subCategory}</span>
                        )}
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

                      {material.topics && material.topics.length > 0 && (
                        <div className="res-card-topics" aria-label="知识点标签">
                          {material.topics.slice(0, 3).map((topic) => (
                            <button
                              key={topic}
                              type="button"
                              className={`res-card-topic-tag${selectedTopic === topic ? ' active' : ''}`}
                              onClick={() => handleSelectTopic(selectedTopic === topic ? '' : topic)}
                            >
                              #{topic}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="res-card-footer">
                      <span className="res-card-host" title={hostLabel ?? undefined}>
                        {hostLabel ?? (material.hasAnswer ? '含参考答案' : categoryLabel)}
                      </span>
                      {safeUrl?.startsWith('./files/papers/') || safeUrl?.startsWith('./files/study/') ? (
                        <div className="res-card-links">
                          <a className="res-card-link" href={href('/reader', { id: material.id })}>
                            <span>在线阅读</span><ArrowUpRight size={14} aria-hidden="true" />
                          </a>
                          {material.answerMaterialId && (
                            <a className="res-card-link res-card-link-ans" href={href('/reader', { id: material.id, split: '1' })}>
                              <span>对照看答案</span>
                            </a>
                          )}
                          <a className="res-card-link" href={safeUrl} download={material.title.replace(/[\\/:*?"<>|]/g, '-') + '.pdf'} aria-label={`下载 ${material.title}`}>
                            <Download size={14} aria-hidden="true" />
                          </a>
                        </div>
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
            {totalPages > 1 && (
              <nav className="res-pagination" aria-label="资料分页">
                <button
                  type="button"
                  className="btn res-page-btn"
                  disabled={currentPage <= 1}
                  onClick={() => goToPage(currentPage - 1)}
                >
                  上一页
                </button>
                <div className="res-page-nums">
                  {buildPageNumbers(currentPage, totalPages).map((entry, idx) =>
                    entry === 'ellipsis' ? (
                      <span key={`el-${idx}`} className="res-page-ellipsis" aria-hidden="true">…</span>
                    ) : (
                      <button
                        key={entry}
                        type="button"
                        className={`res-page-num${entry === currentPage ? ' active' : ''}`}
                        aria-current={entry === currentPage ? 'page' : undefined}
                        onClick={() => goToPage(entry)}
                      >
                        {entry}
                      </button>
                    ),
                  )}
                </div>
                <button
                  type="button"
                  className="btn res-page-btn"
                  disabled={currentPage >= totalPages}
                  onClick={() => goToPage(currentPage + 1)}
                >
                  下一页
                </button>
                <span className="res-page-info">
                  第 {currentPage} / {totalPages} 页
                </span>
              </nav>
            )}
            </>
          )}
        </div>
      </div>
    </Page>
  )
}
