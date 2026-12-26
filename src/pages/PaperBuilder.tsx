import { useMemo, useState, type ReactNode } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Minus,
  Plus,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { href, useSite } from '../core/Site';

export interface PaperSectionConfig {
  id: string;
  label: string;
  count: number;
  score: number;
}

interface SavedComposeConfig {
  sections: PaperSectionConfig[];
  duration: number;
  savedAt: string;
}

export interface PaperBuilderProps {
  scope: 'real' | 'mixed';
}

const PREF_CONFIG_KEY = 'a3_compose_config_v1';
const MAX_SECTIONS = 8;
const MIN_COUNT = 0;
const MAX_COUNT = 50;
const MIN_SCORE = 1;
const MAX_SCORE = 50;
const MIN_DURATION = 15;
const MAX_DURATION = 240;
const DURATION_STEP = 5;
const MAX_DRAFT_LENGTH = 600;
const DURATION_PRESETS = [60, 90, 120, 150] as const;
const EXTRA_KIND_NAMES = ['多选题', '简答题', '判断题', '综合题', '应用题', '分析题'] as const;

const DEFAULT_SECTIONS: readonly PaperSectionConfig[] = [
  { id: 'single', label: '单选题', count: 5, score: 2 },
  { id: 'blank', label: '填空题', count: 5, score: 2 },
  { id: 'calc', label: '计算题', count: 8, score: 8 },
  { id: 'proof', label: '证明题', count: 2, score: 8 },
];

const DEFAULT_DURATION = 120;

function cloneDefaultSections(): PaperSectionConfig[] {
  return DEFAULT_SECTIONS.map((item) => ({ ...item }));
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function parseSavedConfig(raw: string | undefined): SavedComposeConfig | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const obj = parsed as Record<string, unknown>;
    if (!Array.isArray(obj.sections) || obj.sections.length === 0) return null;

    const sections: PaperSectionConfig[] = [];
    for (let i = 0; i < obj.sections.length && i < MAX_SECTIONS; i += 1) {
      const entry: unknown = obj.sections[i];
      if (typeof entry !== 'object' || entry === null) return null;
      const item = entry as Record<string, unknown>;
      if (typeof item.id !== 'string' || !item.id.trim()) return null;
      if (typeof item.label !== 'string') return null;
      if (typeof item.count !== 'number' || typeof item.score !== 'number') return null;

      sections.push({
        id: item.id.slice(0, 32),
        label: item.label.trim().slice(0, 16) || `题型 ${i + 1}`,
        count: clampInt(item.count, MIN_COUNT, MAX_COUNT),
        score: clampInt(item.score, MIN_SCORE, MAX_SCORE),
      });
    }

    if (sections.length === 0) return null;
    const duration =
      typeof obj.duration === 'number'
        ? clampInt(obj.duration, MIN_DURATION, MAX_DURATION)
        : DEFAULT_DURATION;
    const savedAt = typeof obj.savedAt === 'string' ? obj.savedAt : '';

    return { sections, duration, savedAt };
  } catch {
    return null;
  }
}

function formatSavedTime(date: Date): string {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  return `${month}月${day}日 ${hour}时${minute}分`;
}

function formatSectionShortName(label: string): string {
  const trimmed = label.trim();
  if (!trimmed) return '未命名';
  if (trimmed.length >= 2 && trimmed.endsWith('题')) {
    return trimmed.slice(0, -1);
  }
  return trimmed;
}

function isSameConfig(
  aSections: readonly PaperSectionConfig[],
  aDuration: number,
  bSections: readonly PaperSectionConfig[],
  bDuration: number
): boolean {
  if (aDuration !== bDuration || aSections.length !== bSections.length) return false;
  for (let i = 0; i < aSections.length; i += 1) {
    const left = aSections[i];
    const right = bSections[i];
    if (!left || !right) return false;
    if (
      left.label !== right.label ||
      left.count !== right.count ||
      left.score !== right.score
    ) {
      return false;
    }
  }
  return true;
}

