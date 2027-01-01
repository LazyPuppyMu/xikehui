import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Columns2,
  Download,
  Eye,
  FileText,
  Maximize2,
  MoreHorizontal,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Empty, Page, href, useSite } from '../core/Site'
import './reader.css'

type ViewMode = 'paper' | 'split' | 'answer'

interface PdfViewportLike {
  width: number
  height: number
}

interface PdfPageLike {
  getViewport: (opts: { scale: number }) => PdfViewportLike
  render: (opts: { canvasContext: CanvasRenderingContext2D; viewport: PdfViewportLike }) => {
    promise: Promise<void>
    cancel?: () => void
  }
}

interface PdfDocumentLike {
  numPages: number
  getPage: (pageNum: number) => Promise<PdfPageLike>
  destroy?: () => Promise<void> | void
}

interface PdfJsModuleLike {
  GlobalWorkerOptions: { workerSrc: string }
  getDocument: (src: {
    url: string
    cMapUrl?: string
    cMapPacked?: boolean
  }) => { promise: Promise<PdfDocumentLike>; destroy?: () => Promise<void> | void }
}

const PDFJS_MODULE_URL = './files/vendor/pdfjs/pdf.min.js'
const PDFJS_WORKER_URL = './files/vendor/pdfjs/pdf.worker.min.js'
const PDFJS_CMAP_URL = './files/vendor/pdfjs/cmaps/'

let pdfJsPromise: Promise<PdfJsModuleLike> | null = null

function canUsePdfJs(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'https:' || window.location.protocol === 'http:')
  )
}

function loadPdfJs(): Promise<PdfJsModuleLike> {
  if (!pdfJsPromise) {
    pdfJsPromise = import(/* @vite-ignore */ PDFJS_MODULE_URL).then((mod) => {
      const pdfjs = (mod?.getDocument ? mod : mod?.default) as PdfJsModuleLike | undefined
      if (!pdfjs || typeof pdfjs.getDocument !== 'function') {
        throw new Error('PDF.js module invalid')
      }
      if (pdfjs.GlobalWorkerOptions) {
        pdfjs.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL
      }
      return pdfjs
    })
  }
  return pdfJsPromise
}

function isSameOriginPdf(url: string): boolean {
  return url.startsWith('./files/') && !url.includes('..') && /\.pdf(?:$|[?#])/i.test(url)
}

function pdfUrlWithPage(url: string, page: number): string {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1
  return `${url}#page=${safePage}&view=FitH`
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val))
}

