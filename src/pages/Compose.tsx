import { useMemo, type ReactNode } from 'react';
import { AlertCircle, ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { Empty, Page, href, useSite } from '../core/Site';
import { PaperBuilder } from './PaperBuilder';
import QuickPaper from './QuickPaper';
import { PaperQuestionCard } from './PaperQuestionCard';
import { PaperSubnav, type CatalogQuestion } from './PaperSubnav';
import './practice.css';

export default function Compose(): ReactNode {
  const {
    params,
    update,
    notify,
    catalog,
    favorites,
    toggleFavorite,
    basket,
    toggleBasket,
    clearBasket,
  } = useSite();

  const isHistory = params.history === '1';
  const classic = import.meta.env.MODE === 'classic';
  const quick = classic && !isHistory && params.mode === 'quick';
  const isManual = !isHistory && params.mode === 'manual';
  const scope: 'real' | 'mixed' = params.scope === 'mixed' ? 'mixed' : 'real';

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

  const questionMap = useMemo(() => {
    const map = new Map<string, CatalogQuestion>();
    for (const q of catalog.questions) {
      map.set(q.id, q);
    }
    return map;
  }, [catalog.questions]);

  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const selectedQuestions = useMemo(() => {
    const list: CatalogQuestion[] = [];
    for (const id of basket) {
      const found = questionMap.get(id);
      if (found) list.push(found);
    }
    return list;
  }, [basket, questionMap]);

  const unmatchedCount = basket.length - selectedQuestions.length;

  const manualKindStats = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of selectedQuestions) {
      counts.set(q.kind, (counts.get(q.kind) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [selectedQuestions]);

  function handleRemoveFromBasket(id: string): void {
    toggleBasket(id);
    notify('已从备选题目中移出');
  }

  function handleToggleFavorite(id: string): void {
    const existed = favoriteSet.has(id);
    toggleFavorite(id);
    notify(existed ? '已取消收藏' : '已加入我的收藏');
  }

  function handleClearBasket(): void {
    clearBasket();
    notify('已清空手动挑题清单');
  }

  const pageRight = isHistory ? (
    <div className="a3-compose-header-actions">
      <a className="btn primary" href={href('/compose')}>
        回到智能组卷
      </a>
    </div>
  ) : (
    <div className="a3-compose-header-actions">
      {classic && <a className="btn primary" href={href('/compose', quick ? {} : {mode:'quick',course:params.course})}>
        {quick ? '回到智能组卷' : '快速成卷'}
      </a>}
      <a className="btn" href={href('/practice')}>
        <Pencil size={15} aria-hidden="true" />
        <span>去题库找题</span>
      </a>
    </div>
  );

  return (
    <Page title="找题组卷" sub={<PaperSubnav />} right={pageRight}>
      <div className="a3-root">
        {quick ? <div className="pp-page"><div className="pp-content"><QuickPaper /></div></div> : isHistory ? (
          <div className="panel a3-empty-panel">
            <Empty
              title="暂无历史试卷"
              detail="历史存档功能尚未开放，在本机保存的试卷结构配置不会计入历史试卷"
            >
              <div className="a3-empty-actions">
                <a className="btn primary" href={href('/compose')}>
                  回到智能组卷
                </a>
                <a className="btn" href={href('/practice')}>
                  去题库找题
                </a>
              </div>
            </Empty>
          </div>
        ) : (
          <>
            <div className="a3-toolbar" role="region" aria-label="组卷方式与题源范围">
              <div className="a3-tabs-scroll">
                <div className="tabs a3-tabs-inner" role="tablist" aria-label="组卷模式">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isManual}
                    className={!isManual ? 'active' : undefined}
                    onClick={() => update({ mode: undefined, history: undefined })}
                  >
                    智能组卷
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isManual}
                    className={isManual ? 'active' : undefined}
                    onClick={() => update({ mode: 'manual', history: undefined })}
                  >
                    <span>手动挑题</span>
                    {basket.length > 0 ? (
                      <span className="a3-subnav-count">{basket.length}</span>
                    ) : null}
                  </button>
                </div>
              </div>

              <div className="a3-segmented-wrap">
                <div className="segmented" role="group" aria-label="组卷题源范围">
                  <button
                    type="button"
                    className={scope === 'real' ? 'active' : undefined}
                    aria-pressed={scope === 'real'}
                    onClick={() => update({ scope: undefined })}
                  >
                    真题组卷
                  </button>
                  <button
                    type="button"
                    className={scope === 'mixed' ? 'active' : undefined}
                    aria-pressed={scope === 'mixed'}
                    onClick={() => update({ scope: 'mixed' })}
                  >
                    真题+模拟题
                  </button>
                </div>
              </div>
            </div>

            {isManual ? (
              <section className="a3-main" aria-label="手动挑题清单">
                <div className="panel a3-manual-summary">
                  <div className="a3-manual-stats">
                    <span>
                      已选备选题目{' '}
                      <strong className="a3-result-count">
                        {selectedQuestions.length}
                      </strong>{' '}
                      道
                    </span>
                    {manualKindStats.map(([kind, count]) => (
                      <span key={kind} className="a3-ai-badge">
                        {kind} {count}
                      </span>
                    ))}
                    {unmatchedCount > 0 ? (
                      <span className="a3-ai-badge">
                        另有 {unmatchedCount} 条记录未在当前题库匹配
                      </span>
                    ) : null}
                  </div>

                  <div className="a3-manual-actions">
                    <a className="btn primary" href={href('/practice')}>
                      <ArrowLeft size={15} aria-hidden="true" />
                      <span>返回题库选题</span>
                    </a>
                    {basket.length > 0 ? (
                      <button
                        type="button"
                        className="btn"
                        onClick={handleClearBasket}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        <span>清空已选</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                {selectedQuestions.length > 0 ? (
                  <>
                    <div className="a3-question-list">
                      {selectedQuestions.map((question, index) => (
                        <PaperQuestionCard
                          key={question.id}
                          question={question}
                          index={index}
                          courseName={courseNameMap.get(question.courseId)}
                          material={materialMap.get(question.materialId)}
                          inBasket
                          isFavorite={favoriteSet.has(question.id)}
                          basketMode="remove"
                          onToggleBasket={handleRemoveFromBasket}
                          onToggleFavorite={handleToggleFavorite}
                        />
                      ))}
                    </div>

                    <div className="a3-notice-bar">
                      <AlertCircle size={16} aria-hidden="true" />
                      <span>
                        {classic ? <a className="btn primary" href={href('/compose',{ mode:'quick' })}>用已选题组卷与打印</a> : '成卷导出与排版打印尚未开放，当前支持在题库中挑题、收藏与管理备选题目。'}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="panel a3-empty-panel">
                    <Empty
                      title="还没有挑选题目"
                      detail="在找题页将题目加入组卷后，会汇总展示在这里，方便逐题核对、查看解析或移出备选"
                    >
                      <div className="a3-empty-actions">
                        <a className="btn primary" href={href('/practice')}>
                          返回题库选题
                        </a>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => update({ mode: undefined, history: undefined })}
                        >
                          切换到智能组卷
                        </button>
                      </div>
                    </Empty>
                  </div>
                )}
              </section>
            ) : (
              <PaperBuilder scope={scope} />
            )}
          </>
        )}
      </div>
    </Page>
  );
}
