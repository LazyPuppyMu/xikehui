import { useMemo, useState } from 'react'
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  ListOrdered,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Target,
} from 'lucide-react'
import { Empty, Page, SearchBox, href, useSite } from '../core/Site'
import './study.css'

type SourceOption = 'all' | '真题' | '练习题'
type CountOption = '5' | '10' | '20'
type OrderOption = 'sequence' | 'random'

const PREF_COURSE = 'review.course'
const PREF_SOURCE = 'review.source'
const PREF_COUNT = 'review.count'
const PREF_ORDER = 'review.order'

const SOURCE_OPTIONS: { value: SourceOption; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: '真题', label: '真题' },
  { value: '练习题', label: '练习题' },
]

const COUNT_OPTIONS: { value: CountOption; label: string }[] = [
  { value: '5', label: '5 题' },
  { value: '10', label: '10 题' },
  { value: '20', label: '20 题' },
]

const ORDER_OPTIONS: { value: OrderOption; label: string }[] = [
  { value: 'sequence', label: '顺序' },
  { value: 'random', label: '随机' },
]

function normalizeSource(value: string | undefined): SourceOption {
  if (value === '真题' || value === '练习题') return value
  return 'all'
}

function normalizeCount(value: string | undefined): CountOption {
  if (value === '5' || value === '10' || value === '20') return value
  return '10'
}

function normalizeOrder(value: string | undefined): OrderOption {
  if (value === 'random') return 'random'
  return 'sequence'
}

function seededShuffle<T>(items: T[], seed: number): T[] {
  const result = items.slice()
  let state = (seed + 1) * 1664525 + 1013904223
  for (let i = result.length - 1; i > 0; i -= 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    const j = state % (i + 1)
    const tmp = result[i]
    result[i] = result[j]
    result[j] = tmp
  }
  return result
}