function PdfCanvasPane({
  url,
  title,
  initialPage,
  hintPages,
  isAnswer,
  onPageChange,
}: {
  url: string
  title: string
  initialPage: number
  hintPages: number
  isAnswer?: boolean
  onPageChange?: (page: number) => void
}) {
  const safeSameOrigin = isSameOriginPdf(url)
  const [fallbackIframe, setFallbackIframe] = useState(!canUsePdfJs() || !safeSameOrigin)
  const [loading, setLoading] = useState(canUsePdfJs() && safeSameOrigin)
  const [errorMsg, setErrorMsg] = useState('')
  const [doc, setDoc] = useState<PdfDocumentLike | null>(null)
  const [numPages, setNumPages] = useState(Math.max(1, hintPages || 1))
  const [page, setPage] = useState(Math.max(1, initialPage))
  const [pageInput, setPageInput] = useState(String(Math.max(1, initialPage)))
  const [scale, setScale] = useState<number>(1)
  const [fitMode, setFitMode] = useState<'width' | 'manual'>('width')
  const [rendering, setRendering] = useState(false)

  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderTaskRef = useRef<{ cancel?: () => void } | null>(null)
  const [containerWidth, setContainerWidth] = useState(640)

  useEffect(() => {
    setPage(Math.max(1, initialPage))
    setPageInput(String(Math.max(1, initialPage)))
  }, [initialPage, url])

  useEffect(() => {
    const el = wrapRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const updateWidth = () => {
      const next = Math.floor(el.clientWidth - 16)
      if (next > 120) setContainerWidth(next)
    }
    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!canUsePdfJs() || !safeSameOrigin) {
      setFallbackIframe(true)
      setLoading(false)
      return
    }
    let cancelled = false
    let activeTask: { destroy?: () => Promise<void> | void } | null = null
    let loadedDoc: PdfDocumentLike | null = null

    setLoading(true)
    setErrorMsg('')
    setFallbackIframe(false)
    setDoc(null)

    loadPdfJs()
      .then((pdfjs) => {
        if (cancelled) return null
        const task = pdfjs.getDocument({
          url,
          cMapUrl: PDFJS_CMAP_URL,
          cMapPacked: true,
        })
        activeTask = task
        return task.promise
      })
      .then((pdfDoc) => {
        if (cancelled || !pdfDoc) {
          void pdfDoc?.destroy?.()
          return
        }
        loadedDoc = pdfDoc
        setDoc(pdfDoc)
        const total = Math.max(1, pdfDoc.numPages || hintPages || 1)
        setNumPages(total)
        setPage((prev) => {
          const next = clamp(prev, 1, total)
          setPageInput(String(next))
          return next
        })
        setLoading(false)
      })
      .catch(() => {
        if (cancelled) return
        setLoading(false)
        setErrorMsg('PDF.js 渲染未就绪，已自动切换为兼容预览。')
        setFallbackIframe(true)
      })

    return () => {
      cancelled = true
      try {
        renderTaskRef.current?.cancel?.()
      } catch {
        /* ignore */
      }
      void loadedDoc?.destroy?.()
      void activeTask?.destroy?.()
    }
  }, [url, hintPages])

  useEffect(() => {
    if (!doc || fallbackIframe) return
    const canvas = canvasRef.current
    if (!canvas) return
    let cancelled = false
    setRendering(true)

    doc
      .getPage(clamp(page, 1, doc.numPages))
      .then((pdfPage) => {
        if (cancelled) return
        const baseViewport = pdfPage.getViewport({ scale: 1 })
        const fitScale = baseViewport.width > 0 ? containerWidth / baseViewport.width : 1
        const effectiveScale = fitMode === 'width' ? clamp(fitScale, 0.4, 3) : clamp(scale, 0.4, 3)
        if (fitMode === 'width') {
          setScale(Math.round(effectiveScale * 100) / 100)
        }
        const viewport = pdfPage.getViewport({ scale: effectiveScale })
        const dpr = Math.min(window.devicePixelRatio || 1, 2)
        canvas.width = Math.max(1, Math.floor(viewport.width * dpr))
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr))
        canvas.style.width = `${Math.floor(viewport.width)}px`
        canvas.style.height = `${Math.floor(viewport.height)}px`
        const ctx = canvas.getContext('2d')
        if (!ctx) return
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        try {
          renderTaskRef.current?.cancel?.()
        } catch {
          /* ignore */
        }
        const task = pdfPage.render({ canvasContext: ctx, viewport })
        renderTaskRef.current = task
        return task.promise
      })
      .then(() => {
        if (!cancelled) setRendering(false)
      })
      .catch((err) => {
        if (cancelled) return
        const name = (err as { name?: string })?.name
        if (name === 'RenderingCancelledException') return
        setRendering(false)
      })

    return () => {
      cancelled = true
      try {
        renderTaskRef.current?.cancel?.()
      } catch {
        /* ignore */
      }
    }
  }, [doc, fallbackIframe, page, fitMode, scale, containerWidth])

  const commitPage = useCallback(
    (next: number) => {
      const clamped = clamp(Math.floor(next) || 1, 1, numPages)
      setPage(clamped)
      setPageInput(String(clamped))
      onPageChange?.(clamped)
    },
    [numPages, onPageChange],
  )

  const handleZoom = (delta: number) => {
    setFitMode('manual')
    setScale((prev) => clamp(Math.round((prev + delta) * 100) / 100, 0.4, 3))
  }

  const fullUrl = pdfUrlWithPage(url, page)

  return (
    <section
      className="rdr-pane"
      aria-label={isAnswer ? '参考答案预览' : '原卷预览'}
    >
      <div className={`rdr-pane-head${isAnswer ? ' rdr-pane-head-ans' : ''}`}>
        <span className="rdr-pane-title" title={title}>
          {isAnswer ? `答案 · ${title}` : `原卷 · ${title}`}
        </span>

        <div className="rdr-pane-controls">
          <button
            type="button"
            className="rdr-mini-btn"
            aria-label="上一页"
            disabled={page <= 1}
            onClick={() => commitPage(page - 1)}
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </button>
          <span className="rdr-pane-pager">
            <input
              type="number"
              min={1}
              max={numPages}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              onBlur={() => commitPage(Number(pageInput))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitPage(Number(pageInput))
              }}
              aria-label={isAnswer ? '答案页码' : '原卷页码'}
            />
            <span>/{numPages}</span>
          </span>
          <button
            type="button"
            className="rdr-mini-btn"
            aria-label="下一页"
            disabled={page >= numPages}
            onClick={() => commitPage(page + 1)}
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>

          {!fallbackIframe && (
            <div className="rdr-zoom-group">
              <button
                type="button"
                className="rdr-mini-btn"
                aria-label="缩小"
                onClick={() => handleZoom(-0.15)}
              >
                <ZoomOut size={13} aria-hidden="true" />
              </button>
              <span className="rdr-zoom-label">{Math.round(scale * 100)}%</span>
              <button
                type="button"
                className="rdr-mini-btn"
                aria-label="放大"
                onClick={() => handleZoom(0.15)}
              >
                <ZoomIn size={13} aria-hidden="true" />
              </button>
              <button
                type="button"
                className={`rdr-mini-btn${fitMode === 'width' ? ' is-active' : ''}`}
                aria-label="适应宽度"
                title="适应宽度"
                onClick={() => setFitMode('width')}
              >
                <Maximize2 size={12} aria-hidden="true" />
              </button>
            </div>
          )}

          <a className="rdr-pane-ext" href={fullUrl} target="_blank" rel="noopener noreferrer">
            全屏
          </a>
        </div>
      </div>

      {fallbackIframe ? (
        <div className="rdr-fallback-wrap">
          {errorMsg && <div className="rdr-inline-note">{errorMsg}</div>}
          {safeSameOrigin ? (
            <iframe className="rdr-frame" src={fullUrl} title={`${isAnswer ? '参考答案' : '原卷'} ${title}`} />
          ) : (
            <div className="rdr-inline-note">
              该文件非站内 PDF，请点击右上角「全屏」在新窗口打开查看。
            </div>
          )}
        </div>
      ) : (
        <div className="rdr-canvas-stage" ref={wrapRef}>
          {(loading || rendering) && (
            <div className="rdr-canvas-status" role="status">
              {loading ? '正在加载 PDF…' : `正在渲染第 ${page} 页…`}
            </div>
          )}
          <div className="rdr-canvas-scroller">
            <canvas ref={canvasRef} className="rdr-canvas" />
          </div>
        </div>
      )}
    </section>
  )
}

