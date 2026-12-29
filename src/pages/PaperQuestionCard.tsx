import { useState, type ReactNode } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Flag,
  Plus,
  Trash2,
} from 'lucide-react';
import { href, useSite } from '../core/Site';
import { originalLink } from '../core/model';
import type { CatalogMaterial, CatalogQuestion } from './PaperSubnav';

export interface PaperQuestionCardProps {
  question: CatalogQuestion;
  index: number;
  courseName?: string;
  material?: CatalogMaterial;
  inBasket: boolean;
  isFavorite: boolean;
  basketMode?: 'toggle' | 'remove';
  onToggleBasket: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onSelectTopic?: (topic: string) => void;
}

const CHOICE_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

function hasLeadingLetter(text: string): boolean {
  return /^[A-Z][\.\u3001\)\s]/i.test(text.trim());
}

export function PaperQuestionCard({
  question,
  index,
  courseName,
  material,
  inBasket,
  isFavorite,
  basketMode = 'toggle',
  onToggleBasket,
  onToggleFavorite,
  onSelectTopic,
}: PaperQuestionCardProps): ReactNode {
  const [expanded, setExpanded] = useState(false);
  const { resolveCampusAccess } = useSite();
  const answerPanelId = `a3-answer-${question.id}-${index}`;
  const orderLabel = String(index + 1).padStart(2, '0');

  const sourceUrl = material && originalLink(material.url, question.page)
  const sourceAccess = sourceUrl ? resolveCampusAccess(sourceUrl, material?.id) : null
  const sourceLabel = material
    ? question.page > 0
      ? `${material.title} 第 ${question.page} 页`
      : material.title
    : question.page > 0
      ? `原卷第 ${question.page} 页`
      : '来源暂未关联原卷';

  return (
    <article className="panel a3-q-card">
      <div className="a3-q-head">
        <div className="a3-q-meta">
          <span className="a3-q-index" aria-label={`第 ${index + 1} 题`}>
            {orderLabel}
          </span>
          <span className="a3-q-tag a3-q-tag-kind">{question.kind}</span>
          <span className="a3-q-tag">{question.source}</span>
          {courseName ? <span className="a3-q-tag">{courseName}</span> : null}
          {question.topics.map((topic) =>
            onSelectTopic ? (
              <button
                key={topic}
                type="button"
                className="a3-q-tag a3-q-tag-topic"
                onClick={() => onSelectTopic(topic)}
              >
                {topic}
              </button>
            ) : (
              <span key={topic} className="a3-q-tag">
                {topic}
              </span>
            )
          )}
        </div>

        <div className="a3-q-actions">
          {basketMode === 'remove' ? (
            <button
              type="button"
              className="a3-q-action-btn remove"
              onClick={() => onToggleBasket(question.id)}
            >
              <Trash2 size={14} aria-hidden="true" />
              <span>移出备选</span>
            </button>
          ) : (
            <button
              type="button"
              className={`a3-q-action-btn${inBasket ? ' active' : ''}`}
              aria-pressed={inBasket}
              onClick={() => onToggleBasket(question.id)}
            >
              {inBasket ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Plus size={14} aria-hidden="true" />
              )}
              <span>{inBasket ? '已入卷' : '加入组卷'}</span>
            </button>
          )}

          <button
            type="button"
            className={`a3-q-action-btn${isFavorite ? ' active' : ''}`}
            aria-pressed={isFavorite}
            onClick={() => onToggleFavorite(question.id)}
          >
            <Bookmark
              size={14}
              aria-hidden="true"
              fill={isFavorite ? 'currentColor' : 'none'}
            />
            <span>{isFavorite ? '已收藏' : '收藏'}</span>
          </button>
        </div>
      </div>

      <div className="a3-q-stem">{question.stem}</div>

      {question.choices.length > 0 ? (
        <ul className="a3-q-choices" aria-label="题目选项">
          {question.choices.map((choice, idx) => {
            const letter = CHOICE_LETTERS[idx] ?? String(idx + 1);
            const showLetter = !hasLeadingLetter(choice);
            return (
              <li key={`${question.id}-c-${idx}`} className="a3-q-choice">
                {showLetter ? (
                  <span className="a3-q-choice-letter" aria-hidden="true">
                    {letter}
                  </span>
                ) : null}
                <span>{choice}</span>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div id={answerPanelId} className="a3-answer-reveal" aria-hidden={!expanded} inert={!expanded}>
        <div>
          <div className="a3-q-answer-panel">
            <div className="a3-q-answer-block">
              <span className="a3-q-answer-label">参考答案</span>
              <p className="a3-q-answer-text">
                {question.answer.trim() ? question.answer : '暂未附参考答案'}
              </p>
            </div>
            <div className="a3-q-answer-block">
              <span className="a3-q-answer-label">{question.source === '真题' ? '习课会整理解析' : '解析说明'}</span>
              <p className="a3-q-answer-text">
                {question.explanation.trim() ? question.explanation : '暂未附解析说明'}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="a3-q-foot">
        <div className="a3-q-foot-left">
          <button
            type="button"
            className="a3-q-toggle-btn"
            aria-expanded={expanded}
            aria-controls={answerPanelId}
            onClick={() => setExpanded((prev) => !prev)}
          >
            {expanded ? (
              <ChevronUp size={15} aria-hidden="true" />
            ) : (
              <ChevronDown size={15} aria-hidden="true" />
            )}
            <span>{expanded ? '收起答案与解析' : '查看答案与解析'}</span>
          </button>

          <span className="a3-q-source">
            <BookOpen size={14} aria-hidden="true" />
            {sourceAccess?.action === 'open' ? (
              <a className="text-link" href={sourceAccess.href} target="_blank" rel="noopener noreferrer">
                {sourceLabel}
              </a>
            ) : sourceAccess?.action === 'login' ? (
              <a className="text-link" href={sourceAccess.href} title={sourceAccess.reason}>
                {sourceLabel}（{sourceAccess.label}）
              </a>
            ) : sourceAccess?.action === 'blocked' ? (
              <span title={sourceAccess.reason}>
                {sourceLabel}（{sourceAccess.label}）
              </span>
            ) : (
              <span>{sourceLabel}</span>
            )}
          </span>
        </div>

        <a className="a3-q-report" href={href('/contact')}>
          <Flag size={13} aria-hidden="true" />
          <span>题目报错</span>
        </a>
      </div>
    </article>
  );
}
