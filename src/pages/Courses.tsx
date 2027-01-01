import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  Info,
  Layers,
  Play,
  PlayCircle,
  RotateCcw,
  Share2,
  Sparkles,
  User,
  Wrench,
  X,
} from 'lucide-react'
import type { Video, VideoKind } from '../core/model'
import { Empty, Page, SearchBox, href, useSite } from '../core/Site'
import { courseTerms, matchesSearchTokens } from '../core/search'
import { ActiveFilterBar, getSafeExternalUrl } from './ResourceFilters'
import type { FilterChip } from './ResourceFilters'
import './resources.css'
import './courses.css'

type CourseTab = '' | 'tool' | 'ai'

const HOT_KEYWORDS = ['高等数学', '宋浩老师', '公式编辑器'] as const

const GROUP_ORDER = ['思政', '理工', '经管'] as const

const SUBJECT_ORDER: Record<string, ReadonlyArray<string>> = {
  思政: [
    '马克思主义基本原理',
    '毛泽东思想和中国特色社会主义理论体系概论',
    '思想道德与法治',
    '中国近现代史纲要',
    '习近平新时代中国特色社会主义思想概论',
  ],
  理工: [
    '高等数学',
    '高等数学1',
    '高等代数',
    '线性代数',
    '概率论与数理统计',
    '大数据与统计学',
    'Python',
    '人工智能通识',
    '计算机二级',
  ],
  经管: [
    '宏观经济学',
    '微观经济学',
    '政治经济学',
    '会计学',
    '公司金融',
    '货币金融学',
    '财务管理',
  ],
}

interface ResolvedVideo {
  video: Video
  subject: string
  group: string
  platform: string
  stage: string
  description: string
  kind: VideoKind
}

function parseTab(raw: string | undefined): CourseTab {
  if (raw === 'tool' || raw === 'ai') return raw
  return ''
}

function getCoverTone(item: ResolvedVideo): 'stem' | 'econ' | 'politics' | 'ai' | 'tool' {
  if (item.kind === 'tool') return 'tool'
  if (item.kind === 'ai') return 'ai'
  if (item.group === '经管') return 'econ'
  if (item.group === '思政') return 'politics'
  return 'stem'
}

async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