export default function Reader(): ReactNode {
  const {
    params,
    catalog,
    catalogLoading,
    doneIds,
    sepia,
    markRecent,
    toggleDone,
    setSepia,
    campusFileHref,
    notify,
  } = useSite()

  const materialId = params.id?.trim() ?? ''
  const initialPage = Math.max(1, Number.parseInt(params.page || '1', 10) || 1)
  const wantsSplit = params.split === '1'

  const material = useMemo(
    () => catalog.materials.find((m) => m.id === materialId),
    [catalog.materials, materialId],
  )
  const course = useMemo(
    () => (material ? catalog.courses.find((c) => c.id === material.courseId) : undefined),
    [catalog.courses, material],
  )
  const answerMaterial = useMemo(
    () =>
      material?.answerMaterialId
        ? catalog.materials.find((m) => m.id === material.answerMaterialId)
        : undefined,
    [catalog.materials, material],
  )
  const questionCount = useMemo(
    () => (material ? catalog.questions.filter((q) => q.materialId === material.id).length : 0),
    [catalog.questions, material],
  )

  const [viewMode, setViewMode] = useState<ViewMode>(wantsSplit ? 'split' : 'paper')
  const [mobileSheet, setMobileSheet] = useState<'paper' | 'answer'>(
    params.split === '1' && answerMaterial ? 'paper' : 'paper',
  )
  const [moreOpen, setMoreOpen] = useState(false)
  const moreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setViewMode(wantsSplit && answerMaterial ? 'split' : 'paper')
    setMobileSheet('paper')
    setMoreOpen(false)
  }, [wantsSplit, answerMaterial, materialId])

  useEffect(() => {
    if (material) markRecent(material.id)
  }, [material, markRecent])

  useEffect(() => {
    if (!moreOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      window.removeEventListener('keydown', onKey)
    }
  }, [moreOpen])

  const backHref = useMemo(() => {
    try {
      const saved = sessionStorage.getItem('xkh.last.library.hash')
      if (saved && saved.startsWith('#/library')) return saved
    } catch {
      /* ignore */
    }
    return material ? href('/library', { course: material.courseId }) : href('/library')
  }, [material])

  if (!material) {
    return (
      <Page title="资料阅读">
        <div className="rdr-empty">
          {catalogLoading ? (
            <Empty title="正在加载资料目录..." detail="马上就好，请稍候。" />
          ) : (
            <Empty title="没有找到这份资料" detail="可能链接有误或资料已下线。">
              <a className="btn primary" href={href('/library')}>
                返回资料库
              </a>
            </Empty>
          )}
        </div>
      </Page>
    )
  }

  const isDone = doneIds.includes(material.id)
  const paperUrl = campusFileHref(material.url)
  const answerUrl = answerMaterial ? campusFileHref(answerMaterial.url) : ''
  const effectiveMode: ViewMode = answerMaterial ? viewMode : 'paper'

  function handleToggleDone() {
    toggleDone(material!.id)
    notify(isDone ? '已取消“已刷完”标记' : '已标记为刷完')
  }

  return (
    <Page
      title={material.title}
      sub={
        <div className="rdr-sub">
          <a className="text-link rdr-back" href={backHref}>
            <ArrowLeft size={14} aria-hidden="true" />
            <span>返回{course ? `资料列表（${course.name}）` : '资料库'}</span>
          </a>
          {material.subCategory && <span className="rdr-badge rdr-hide-mobile">{material.subCategory}</span>}
          <span className="rdr-meta rdr-hide-mobile">{material.pages} 页</span>
          {answerMaterial && <span className="rdr-badge rdr-badge-ok">已配对答案</span>}
        </div>
      }
    >
      <div className="rdr-shell">
        <div className="rdr-toolbar" role="region" aria-label="阅读器工具栏">
          <div className="rdr-tool-group rdr-primary-group">
            <a className="btn rdr-tool-btn rdr-mobile-back" href={backHref} aria-label="返回资料列表">
              <ArrowLeft size={14} aria-hidden="true" />
              <span>返回</span>
            </a>

            {answerMaterial && (
              <div className="segmented rdr-mode-switch" role="group" aria-label="原卷与答案对照模式">
                <button
                  type="button"
                  className={effectiveMode === 'paper' ? 'active' : undefined}
                  aria-pressed={effectiveMode === 'paper'}
                  onClick={() => {
                    setViewMode('paper')
                    setMobileSheet('paper')
                  }}
                >
                  <FileText size={13} aria-hidden="true" />
                  <span>仅原卷</span>
                </button>
                <button
                  type="button"
                  className={effectiveMode === 'split' ? 'active' : undefined}
                  aria-pressed={effectiveMode === 'split'}
                  onClick={() => setViewMode('split')}
                >
                  <Columns2 size={13} aria-hidden="true" />
                  <span>同屏对照</span>
                </button>
                <button
                  type="button"
                  className={effectiveMode === 'answer' ? 'active' : undefined}
                  aria-pressed={effectiveMode === 'answer'}
                  onClick={() => {
                    setViewMode('answer')
                    setMobileSheet('answer')
                  }}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  <span>看答案</span>
                </button>
              </div>
            )}

            <button
              type="button"
              className={`btn rdr-tool-btn${isDone ? ' is-done' : ''}`}
              aria-pressed={isDone}
              onClick={handleToggleDone}
            >
              <Check size={14} aria-hidden="true" />
              <span>{isDone ? '已刷完' : '标为刷完'}</span>
            </button>
          </div>

          <div className="rdr-tool-group rdr-desktop-actions">
            <button
              type="button"
              className={`btn rdr-tool-btn${sepia ? ' is-on' : ''}`}
              aria-pressed={sepia}
              onClick={() => setSepia(!sepia)}
            >
              <Eye size={14} aria-hidden="true" />
              <span>{sepia ? '护眼中' : '护眼模式'}</span>
            </button>

            {questionCount > 0 && (
              <a className="btn rdr-tool-btn" href={href('/practice', { material: material.id })}>
                <ClipboardList size={14} aria-hidden="true" />
                <span>练 {questionCount} 题</span>
              </a>
            )}

            <a
              className="btn rdr-tool-btn"
              href={paperUrl}
              download={`${material.title.replace(/[\\/:*?"<>|]/g, '-')}.pdf`}
            >
              <Download size={14} aria-hidden="true" />
              <span>下载</span>
            </a>

            <a
              className="btn rdr-tool-btn"
              href={paperUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ArrowUpRight size={14} aria-hidden="true" />
              <span>新窗口</span>
            </a>
          </div>

          <div className="rdr-more-wrap" ref={moreRef}>
            <button
              type="button"
              className="btn rdr-tool-btn"
              aria-expanded={moreOpen}
              aria-label="更多操作"
              onClick={() => setMoreOpen((v) => !v)}
            >
              <MoreHorizontal size={16} aria-hidden="true" />
              <span>更多</span>
            </button>
            {moreOpen && (
              <div className="rdr-more-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="rdr-more-item"
                  onClick={() => {
                    setSepia(!sepia)
                    setMoreOpen(false)
                  }}
                >
                  <Eye size={14} aria-hidden="true" />
                  <span>{sepia ? '关闭护眼模式' : '开启护眼模式'}</span>
                </button>
                {questionCount > 0 && (
                  <a
                    role="menuitem"
                    className="rdr-more-item"
                    href={href('/practice', { material: material.id })}
                    onClick={() => setMoreOpen(false)}
                  >
                    <ClipboardList size={14} aria-hidden="true" />
                    <span>练 {questionCount} 题</span>
                  </a>
                )}
                <a
                  role="menuitem"
                  className="rdr-more-item"
                  href={paperUrl}
                  download={`${material.title.replace(/[\\/:*?"<>|]/g, '-')}.pdf`}
                  onClick={() => setMoreOpen(false)}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>下载原卷 PDF</span>
                </a>
                <a
                  role="menuitem"
                  className="rdr-more-item"
                  href={paperUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMoreOpen(false)}
                >
                  <ArrowUpRight size={14} aria-hidden="true" />
                  <span>新窗口打开</span>
                </a>
              </div>
            )}
          </div>
        </div>

        <div
          className={`rdr-panes mode-${effectiveMode}${sepia ? ' is-sepia' : ''} mobile-sheet-${mobileSheet}`}
        >
          {effectiveMode !== 'answer' && (
            <div className="rdr-pane-slot is-paper">
              <PdfCanvasPane
                url={paperUrl}
                title={material.title}
                initialPage={initialPage}
                hintPages={material.pages}
              />
            </div>
          )}

          {answerMaterial && effectiveMode !== 'paper' && (
            <div className="rdr-pane-slot is-answer">
              <PdfCanvasPane
                url={answerUrl}
                title={answerMaterial.title}
                initialPage={1}
                hintPages={answerMaterial.pages}
                isAnswer
              />
            </div>
          )}
        </div>

        {answerMaterial && effectiveMode === 'split' && (
          <div className="rdr-mobile-float" role="group" aria-label="手机端切换原卷或答案">
            <button
              type="button"
              className={mobileSheet === 'paper' ? 'active' : undefined}
              aria-pressed={mobileSheet === 'paper'}
              onClick={() => setMobileSheet('paper')}
            >
              看原卷
            </button>
            <button
              type="button"
              className={mobileSheet === 'answer' ? 'active' : undefined}
              aria-pressed={mobileSheet === 'answer'}
              onClick={() => setMobileSheet('answer')}
            >
              看答案
            </button>
          </div>
        )}

        <p className="rdr-mobile-tip">
          如遇极少数特殊扫描件字体异常，可点右上角「新窗口」或「下载」查看原文件。
        </p>
      </div>
    </Page>
  )
}
