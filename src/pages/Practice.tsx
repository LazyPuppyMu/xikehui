import { useMemo, useState, type ReactNode } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { Empty, Page, SearchBox, href, useSite } from '../core/Site';
import { courseTerms, matchesSearchTokens } from '../core/search';
import { hasRealAnswer } from '../core/studyMemory';
import { groupTopicsByModule } from '../core/taxonomy';
import { PaperQuestionCard } from './PaperQuestionCard';
import { DEFAULT_QUESTION_KINDS, PaperSubnav } from './PaperSubnav';
import './practice.css';

const PAGE_SIZE = 20;

function parsePageParam(raw: string | undefined): number {
  const n = Number.parseInt(raw || '1', 10);
  return Number.isFinite(n) && n >= 1 ? n : 1;
}

function buildPageNumbers(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: Array<number | 'ellipsis'> = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('ellipsis');
  for (let i = start; i <= end; i += 1) pages.push(i);
  if (end < total - 1) pages.push('ellipsis');
  pages.push(total);
  return pages;
}

type SourceFilter = '' | '真题' | '练习题';

function normalizeSource(value: string | undefined): SourceFilter {
  if (value === '真题' || value === '练习题') return value;
  return '';
}

export default function Practice(): ReactNode {
  const {
    params,
    update,
    notify,
    catalog,
    favorites,
    toggleFavorite,
    basket,
    toggleBasket,
  } = useSite();

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [topicQuery, setTopicQuery] = useState('');
  const [openModules, setOpenModules] = useState<Set<string>>(() => new Set());

  const queryText = (params.q ?? '').trim();
  const activeCourse = params.course ?? '';
  const activeMaterial = params.material ?? '';
  const activeSource = normalizeSource(params.source);
  const activeKind = params.kind ?? '';
  const activeTopic = params.topic ?? '';
  const hasAnsOnly = params.hasAns === '1';

  const courseNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const course of catalog.courses) {
      map.set(course.id, course.name);
    }
    return map;
  }, [catalog.courses]);

  const materialMap = useMemo(() => {
    const map = new Map<string, (typeof catalog.materials)[number]>();
    for (const item of catalog.materials) {
      map.set(item.id, item);
    }
    return map;
  }, [catalog.materials]);

  const available = useMemo(() => {
    const ids = new Set(catalog.questions.map(q => q.courseId));
    return catalog.courses.filter(course => ids.has(course.id));
  }, [catalog.courses, catalog.questions]);
  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);
  const basketSet = useMemo(() => new Set(basket), [basket]);

  const scopeQuestions = useMemo(() => {
    return catalog.questions.filter((q) => {
      if (activeMaterial && q.materialId !== activeMaterial) return false;
      if (activeCourse && q.courseId !== activeCourse) return false;
      if (activeSource && q.source !== activeSource) return false;
      if (!queryText) return true;
      return matchesSearchTokens(queryText, [
        q.stem, q.kind, q.source, courseTerms(courseNameMap.get(q.courseId)),
        materialMap.get(q.materialId)?.title, ...q.topics, ...q.choices,
      ]);
    });
  }, [
    catalog.questions,
    activeMaterial,
    activeCourse,
    activeSource,
    queryText,
    courseNameMap,
    materialMap,
  ]);

  const kindOptions = useMemo(() => {
    if (catalog.questions.length === 0) {
      return DEFAULT_QUESTION_KINDS.map((kind) => ({
        label: kind,
        count: null as number | null,
      }));
    }

    const counts = new Map<string, number>();
    for (const q of scopeQuestions) {
      if (activeTopic && !q.topics.includes(activeTopic)) continue;
      counts.set(q.kind, (counts.get(q.kind) ?? 0) + 1);
    }

    const allKinds = new Set(counts.keys());
    if (activeKind) allKinds.add(activeKind);

    return Array.from(allKinds).map((kind) => ({
      label: kind,
      count: counts.get(kind) ?? 0,
    }));
  }, [catalog.questions, scopeQuestions, activeKind, activeTopic]);

  const topicOptions = useMemo(() => {
    if (catalog.questions.length === 0) return [];

    const counts = new Map<string, number>();
    for (const q of scopeQuestions) {
      if (activeKind && q.kind !== activeKind) continue;
      for (const topic of q.topics) {
        counts.set(topic, (counts.get(topic) ?? 0) + 1);
      }
    }

    const allTopics = new Set(counts.keys());
    if (activeTopic) allTopics.add(activeTopic);

    return Array.from(allTopics).map((topic) => ({
      label: topic,
      count: counts.get(topic) ?? 0,
    }));
  }, [catalog.questions, scopeQuestions, activeKind, activeTopic]);

  const topicModules = useMemo(() => {
    const q = topicQuery.trim().normalize('NFKC').toLowerCase();
    const filtered = q
      ? topicOptions.filter((t) => t.label.normalize('NFKC').toLowerCase().includes(q))
      : topicOptions;
    return groupTopicsByModule(filtered);
  }, [topicOptions, topicQuery]);

  const linkedLibrary = useMemo(() => {
    if (!activeCourse && !activeTopic) return null;
    const matched = catalog.materials.filter((m) => {
      if (activeCourse && m.courseId !== activeCourse) return false;
      if (activeTopic) {
        const hay = [m.title, ...(m.topics ?? [])].join(' ');
        if (!hay.includes(activeTopic)) return false;
      }
      return true;
    });
    if (matched.length > 0) {
      return {
        count: matched.length,
        url: href('/library', {
          course: activeCourse || undefined,
          q: activeTopic || undefined,
        }),
      };
    }
    if (activeCourse) {
      const cCount = catalog.materials.filter((m) => m.courseId === activeCourse).length;
      if (cCount > 0) {
        return {
          count: cCount,
          url: href('/library', { course: activeCourse }),
        };
      }
    }
    return null;
  }, [catalog.materials, activeCourse, activeTopic]);

  function toggleModule(modName: string): void {
    setOpenModules((prev) => {
      const next = new Set(prev);
      if (next.has(modName)) next.delete(modName);
      else next.add(modName);
      return next;
    });
  }

  const realAnsCount = useMemo(() => {
    return scopeQuestions.filter((q) => {
      if (activeKind && q.kind !== activeKind) return false;
      if (activeTopic && !q.topics.includes(activeTopic)) return false;
      return hasRealAnswer(q);
    }).length;
  }, [scopeQuestions, activeKind, activeTopic]);

  const filteredQuestions = useMemo(() => {
    return scopeQuestions.filter((q) => {
      if (activeKind && q.kind !== activeKind) return false;
      if (activeTopic && !q.topics.includes(activeTopic)) return false;
      if (hasAnsOnly && !hasRealAnswer(q)) return false;
      return true;
    });
  }, [scopeQuestions, activeKind, activeTopic, hasAnsOnly]);

  const totalPages = Math.max(1, Math.ceil(filteredQuestions.length / PAGE_SIZE));
  const currentPage = Math.min(parsePageParam(params.page), totalPages);
  const pagedQuestions = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredQuestions.slice(start, start + PAGE_SIZE);
  }, [filteredQuestions, currentPage]);

  const goToPage = (nextPage: number): void => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    update({ page: clamped <= 1 ? undefined : String(clamped) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeFilterCount =
    (activeMaterial ? 1 : 0) +
    (queryText ? 1 : 0) +
    (activeCourse ? 1 : 0) +
    (activeSource ? 1 : 0) +
    (activeKind ? 1 : 0) +
    (activeTopic ? 1 : 0) +
    (hasAnsOnly ? 1 : 0);

  const sidebarFilterCount = (activeKind ? 1 : 0) + (activeTopic ? 1 : 0);

  function clearAllFilters(): void {
    update({
      material: undefined,
      q: undefined,
      course: undefined,
      source: undefined,
      kind: undefined,
      topic: undefined,
      hasAns: undefined,
      page: undefined,
    });
  }

  function handleSelectCourse(courseId: string | undefined): void {
    update({
      material: undefined,
      course: courseId,
      topic: undefined,
      page: undefined,
    });
  }

  function handleSelectSource(nextSource: SourceFilter): void {
    update({
      material: undefined,
      source: nextSource || undefined,
      page: undefined,
    });
  }

  function handleSelectKind(nextKind: string | undefined): void {
    update({
      kind: nextKind === activeKind ? undefined : nextKind,
      page: undefined,
    });
  }

  function handleSelectTopic(nextTopic: string | undefined): void {
    update({
      topic: nextTopic === activeTopic ? undefined : nextTopic,
      page: undefined,
    });
  }

  function handleToggleBasket(id: string): void {
    const existed = basketSet.has(id);
    toggleBasket(id);
    notify(existed ? '已从备选组卷移出' : '已加入手动组卷备选');
  }

  function handleToggleFavorite(id: string): void {
    const existed = favoriteSet.has(id);
    toggleFavorite(id);
    notify(existed ? '已取消收藏' : '已加入我的收藏');
  }

  const activeCourseName = activeCourse
    ? courseNameMap.get(activeCourse) ?? activeCourse
    : '';

  const pageRight = (
    <div className="a3-page-right">
      <SearchBox placeholder="搜索题干、考点或题型" label="搜索" />
      <a className="btn a3-ai-entry" href={href('/agent')}>
        <Sparkles size={15} aria-hidden="true" />
        <span>AI 找题</span>
        <span className="a3-ai-badge">筹备中</span>
      </a>
    </div>
  );

  return (
    <Page title="找题组卷" sub={<PaperSubnav />} right={pageRight}>
      <div className="a3-root">
        <div className="a3-toolbar" role="region" aria-label="课程与题目来源筛选">
          <div className="a3-tabs-scroll">
            <div className="tabs a3-tabs-inner" role="tablist" aria-label="课程筛选">
              <button
                type="button"
                role="tab"
                aria-selected={!activeCourse}
                className={!activeCourse ? 'active' : undefined}
                onClick={() => handleSelectCourse(undefined)}
              >
                全部课程
              </button>
              {available.map((course) => {
                const isSelected = activeCourse === course.id;
                return (
                  <button
                    key={course.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={isSelected ? 'active' : undefined}
                    onClick={() => handleSelectCourse(course.id)}
                  >
                    {course.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="a3-segmented-wrap">
            <div className="segmented" role="group" aria-label="题目来源筛选">
              <button
                type="button"
                className={activeSource === '' ? 'active' : undefined}
                aria-pressed={activeSource === ''}
                onClick={() => handleSelectSource('')}
              >
                全部题目
              </button>
              <button
                type="button"
                className={activeSource === '真题' ? 'active' : undefined}
                aria-pressed={activeSource === '真题'}
                onClick={() => handleSelectSource('真题')}
              >
                真题
              </button>
              <button
                type="button"
                className={activeSource === '练习题' ? 'active' : undefined}
                aria-pressed={activeSource === '练习题'}
                onClick={() => handleSelectSource('练习题')}
              >
                练习题
              </button>
            </div>
          </div>
        </div>

        <div className="a3-mobile-filter-bar">
          <button
            type="button"
            className="btn a3-mobile-filter-btn"
            aria-expanded={mobileFilterOpen}
            aria-controls="a3-practice-sidebar"
            onClick={() => setMobileFilterOpen((prev) => !prev)}
          >
            <span className="a3-mobile-filter-left">
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>
                题型与知识点筛选
                {sidebarFilterCount > 0 ? `（已选 ${sidebarFilterCount} 项）` : ''}
              </span>
            </span>
            {mobileFilterOpen ? (
              <ChevronUp size={16} aria-hidden="true" />
            ) : (
              <ChevronDown size={16} aria-hidden="true" />
            )}
          </button>
        </div>

        <div className="a3-layout">
          {mobileFilterOpen && (
            <div
              className="a3-drawer-backdrop"
              aria-hidden="true"
              onClick={() => setMobileFilterOpen(false)}
            />
          )}
          <aside
            id="a3-practice-sidebar"
            className={`sidebar a3-sidebar${mobileFilterOpen ? ' a3-sidebar-open' : ' a3-sidebar-collapsed'}`}
            aria-label="题型与知识点筛选"
          >
            <div className="a3-drawer-scroll">
            <div className="a3-side-head">
              <h2 className="a3-side-title">筛选条件</h2>
              {sidebarFilterCount > 0 ? (
                <button
                  type="button"
                  className="text-link a3-clear-link"
                  onClick={() => update({ kind: undefined, topic: undefined, page: undefined })}
                >
                  重置
                </button>
              ) : null}
            </div>

            <div className="a3-side-section">
              <span className="a3-side-label">题型</span>
              <div className="a3-filter-list">
                <button
                  type="button"
                  className={`a3-filter-item${!activeKind ? ' active' : ''}`}
                  aria-pressed={!activeKind}
                  onClick={() => update({ kind: undefined })}
                >
                  <span className="a3-filter-item-main">全部题型</span>
                  {catalog.questions.length > 0 ? (
                    <span className="a3-filter-count">
                      {
                        scopeQuestions.filter(
                          (q) => !activeTopic || q.topics.includes(activeTopic)
                        ).length
                      }
                    </span>
                  ) : null}
                </button>

                {kindOptions.map((item) => {
                  const isActive = activeKind === item.label;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      className={`a3-filter-item${isActive ? ' active' : ''}`}
                      aria-pressed={isActive}
                      onClick={() => handleSelectKind(item.label)}
                    >
                      <span className="a3-filter-item-main">{item.label}</span>
                      {item.count !== null ? (
                        <span className="a3-filter-count">{item.count}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="a3-side-divider" />

            <div className="a3-side-section">
              <span className="a3-side-label">知识点（按模块）</span>
              {topicOptions.length > 0 ? (
                <div className="a3-module-wrap">
                  <input
                    type="search"
                    className="a3-mini-input"
                    value={topicQuery}
                    onChange={(e) => setTopicQuery(e.target.value)}
                    placeholder="筛考点名称..."
                    aria-label="筛选考点"
                  />
                  <div className="a3-topic-chips">
                    <button
                      type="button"
                      className={`a3-topic-chip${!activeTopic ? ' active' : ''}`}
                      aria-pressed={!activeTopic}
                      onClick={() => update({ topic: undefined })}
                    >
                      全部知识点
                    </button>
                  </div>
                  <div className="a3-module-list">
                    {topicModules.map((mod, idx) => {
                      const hasSelected = mod.items.some((i) => i.label === activeTopic);
                      const isExpanded =
                        Boolean(topicQuery.trim()) ||
                        hasSelected ||
                        openModules.has(mod.module) ||
                        (openModules.size === 0 && idx < 2);
                      return (
                        <div key={mod.module} className="a3-module-group">
                          <button
                            type="button"
                            className="a3-module-head"
                            aria-expanded={isExpanded}
                            onClick={() => toggleModule(mod.module)}
                          >
                            <span className="a3-module-name">{mod.module}</span>
                            <span className="a3-module-meta">
                              <span>{mod.items.length}</span>
                              {isExpanded ? <ChevronUp size={13} aria-hidden="true" /> : <ChevronDown size={13} aria-hidden="true" />}
                            </span>
                          </button>
                          {isExpanded && (
                            <div className="a3-topic-chips a3-module-body">
                              {mod.items.map((item) => {
                                const isActive = activeTopic === item.label;
                                return (
                                  <button
                                    key={item.label}
                                    type="button"
                                    className={`a3-topic-chip${isActive ? ' active' : ''}`}
                                    aria-pressed={isActive}
                                    onClick={() => handleSelectTopic(item.label)}
                                  >
                                    <span>{item.label}</span>
                                    <span className="a3-filter-count">{item.count}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <>
                  <div className="a3-topic-chips">
                    <button
                      type="button"
                      className="a3-topic-chip active"
                      aria-pressed="true"
                      onClick={() => update({ topic: undefined })}
                    >
                      全部知识点
                    </button>
                  </div>
                  <p className="a3-side-note">
                    {catalog.questions.length === 0
                      ? '收录题目后将按课程汇总对应考点'
                      : '当前课程下暂未标注知识点'}
                  </p>
                </>
              )}
            </div>

            <div className="a3-side-divider" />

            <div className="a3-side-basket">
              <div className="a3-side-basket-row">
                <span>已选组卷题目</span>
                <span className="a3-side-basket-num">{basket.length} 题</span>
              </div>
              <a
                className="btn a3-side-basket-link"
                href={href('/compose', { mode: 'manual' })}
              >
                去手动挑题
              </a>
            </div>
            </div>
            <div className="a3-drawer-foot">
              <button
                type="button"
                className="btn"
                onClick={clearAllFilters}
              >
                重置
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={() => setMobileFilterOpen(false)}
              >
                查看 {filteredQuestions.length} 道题
              </button>
            </div>
          </aside>

          <section className="a3-main" aria-label="题目列表">
            <div className="a3-status-bar">
              <div className="a3-result-summary">
                <span>
                  {catalog.questions.length === 0 ? (
                    <>
                      题库当前收录 <span className="a3-result-count">0</span> 道题
                    </>
                  ) : (
                    <>
                      共找到 <span className="a3-result-count">{filteredQuestions.length}</span> 道题
                    </>
                  )}
                </span>
                <label className="a3-has-ans-toggle">
                  <input
                    type="checkbox"
                    checked={hasAnsOnly}
                    onChange={(e) => update({ hasAns: e.target.checked ? '1' : undefined, page: undefined })}
                  />
                  <span>仅看有标准答案（{realAnsCount}）</span>
                </label>
                {linkedLibrary ? (
                  <a className="text-link a3-link-library" href={linkedLibrary.url}>
                    <BookOpen size={13} aria-hidden="true" />
                    <span>看相关资料/真题（{linkedLibrary.count} 份）</span>
                  </a>
                ) : null}
              </div>

              {activeFilterCount > 0 ? (
                <div className="a3-active-filters" aria-label="当前筛选条件">
                  {activeMaterial ? (
                    <button
                      type="button"
                      className="a3-active-pill"
                      aria-label="取消仅看本卷"
                      onClick={() => update({ material: undefined })}
                    >
                      <span title={materialMap.get(activeMaterial)?.title}>
                        {materialMap.get(activeMaterial)?.title ?? '未找到对应资料'}
                      </span>
                      <X size={13} aria-hidden="true" />
                    </button>
                  ) : null}
                  {queryText ? (
                    <button
                      type="button"
                      className="a3-active-pill"
                      onClick={() => update({ q: undefined })}
                    >
                      <span title={queryText}>关键词 {queryText}</span>
                      <X size={13} aria-hidden="true" />
                    </button>
                  ) : null}
                  {activeCourse ? (
                    <button
                      type="button"
                      className="a3-active-pill"
                      onClick={() => update({ course: undefined, topic: undefined })}
                    >
                      <span>{activeCourseName}</span>
                      <X size={13} aria-hidden="true" />
                    </button>
                  ) : null}
                  {activeSource ? (
                    <button
                      type="button"
                      className="a3-active-pill"
                      onClick={() => update({ source: undefined })}
                    >
                      <span>{activeSource}</span>
                      <X size={13} aria-hidden="true" />
                    </button>
                  ) : null}
                  {activeKind ? (
                    <button
                      type="button"
                      className="a3-active-pill"
                      onClick={() => update({ kind: undefined })}
                    >
                      <span>{activeKind}</span>
                      <X size={13} aria-hidden="true" />
                    </button>
                  ) : null}
                  {activeTopic ? (
                    <button
                      type="button"
                      className="a3-active-pill"
                      onClick={() => update({ topic: undefined })}
                    >
                      <span>{activeTopic}</span>
                      <X size={13} aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="text-link a3-clear-link"
                    onClick={clearAllFilters}
                  >
                    清除条件
                  </button>
                </div>
              ) : null}
            </div>

            {filteredQuestions.length > 0 ? (
              <>
              <div className="a3-question-list">
                {pagedQuestions.map((question, index) => (
                  <PaperQuestionCard
                    key={question.id}
                    question={question}
                    index={(currentPage - 1) * PAGE_SIZE + index}
                    courseName={courseNameMap.get(question.courseId)}
                    material={materialMap.get(question.materialId)}
                    inBasket={basketSet.has(question.id)}
                    isFavorite={favoriteSet.has(question.id)}
                    onToggleBasket={handleToggleBasket}
                    onToggleFavorite={handleToggleFavorite}
                    onSelectTopic={(topic) => handleSelectTopic(topic)}
                  />
                ))}
              </div>
              {totalPages > 1 && (
                <nav className="a3-pagination" aria-label="题库分页">
                  <button
                    type="button"
                    className="btn a3-page-btn"
                    disabled={currentPage <= 1}
                    onClick={() => goToPage(currentPage - 1)}
                  >
                    上一页
                  </button>
                  <div className="a3-page-nums">
                    {buildPageNumbers(currentPage, totalPages).map((entry, idx) =>
                      entry === 'ellipsis' ? (
                        <span key={`el-${idx}`} className="a3-page-ellipsis" aria-hidden="true">…</span>
                      ) : (
                        <button
                          key={entry}
                          type="button"
                          className={`a3-page-num${entry === currentPage ? ' active' : ''}`}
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
                    className="btn a3-page-btn"
                    disabled={currentPage >= totalPages}
                    onClick={() => goToPage(currentPage + 1)}
                  >
                    下一页
                  </button>
                  <span className="a3-page-info">
                    第 {currentPage} / {totalPages} 页
                  </span>
                </nav>
              )}
              </>
            ) : (
              <div className="panel a3-empty-panel">
                <Empty
                  title={
                    catalog.questions.length === 0
                      ? activeFilterCount > 0
                        ? '暂无符合当前条件的题目'
                        : '题库尚未收录题目'
                      : '没有找到符合条件的题目'
                  }
                  detail={
                    catalog.questions.length === 0
                      ? activeFilterCount > 0
                        ? '当前题库还没有收录题目，你仍可切换筛选条件，或先前往组卷页配置试卷结构'
                        : '目前还没有可检索的题目，可以先去组卷页调整结构配置，待题目收录后再来筛选'
                      : '可以放宽关键词，或切换课程、来源与题型条件后再试'
                  }
                >
                  <div className="a3-empty-actions">
                    {activeFilterCount > 0 ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={clearAllFilters}
                      >
                        清除条件
                      </button>
                    ) : null}
                    <a className="btn primary" href={href('/compose')}>
                      去智能组卷
                    </a>
                  </div>
                </Empty>
              </div>
            )}
          </section>
        </div>
      </div>
    </Page>
  );
}