export default function Courses(): ReactNode {
  const { params, update, catalog } = useSite()

  const query = params.q?.trim() ?? ''
  const selectedTab = parseTab(params.tab)
  const rawSelectedCourse = params.course?.trim() ?? ''

  const [detailItem, setDetailItem] = useState<ResolvedVideo | null>(null)
  const [shareItem, setShareItem] = useState<ResolvedVideo | null>(null)
  const [mobilePickerOpen, setMobilePickerOpen] = useState(false)
  const [copiedMode, setCopiedMode] = useState<'' | 'link' | 'text'>('')

  useEffect(() => {
    if (!detailItem && !shareItem && !mobilePickerOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDetailItem(null)
        setShareItem(null)
        setMobilePickerOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [detailItem, shareItem, mobilePickerOpen])

  const courseMap = useMemo(() => {
    return new Map(catalog.courses.map((course) => [course.id, course]))
  }, [catalog.courses])

  // Support both Alterjoy-style ?course=高等数学 and legacy ?course=linear deep links
  const selectedSubject = useMemo(() => {
    if (!rawSelectedCourse) return ''
    return courseMap.get(rawSelectedCourse)?.name ?? rawSelectedCourse
  }, [rawSelectedCourse, courseMap])

  const resolvedVideos = useMemo<ResolvedVideo[]>(() => {
    return catalog.videos.map((video) => {
      const course = video.courseId ? courseMap.get(video.courseId) : undefined
      const subject = video.subject?.trim() || course?.name?.trim() || '公开网课'
      const group = video.group?.trim() || course?.group?.trim() || '其他'
      const kind: VideoKind = video.kind ?? 'course'
      const platform = video.platform?.trim() || (kind === 'tool' ? '效率工具' : '公开课')
      const stage = video.stage?.trim() || ''
      const description = video.description?.trim() || ''
      return { video, subject, group, platform, stage, description, kind }
    })
  }, [catalog.videos, courseMap])

  const searchFiltered = useMemo(() => {
    if (!query) return resolvedVideos
    return resolvedVideos.filter((item) => {
      return matchesSearchTokens(query, [
        item.video.title,
        item.video.teacher,
        item.subject,
        courseTerms(item.subject),
        item.group,
        item.platform,
        item.stage,
        item.description,
      ])
    })
  }, [resolvedVideos, query])

  const tabCounts = useMemo(() => {
    let all = 0
    let tool = 0
    let ai = 0
    for (const item of searchFiltered) {
      all += 1
      if (item.kind === 'tool') tool += 1
      if (item.kind === 'ai') ai += 1
    }
    return { all, tool, ai }
  }, [searchFiltered])

  const tabFiltered = useMemo(() => {
    if (!selectedTab) return searchFiltered
    return searchFiltered.filter((item) => item.kind === selectedTab)
  }, [searchFiltered, selectedTab])

  // Academic subject groups for the left sidebar (exclude non-academic 效率工具 group)
  const { subjectGroups, subjectCounts, totalSubjects } = useMemo(() => {
    const allByGroup = new Map<string, Set<string>>()
    for (const item of resolvedVideos) {
      if (item.kind === 'tool' && item.group === '效率工具') continue
      const set = allByGroup.get(item.group) ?? new Set<string>()
      set.add(item.subject)
      allByGroup.set(item.group, set)
    }

    const counts = new Map<string, number>()
    for (const item of tabFiltered) {
      counts.set(item.subject, (counts.get(item.subject) ?? 0) + 1)
    }

    const orderedGroupNames = [
      ...GROUP_ORDER.filter((g) => allByGroup.has(g)),
      ...Array.from(allByGroup.keys()).filter(
        (g) => !GROUP_ORDER.includes(g as (typeof GROUP_ORDER)[number]),
      ),
    ]

    let subjectTotal = 0
    const groups = orderedGroupNames.map((groupName) => {
      const present = Array.from(allByGroup.get(groupName) ?? [])
      const preferred = SUBJECT_ORDER[groupName] ?? []
      const sorted = [
        ...preferred.filter((s) => present.includes(s)),
        ...present.filter((s) => !preferred.includes(s)),
      ]
      subjectTotal += sorted.length
      const groupVideoCount = sorted.reduce((sum, s) => sum + (counts.get(s) ?? 0), 0)
      return {
        groupName,
        subjects: sorted,
        groupVideoCount,
      }
    })

    return {
      subjectGroups: groups,
      subjectCounts: counts,
      totalSubjects: subjectTotal,
    }
  }, [resolvedVideos, tabFiltered])

  const filteredVideos = useMemo(() => {
    if (!selectedSubject) return tabFiltered
    return tabFiltered.filter(
      (item) =>
        item.subject === selectedSubject ||
        (rawSelectedCourse && item.video.courseId === rawSelectedCourse),
    )
  }, [tabFiltered, selectedSubject, rawSelectedCourse])

  const handleSelectTab = (tab: CourseTab) => {
    update({
      tab: tab || undefined,
      course: tab ? undefined : rawSelectedCourse || undefined,
    })
  }

  const handleSelectSubject = (subject: string) => {
    update({
      course: subject || undefined,
      tab: subject && selectedTab === 'tool' ? undefined : selectedTab || undefined,
    })
    setMobilePickerOpen(false)
  }

  const handleHotKeyword = (keyword: string) => {
    update({
      q: query === keyword ? undefined : keyword,
    })
  }

  const clearAllFilters = () => {
    update({
      q: undefined,
      tab: undefined,
      group: undefined,
      course: undefined,
    })
  }

  const openShareModal = (item: ResolvedVideo) => {
    setCopiedMode('')
    setShareItem(item)
  }

  const handleCopy = async (mode: 'link' | 'text', content: string) => {
    const ok = await copyText(content)
    if (ok) {
      setCopiedMode(mode)
      window.setTimeout(() => setCopiedMode(''), 2000)
    }
  }

  const chips: FilterChip[] = []
  if (query) {
    chips.push({
      key: 'q',
      label: `关键词 ${query}`,
      onRemove: () => update({ q: undefined }),
    })
  }
  if (selectedTab === 'tool') {
    chips.push({
      key: 'tab',
      label: '效率工具',
      onRemove: () => handleSelectTab(''),
    })
  } else if (selectedTab === 'ai') {
    chips.push({
      key: 'tab',
      label: 'AI实战',
      onRemove: () => handleSelectTab(''),
    })
  }
  if (selectedSubject) {
    chips.push({
      key: 'course',
      label: selectedSubject,
      onRemove: () => handleSelectSubject(''),
    })
  }

  const activeFilterCount = (selectedSubject ? 1 : 0) + (selectedTab ? 1 : 0)
  const isCatalogEmpty = catalog.videos.length === 0
  const libraryHref = href('/library')

  const renderSubjectList = (onPick: (subject: string) => void) => (
    <>
      <button
        type="button"
        className={`res-filter-item${!selectedSubject ? ' active' : ''}`}
        aria-pressed={!selectedSubject}
        onClick={() => onPick('')}
      >
        <span className="res-filter-item-name">全部课程</span>
        <span className="res-filter-item-count">{totalSubjects} 门</span>
      </button>

      {subjectGroups.map(({ groupName, subjects, groupVideoCount }) => (
        <div key={groupName}>
          <div className="crs-group-header">
            <span>{groupName}</span>
            <span className="crs-group-count">{groupVideoCount}</span>
          </div>
          {subjects.map((subject) => {
            const isActive = selectedSubject === subject
            return (
              <button
                key={subject}
                type="button"
                className={`res-filter-item${isActive ? ' active' : ''}`}
                aria-pressed={isActive}
                onClick={() => onPick(subject)}
              >
                <span className="res-filter-item-name" title={subject}>
                  {subject}
                </span>
                <span className="res-filter-item-count">{subjectCounts.get(subject) ?? 0}</span>
              </button>
            )
          })}
        </div>
      ))}
    </>
  )

  return (
    <Page
      title="精选网课"
      sub={
        <span className="res-sub-note">
          按学科与复习阶段精选 B 站公开课、AI 实战与学习工具，点击直达原站观看
        </span>
      }
      right={<SearchBox placeholder="搜课程、UP主或工具" label="搜索" />}
    >
      <div className="crs-hotbar" aria-label="快捷搜索">
        <span className="crs-hotbar-label">热搜：</span>
        {HOT_KEYWORDS.map((keyword) => {
          const isActive = query === keyword
          return (
            <button
              key={keyword}
              type="button"
              className={`crs-hot-chip${isActive ? ' active' : ''}`}
              aria-pressed={isActive}
              onClick={() => handleHotKeyword(keyword)}
            >
              {keyword}
            </button>
          )
        })}
      </div>

      <div className="res-topbar">
        <div className="res-tabs-scroll">
          <div className="tabs res-tabs" role="tablist" aria-label="按网课类型筛选">
            <button
              type="button"
              role="tab"
              aria-selected={!selectedTab}
              className={`res-tab-btn${!selectedTab ? ' active' : ''}`}
              onClick={() => handleSelectTab('')}
            >
              <Layers size={15} aria-hidden="true" />
              <span>全部网课</span>
              <span className="res-tab-count">{tabCounts.all}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedTab === 'tool'}
              className={`res-tab-btn${selectedTab === 'tool' ? ' active' : ''}`}
              onClick={() => handleSelectTab('tool')}
            >
              <Wrench size={15} aria-hidden="true" />
              <span>效率工具</span>
              <span className="res-tab-count">{tabCounts.tool}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={selectedTab === 'ai'}
              className={`res-tab-btn${selectedTab === 'ai' ? ' active' : ''}`}
              onClick={() => handleSelectTab('ai')}
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>AI实战</span>
              <span className="res-tab-count">{tabCounts.ai}</span>
            </button>
          </div>
        </div>

        <div className="res-topbar-right">
          <span className="res-topbar-meta">共 {filteredVideos.length} 门网课</span>
        </div>
      </div>

      <div className="res-layout">
        <div className="res-sidebar-wrap">
          <div className="res-mobile-bar">
            <button
              type="button"
              className="btn res-mobile-toggle"
              aria-haspopup="dialog"
              aria-expanded={mobilePickerOpen}
              onClick={() => setMobilePickerOpen(true)}
            >
              <span>{selectedSubject || '全部课程'}</span>
              <ChevronDown size={15} aria-hidden="true" />
            </button>
            {activeFilterCount > 0 && (
              <button type="button" className="text-link res-clear-link" onClick={clearAllFilters}>
                <RotateCcw size={13} aria-hidden="true" />
                <span>清除条件</span>
              </button>
            )}
          </div>

          <aside className="sidebar res-sidebar" aria-label="按学科筛选网课">
            <section className="res-filter-section" aria-label="课程">
              <div className="crs-sidebar-head">
                <h2 className="res-filter-heading">按学科筛选</h2>
                <span className="crs-sidebar-sub">{totalSubjects} 门课程</span>
              </div>
              {subjectGroups.length === 0 ? (
                <p className="res-filter-empty">暂未录入课程</p>
              ) : (
                <div className="res-filter-list crs-sidebar-list">
                  {renderSubjectList(handleSelectSubject)}
                </div>
              )}
            </section>

            {activeFilterCount > 0 && (
              <section className="res-filter-section">
                <button
                  type="button"
                  className="btn res-sidebar-clear"
                  onClick={clearAllFilters}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>清除条件</span>
                </button>
              </section>
            )}
          </aside>
        </div>

        <div className="res-main">
          {(!isCatalogEmpty || chips.length > 0) && (
            <ActiveFilterBar
              total={filteredVideos.length}
              unit="门网课"
              chips={chips}
              onClearAll={clearAllFilters}
              clearLabel="清除条件"
            />
          )}

          {isCatalogEmpty ? (
            <div className="res-empty-wrap">
              <Empty
                title="暂未收录网课"
                detail="当前还没有收录公开网课，可先看看学习资料页或使用帮助"
              >
                <div className="res-empty-actions">
                  <a className="btn primary res-empty-btn" href={libraryHref}>
                    <BookOpen size={15} aria-hidden="true" />
                    <span>查看全部资料</span>
                  </a>
                </div>
              </Empty>
            </div>
          ) : filteredVideos.length === 0 ? (
            <div className="res-empty-wrap">
              <Empty
                title="没有找到符合条件的网课"
                detail="可以清除筛选条件重新浏览，或试试更换课程与 UP 主关键词"
              >
                <div className="res-empty-actions">
                  <button
                    type="button"
                    className="btn primary res-empty-btn"
                    onClick={clearAllFilters}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    <span>清除条件</span>
                  </button>
                  <a className="btn res-empty-btn" href={libraryHref}>
                    <BookOpen size={15} aria-hidden="true" />
                    <span>查看资料库</span>
                  </a>
                </div>
              </Empty>
            </div>
          ) : (
            <div className="res-grid">
              {filteredVideos.map((item) => {
                const { video, subject, platform, stage, description } = item
                const safeUrl = getSafeExternalUrl(video.url)
                const tone = getCoverTone(item)

                return (
                  <article key={video.id} className="res-card crs-card">
                    {safeUrl ? (
                      <a
                        className="crs-cover"
                        data-tone={tone}
                        href={safeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`前往观看 ${video.title}`}
                      >
                        <svg
                          className="crs-cover-pattern"
                          viewBox="0 0 320 124"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <circle cx="272" cy="24" r="56" fill="var(--crs-tint)" />
                          <circle cx="48" cy="112" r="44" fill="var(--crs-tint)" />
                          <path
                            d="M16 96 Q 110 62 212 94 T 310 74"
                            stroke="var(--crs-tint)"
                            strokeWidth="2"
                            fill="none"
                          />
                        </svg>
                        <div className="crs-cover-top">
                          <span className="crs-badge-platform">{platform}</span>
                          {stage && (
                            <span className="crs-badge-stage" title={stage}>
                              {stage}
                            </span>
                          )}
                        </div>
                        <div className="crs-cover-bottom">
                          <span className="crs-cover-subject" title={subject}>
                            {subject}
                          </span>
                          <span className="crs-play-badge" aria-hidden="true">
                            <Play size={13} />
                          </span>
                        </div>
                      </a>
                    ) : (
                      <div className="crs-cover" data-tone={tone} aria-hidden="true">
                        <div className="crs-cover-top">
                          <span className="crs-badge-platform">{platform}</span>
                          {stage && <span className="crs-badge-stage">{stage}</span>}
                        </div>
                        <div className="crs-cover-bottom">
                          <span className="crs-cover-subject">{subject}</span>
                        </div>
                      </div>
                    )}

                    <div className="res-card-body crs-card-body">
                      <h3 className="res-card-title" title={video.title}>
                        {video.title}
                      </h3>

                      {video.teacher.trim() && (
                        <div className="crs-author">
                          <User size={13} aria-hidden="true" />
                          <span className="crs-author-text" title={video.teacher}>
                            {video.teacher}
                          </span>
                        </div>
                      )}

                      {description && (
                        <p className="crs-desc" title={description}>
                          {description}
                        </p>
                      )}
                    </div>

                    <div className="res-card-footer crs-card-footer">
                      <button
                        type="button"
                        className="crs-subject-btn"
                        title={`筛选 ${subject}`}
                        onClick={() =>
                          item.kind === 'tool'
                            ? handleSelectTab('tool')
                            : handleSelectSubject(subject)
                        }
                      >
                        <PlayCircle size={13} aria-hidden="true" />
                        <span className="crs-subject-btn-text">{subject}</span>
                      </button>

                      <div className="crs-card-actions">
                        <button
                          type="button"
                          className="crs-icon-btn"
                          onClick={() => setDetailItem(item)}
                          aria-label={`查看 ${video.title} 详情`}
                        >
                          <Info size={12} aria-hidden="true" />
                          <span>详情</span>
                        </button>
                        <button
                          type="button"
                          className="crs-icon-btn"
                          onClick={() => openShareModal(item)}
                          aria-label={`分享 ${video.title}`}
                        >
                          <Share2 size={12} aria-hidden="true" />
                          <span>分享</span>
                        </button>
                        {safeUrl ? (
                          <a
                            className="res-card-link crs-go-link"
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <span>前往</span>
                            <ArrowUpRight size={13} aria-hidden="true" />
                          </a>
                        ) : (
                          <span className="res-card-link-disabled" aria-disabled="true">
                            暂无链接
                          </span>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </div>
      </div>

      {/* 移动端课程选择抽屉 */}
      {mobilePickerOpen && (
        <div
          className="crs-modal-backdrop"
          onClick={() => setMobilePickerOpen(false)}
        >
          <div
            className="crs-modal"
            role="dialog"
            aria-modal="true"
            aria-label="选择课程"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="crs-modal-head">
              <h2 className="crs-modal-title">选择课程</h2>
              <button
                type="button"
                className="crs-modal-close"
                onClick={() => setMobilePickerOpen(false)}
                aria-label="关闭课程选择"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="crs-picker-list">{renderSubjectList(handleSelectSubject)}</div>
          </div>
        </div>
      )}

      {/* 课程详情弹窗 / 抽屉 */}
      {detailItem && (
        <div className="crs-modal-backdrop" onClick={() => setDetailItem(null)}>
          <div
            className="crs-modal"
            role="dialog"
            aria-modal="true"
            aria-label="课程详情"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="crs-modal-head">
              <h2 className="crs-modal-title">课程详情</h2>
              <button
                type="button"
                className="crs-modal-close"
                onClick={() => setDetailItem(null)}
                aria-label="关闭详情"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="crs-detail-badges">
              <span className="crs-badge-platform">{detailItem.platform}</span>
              {detailItem.stage && (
                <span className="crs-badge-stage">{detailItem.stage}</span>
              )}
              <span className="crs-badge-stage">
                {detailItem.group} · {detailItem.subject}
              </span>
            </div>

            <h3 className="crs-detail-heading">{detailItem.video.title}</h3>

            {detailItem.video.teacher.trim() && (
              <div className="crs-author">
                <User size={14} aria-hidden="true" />
                <span>{detailItem.video.teacher}</span>
              </div>
            )}

            <p className="crs-detail-desc">
              {detailItem.description || '同学推荐的公开课程，点击下方按钮可直达原站查看课程目录与评论区。'}
            </p>

            <div className="crs-modal-actions">
              <button
                type="button"
                className="btn crs-modal-btn"
                onClick={() => {
                  const target = detailItem
                  setDetailItem(null)
                  openShareModal(target)
                }}
              >
                <Share2 size={14} aria-hidden="true" />
                <span>分享</span>
              </button>
              {getSafeExternalUrl(detailItem.video.url) && (
                <a
                  className="btn primary crs-modal-btn"
                  href={getSafeExternalUrl(detailItem.video.url)!}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <span>前往观看</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 分享弹窗 */}
      {shareItem && (
        <div className="crs-modal-backdrop" onClick={() => setShareItem(null)}>
          <div
            className="crs-modal"
            role="dialog"
            aria-modal="true"
            aria-label="分享网课"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="crs-modal-head">
              <h2 className="crs-modal-title">分享网课</h2>
              <button
                type="button"
                className="crs-modal-close"
                onClick={() => setShareItem(null)}
                aria-label="关闭分享"
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <h3 className="crs-detail-heading">{shareItem.video.title}</h3>
            {shareItem.video.teacher.trim() && (
              <div className="crs-author">
                <User size={14} aria-hidden="true" />
                <span>{shareItem.video.teacher}</span>
              </div>
            )}

            <div className="crs-share-url">{shareItem.video.url}</div>

            <div className="crs-modal-actions">
              <button
                type="button"
                className="btn crs-modal-btn"
                onClick={() =>
                  handleCopy(
                    'text',
                    `【精选网课】${shareItem.video.title}${shareItem.video.teacher ? `（${shareItem.video.teacher}）` : ''}\n${shareItem.video.url}`,
                  )
                }
              >
                {copiedMode === 'text' ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>{copiedMode === 'text' ? '已复制文案' : '复制推荐文案'}</span>
              </button>
              <button
                type="button"
                className="btn primary crs-modal-btn"
                onClick={() => handleCopy('link', shareItem.video.url)}
              >
                {copiedMode === 'link' ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>{copiedMode === 'link' ? '已复制链接' : '复制链接'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </Page>
  )
}