export default function Review() {
  const {
    path,
    params,
    update,
    notify,
    catalog,
    favorites,
    toggleFavorite,
    basket,
    toggleBasket,
    preferences,
    setPreference,
  } = useSite()

  const isKnowledge = path === '/knowledge'
  const [shuffleSeed, setShuffleSeed] = useState(1)
  const [revealedIds, setRevealedIds] = useState<string[]>([])
  const [mobileConfigOpen, setMobileConfigOpen] = useState(true)

  const courseMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of catalog.courses) {
      map.set(c.id, c.name)
    }
    return map
  }, [catalog.courses])

  const selectedCourse = useMemo(() => {
    const raw = params.course ?? preferences[PREF_COURSE] ?? ''
    if (!raw) return ''
    return courseMap.has(raw) ? raw : ''
  }, [params.course, preferences, courseMap])

  const selectedSource = normalizeSource(params.source ?? preferences[PREF_SOURCE])
  const selectedCount = normalizeCount(preferences[PREF_COUNT])
  const selectedOrder = normalizeOrder(preferences[PREF_ORDER])

  const selectedCourseName = selectedCourse
    ? courseMap.get(selectedCourse) ?? '全部课程'
    : '全部课程'

  const favoriteSet = useMemo(() => new Set(favorites), [favorites])
  const basketSet = useMemo(() => new Set(basket), [basket])
  const revealedSet = useMemo(() => new Set(revealedIds), [revealedIds])

  const courseQuestionCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const q of catalog.questions) {
      counts.set(q.courseId, (counts.get(q.courseId) ?? 0) + 1)
    }
    return counts
  }, [catalog.questions])

  const courseTopicCounts = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const q of catalog.questions) {
      let set = map.get(q.courseId)
      if (!set) {
        set = new Set<string>()
        map.set(q.courseId, set)
      }
      for (const rawTopic of q.topics) {
        const topic = rawTopic.trim()
        if (topic) set.add(topic)
      }
    }
    const counts = new Map<string, number>()
    for (const [cid, set] of map.entries()) {
      counts.set(cid, set.size)
    }
    return counts
  }, [catalog.questions])

  const allTopicCount = useMemo(() => {
    const set = new Set<string>()
    for (const q of catalog.questions) {
      for (const rawTopic of q.topics) {
        const topic = rawTopic.trim()
        if (topic) set.add(topic)
      }
    }
    return set.size
  }, [catalog.questions])

  const matchedQuestions = useMemo(() => {
    return catalog.questions.filter((q) => {
      if (selectedCourse && q.courseId !== selectedCourse) return false
      if (selectedSource !== 'all' && q.source !== selectedSource) return false
      return true
    })
  }, [catalog.questions, selectedCourse, selectedSource])

  const previewQuestions = useMemo(() => {
    const limit = Number(selectedCount)
    const ordered =
      selectedOrder === 'random'
        ? seededShuffle(matchedQuestions, shuffleSeed)
        : matchedQuestions
    return ordered.slice(0, limit)
  }, [matchedQuestions, selectedCount, selectedOrder, shuffleSeed])

  const knowledgeKeyword = (params.q ?? '').trim()

  const derivedTopics = useMemo(() => {
    const stats = new Map<
      string,
      { name: string; count: number; realExamCount: number; courses: Set<string> }
    >()
    for (const q of catalog.questions) {
      if (selectedCourse && q.courseId !== selectedCourse) continue
      const cName = courseMap.get(q.courseId)
      for (const rawTopic of q.topics) {
        const name = rawTopic.trim()
        if (!name) continue
        let item = stats.get(name)
        if (!item) {
          item = { name, count: 0, realExamCount: 0, courses: new Set<string>() }
          stats.set(name, item)
        }
        item.count += 1
        if (q.source === '真题') item.realExamCount += 1
        if (cName) item.courses.add(cName)
      }
    }
    const list = Array.from(stats.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count
      return a.name.localeCompare(b.name, 'zh-CN')
    })
    if (!knowledgeKeyword) return list
    const lower = knowledgeKeyword.toLowerCase()
    return list.filter((item) => item.name.toLowerCase().includes(lower))
  }, [catalog.questions, selectedCourse, courseMap, knowledgeKeyword])

  const handleSelectCourse = (courseId: string) => {
    setPreference(PREF_COURSE, courseId)
    update({ course: courseId || undefined })
  }

  const handleSelectSource = (source: SourceOption) => {
    setPreference(PREF_SOURCE, source)
    update({ source: source === 'all' ? undefined : source })
  }

  const handleSelectCount = (count: CountOption) => {
    setPreference(PREF_COUNT, count)
  }

  const handleSelectOrder = (order: OrderOption) => {
    setPreference(PREF_ORDER, order)
    if (order === 'random') {
      setShuffleSeed((s) => s + 1)
    }
  }

  const handleResetPreferences = () => {
    setPreference(PREF_COURSE, '')
    setPreference(PREF_SOURCE, 'all')
    setPreference(PREF_COUNT, '10')
    setPreference(PREF_ORDER, 'sequence')
    update({ course: undefined, source: undefined })
    notify('已恢复默认速刷设置')
  }

  const handleToggleReveal = (id: string) => {
    setRevealedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const practiceQuery = {
    course: selectedCourse || undefined,
    source: !isKnowledge && selectedSource !== 'all' ? selectedSource : undefined,
  }

  const subnav = (
    <nav className="subnav" aria-label="速刷模式">
      <a
        href={href('/review', selectedCourse ? { course: selectedCourse } : undefined)}
        className={!isKnowledge ? 'active' : undefined}
        aria-current={!isKnowledge ? 'page' : undefined}
      >
        刷题
      </a>
      <a
        href={href('/knowledge', selectedCourse ? { course: selectedCourse } : undefined)}
        className={isKnowledge ? 'active' : undefined}
        aria-current={isKnowledge ? 'page' : undefined}
      >
        刷考点
      </a>
    </nav>
  )

  const pageRight = isKnowledge ? (
    <SearchBox placeholder="筛选考点关键词" label="筛选" />
  ) : (
    <a className="btn" href={href('/practice', practiceQuery)}>
      去题库找题
    </a>
  )

  return (
    <Page title="考前速刷" sub={subnav} right={pageRight}>
      {!isKnowledge ? (
        <div className="study-layout">
          <aside className="sidebar study-sidebar" aria-label="速刷设置">
            <div className="study-sidebar-head">
              <div className="study-sidebar-title">
                <SlidersHorizontal size={16} aria-hidden="true" />
                <span>练习设置</span>
              </div>
              <button
                type="button"
                className="study-sidebar-toggle"
                aria-expanded={mobileConfigOpen}
                aria-controls="review-config-body"
                onClick={() => setMobileConfigOpen((open) => !open)}
              >
                <span>{mobileConfigOpen ? '收起' : '展开'}</span>
                <ChevronDown
                  size={15}
                  className={`study-accordion-icon${mobileConfigOpen ? ' open' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <div
              id="review-config-body"
              className={`study-sidebar-body${mobileConfigOpen ? '' : ' study-collapsed-mobile'}`}
            >
              <div className="study-field">
                <div className="study-field-label">
                  <span>选择课程</span>
                  <span>{catalog.courses.length} 门</span>
                </div>
                <div className="study-course-list" role="group" aria-label="按课程筛选">
                  <button
                    type="button"
                    className={`study-course-btn${selectedCourse === '' ? ' active' : ''}`}
                    aria-pressed={selectedCourse === ''}
                    onClick={() => handleSelectCourse('')}
                  >
                    <span className="study-course-name">全部课程</span>
                    <span className="study-course-count">{catalog.questions.length}</span>
                  </button>
                  {catalog.courses.map((course) => {
                    const active = selectedCourse === course.id
                    return (
                      <button
                        key={course.id}
                        type="button"
                        className={`study-course-btn${active ? ' active' : ''}`}
                        aria-pressed={active}
                        onClick={() => handleSelectCourse(course.id)}
                      >
                        <span className="study-course-name">{course.name}</span>
                        <span className="study-course-count">
                          {courseQuestionCounts.get(course.id) ?? 0}
                        </span>
                      </button>
                    )
                  })}
                </div>
                {catalog.courses.length === 0 ? (
                  <p className="study-course-hint">当前暂未收录课程，默认按全部课程筛选</p>
                ) : null}
              </div>

              <div className="study-field">
                <span className="study-field-label">题目来源</span>
                <div className="segmented study-seg" role="group" aria-label="题目来源">
                  {SOURCE_OPTIONS.map((opt) => {
                    const active = selectedSource === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={active ? 'active' : undefined}
                        aria-pressed={active}
                        onClick={() => handleSelectSource(opt.value)}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="study-field">
                <span className="study-field-label">每组题数</span>
                <div className="segmented study-seg" role="group" aria-label="每组题数">
                  {COUNT_OPTIONS.map((opt) => {
                    const active = selectedCount === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={active ? 'active' : undefined}
                        aria-pressed={active}
                        onClick={() => handleSelectCount(opt.value)}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="study-field">
                <span className="study-field-label">出题方式</span>
                <div className="segmented study-seg" role="group" aria-label="出题方式">
                  {ORDER_OPTIONS.map((opt) => {
                    const active = selectedOrder === opt.value
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        className={active ? 'active' : undefined}
                        aria-pressed={active}
                        onClick={() => handleSelectOrder(opt.value)}
                      >
                        {opt.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <button
                type="button"
                className="study-reset-btn"
                onClick={handleResetPreferences}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>恢复默认设置</span>
              </button>
            </div>
          </aside>

          <section className="panel study-main" aria-label="练习预览">
            <div className="study-panel-head">
              <div className="study-panel-title-wrap">
                <h2 className="study-panel-title">
                  <BookOpen size={18} aria-hidden="true" />
                  <span>练习预览</span>
                </h2>
                <p className="study-panel-desc">
                  速刷设置保存在当前浏览器，题库有题时按设置生成本组预览
                </p>
              </div>
              <div className="study-panel-actions">
                <span className="study-badge study-badge-blue">
                  匹配 {matchedQuestions.length} 题
                </span>
                <span className="study-badge">题库共 {catalog.questions.length} 题</span>
              </div>
            </div>

            {matchedQuestions.length === 0 ? (
              <>
                <div className="study-empty-wrap">
                  {catalog.questions.length === 0 ? (
                    <Empty
                      title="当前还没有可刷的题目"
                      detail="当前还没有收录题目，暂不能开始刷题。你的速刷设置已保存在当前浏览器。"
                    >
                      <div className="study-actions-row">
                        <a className="btn primary" href={href('/practice')}>
                          去找题
                        </a>
                        <a className="btn" href={href('/library')}>
                          看学习资料
                        </a>
                      </div>
                    </Empty>
                  ) : (
                    <Empty
                      title="当前筛选下暂无题目"
                      detail={`当前条件下没有匹配题目，可恢复默认设置查看全部 ${catalog.questions.length} 题。`}
                    >
                      <div className="study-actions-row">
                        <button
                          type="button"
                          className="btn primary"
                          onClick={handleResetPreferences}
                        >
                          查看全部题目
                        </button>
                        <a className="btn" href={href('/practice')}>
                          去找题
                        </a>
                      </div>
                    </Empty>
                  )}
                </div>

                <p className="study-summary-line" aria-label="当前速刷配置">
                  <span>当前设置</span>
                  <span>{selectedCourseName}</span>
                  <span>{selectedSource === 'all' ? '全部来源' : selectedSource}</span>
                  <span>每组 {selectedCount} 题</span>
                  <span>{selectedOrder === 'random' ? '随机抽题' : '顺序出题'}</span>
                </p>
              </>
            ) : (
              <>
                <div className="study-summary-grid" aria-label="当前速刷配置">
                  <div className="study-stat-box">
                    <span className="study-stat-k">已选课程</span>
                    <span className="study-stat-v" title={selectedCourseName}>
                      {selectedCourseName}
                    </span>
                  </div>
                  <div className="study-stat-box">
                    <span className="study-stat-k">题目来源</span>
                    <span className="study-stat-v">
                      {selectedSource === 'all' ? '全部来源' : selectedSource}
                    </span>
                  </div>
                  <div className="study-stat-box">
                    <span className="study-stat-k">本组题量</span>
                    <span className="study-stat-v">
                      预计 {previewQuestions.length} / {selectedCount} 题
                    </span>
                  </div>
                  <div className="study-stat-box">
                    <span className="study-stat-k">出题方式</span>
                    <span className="study-stat-v">
                      {selectedOrder === 'random' ? '随机抽题' : '顺序出题'}
                    </span>
                  </div>
                </div>

                <div className="study-notice">
                  <span className="study-notice-text">
                    {selectedOrder === 'random' ? (
                      <>
                        <Shuffle size={15} className="study-inline-icon" aria-hidden="true" />
                        已按随机方式抽取 {previewQuestions.length} 题，在线作答判分暂未开放
                      </>
                    ) : (
                      <>
                        <ListOrdered size={15} className="study-inline-icon" aria-hidden="true" />
                        已按顺序展示前 {previewQuestions.length} 题，在线作答判分暂未开放
                      </>
                    )}
                  </span>
                  <div className="study-panel-actions">
                    {selectedOrder === 'random' && matchedQuestions.length > 1 ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={() => setShuffleSeed((s) => s + 1)}
                      >
                        换一批预览
                      </button>
                    ) : null}
                    <a className="btn primary" href={href('/practice', practiceQuery)}>
                      去题库查看全部
                    </a>
                  </div>
                </div>

                <div className="study-q-list">
                  {previewQuestions.map((q, idx) => {
                    const isFav = favoriteSet.has(q.id)
                    const inBasket = basketSet.has(q.id)
                    const isRevealed = revealedSet.has(q.id)
                    const cName = courseMap.get(q.courseId)

                    return (
                      <article key={q.id} className="study-q-item">
                        <div className="study-q-top">
                          <div className="study-q-meta">
                            <span className="study-q-index">第 {idx + 1} 题</span>
                            {cName ? <span className="study-badge">{cName}</span> : null}
                            {q.kind ? <span className="study-badge">{q.kind}</span> : null}
                            <span className="study-badge study-badge-blue">{q.source}</span>
                          </div>
                        </div>

                        <p className="study-q-stem">{q.stem}</p>

                        {q.choices.length > 0 ? (
                          <ul className="study-q-choices">
                            {q.choices.map((choice, cIdx) => (
                              <li key={`${q.id}-c-${cIdx}`}>{choice}</li>
                            ))}
                          </ul>
                        ) : null}

                        {q.topics.length > 0 ? (
                          <div className="study-q-topics">
                            {q.topics.map((topic) => (
                              <a
                                key={`${q.id}-${topic}`}
                                className="study-topic-chip"
                                href={href('/practice', { q: topic })}
                              >
                                {topic}
                              </a>
                            ))}
                          </div>
                        ) : null}

                        <div className="study-q-foot">
                          <div className="study-panel-actions">
                            {q.answer || q.explanation ? (
                              <button
                                type="button"
                                className={`study-inline-btn${isRevealed ? ' active' : ''}`}
                                aria-expanded={isRevealed}
                                onClick={() => handleToggleReveal(q.id)}
                              >
                                {isRevealed ? (
                                  <EyeOff size={14} aria-hidden="true" />
                                ) : (
                                  <Eye size={14} aria-hidden="true" />
                                )}
                                <span>{isRevealed ? '收起参考答案' : '查看参考答案'}</span>
                              </button>
                            ) : null}
                          </div>

                          <div className="study-panel-actions">
                            <button
                              type="button"
                              className={`study-inline-btn${isFav ? ' active' : ''}`}
                              aria-pressed={isFav}
                              onClick={() => {
                                toggleFavorite(q.id)
                                notify(isFav ? '已移出收藏' : '已加入我的收藏')
                              }}
                            >
                              <Bookmark size={14} aria-hidden="true" />
                              <span>{isFav ? '已收藏' : '收藏'}</span>
                            </button>
                            <button
                              type="button"
                              className={`study-inline-btn${inBasket ? ' active' : ''}`}
                              aria-pressed={inBasket}
                              onClick={() => {
                                toggleBasket(q.id)
                                notify(inBasket ? '已移出选题篮' : '已加入选题篮')
                              }}
                            >
                              {inBasket ? (
                                <Check size={14} aria-hidden="true" />
                              ) : (
                                <Plus size={14} aria-hidden="true" />
                              )}
                              <span>{inBasket ? '已在选题篮' : '加入选题篮'}</span>
                            </button>
                          </div>
                        </div>

                        {isRevealed ? (
                          <div className="study-answer-box">
                            {q.answer ? (
                              <div className="study-answer-row">
                                <span className="study-answer-k">参考答案</span>
                                <span>{q.answer}</span>
                              </div>
                            ) : null}
                            {q.explanation ? (
                              <div className="study-answer-row">
                                <span className="study-answer-k">解析说明</span>
                                <span>{q.explanation}</span>
                              </div>
                            ) : null}
                          </div>
                        ) : null}
                      </article>
                    )
                  })}
                </div>
              </>
            )}
          </section>
        </div>
      ) : (
        <div className="study-layout">
          <aside className="sidebar study-sidebar" aria-label="按课程筛选考点">
            <div className="study-sidebar-head">
              <div className="study-sidebar-title">
                <Target size={16} aria-hidden="true" />
                <span>课程筛选</span>
              </div>
              <span className="study-course-count">{allTopicCount} 个考点</span>
            </div>

            <div className="study-course-list" role="group" aria-label="考点课程筛选">
              <button
                type="button"
                className={`study-course-btn${selectedCourse === '' ? ' active' : ''}`}
                aria-pressed={selectedCourse === ''}
                onClick={() => handleSelectCourse('')}
              >
                <span className="study-course-name">全部课程</span>
                <span className="study-course-count">{allTopicCount}</span>
              </button>
              {catalog.courses.map((course) => {
                const active = selectedCourse === course.id
                return (
                  <button
                    key={course.id}
                    type="button"
                    className={`study-course-btn${active ? ' active' : ''}`}
                    aria-pressed={active}
                    onClick={() => handleSelectCourse(course.id)}
                  >
                    <span className="study-course-name">{course.name}</span>
                    <span className="study-course-count">
                      {courseTopicCounts.get(course.id) ?? 0}
                    </span>
                  </button>
                )
              })}
            </div>

            {catalog.courses.length === 0 ? (
              <p className="study-course-hint">当前暂未收录课程，有题后会自动汇总考点</p>
            ) : null}
          </aside>

          <section className="panel study-main" aria-label="考点列表">
            <div className="study-panel-head">
              <div className="study-panel-title-wrap">
                <h2 className="study-panel-title">
                  <Target size={18} aria-hidden="true" />
                  <span>考点清单</span>
                </h2>
                <p className="study-panel-desc">
                  考点由已收录题目的知识点汇总而来，点击可前往找题页查看
                </p>
              </div>
              <div className="study-panel-actions">
                <span className="study-badge study-badge-blue">{selectedCourseName}</span>
                <span className="study-badge">共 {derivedTopics.length} 个考点</span>
                {knowledgeKeyword ? (
                  <button
                    type="button"
                    className="study-inline-btn"
                    onClick={() => update({ q: undefined })}
                  >
                    清空关键词
                  </button>
                ) : null}
              </div>
            </div>

            {derivedTopics.length === 0 ? (
              <div className="study-empty-wrap">
                {knowledgeKeyword ? (
                  <Empty
                    title="没有找到匹配的考点"
                    detail={`当前关键词“${knowledgeKeyword}”下没有对应考点，可以清空筛选或切回刷题查看设置。`}
                  >
                    <div className="study-actions-row">
                      <button
                        type="button"
                        className="btn primary"
                        onClick={() => update({ q: undefined })}
                      >
                        查看当前全部考点
                      </button>
                      <a
                        className="btn"
                        href={href(
                          '/review',
                          selectedCourse ? { course: selectedCourse } : undefined,
                        )}
                      >
                        切回刷题
                      </a>
                    </div>
                  </Empty>
                ) : (
                  <Empty
                    title="当前暂无可刷的考点"
                    detail="当前还没有收录带知识点标注的题目，暂没有可刷的考点。"
                  >
                    <div className="study-actions-row">
                      <a
                        className="btn primary"
                        href={href(
                          '/review',
                          selectedCourse ? { course: selectedCourse } : undefined,
                        )}
                      >
                        切回刷题
                      </a>
                      <a className="btn" href={href('/practice')}>
                        去题库找题
                      </a>
                    </div>
                  </Empty>
                )}
              </div>
            ) : (
              <div className="study-topic-grid">
                {derivedTopics.map((topic) => {
                  const courseHint =
                    !selectedCourse && topic.courses.size > 0
                      ? Array.from(topic.courses).slice(0, 2).join('、')
                      : ''
                  return (
                    <a
                      key={topic.name}
                      className="study-topic-card"
                      href={href('/practice', { q: topic.name })}
                    >
                      <div className="study-topic-info">
                        <span className="study-topic-name">{topic.name}</span>
                        <span className="study-topic-sub">
                          关联 {topic.count} 题
                          {topic.realExamCount > 0 ? `，含 ${topic.realExamCount} 道真题` : ''}
                          {courseHint ? `，涉及 ${courseHint}` : ''}
                        </span>
                      </div>
                      <ChevronRight
                        size={18}
                        className="study-topic-arrow"
                        aria-hidden="true"
                      />
                    </a>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      )}
    </Page>
  )
}
