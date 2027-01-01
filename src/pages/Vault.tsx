import { useEffect, useMemo, useState } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react'
import { Empty, Page, href, useSite } from '../core/Site'
import { StudyAnswer } from './StudyAnswer'
import './study.css'

type VaultTab = 'mistakes' | 'favorites' | 'knowledge' | 'profile' | 'contribute'

interface LocalNote {
  id: string
  title: string
  content: string
  courseId: string
  updatedAt: string
}

interface NoteDraft {
  editingId: string | null
  title: string
  content: string
  courseId: string
}

type PendingDiscard =
  | { kind: 'close' }
  | { kind: 'new' }
  | { kind: 'edit'; note: LocalNote }
  | { kind: 'tab'; tab: VaultTab }

const PREF_NOTES = 'vault.notes'
const PREF_DRAFT = 'vault.noteDraft'
const MAX_NOTES = 20
const MAX_TITLE_LEN = 40
const MAX_CONTENT_LEN = 600

const VAULT_TABS: { id: VaultTab; label: string }[] = [
  { id: 'mistakes', label: '错题本' },
  { id: 'favorites', label: '我的收藏' },
  { id: 'knowledge', label: '个人知识库' },
  { id: 'profile', label: '学习档案' },
  { id: 'contribute', label: '贡献资料' },
]

const CONTRIBUTE_STEPS = [
  {
    step: 1,
    name: '准备资料',
    desc: '整理本人笔记或可公开分享的材料，确认页码完整',
  },
  {
    step: 2,
    name: '等待开放',
    desc: '在线上传与审核暂未开放，本页仅作投稿说明',
  },
  {
    step: 3,
    name: '核对收录',
    desc: '开放后再按说明核对清晰度、来源与隐私脱敏',
  },
  {
    step: 4,
    name: '归档展示',
    desc: '核对通过后按课程归档展示',
  },
]

const CONTRIBUTE_CHECKS: {
  id: string
  title: string
  summary: string
  items: { id: string; text: string }[]
}[] = [
  {
    id: 'source',
    title: '来源与授权自查',
    summary: '确认资料可合法公开分享',
    items: [
      {
        id: 'src-1',
        text: '资料为本人整理的复习笔记、公开课程材料或已获允许分享的内容',
      },
      {
        id: 'src-2',
        text: '不包含未授权的商业题库、完整教材扫描件或标明禁止外传的课件',
      },
      {
        id: 'src-3',
        text: '已写清对应课程名称、学期与是否附带参考答案，方便后续核对分类',
      },
    ],
  },
  {
    id: 'privacy',
    title: '隐私与脱敏自查',
    summary: '避免泄露个人或他人信息',
    items: [
      {
        id: 'pri-1',
        text: '已检查文档页眉、页脚、文件名与批注，清除姓名、学号、班级和手机号',
      },
      {
        id: 'pri-2',
        text: '已遮挡试卷或截图中的考号、二维码、邮箱以及私人聊天记录',
      },
      {
        id: 'pri-3',
        text: '未包含他人未公开的授课录音、课堂照片或个人账号页面截图',
      },
    ],
  },
  {
    id: 'quality',
    title: '清晰度与格式自查',
    summary: '减少重复返工',
    items: [
      {
        id: 'qua-1',
        text: '扫描或拍照页面方向一致、文字清晰、无大面积反光和缺页',
      },
      {
        id: 'qua-2',
        text: '同一份资料已按顺序整理，避免零散图片和含糊文件名',
      },
    ],
  },
]

function normalizeTab(value: string | undefined): VaultTab {
  if (
    value === 'favorites' ||
    value === 'knowledge' ||
    value === 'profile' ||
    value === 'contribute' ||
    value === 'mistakes'
  ) {
    return value
  }
  return 'mistakes'
}

function formatDate(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseNotes(raw: string | undefined): LocalNote[] {
  if (!raw) return []
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const valid: LocalNote[] = []
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue
      const rec = item as Record<string, unknown>
      if (
        typeof rec.id === 'string' &&
        typeof rec.title === 'string' &&
        typeof rec.content === 'string'
      ) {
        valid.push({
          id: rec.id,
          title: rec.title.slice(0, MAX_TITLE_LEN),
          content: rec.content.slice(0, MAX_CONTENT_LEN),
          courseId: typeof rec.courseId === 'string' ? rec.courseId : '',
          updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : '',
        })
      }
      if (valid.length >= MAX_NOTES) break
    }
    return valid
  } catch {
    return []
  }
}

function parseDraft(raw: string | undefined): NoteDraft | null {
  if (!raw) return null
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    const rec = parsed as Record<string, unknown>
    const title = typeof rec.title === 'string' ? rec.title.slice(0, MAX_TITLE_LEN) : ''
    const content =
      typeof rec.content === 'string' ? rec.content.slice(0, MAX_CONTENT_LEN) : ''
    if (!title.trim() && !content.trim()) return null
    return {
      editingId: typeof rec.editingId === 'string' ? rec.editingId : null,
      title,
      content,
      courseId: typeof rec.courseId === 'string' ? rec.courseId : '',
    }
  } catch {
    return null
  }
}