// Key only the digit that changed. Rapid edits keep the stepper, its focus and the live region intact.
function Tally({ value }: { value: number }) {
  return <span className="a3-tally">
    {String(value).split('').map((digit, i, digits) =>
      <span key={`${digits.length - i}-${digit}`}>{digit}</span>
    )}
  </span>;
}

export function PaperBuilder({ scope }: PaperBuilderProps): ReactNode {
  const { params, update, catalog, preferences, setPreference, notify } = useSite();

  const savedConfig = useMemo(
    () => parseSavedConfig(preferences[PREF_CONFIG_KEY]),
    [preferences]
  );

  const [sections, setSections] = useState<PaperSectionConfig[]>(() =>
    savedConfig ? savedConfig.sections.map((item) => ({ ...item })) : cloneDefaultSections()
  );
  const [duration, setDuration] = useState<number>(() =>
    savedConfig ? savedConfig.duration : DEFAULT_DURATION
  );
  const [draft, setDraft] = useState<string>('');
  const [editorOpen, setEditorOpen] = useState(false);
  const [mobileTemplatesOpen, setMobileTemplatesOpen] = useState(false);

  const selectedCourseId = params.course ?? '';
  const selectedCourse = useMemo(
    () => catalog.courses.find((course) => course.id === selectedCourseId),
    [catalog.courses, selectedCourseId]
  );

  const availablePoolCount = useMemo(() => {
    return catalog.questions.filter((q) => {
      if (selectedCourse && q.courseId !== selectedCourse.id) return false;
      if (scope === 'real' && q.source !== '真题') return false;
      return true;
    }).length;
  }, [catalog.questions, selectedCourse, scope]);

  const totalCount = useMemo(
    () => sections.reduce((sum, item) => sum + item.count, 0),
    [sections]
  );
  const totalScore = useMemo(
    () => sections.reduce((sum, item) => sum + item.count * item.score, 0),
    [sections]
  );

  const isDefault = useMemo(
    () => isSameConfig(sections, duration, DEFAULT_SECTIONS, DEFAULT_DURATION),
    [sections, duration]
  );

  const matchesSaved = useMemo(
    () =>
      savedConfig
        ? isSameConfig(sections, duration, savedConfig.sections, savedConfig.duration)
        : false,
    [sections, duration, savedConfig]
  );

  const savedSummary = useMemo(() => {
    if (!savedConfig) return null;
    const sCount = savedConfig.sections.reduce((sum, item) => sum + item.count, 0);
    const sScore = savedConfig.sections.reduce(
      (sum, item) => sum + item.count * item.score,
      0
    );
    return {
      count: sCount,
      score: sScore,
      duration: savedConfig.duration,
      savedAt: savedConfig.savedAt,
    };
  }, [savedConfig]);

  function updateSection(id: string, patch: Partial<PaperSectionConfig>): void {
    setSections((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        return {
          ...item,
          label: patch.label !== undefined ? patch.label.slice(0, 16) : item.label,
          count:
            patch.count !== undefined
              ? clampInt(patch.count, MIN_COUNT, MAX_COUNT)
              : item.count,
          score:
            patch.score !== undefined
              ? clampInt(patch.score, MIN_SCORE, MAX_SCORE)
              : item.score,
        };
      })
    );
  }

  function handleAddSection(): void {
    if (sections.length >= MAX_SECTIONS) {
      notify(`最多配置 ${MAX_SECTIONS} 个题型`);
      return;
    }
    const existingLabels = new Set(sections.map((item) => item.label));
    const nextLabel =
      EXTRA_KIND_NAMES.find((name) => !existingLabels.has(name)) ??
      `自定题型 ${sections.length + 1}`;
    const nextId = `custom-${Date.now()}-${sections.length}`;
    setSections((prev) => [
      ...prev,
      { id: nextId, label: nextLabel, count: 2, score: 5 },
    ]);
  }

  function handleRemoveSection(id: string): void {
    if (sections.length <= 1) return;
    setSections((prev) => prev.filter((item) => item.id !== id));
  }

  function handleSaveConfig(): void {
    const cleaned = sections.map((item, idx) => ({
      ...item,
      label: item.label.trim() || `题型 ${idx + 1}`,
      count: clampInt(item.count, MIN_COUNT, MAX_COUNT),
      score: clampInt(item.score, MIN_SCORE, MAX_SCORE),
    }));
    const nextTotal = cleaned.reduce((sum, item) => sum + item.count, 0);
    if (nextTotal <= 0) {
      notify('请至少配置 1 道题目后再保存');
      return;
    }
    const payload: SavedComposeConfig = {
      sections: cleaned,
      duration: clampInt(duration, MIN_DURATION, MAX_DURATION),
      savedAt: formatSavedTime(new Date()),
    };
    setSections(cleaned);
    setPreference(PREF_CONFIG_KEY, JSON.stringify(payload));
    notify('配置已保存到本机，不会写入历史试卷');
  }

  function handleRestoreSaved(): void {
    if (!savedConfig) return;
    setSections(savedConfig.sections.map((item) => ({ ...item })));
    setDuration(savedConfig.duration);
    notify('已恢复本机保存的配置');
  }

  function handleResetDefault(): void {
    setSections(cloneDefaultSections());
    setDuration(DEFAULT_DURATION);
    notify('已恢复通用默认配置');
  }

  function handleCourseSelect(courseId: string | undefined): void {
    update({ course: courseId });
    setMobileTemplatesOpen(false);
  }

  const scopeLabel = scope === 'real' ? '真题组卷' : '真题+模拟题';

  const summaryTitlePrefix = useMemo(() => {
    if (savedConfig && matchesSaved && !isDefault) return '已保存试卷结构';
    if (isDefault) return '通用试卷结构';
    return '当前试卷结构';
  }, [savedConfig, matchesSaved, isDefault]);

  const summaryTitle = `${summaryTitlePrefix}（${totalScore} 分 / ${duration} 分钟）`;

  const sectionSummaryLine = useMemo(
    () =>
      sections
        .map(
          (item) =>
            `${formatSectionShortName(item.label)} ${item.count}×${item.score} 分`
        )
        .join(' · '),
    [sections]
  );

  return (
    <>
      <div className="a3-mobile-filter-bar">
        <button
          type="button"
          className="btn a3-mobile-filter-btn"
          aria-expanded={mobileTemplatesOpen}
          aria-controls="a3-compose-sidebar"
          onClick={() => setMobileTemplatesOpen((prev) => !prev)}
        >
          <span className="a3-mobile-filter-left">
            <Layers size={15} aria-hidden="true" />
            <span>
              课程模板 {selectedCourse ? selectedCourse.name : '通用可调结构'}
            </span>
          </span>
          {mobileTemplatesOpen ? (
            <ChevronUp size={16} aria-hidden="true" />
          ) : (
            <ChevronDown size={16} aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="a3-layout">
        <aside
          id="a3-compose-sidebar"
          className={`sidebar a3-sidebar${mobileTemplatesOpen ? '' : ' a3-sidebar-collapsed'}`}
          aria-label="按课程选择组卷模板"
        >
          <div className="a3-side-head">
            <h2 className="a3-side-title">按课程选模板</h2>
          </div>

          <div className="a3-side-section">
            <div className="a3-filter-list" role="list">
              <button
                type="button"
                className={`a3-filter-item${!selectedCourse ? ' active' : ''}`}
                aria-pressed={!selectedCourse}
                onClick={() => handleCourseSelect(undefined)}
              >
                <span className="a3-filter-item-main">通用可调结构</span>
                <span className="a3-filter-count">默认</span>
              </button>

              {catalog.courses.map((course) => {
                const isActive = selectedCourse?.id === course.id;
                return (
                  <button
                    key={course.id}
                    type="button"
                    className={`a3-filter-item${isActive ? ' active' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => handleCourseSelect(course.id)}
                  >
                    <span className="a3-filter-item-main">{course.name}</span>
                    <span className="a3-filter-count">无模板</span>
                  </button>
                );
              })}
            </div>

            <div className="a3-template-status">
              通用模板不代表本校题型与分值。
            </div>
          </div>

          <div className="a3-side-divider" />

          <div className="a3-side-basket">
            <div className="a3-side-basket-row">
              <span>当前题源模式</span>
              <span className="a3-side-basket-num">{scopeLabel}</span>
            </div>
            <div className="a3-side-basket-row">
              <span>题库可用题量</span>
              <span className="a3-side-basket-num">{availablePoolCount} 题</span>
            </div>
          </div>
        </aside>

        <div className="a3-main">
          <section className="panel a3-summary-card" aria-labelledby="a3-builder-heading">
            <div className="a3-summary-bar">
              <div className="a3-summary-info">
                <div className="a3-panel-title-wrap">
                  <h2 id="a3-builder-heading" className="a3-summary-title">
                    {summaryTitle}
                  </h2>
                  {selectedCourse ? (
                    <span className="a3-ai-badge">{selectedCourse.name}</span>
                  ) : null}
                  {savedConfig && matchesSaved ? (
                    <span className="a3-ai-badge">已存本机</span>
                  ) : null}
                </div>
                <p className="a3-summary-line" aria-live="polite">
                  {sectionSummaryLine}
                </p>
              </div>

              <button
                type="button"
                className="btn primary a3-summary-toggle"
                aria-expanded={editorOpen}
                aria-controls="a3-builder-editor"
                onClick={() => setEditorOpen((prev) => !prev)}
              >
                <span>{editorOpen ? '收起设置' : '调整结构'}</span>
                {editorOpen ? (
                  <ChevronUp size={16} aria-hidden="true" />
                ) : (
                  <ChevronDown size={16} aria-hidden="true" />
                )}
              </button>
            </div>

            {editorOpen ? (
            <div id="a3-builder-editor" className="a3-builder-editor">
              <div className="a3-editor-toolbar">
                <div className="a3-notice-bar a3-editor-notice">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>
                    默认配置为通用可调结构，不代表任何学校或课程的真实试卷题型与分值。
                  </span>
                </div>

                <button
                  type="button"
                  className="btn a3-add-section-btn"
                  disabled={sections.length >= MAX_SECTIONS}
                  onClick={handleAddSection}
                >
                  <Plus size={15} aria-hidden="true" />
                  <span>新增题型</span>
                </button>
              </div>

            <div className="a3-metrics-row" aria-live="polite">
              <div className="a3-metric-box">
                <span className="a3-metric-label">总题量</span>
                <div className="a3-metric-value">
                  <Tally value={totalCount} />
                  <span className="a3-metric-unit">题</span>
                </div>
              </div>
              <div className="a3-metric-box">
                <span className="a3-metric-label">试卷总分</span>
                <div className="a3-metric-value">
                  <Tally value={totalScore} />
                  <span className="a3-metric-unit">分</span>
                </div>
              </div>
              <div className="a3-metric-box">
                <span className="a3-metric-label">考试时长</span>
                <div className="a3-metric-value">
                  <Tally value={duration} />
                  <span className="a3-metric-unit">分钟</span>
                </div>
              </div>
            </div>

            <div className="a3-struct-table">
              <div className="a3-struct-head" aria-hidden="true">
                <span>题型</span>
                <span>题量（0 至 50）</span>
                <span>每题分值（1 至 50）</span>
                <span style={{ textAlign: 'right' }}>小计</span>
                <span />
              </div>

              {sections.map((item, idx) => {
                const subtotal = item.count * item.score;
                return (
                  <div key={item.id} className="a3-struct-row">
                    <div className="a3-struct-cell-kind">
                      <label
                        className="a3-struct-cell-label"
                        htmlFor={`a3-kind-${item.id}`}
                      >
                        题型名称
                      </label>
                      <input
                        id={`a3-kind-${item.id}`}
                        type="text"
                        className="a3-kind-input"
                        value={item.label}
                        maxLength={16}
                        aria-label={`第 ${idx + 1} 项题型名称`}
                        onChange={(e) =>
                          updateSection(item.id, { label: e.target.value })
                        }
                      />
                    </div>

                    <div>
                      <label
                        className="a3-struct-cell-label"
                        htmlFor={`a3-count-${item.id}`}
                      >
                        题量（0 至 50）
                      </label>
                      <div className="a3-stepper">
                        <button
                          type="button"
                          className="a3-stepper-btn"
                          aria-label={`减少${item.label || '题型'}题量`}
                          disabled={item.count <= MIN_COUNT}
                          onClick={() =>
                            updateSection(item.id, { count: item.count - 1 })
                          }
                        >
                          <Minus size={14} aria-hidden="true" />
                        </button>
                        <input
                          id={`a3-count-${item.id}`}
                          type="number"
                          inputMode="numeric"
                          min={MIN_COUNT}
                          max={MAX_COUNT}
                          className="a3-stepper-input"
                          aria-label={`${item.label || '题型'}题量`}
                          value={item.count}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const parsed = raw === '' ? 0 : Number.parseInt(raw, 10);
                            updateSection(item.id, {
                              count: Number.isNaN(parsed) ? 0 : parsed,
                            });
                          }}
                        />
                        <button
                          type="button"
                          className="a3-stepper-btn"
                          aria-label={`增加${item.label || '题型'}题量`}
                          disabled={item.count >= MAX_COUNT}
                          onClick={() =>
                            updateSection(item.id, { count: item.count + 1 })
                          }
                        >
                          <Plus size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        className="a3-struct-cell-label"
                        htmlFor={`a3-score-${item.id}`}
                      >
                        每题分值（1 至 50）
                      </label>
                      <div className="a3-stepper">
                        <button
                          type="button"
                          className="a3-stepper-btn"
                          aria-label={`减少${item.label || '题型'}每题分值`}
                          disabled={item.score <= MIN_SCORE}
                          onClick={() =>
                            updateSection(item.id, { score: item.score - 1 })
                          }
                        >
                          <Minus size={14} aria-hidden="true" />
                        </button>
                        <input
                          id={`a3-score-${item.id}`}
                          type="number"
                          inputMode="numeric"
                          min={MIN_SCORE}
                          max={MAX_SCORE}
                          className="a3-stepper-input"
                          aria-label={`${item.label || '题型'}每题分值`}
                          value={item.score}
                          onChange={(e) => {
                            const raw = e.target.value;
                            const parsed =
                              raw === '' ? MIN_SCORE : Number.parseInt(raw, 10);
                            updateSection(item.id, {
                              score: Number.isNaN(parsed) ? MIN_SCORE : parsed,
                            });
                          }}
                        />
                        <button
                          type="button"
                          className="a3-stepper-btn"
                          aria-label={`增加${item.label || '题型'}每题分值`}
                          disabled={item.score >= MAX_SCORE}
                          onClick={() =>
                            updateSection(item.id, { score: item.score + 1 })
                          }
                        >
                          <Plus size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="a3-struct-cell-sub">
                      <span className="a3-struct-cell-label">小计</span>
                      <span className="a3-subtotal">{subtotal} 分</span>
                    </div>

                    <div className="a3-struct-cell-remove">
                      <button
                        type="button"
                        className="a3-row-remove"
                        aria-label={`删除${item.label || '题型'}`}
                        disabled={sections.length <= 1}
                        onClick={() => handleRemoveSection(item.id)}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="a3-duration-box">
              <div className="a3-duration-left">
                <Clock size={16} aria-hidden="true" />
                <label htmlFor="a3-exam-duration">考试时长（15 至 240 分钟）</label>
              </div>

              <div className="a3-duration-controls">
                <div className="a3-preset-row" role="group" aria-label="常用考试时长">
                  {DURATION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`a3-preset-btn${duration === preset ? ' active' : ''}`}
                      aria-pressed={duration === preset}
                      onClick={() => setDuration(preset)}
                    >
                      {preset} 分钟
                    </button>
                  ))}
                </div>

                <div className="a3-stepper a3-duration-stepper">
                  <button
                    type="button"
                    className="a3-stepper-btn"
                    aria-label="减少 5 分钟"
                    disabled={duration <= MIN_DURATION}
                    onClick={() =>
                      setDuration((prev) =>
                        clampInt(prev - DURATION_STEP, MIN_DURATION, MAX_DURATION)
                      )
                    }
                  >
                    <Minus size={14} aria-hidden="true" />
                  </button>
                  <input
                    id="a3-exam-duration"
                    type="number"
                    inputMode="numeric"
                    min={MIN_DURATION}
                    max={MAX_DURATION}
                    step={DURATION_STEP}
                    className="a3-stepper-input"
                    value={duration}
                    onChange={(e) => {
                      const parsed = Number.parseInt(e.target.value, 10);
                      setDuration(
                        Number.isNaN(parsed)
                          ? MIN_DURATION
                          : clampInt(parsed, MIN_DURATION, MAX_DURATION)
                      );
                    }}
                  />
                  <button
                    type="button"
                    className="a3-stepper-btn"
                    aria-label="增加 5 分钟"
                    disabled={duration >= MAX_DURATION}
                    onClick={() =>
                      setDuration((prev) =>
                        clampInt(prev + DURATION_STEP, MIN_DURATION, MAX_DURATION)
                      )
                    }
                  >
                    <Plus size={14} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>

            <div className="a3-config-actions">
              <div className="a3-config-btns">
                <button
                  type="button"
                  className="btn primary"
                  disabled={totalCount <= 0}
                  onClick={handleSaveConfig}
                >
                  <Save size={15} aria-hidden="true" />
                  <span>保存配置到本机</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={!savedConfig || matchesSaved}
                  onClick={handleRestoreSaved}
                >
                  <span>恢复已保存配置</span>
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={isDefault}
                  onClick={handleResetDefault}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  <span>恢复默认配置</span>
                </button>
              </div>
            </div>

            <p className="a3-saved-hint">
              本机仅保存题型、题量、分值与时长配置，不会生成试卷，也不会进入历史试卷。
              {savedSummary
                ? ` 当前已存配置共 ${savedSummary.count} 题、${savedSummary.score} 分、${savedSummary.duration} 分钟${savedSummary.savedAt ? `，保存于 ${savedSummary.savedAt}` : ''}。`
                : ''}
            </p>
            </div>
            ) : null}
          </section>

          <section className="panel a3-draft-panel" aria-labelledby="a3-draft-heading">
            <div className="a3-draft-head">
              <h2 id="a3-draft-heading" className="a3-panel-title">
                自定义组卷
              </h2>
              <span
                className={`a3-draft-counter${draft.length >= 540 ? ' near-limit' : ''}`}
                aria-live="polite"
              >
                {draft.length} / {MAX_DRAFT_LENGTH}
              </span>
            </div>

            <label className="sr-only" htmlFor="a3-compose-draft">
              自定义组卷要求
            </label>
            <textarea
              id="a3-compose-draft"
              className="a3-draft-textarea"
              maxLength={MAX_DRAFT_LENGTH}
              value={draft}
              placeholder="输入侧重章节、难度或题型要求（仅本次保留）"
              onChange={(e) => setDraft(e.target.value.slice(0, MAX_DRAFT_LENGTH))}
            />

            <div className="a3-generate-bar">
              <div className="a3-generate-note">
                <AlertCircle size={16} aria-hidden="true" />
                <span>智能出卷尚未开放，可先保存结构配置或改用手动挑题。</span>
                {draft.length > 0 ? (
                  <button
                    type="button"
                    className="text-link a3-clear-link"
                    onClick={() => setDraft('')}
                  >
                    清空内容
                  </button>
                ) : null}
              </div>

              <div className="a3-generate-btns">
                <button
                  type="button"
                  className="btn primary"
                  disabled
                  aria-disabled="true"
                >
                  智能出卷未开放
                </button>
                <a className="btn" href={href('/compose', { mode: 'manual' })}>
                  改用手动挑题
                </a>
              </div>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