function tabIcon(id: VaultTab) {
  switch (id) {
    case 'mistakes':
      return <RotateCcw size={16} aria-hidden="true" />
    case 'favorites':
      return <Bookmark size={16} aria-hidden="true" />
    case 'knowledge':
      return <FileText size={16} aria-hidden="true" />
    case 'profile':
      return <User size={16} aria-hidden="true" />
    case 'contribute':
      return <Upload size={16} aria-hidden="true" />
  }
}

export default function Vault() {
  const {
    params,
    go,
    notify,
    catalog,
    favorites,
    toggleFavorite,
    basket,
    toggleBasket,
    mistakeIds,
    removeMistake,
    clearMistakes,
    preferences,
    setPreference,
  } = useSite()

  const activeTab = normalizeTab(params.tab)

  const [favCourseFilter, setFavCourseFilter] = useState('')
  const [mistakeCourseFilter, setMistakeCourseFilter] = useState('')
  const [confirmClearMistakes, setConfirmClearMistakes] = useState(false)
  const [revealedIds, setRevealedIds] = useState<string[]>([])

  const notes = useMemo(() => parseNotes(preferences[PREF_NOTES]), [preferences])
  const savedDraft = useMemo(() => parseDraft(preferences[PREF_DRAFT]), [preferences])

  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draftTitle, setDraftTitle] = useState('')
  const [draftContent, setDraftContent] = useState('')
  const [draftCourseId, setDraftCourseId] = useState('')
  const [formError, setFormError] = useState('')
  const [confirmingSave, setConfirmingSave] = useState(false)
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null)
  const [pendingDiscard, setPendingDiscard] = useState<PendingDiscard | null>(null)

  const [openChecks, setOpenChecks] = useState<string[]>([])
  const [checkedItems, setCheckedItems] = useState<string[]>([])

  const courseMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const c of catalog.courses) {
      map.set(c.id, c.name)
    }
    return map
  }, [catalog.courses])

  const questionMap = useMemo(() => {
    const map = new Map(catalog.questions.map((q) => [q.id, q]))
    return map
  }, [catalog.questions])

  const materialMap = useMemo(() => {
    const map = new Map(catalog.materials.map((m) => [m.id, m]))
    return map
  }, [catalog.materials])

  const mistakeQuestions = useMemo(
    () =>
      mistakeIds.flatMap((id) => {
        const q = questionMap.get(id)
        return q ? [q] : []
      }),
    [mistakeIds, questionMap],
  )

  const mistakeCourses = useMemo(() => {
    const seen = new Set<string>()
    const list: { id: string; name: string }[] = []
    for (const q of mistakeQuestions) {
      if (!seen.has(q.courseId)) {
        seen.add(q.courseId)
        const name = courseMap.get(q.courseId)
        if (name) list.push({ id: q.courseId, name })
      }
    }
    return list
  }, [mistakeQuestions, courseMap])

  const effectiveMistakeCourse = useMemo(() => {
    if (!mistakeCourseFilter) return ''
    return mistakeCourses.some((c) => c.id === mistakeCourseFilter) ? mistakeCourseFilter : ''
  }, [mistakeCourseFilter, mistakeCourses])

  const filteredMistakes = useMemo(() => {
    if (!effectiveMistakeCourse) return mistakeQuestions
    return mistakeQuestions.filter((q) => q.courseId === effectiveMistakeCourse)
  }, [mistakeQuestions, effectiveMistakeCourse])

  const basketSet = useMemo(() => new Set(basket), [basket])
  const revealedSet = useMemo(() => new Set(revealedIds), [revealedIds])

  const favoriteQuestions = useMemo(
    () =>
      favorites.flatMap((id) => {
        const q = questionMap.get(id)
        return q ? [q] : []
      }),
    [favorites, questionMap],
  )

  const missingFavoriteIds = useMemo(
    () => favorites.filter((id) => !questionMap.has(id)),
    [favorites, questionMap],
  )

  const favoriteCourses = useMemo(() => {
    const seen = new Set<string>()
    const list: { id: string; name: string }[] = []
    for (const q of favoriteQuestions) {
      if (!seen.has(q.courseId)) {
        seen.add(q.courseId)
        const name = courseMap.get(q.courseId)
        if (name) list.push({ id: q.courseId, name })
      }
    }
    return list
  }, [favoriteQuestions, courseMap])

  const effectiveFavCourse = useMemo(() => {
    if (!favCourseFilter) return ''
    return favoriteCourses.some((c) => c.id === favCourseFilter) ? favCourseFilter : ''
  }, [favCourseFilter, favoriteCourses])

  const filteredFavorites = useMemo(() => {
    if (!effectiveFavCourse) return favoriteQuestions
    return favoriteQuestions.filter((q) => q.courseId === effectiveFavCourse)
  }, [favoriteQuestions, effectiveFavCourse])

  const isEditorDirty = useMemo(() => {
    if (!editorOpen) return false
    if (editingId === null) {
      return draftTitle.trim().length > 0 || draftContent.trim().length > 0
    }
    const orig = notes.find((n) => n.id === editingId)
    if (!orig) return draftTitle.trim().length > 0 || draftContent.trim().length > 0
    return (
      draftTitle !== orig.title ||
      draftContent !== orig.content ||
      draftCourseId !== orig.courseId
    )
  }, [editorOpen, editingId, draftTitle, draftContent, draftCourseId, notes])

  // 防止刷新或关闭页面导致未保存笔记误丢
  useEffect(() => {
    if (!isEditorDirty) return
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isEditorDirty])

  // 短笔记立即暂存，切换栏目时不会因组件卸载而取消最后一笔修改。
  useEffect(() => {
    if (!editorOpen || !isEditorDirty) return
    const payload: NoteDraft = {
      editingId,
      title: draftTitle,
      content: draftContent,
      courseId: draftCourseId,
    }
    setPreference(PREF_DRAFT, JSON.stringify(payload))
  }, [editorOpen, isEditorDirty, editingId, draftTitle, draftContent, draftCourseId, setPreference])

  const applyDiscardAndRun = (action: PendingDiscard) => {
    setPendingDiscard(null)
    setConfirmingSave(false)
    setFormError('')
    setPreference(PREF_DRAFT, '')
    if (action.kind === 'close') {
      setEditorOpen(false)
      setEditingId(null)
      setDraftTitle('')
      setDraftContent('')
      setDraftCourseId('')
    } else if (action.kind === 'new') {
      setEditorOpen(true)
      setEditingId(null)
      setDraftTitle('')
      setDraftContent('')
      setDraftCourseId('')
    } else if (action.kind === 'edit') {
      setEditorOpen(true)
      setEditingId(action.note.id)
      setDraftTitle(action.note.title)
      setDraftContent(action.note.content)
      setDraftCourseId(action.note.courseId)
    } else if (action.kind === 'tab') {
      setEditorOpen(false)
      setEditingId(null)
      setDraftTitle('')
      setDraftContent('')
      setDraftCourseId('')
      go('/vault', action.tab === 'mistakes' ? undefined : { tab: action.tab })
    }
  }

  const requestNewNote = () => {
    if (notes.length >= MAX_NOTES) {
      notify(`本机最多保存 ${MAX_NOTES} 条文字笔记`)
      return
    }
    if (isEditorDirty) {
      setPendingDiscard({ kind: 'new' })
      return
    }
    setEditorOpen(true)
    setEditingId(null)
    setDraftTitle('')
    setDraftContent('')
    setDraftCourseId('')
    setFormError('')
    setConfirmingSave(false)
    setPendingDiscard(null)
  }

  const requestEditNote = (note: LocalNote) => {
    if (isEditorDirty && editingId !== note.id) {
      setPendingDiscard({ kind: 'edit', note })
      return
    }
    setEditorOpen(true)
    setEditingId(note.id)
    setDraftTitle(note.title)
    setDraftContent(note.content)
    setDraftCourseId(note.courseId)
    setFormError('')
    setConfirmingSave(false)
    setPendingDiscard(null)
  }

  const requestCloseEditor = () => {
    if (isEditorDirty) {
      setPendingDiscard({ kind: 'close' })
      return
    }
    applyDiscardAndRun({ kind: 'close' })
  }

  const handleRestoreDraft = () => {
    if (!savedDraft) return
    setEditorOpen(true)
    setEditingId(savedDraft.editingId)
    setDraftTitle(savedDraft.title)
    setDraftContent(savedDraft.content)
    setDraftCourseId(savedDraft.courseId)
    setFormError('')
    setConfirmingSave(false)
    setPendingDiscard(null)
    notify('已恢复上次未保存的草稿')
  }

  const handleClearSavedDraft = () => {
    setPreference(PREF_DRAFT, '')
    notify('已清除暂存草稿')
  }

  const handleRequestSave = (event: FormEvent) => {
    event.preventDefault()
    const cleanTitle = draftTitle.trim()
    const cleanContent = draftContent.trim()
    if (!cleanTitle) {
      setFormError('请先填写笔记标题')
      setConfirmingSave(false)
      return
    }
    if (cleanTitle.length > MAX_TITLE_LEN) {
      setFormError(`标题不能超过 ${MAX_TITLE_LEN} 个字`)
      setConfirmingSave(false)
      return
    }
    if (!cleanContent) {
      setFormError('请填写笔记正文内容')
      setConfirmingSave(false)
      return
    }
    if (cleanContent.length > MAX_CONTENT_LEN) {
      setFormError(`正文不能超过 ${MAX_CONTENT_LEN} 个字`)
      setConfirmingSave(false)
      return
    }
    if (editingId === null && notes.length >= MAX_NOTES) {
      setFormError(`本机最多保存 ${MAX_NOTES} 条笔记，可先清理旧笔记`)
      setConfirmingSave(false)
      return
    }
    setFormError('')
    setConfirmingSave(true)
  }

  const handleConfirmSave = () => {
    const cleanTitle = draftTitle.trim().slice(0, MAX_TITLE_LEN)
    const cleanContent = draftContent.trim().slice(0, MAX_CONTENT_LEN)
    const today = formatDate(new Date())
    let nextNotes: LocalNote[]
    if (editingId) {
      const exists = notes.some((n) => n.id === editingId)
      if (exists) {
        nextNotes = notes.map((n) =>
          n.id === editingId
            ? {
                ...n,
                title: cleanTitle,
                content: cleanContent,
                courseId: draftCourseId,
                updatedAt: today,
              }
            : n,
        )
      } else {
        const created: LocalNote = {
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          title: cleanTitle,
          content: cleanContent,
          courseId: draftCourseId,
          updatedAt: today,
        }
        nextNotes = [created, ...notes].slice(0, MAX_NOTES)
      }
    } else {
      const created: LocalNote = {
        id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: cleanTitle,
        content: cleanContent,
        courseId: draftCourseId,
        updatedAt: today,
      }
      nextNotes = [created, ...notes].slice(0, MAX_NOTES)
    }
    setPreference(PREF_NOTES, JSON.stringify(nextNotes))
    setPreference(PREF_DRAFT, '')
    setEditorOpen(false)
    setEditingId(null)
    setDraftTitle('')
    setDraftContent('')
    setDraftCourseId('')
    setConfirmingSave(false)
    setPendingDiscard(null)
    setFormError('')
    notify('笔记已保存到当前浏览器')
  }

  const handleConfirmDelete = (id: string) => {
    const nextNotes = notes.filter((n) => n.id !== id)
    setPreference(PREF_NOTES, JSON.stringify(nextNotes))
    setDeletingNoteId(null)
    if (editingId === id) {
      setEditorOpen(false)
      setEditingId(null)
      setDraftTitle('')
      setDraftContent('')
      setDraftCourseId('')
      setPreference(PREF_DRAFT, '')
    }
    notify('已删除该条笔记')
  }

  const handleTabClick = (event: MouseEvent<HTMLAnchorElement>, tab: VaultTab) => {
    if (tab === activeTab) return
    if (activeTab === 'knowledge' && isEditorDirty) {
      event.preventDefault()
      setPendingDiscard({ kind: 'tab', tab })
    }
  }

  const handleToggleReveal = (id: string) => {
    setRevealedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleToggleCheckGroup = (id: string) => {
    setOpenChecks((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const handleToggleCheckItem = (id: string) => {
    setCheckedItems((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const tabCountLabel = (id: VaultTab): string | null => {
    if (id === 'mistakes' && mistakeQuestions.length > 0) return String(mistakeQuestions.length)
    if (id === 'favorites' && favorites.length > 0) return String(favorites.length)
    if (id === 'knowledge' && notes.length > 0) return String(notes.length)
    return null
  }

  const pageSub = (
    <p className="study-page-sub">管理收藏、本机文字笔记与资料投稿说明</p>
  )

  const pageRight = (
    <a className="btn" href={href('/practice')}>
      去题库找题
    </a>
  )

  return (
    <Page title="学习库" sub={pageSub} right={pageRight}>
      <div className="study-layout">
        <aside className="sidebar study-sidebar" aria-label="学习库分类">
          <nav className="study-vault-nav" aria-label="学习库入口">
            {VAULT_TABS.map((tab) => {
              const active = activeTab === tab.id
              const count = tabCountLabel(tab.id)
              return (
                <a
                  key={tab.id}
                  href={href('/vault', tab.id === 'mistakes' ? undefined : { tab: tab.id })}
                  className={`study-vault-link${active ? ' active' : ''}`}
                  aria-current={active ? 'page' : undefined}
                  onClick={(e) => handleTabClick(e, tab.id)}
                >
                  <span className="study-vault-link-left">
                    {tabIcon(tab.id)}
                    <span className="study-vault-link-text">{tab.label}</span>
                  </span>
                  {count ? <span className="study-vault-count">{count}</span> : null}
                </a>
              )
            })}
          </nav>
        </aside>

        <section className="panel study-main" aria-live="polite">
          {activeTab === 'mistakes' ? (
            <>
              <div className="study-panel-head">
                <div className="study-panel-title-wrap">
                  <h2 className="study-panel-title">
                    <RotateCcw size={18} aria-hidden="true" />
                    <span>错题本</span>
                  </h2>
                  <p className="study-panel-desc">
                    在「考前速刷」答错或手动标记的题目会自动汇总到这里（保存在当前浏览器）
                  </p>
                </div>
                <div className="study-panel-actions">
                  <span className="study-badge study-badge-blue">
                    共 {mistakeQuestions.length} 题
                  </span>
                  <a className="btn" href={href('/review')}>
                    去速刷巩固
                  </a>
                  {mistakeQuestions.length > 0 && (
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setConfirmClearMistakes(true)}
                    >
                      清空错题本
                    </button>
                  )}
                </div>
              </div>

              {confirmClearMistakes && (
                <div className="study-confirm-bar study-confirm-danger">
                  <span>确认清空全部 {mistakeQuestions.length} 条错题记录？</span>
                  <div className="study-confirm-actions">
                    <button
                      type="button"
                      className="btn"
                      onClick={() => setConfirmClearMistakes(false)}
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      className="study-btn-danger"
                      onClick={() => {
                        clearMistakes()
                        setConfirmClearMistakes(false)
                        notify('已清空错题本')
                      }}
                    >
                      确认清空
                    </button>
                  </div>
                </div>
              )}

              {mistakeQuestions.length === 0 ? (
                <div className="study-empty-wrap">
                  <Empty
                    title="当前还没有错题记录"
                    detail="去「考前速刷」答错的客观题，或主动点击「记入错题本」的题目都会保存在这里。"
                  >
                    <div className="study-actions-row">
                      <a className="btn primary" href={href('/review')}>
                        去互动速刷
                      </a>
                      <a className="btn" href={href('/vault', { tab: 'knowledge' })}>
                        记一条笔记
                      </a>
                    </div>
                  </Empty>
                </div>
              ) : (
                <>
                  {mistakeCourses.length > 1 ? (
                    <div className="study-chip-row" role="group" aria-label="按课程筛选错题">
                      <button
                        type="button"
                        className={`study-filter-chip${effectiveMistakeCourse === '' ? ' active' : ''}`}
                        aria-pressed={effectiveMistakeCourse === ''}
                        onClick={() => setMistakeCourseFilter('')}
                      >
                        全部课程
                      </button>
                      {mistakeCourses.map((c) => {
                        const active = effectiveMistakeCourse === c.id
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className={`study-filter-chip${active ? ' active' : ''}`}
                            aria-pressed={active}
                            onClick={() => setMistakeCourseFilter(c.id)}
                          >
                            {c.name}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}

                  <div className="study-q-list">
                    {filteredMistakes.map((q, idx) => {
                      const cName = courseMap.get(q.courseId)
                      const mat = materialMap.get(q.materialId)
                      const inBasket = basketSet.has(q.id)
                      const isRevealed = revealedSet.has(q.id)
                      const isInSitePdf = Boolean(
                        mat && (mat.url.startsWith('./files/papers/') || mat.url.startsWith('./files/study/')),
                      )
                      const sourceUrl = mat
                        ? isInSitePdf
                          ? href('/reader', {
                              id: mat.id,
                              page: q.page > 0 ? String(q.page) : undefined,
                              split: mat.answerMaterialId ? '1' : undefined,
                            })
                          : `${mat.url}#page=${q.page || 1}`
                        : ''

                      return (
                        <article key={q.id} className="study-q-item">
                          <div className="study-q-top">
                            <div className="study-q-meta">
                              <span className="study-q-index">错题 {idx + 1}</span>
                              {cName ? <span className="study-badge">{cName}</span> : null}
                              {q.kind ? <span className="study-badge">{q.kind}</span> : null}
                              <span className="study-badge study-badge-blue">{q.source}</span>
                            </div>
                          </div>

                          <p className="study-q-stem">{q.stem}</p>

                          {q.choices.length > 0 ? (
                            <ol className="study-q-choices" type="A">
                              {q.choices.map((choice, cIdx) => (
                                <li key={`${q.id}-mc-${cIdx}`}>{choice}</li>
                              ))}
                            </ol>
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
                                  <span>{isRevealed ? '收起答案' : '查看答案与解析'}</span>
                                </button>
                              ) : null}

                              {mat && sourceUrl ? (
                                <a
                                  className="study-inline-btn"
                                  href={sourceUrl}
                                  {...(!isInSitePdf ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                                >
                                  <FileText size={14} aria-hidden="true" />
                                  <span>核对原卷{q.page > 0 ? `第${q.page}页` : ''}</span>
                                </a>
                              ) : null}
                            </div>

                            <div className="study-panel-actions">
                              <button
                                type="button"
                                className="study-inline-btn is-mastered"
                                onClick={() => {
                                  removeMistake(q.id)
                                  notify('已掌握，已从错题本移出')
                                }}
                              >
                                <Check size={14} aria-hidden="true" />
                                <span>已掌握（移出）</span>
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

                          {isRevealed && <StudyAnswer question={q} />}
                        </article>
                      )
                    })}
                  </div>
                </>
              )}
            </>
          ) : null}

          {activeTab === 'favorites' ? (
            <>
              <div className="study-panel-head">
                <div className="study-panel-title-wrap">
                  <h2 className="study-panel-title">
                    <Bookmark size={18} aria-hidden="true" />
                    <span>我的收藏</span>
                  </h2>
                  <p className="study-panel-desc">
                    收藏记录保存在当前浏览器
                  </p>
                </div>
                <div className="study-panel-actions">
                  <span className="study-badge study-badge-blue">
                    共 {favorites.length} 题
                  </span>
                  <a className="btn" href={href('/practice')}>
                    去找题
                  </a>
                </div>
              </div>

              {favorites.length === 0 ? (
                <div className="study-empty-wrap">
                  <Empty
                    title="还没有收藏题目"
                    detail="在题库或速刷页点收藏后，题目会保存在当前浏览器并显示在这里。"
                  >
                    <div className="study-actions-row">
                      <a className="btn primary" href={href('/practice')}>
                        去找题
                      </a>
                      <a className="btn" href={href('/review')}>
                        去刷题
                      </a>
                    </div>
                  </Empty>
                </div>
              ) : (
                <>
                  {favoriteCourses.length > 1 ? (
                    <div className="study-chip-row" role="group" aria-label="按课程筛选收藏">
                      <button
                        type="button"
                        className={`study-filter-chip${effectiveFavCourse === '' ? ' active' : ''}`}
                        aria-pressed={effectiveFavCourse === ''}
                        onClick={() => setFavCourseFilter('')}
                      >
                        全部课程
                      </button>
                      {favoriteCourses.map((c) => {
                        const active = effectiveFavCourse === c.id
                        return (
                          <button
                            key={c.id}
                            type="button"
                            className={`study-filter-chip${active ? ' active' : ''}`}
                            aria-pressed={active}
                            onClick={() => setFavCourseFilter(c.id)}
                          >
                            {c.name}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}

                  {missingFavoriteIds.length > 0 ? (
                    <div className="study-notice">
                      <span className="study-notice-text">
                        有 {missingFavoriteIds.length} 条历史收藏对应的题目不在当前题库中，可清理失效记录
                      </span>
                      <button
                        type="button"
                        className="study-inline-btn"
                        onClick={() => {
                          for (const id of missingFavoriteIds) {
                            toggleFavorite(id)
                          }
                          notify('已清理未匹配到的收藏记录')
                        }}
                      >
                        清理记录
                      </button>
                    </div>
                  ) : null}

                  {filteredFavorites.length === 0 ? (
                    <div className="study-empty-wrap">
                      <Empty
                        title="当前没有可展示的收藏题目"
                        detail="可以返回题库重新查找并收藏需要的题目。"
                      >
                        <a className="btn primary" href={href('/practice')}>
                          去找题
                        </a>
                      </Empty>
                    </div>
                  ) : (
                    <div className="study-q-list">
                      {filteredFavorites.map((q, idx) => {
                        const cName = courseMap.get(q.courseId)
                        const inBasket = basketSet.has(q.id)
                        const isRevealed = revealedSet.has(q.id)

                        return (
                          <article key={q.id} className="study-q-item">
                            <div className="study-q-top">
                              <div className="study-q-meta">
                                <span className="study-q-index">收藏 {idx + 1}</span>
                                {cName ? <span className="study-badge">{cName}</span> : null}
                                {q.kind ? <span className="study-badge">{q.kind}</span> : null}
                                <span className="study-badge study-badge-blue">{q.source}</span>
                              </div>
                            </div>

                            <p className="study-q-stem">{q.stem}</p>

                            {q.choices.length > 0 ? (
                              <ol className="study-q-choices" type="A">
                                {q.choices.map((choice, cIdx) => (
                                  <li key={`${q.id}-fc-${cIdx}`}>{choice}</li>
                                ))}
                              </ol>
                            ) : null}

                            {q.topics.length > 0 ? (
                              <div className="study-q-topics">
                                {q.topics.map((topic) => (
                                  <a
                                    key={`${q.id}-ft-${topic}`}
                                    className="study-topic-chip"
                                    href={href('/practice', { topic, course: q.courseId })}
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
                                <button
                                  type="button"
                                  className="study-inline-btn study-danger"
                                  onClick={() => {
                                    toggleFavorite(q.id)
                                    notify('已移出收藏')
                                  }}
                                >
                                  <X size={14} aria-hidden="true" />
                                  <span>移出收藏</span>
                                </button>
                              </div>
                            </div>

                            {isRevealed && <StudyAnswer question={q} />}
                          </article>
                        )
                      })}
                    </div>
                  )}
                </>
              )}
            </>
          ) : null}

          {activeTab === 'knowledge' ? (
            <>
              <div className="study-panel-head">
                <div className="study-panel-title-wrap">
                  <h2 className="study-panel-title">
                    <FileText size={18} aria-hidden="true" />
                    <span>个人知识库</span>
                  </h2>
                  <p className="study-panel-desc">
                    文字笔记仅保存在当前浏览器，不会上传，清理浏览器数据后可能丢失
                  </p>
                </div>
                <div className="study-panel-actions">
                  <span className="study-badge">
                    {notes.length} / {MAX_NOTES} 条
                  </span>
                  <button
                    type="button"
                    className="btn primary"
                    onClick={requestNewNote}
                    disabled={!editorOpen && notes.length >= MAX_NOTES}
                  >
                    新建笔记
                  </button>
                </div>
              </div>

              {!editorOpen && savedDraft ? (
                <div className="study-notice">
                  <span className="study-notice-text">
                    检测到未保存草稿，可恢复继续编辑或清除
                  </span>
                  <div className="study-panel-actions">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={handleRestoreDraft}
                    >
                      恢复草稿
                    </button>
                    <button
                      type="button"
                      className="btn"
                      onClick={handleClearSavedDraft}
                    >
                      清除草稿
                    </button>
                  </div>
                </div>
              ) : null}

              {editorOpen ? (
                <form className="study-note-editor" onSubmit={handleRequestSave} noValidate>
                  <div className="study-editor-head">
                    <span className="study-editor-title">
                      {editingId ? '编辑本机笔记' : '新建本机笔记'}
                    </span>
                    <span className="study-badge">仅存本机</span>
                  </div>

                  <div className="study-field">
                    <label className="study-field-label" htmlFor="study-note-title">
                      <span>笔记标题</span>
                      <span
                        className={`study-char-count${draftTitle.length >= MAX_TITLE_LEN ? ' study-char-warn' : ''}`}
                      >
                        {draftTitle.length} / {MAX_TITLE_LEN}
                      </span>
                    </label>
                    <input
                      id="study-note-title"
                      type="text"
                      className="study-input"
                      maxLength={MAX_TITLE_LEN}
                      placeholder="输入笔记标题，最多 40 字"
                      value={draftTitle}
                      onChange={(e) => {
                        setDraftTitle(e.target.value.slice(0, MAX_TITLE_LEN))
                        setConfirmingSave(false)
                        if (formError) setFormError('')
                      }}
                    />
                  </div>

                  {catalog.courses.length > 0 ? (
                    <div className="study-field">
                      <label className="study-field-label" htmlFor="study-note-course">
                        <span>关联课程（可选）</span>
                      </label>
                      <select
                        id="study-note-course"
                        className="study-select"
                        value={draftCourseId}
                        onChange={(e) => {
                          setDraftCourseId(e.target.value)
                          setConfirmingSave(false)
                        }}
                      >
                        <option value="">不关联课程</option>
                        {catalog.courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div className="study-field">
                    <label className="study-field-label" htmlFor="study-note-body">
                      <span>笔记内容</span>
                      <span
                        className={`study-char-count${draftContent.length >= MAX_CONTENT_LEN ? ' study-char-warn' : ''}`}
                      >
                        {draftContent.length} / {MAX_CONTENT_LEN}
                      </span>
                    </label>
                    <textarea
                      id="study-note-body"
                      className="study-textarea"
                      maxLength={MAX_CONTENT_LEN}
                      placeholder="记下公式要点、解题思路或考前提醒，单条最多 600 字"
                      value={draftContent}
                      onChange={(e) => {
                        setDraftContent(e.target.value.slice(0, MAX_CONTENT_LEN))
                        setConfirmingSave(false)
                        if (formError) setFormError('')
                      }}
                    />
                  </div>

                  {formError ? (
                    <p className="study-error-text" role="alert">
                      {formError}
                    </p>
                  ) : null}

                  {pendingDiscard ? (
                    <div className="study-confirm-bar study-confirm-danger" role="alert">
                      <span>
                        {pendingDiscard.kind === 'tab'
                          ? '当前有未保存的笔记修改，切换后将放弃未保存内容'
                          : '当前有未保存内容，放弃后将清除这次修改'}
                      </span>
                      <div className="study-confirm-actions">
                        <button
                          type="button"
                          className="btn primary"
                          onClick={() => setPendingDiscard(null)}
                        >
                          继续编辑
                        </button>
                        <button
                          type="button"
                          className="study-btn-danger"
                          onClick={() => applyDiscardAndRun(pendingDiscard)}
                        >
                          {pendingDiscard.kind === 'tab' ? '放弃并切换' : '放弃修改'}
                        </button>
                      </div>
                    </div>
                  ) : confirmingSave ? (
                    <div className="study-confirm-bar" role="status">
                      <span>确认将这条文字笔记保存到本机浏览器吗？</span>
                      <div className="study-confirm-actions">
                        <button
                          type="button"
                          className="btn primary"
                          onClick={handleConfirmSave}
                        >
                          确认保存
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => setConfirmingSave(false)}
                        >
                          返回修改
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="study-panel-actions">
                      <button type="submit" className="btn primary">
                        保存笔记
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={requestCloseEditor}
                      >
                        取消
                      </button>
                    </div>
                  )}
                </form>
              ) : null}

              {notes.length === 0 && !editorOpen ? (
                <div className="study-empty-wrap">
                  <Empty
                    title="还没有个人文字笔记"
                    detail="可记录公式、易错点或复习清单，保存和删除前都会二次确认。"
                  >
                    <button
                      type="button"
                      className="btn primary"
                      onClick={requestNewNote}
                    >
                      写第一条笔记
                    </button>
                  </Empty>
                </div>
              ) : null}

              {notes.length > 0 ? (
                <div className="study-note-list">
                  {notes.map((note) => {
                    const cName = note.courseId ? courseMap.get(note.courseId) : undefined
                    const isDeleting = deletingNoteId === note.id
                    return (
                      <article key={note.id} className="study-note-card">
                        <div className="study-note-top">
                          <h3 className="study-note-title">{note.title}</h3>
                          <div className="study-note-meta">
                            {cName ? (
                              <span className="study-badge study-badge-blue">{cName}</span>
                            ) : null}
                            {note.updatedAt ? <span>更新于 {note.updatedAt}</span> : null}
                          </div>
                        </div>

                        <p className="study-note-body">{note.content}</p>

                        {isDeleting ? (
                          <div className="study-confirm-bar study-confirm-danger" role="alert">
                            <span>删除后无法恢复，确认删除这条笔记吗？</span>
                            <div className="study-confirm-actions">
                              <button
                                type="button"
                                className="study-btn-danger"
                                onClick={() => handleConfirmDelete(note.id)}
                              >
                                确认删除
                              </button>
                              <button
                                type="button"
                                className="btn"
                                onClick={() => setDeletingNoteId(null)}
                              >
                                取消
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="study-panel-actions">
                            <button
                              type="button"
                              className="study-inline-btn"
                              onClick={() => requestEditNote(note)}
                            >
                              <Pencil size={14} aria-hidden="true" />
                              <span>编辑</span>
                            </button>
                            <button
                              type="button"
                              className="study-inline-btn study-danger"
                              onClick={() => setDeletingNoteId(note.id)}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                              <span>删除</span>
                            </button>
                          </div>
                        )}
                      </article>
                    )
                  })}
                </div>
              ) : null}
            </>
          ) : null}

          {activeTab === 'profile' ? (
            <>
              <div className="study-panel-head">
                <div className="study-panel-title-wrap">
                  <h2 className="study-panel-title">
                    <User size={18} aria-hidden="true" />
                    <span>学习档案</span>
                  </h2>
                  <p className="study-panel-desc">仅统计当前浏览器里已保存的内容</p>
                </div>
                <span className="study-badge">暂无档案记录</span>
              </div>

              <div className="study-empty-wrap">
                <Empty
                  title="当前没有学习档案记录"
                  detail="在线账号与作答统计暂未开放，不会生成刷题数、正确率或学习曲线。"
                >
                  <div className="study-actions-row">
                    <a className="btn primary" href={href('/review')}>
                      去考前速刷
                    </a>
                    <a className="btn" href={href('/practice')}>
                      去题库找题
                    </a>
                  </div>
                </Empty>
              </div>

              <div className="study-local-strip" aria-label="当前浏览器内已保存的内容">
                <h3 className="study-local-title">当前浏览器内的本机内容</h3>
                <div className="study-local-grid">
                  <a
                    className="study-local-card"
                    href={href('/vault', { tab: 'favorites' })}
                  >
                    <span className="study-local-num">{favorites.length}</span>
                    <span className="study-local-label">已收藏题目</span>
                  </a>
                  <a
                    className="study-local-card"
                    href={href('/vault', { tab: 'knowledge' })}
                  >
                    <span className="study-local-num">{notes.length}</span>
                    <span className="study-local-label">本机文字笔记</span>
                  </a>
                  <a
                    className="study-local-card"
                    href={href('/compose', { mode: 'manual' })}
                  >
                    <span className="study-local-num">{basket.length}</span>
                    <span className="study-local-label">选题篮内题目</span>
                  </a>
                </div>
                <div className="study-footnote-links">
                  <a className="text-link" href={href('/privacy')}>
                    隐私说明
                  </a>
                  <a className="text-link" href={href('/me')}>
                    账号设置
                  </a>
                </div>
              </div>
            </>
          ) : null}

          {activeTab === 'contribute' ? (
            <>
              <div className="study-panel-head">
                <div className="study-panel-title-wrap">
                  <h2 className="study-panel-title">
                    <Upload size={18} aria-hidden="true" />
                    <span>贡献资料</span>
                  </h2>
                  <p className="study-panel-desc">
                    查看资料整理要求与投稿说明
                  </p>
                </div>
                <span className="study-badge">提交暂未开放</span>
              </div>

              <ol className="study-flow" aria-label="资料贡献流程">
                {CONTRIBUTE_STEPS.map((item, index) => (
                  <li key={item.step} className="study-flow-step">
                    <div className="study-flow-head">
                      <span className="study-flow-num">{item.step}</span>
                      {index < CONTRIBUTE_STEPS.length - 1 ? (
                        <ArrowRight
                          size={16}
                          className="study-flow-arrow"
                          aria-hidden="true"
                        />
                      ) : null}
                    </div>
                    <span className="study-flow-name">{item.name}</span>
                    <p className="study-flow-desc">{item.desc}</p>
                  </li>
                ))}
              </ol>

              <ul className="study-guide-list">
                <li>不要求填写个人身份或联系方式，请勿在文件中保留姓名、学号或敏感截图</li>
                <li>仅限本人整理或已获明确授权的内容，可先用自查清单逐项核对</li>
              </ul>

              <div className="study-accordion-list" aria-label="来源与隐私自查项">
                {CONTRIBUTE_CHECKS.map((group) => {
                  const isOpen = openChecks.includes(group.id)
                  const doneCount = group.items.filter((it) =>
                    checkedItems.includes(it.id),
                  ).length
                  const panelId = `contribute-check-${group.id}`

                  return (
                    <div key={group.id} className="study-accordion">
                      <button
                        type="button"
                        className="study-accordion-trigger"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => handleToggleCheckGroup(group.id)}
                      >
                        <span className="study-accordion-head">
                          <span className="study-accordion-title">{group.title}</span>
                          <span className="study-accordion-sub">
                            {group.summary}（已勾选 {doneCount} / {group.items.length}）
                          </span>
                        </span>
                        <ChevronDown
                          size={18}
                          className={`study-accordion-icon${isOpen ? ' open' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen ? (
                        <div id={panelId} className="study-accordion-body">
                          {group.items.map((item) => {
                            const checked = checkedItems.includes(item.id)
                            return (
                              <label key={item.id} className="study-check-item">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleCheckItem(item.id)}
                                />
                                <span>{item.text}</span>
                              </label>
                            )
                          })}
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>

              <div className="study-submit-box">
                <div className="study-submit-info">
                  <span className="study-submit-title">
                    <ShieldCheck size={17} aria-hidden="true" />
                    <span>在线上传与审核暂未开放</span>
                  </span>
                  <p className="study-submit-desc">
                    当前不能上传文件或发起投稿，也不会收集个人信息。
                  </p>
                </div>
                <div className="study-submit-actions">
                  <button
                    type="button"
                    className="btn primary study-disabled-btn"
                    disabled
                    aria-disabled="true"
                  >
                    提交暂未开放
                  </button>
                  <a className="btn" href={href('/library')}>
                    浏览学习资料
                  </a>
                </div>
              </div>

              <div className="study-footnote-links">
                <a className="text-link" href={href('/privacy')}>
                  隐私说明
                </a>
                <a className="text-link" href={href('/help')}>
                  使用帮助
                </a>
                <a className="text-link" href={href('/contact')}>
                  联系我们
                </a>
              </div>
            </>
          ) : null}
        </section>
      </div>
    </Page>
  )
}
