import { useEffect, useId, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Copy,
  Menu,
  Share2,
  Upload,
  X,
} from 'lucide-react'
import { Brand } from '../core/Brand'
import { href } from '../core/routes'
import { useSite } from '../core/context'
import './chrome.css'

type ModalKind = 'menu' | 'share' | 'help' | null
type CopyState = 'idle' | 'copied' | 'failed'

interface NavItem {
  label: string
  to: string
  match: (path: string) => boolean
}

const PRIMARY_NAV: NavItem[] = [
  {
    label: '学习资料',
    to: '/library',
    match: (path) => path === '/library' || path === '/reader',
  },
  {
    label: '找题组卷',
    to: '/practice',
    match: (path) => path === '/practice' || path === '/compose',
  },
  {
    label: '考前速刷',
    to: '/review',
    match: (path) => path === '/review' || path === '/knowledge',
  },
  {
    label: '精选网课',
    to: '/courses',
    match: (path) => path === '/courses',
  },
  {
    label: '学习库',
    to: '/vault',
    match: (path) => path === '/vault',
  },
]

const HELP_GUIDE_ITEMS = [
  {
    title: '学习资料',
    desc: '按课程查找真题、讲义与答案，支持站内 PDF 阅读与同屏对照',
    to: '/library',
  },
  {
    title: '找题组卷',
    desc: '按课程与考点筛题，支持快速成卷、作答与打印空白卷',
    to: '/practice',
  },
  {
    title: '考前速刷',
    desc: '互动答题即时核对答案，错题自动记入学习库错题本',
    to: '/review',
  },
  {
    title: '学习库',
    desc: '管理错题本、收藏与本地笔记，登录后可云端同步',
    to: '/vault',
  },
  {
    title: '习课会 AI',
    desc: '学习助手与外部工具连接暂未开放',
    to: '/agent',
  },
]

const FOOTER_GROUPS: {
  title: string
  links: { label: string; path: string; params?: Record<string, string | undefined> }[]
}[] = [
  {
    title: '学习资源',
    links: [
      { label: '学习资料', path: '/library' },
      { label: '精选网课', path: '/courses' },
      { label: '贡献资料', path: '/vault', params: { tab: 'contribute' } },
    ],
  },
  {
    title: '找题组卷',
    links: [
      { label: '找题', path: '/practice' },
      { label: '智能组卷', path: '/compose' },
      { label: '手动组卷', path: '/compose', params: { mode: 'manual' } },
      { label: '组卷历史', path: '/compose', params: { history: '1' } },
    ],
  },
  {
    title: '考前速刷',
    links: [
      { label: '刷题', path: '/review' },
      { label: '刷考点', path: '/knowledge' },
    ],
  },
  {
    title: '学习库',
    links: [
      { label: '错题本', path: '/vault', params: { tab: 'mistakes' } },
      { label: '我的收藏', path: '/vault', params: { tab: 'favorites' } },
      { label: '个人知识库', path: '/vault', params: { tab: 'knowledge' } },
      { label: '学习档案', path: '/vault', params: { tab: 'profile' } },
    ],
  },
  {
    title: 'AI 工具',
    links: [
      { label: '学习助手', path: '/agent' },
      { label: 'AI 工具连接', path: '/connect/mcp' },
      { label: '授权管理', path: '/connect/mcp/manage' },
    ],
  },
  {
    title: '账号与支持',
    links: [
      { label: '登录', path: '/login' },
      { label: '注册', path: '/register' },
      { label: '重置密码', path: '/reset' },
      { label: '账号设置', path: '/me' },
      { label: '积分与权益', path: '/me', params: { tab: 'points' } },
      { label: '使用帮助', path: '/help' },
      { label: '联系我们', path: '/contact' },
    ],
  },
]

function normalizePath(path: string): string {
  if (!path || path === '/') return '/'
  return path.endsWith('/') ? path.slice(0, -1) : path
}

function getShareTarget(routeHash: string): {
  isOffline: boolean
  routePath: string
  shareText: string
} {
  const routePath = routeHash.startsWith('#') ? routeHash.slice(1) : routeHash
  if (typeof window === 'undefined') {
    return { isOffline: true, routePath, shareText: routePath }
  }
  const { protocol, origin, pathname } = window.location
  const isOffline =
    protocol === 'file:' || !origin || origin === 'null' || protocol === 'about:'
  if (isOffline) {
    return { isOffline: true, routePath, shareText: routePath }
  }
  return {
    isOffline: false,
    routePath,
    shareText: `${origin}${pathname}${routeHash}`,
  }
}

export function Nav() {
  const { path, params, notify, user } = useSite()
  const currentPath = normalizePath(path)
  const routeHash = href(path, params)

  const [activeModal, setActiveModal] = useState<ModalKind>(null)
  const [copyState, setCopyState] = useState<CopyState>('idle')

  const menuBtnRef = useRef<HTMLButtonElement>(null)
  const shareBtnRef = useRef<HTMLButtonElement>(null)
  const helpBtnRef = useRef<HTMLButtonElement>(null)

  const menuDialogRef = useRef<HTMLDialogElement>(null)
  const shareDialogRef = useRef<HTMLDialogElement>(null)
  const helpDialogRef = useRef<HTMLDialogElement>(null)
  const shareInputRef = useRef<HTMLInputElement>(null)

  const returnFocusRef = useRef<HTMLElement | null>(null)
  const restoreFocusRef = useRef(false)
  const lastRouteRef = useRef(routeHash)

  const menuTitleId = useId()
  const shareTitleId = useId()
  const helpTitleId = useId()

  const isAiActive =
    currentPath === '/agent' ||
    currentPath === '/connect/mcp' ||
    currentPath === '/connect/mcp/manage'
  const isContributeActive =
    currentPath === '/vault' && params.tab === 'contribute'
  const isAuthActive =
    currentPath === '/login' ||
    currentPath === '/register' ||
    currentPath === '/reset'

  const { isOffline, routePath, shareText } = getShareTarget(routeHash)

  useEffect(() => {
    const map: Record<Exclude<ModalKind, null>, HTMLDialogElement | null> = {
      menu: menuDialogRef.current,
      share: shareDialogRef.current,
      help: helpDialogRef.current,
    }

    ;(Object.keys(map) as Exclude<ModalKind, null>[]).forEach((key) => {
      const dialog = map[key]
      if (dialog && key !== activeModal && dialog.open) {
        dialog.close()
      }
    })

    if (activeModal) {
      const target = map[activeModal]
      if (target && !target.open) {
        target.showModal()
      }
      if (activeModal === 'share') {
        setCopyState('idle')
      }
      return
    }

    if (restoreFocusRef.current) {
      restoreFocusRef.current = false
      const opener = returnFocusRef.current
      if (opener && opener.isConnected) {
        opener.focus()
      }
    }
  }, [activeModal])

  useEffect(() => {
    if (lastRouteRef.current !== routeHash) {
      lastRouteRef.current = routeHash
      setCopyState('idle')
      restoreFocusRef.current = false
      setActiveModal(null)
    }
  }, [routeHash])

  function openModal(kind: Exclude<ModalKind, null>, opener?: HTMLElement | null) {
    if (opener !== undefined) {
      returnFocusRef.current = opener
    }
    restoreFocusRef.current = false
    setActiveModal(kind)
  }

  function closeModal(restoreFocus: boolean) {
    restoreFocusRef.current = restoreFocus
    setActiveModal(null)
  }

  function handleDialogClose(kind: Exclude<ModalKind, null>) {
    if (activeModal === kind) {
      restoreFocusRef.current = true
      setActiveModal(null)
    }
  }

  function handleBackdropClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) {
      closeModal(true)
    }
  }

  async function handleCopy() {
    let copied = false
    try {
      if (
        typeof navigator !== 'undefined' &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === 'function' &&
        (typeof window === 'undefined' || window.isSecureContext)
      ) {
        await navigator.clipboard.writeText(shareText)
        copied = true
      }
    } catch {
      copied = false
    }

    if (!copied) {
      const input = shareInputRef.current
      if (input) {
        input.focus()
        input.select()
        input.setSelectionRange(0, shareText.length)
        try {
          copied = document.execCommand('copy')
        } catch {
          copied = false
        }
      }
    }

    if (copied) {
      setCopyState('copied')
      notify(isOffline ? '已复制离线路径' : '已复制本页链接')
    } else {
      const input = shareInputRef.current
      if (input) {
        input.focus()
        input.select()
      }
      setCopyState('failed')
    }
  }

  return (
    <div className="chr-nav-root">
      <nav className="chr-nav" aria-label="主导航">
        <a
          className="chr-brand"
          href={href('/')}
          aria-label="习课会首页"
          aria-current={currentPath === '/' ? 'page' : undefined}
        >
          <Brand className="chr-brand-logo" />
        </a>

        <div className="chr-nav-center">
          <ul className="chr-nav-list">
            {PRIMARY_NAV.map((item) => {
              const active = currentPath !== '/' && item.match(currentPath)
              return (
                <li className="chr-nav-item" key={item.to}>
                  <a
                    href={href(item.to)}
                    className={`chr-nav-link${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    {item.label}
                  </a>
                </li>
              )
            })}
          </ul>

          <span className="chr-nav-sep" aria-hidden="true" />

          <a
            href={href('/agent')}
            className={`chr-ai-link${isAiActive ? ' is-active' : ''}`}
            aria-current={isAiActive ? 'page' : undefined}
          >
            <span>习课会 AI</span>
            <span className="chr-ai-badge">筹备中</span>
          </a>
        </div>

        <div className="chr-nav-actions">
          <a
            href={href('/vault', { tab: 'contribute' })}
            className={`chr-icon-btn chr-desktop-tool${isContributeActive ? ' is-active' : ''}`}
            aria-label="贡献资料"
            title="贡献资料"
            aria-current={isContributeActive ? 'page' : undefined}
          >
            <Upload size={16} strokeWidth={1.9} aria-hidden="true" />
          </a>

          <button
            ref={shareBtnRef}
            type="button"
            className="chr-icon-btn chr-desktop-tool"
            aria-label="分享本页"
            title="分享本页"
            aria-haspopup="dialog"
            onClick={() => openModal('share', shareBtnRef.current)}
          >
            <Share2 size={16} strokeWidth={1.9} aria-hidden="true" />
          </button>

          <button
            ref={helpBtnRef}
            type="button"
            className="chr-icon-btn chr-desktop-tool"
            aria-label="使用帮助"
            title="使用帮助"
            aria-haspopup="dialog"
            onClick={() => openModal('help', helpBtnRef.current)}
          >
            <CircleHelp size={16} strokeWidth={1.9} aria-hidden="true" />
          </button>

          <a
            href={href(user ? '/me' : '/login')}
            className="chr-login-btn"
            aria-current={isAuthActive ? 'page' : undefined}
            title={user ? `${user.nickname}（${user.email}）` : '登录或注册习课会账号'}
          >
            {user ? user.nickname.slice(0, 8) : '登录'}
          </a>

          <button
            ref={menuBtnRef}
            type="button"
            className="chr-icon-btn chr-menu-btn"
            aria-label="打开导航菜单"
            aria-haspopup="dialog"
            aria-expanded={activeModal === 'menu'}
            onClick={() => openModal('menu', menuBtnRef.current)}
          >
            <Menu size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>
      </nav>

      <dialog
        ref={menuDialogRef}
        className="chr-dialog chr-dialog-menu"
        aria-labelledby={menuTitleId}
        onClose={() => handleDialogClose('menu')}
        onClick={handleBackdropClick}
      >
        <div className="chr-dialog-card">
          <div className="chr-dialog-head">
            <span id={menuTitleId} className="sr-only">
              站点导航菜单
            </span>
            <a
              href={href('/')}
              className="chr-drawer-brand"
              aria-label="习课会首页"
              onClick={() => closeModal(false)}
            >
              <Brand className="chr-drawer-brand-logo" />
            </a>
            <button
              type="button"
              className="chr-dialog-close"
              aria-label="关闭菜单"
              onClick={() => closeModal(true)}
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="chr-dialog-body">
            <div className="chr-drawer-section">
              <span className="chr-drawer-label">主要栏目</span>
              <div className="chr-drawer-list">
                <a
                  href={href('/')}
                  className={`chr-drawer-link${currentPath === '/' ? ' is-active' : ''}`}
                  aria-current={currentPath === '/' ? 'page' : undefined}
                  onClick={() => closeModal(false)}
                >
                  <span>首页</span>
                </a>

                {PRIMARY_NAV.map((item) => {
                  const active = currentPath !== '/' && item.match(currentPath)
                  return (
                    <a
                      key={item.to}
                      href={href(item.to)}
                      className={`chr-drawer-link${active ? ' is-active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={() => closeModal(false)}
                    >
                      <span>{item.label}</span>
                    </a>
                  )
                })}

                <a
                  href={href('/compose')}
                  className={`chr-drawer-link${currentPath === '/compose' ? ' is-active' : ''}`}
                  aria-current={currentPath === '/compose' ? 'page' : undefined}
                  onClick={() => closeModal(false)}
                >
                  <span>智能组卷</span>
                </a>

                <a
                  href={href('/knowledge')}
                  className={`chr-drawer-link${currentPath === '/knowledge' ? ' is-active' : ''}`}
                  aria-current={currentPath === '/knowledge' ? 'page' : undefined}
                  onClick={() => closeModal(false)}
                >
                  <span>刷考点</span>
                </a>

                <a
                  href={href('/agent')}
                  className={`chr-drawer-link is-ai${isAiActive ? ' is-active' : ''}`}
                  aria-current={isAiActive ? 'page' : undefined}
                  onClick={() => closeModal(false)}
                >
                  <span>习课会 AI</span>
                  <span className="chr-ai-badge">筹备中</span>
                </a>
              </div>
            </div>

            <div className="chr-drawer-section">
              <span className="chr-drawer-label">常用工具</span>
              <div className="chr-drawer-tools">
                <a
                  href={href('/vault', { tab: 'contribute' })}
                  className={`chr-drawer-link${isContributeActive ? ' is-active' : ''}`}
                  aria-current={isContributeActive ? 'page' : undefined}
                  onClick={() => closeModal(false)}
                >
                  <span>贡献资料</span>
                  <Upload size={16} className="chr-drawer-icon" aria-hidden="true" />
                </a>

                <button
                  type="button"
                  className="chr-drawer-action"
                  onClick={() => openModal('share')}
                >
                  <span>分享本页</span>
                  <Share2 size={16} className="chr-drawer-icon" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className="chr-drawer-action"
                  onClick={() => openModal('help')}
                >
                  <span>使用帮助</span>
                  <CircleHelp size={16} className="chr-drawer-icon" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="chr-drawer-foot">
              <a
                href={href(user ? '/me' : '/login')}
                className="btn primary"
                onClick={() => closeModal(false)}
              >
                {user ? user.nickname.slice(0, 8) : '登录'}
              </a>
              <a
                href={href('/me')}
                className="btn"
                onClick={() => closeModal(false)}
              >
                账号设置
              </a>
            </div>
          </div>
        </div>
      </dialog>

      <dialog
        ref={shareDialogRef}
        className="chr-dialog"
        aria-labelledby={shareTitleId}
        onClose={() => handleDialogClose('share')}
        onClick={handleBackdropClick}
      >
        <div className="chr-dialog-card">
          <div className="chr-dialog-head">
            <h2 id={shareTitleId} className="chr-dialog-title">
              分享本页
            </h2>
            <button
              type="button"
              className="chr-dialog-close"
              aria-label="关闭分享窗口"
              onClick={() => closeModal(true)}
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="chr-dialog-body">
            <p className="chr-share-note">
              {isOffline
                ? '当前为离线页面，仅分享站内路径，不包含本机文件目录。'
                : '可复制下方完整链接发送给同学，或手动选中后复制。'}
            </p>

            {!isOffline && (
              <div className="chr-share-meta">
                <span className="chr-share-field-label">当前页面路径</span>
                <div className="chr-share-route-pill">{routePath}</div>
              </div>
            )}

            <div className="chr-share-meta">
              <label className="chr-share-field-label" htmlFor={`${shareTitleId}-input`}>
                {isOffline ? '离线路径' : '完整链接'}
              </label>
              <div className="chr-share-input-row">
                <input
                  ref={shareInputRef}
                  id={`${shareTitleId}-input`}
                  className="chr-share-input"
                  type="text"
                  readOnly
                  value={shareText}
                  onFocus={(e) => e.currentTarget.select()}
                  onClick={(e) => e.currentTarget.select()}
                />
                <button
                  type="button"
                  className="btn primary chr-share-copy-btn"
                  onClick={handleCopy}
                >
                  {copyState === 'copied' ? (
                    <Check size={15} strokeWidth={2.2} aria-hidden="true" />
                  ) : (
                    <Copy size={15} strokeWidth={2} aria-hidden="true" />
                  )}
                  <span>
                    {copyState === 'copied'
                      ? '已复制'
                      : isOffline
                        ? '复制路径'
                        : '复制链接'}
                  </span>
                </button>
              </div>
            </div>

            {copyState === 'copied' && (
              <p className="chr-share-status is-copied" role="status">
                {isOffline ? '离线路径已复制到剪贴板。' : '本页完整链接已复制到剪贴板。'}
              </p>
            )}

            {copyState === 'failed' && (
              <p className="chr-share-status is-failed" role="alert">
                当前环境未能自动写入剪贴板，请直接复制上方已选中的内容。
              </p>
            )}
          </div>
        </div>
      </dialog>

      <dialog
        ref={helpDialogRef}
        className="chr-dialog"
        aria-labelledby={helpTitleId}
        onClose={() => handleDialogClose('help')}
        onClick={handleBackdropClick}
      >
        <div className="chr-dialog-card">
          <div className="chr-dialog-head">
            <h2 id={helpTitleId} className="chr-dialog-title">
              使用帮助
            </h2>
            <button
              type="button"
              className="chr-dialog-close"
              aria-label="关闭帮助窗口"
              onClick={() => closeModal(true)}
            >
              <X size={18} strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <div className="chr-dialog-body">
            <p className="chr-help-intro">
              支持站内 PDF 阅读与原卷/答案同屏对照、考前速刷互动答题与错题本、快速成卷与打印，以及邮箱验证码登录与云端同步。在线投稿、积分和习课会 AI 暂未开放。
            </p>

            <div className="chr-help-list">
              {HELP_GUIDE_ITEMS.map((item) => (
                <a
                  key={item.to}
                  href={href(item.to)}
                  className="chr-help-link"
                  onClick={() => closeModal(false)}
                >
                  <span className="chr-help-link-main">
                    <span className="chr-help-link-title">{item.title}</span>
                    <span className="chr-help-link-desc">{item.desc}</span>
                  </span>
                  <ArrowRight size={16} className="chr-help-arrow" aria-hidden="true" />
                </a>
              ))}
            </div>

            <div className="chr-help-foot">
              <a
                href={href('/help')}
                className="btn primary"
                onClick={() => closeModal(false)}
              >
                查看完整帮助
              </a>
              <a
                href={href('/contact')}
                className="btn"
                onClick={() => closeModal(false)}
              >
                联系我们
              </a>
            </div>
          </div>
        </div>
      </dialog>
    </div>
  )
}

export function Footer() {
  const year = new Date().getFullYear()
  const baseId = useId()
  const [isCompact, setIsCompact] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false
    return window.matchMedia('(max-width: 640px)').matches
  })
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const media = window.matchMedia('(max-width: 640px)')
    const onChange = (event: MediaQueryListEvent) => setIsCompact(event.matches)
    setIsCompact(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  function toggleGroup(title: string) {
    setOpenGroups((prev) => ({ ...prev, [title]: !prev[title] }))
  }

  return (
    <footer className="chr-footer">
      <div className="chr-footer-inner wrap">
        <div className="chr-footer-top">
          <div className="chr-footer-brand-col">
            <a className="chr-footer-brand" href={href('/')} aria-label="习课会首页">
              <Brand className="chr-footer-logo" />
            </a>
            <p className="chr-footer-desc">
              为同学们整理课程资料、历年真题与复习笔记。
            </p>
          </div>

          <div className="chr-footer-cols" aria-label="页脚导航">
            {FOOTER_GROUPS.map((group, index) => {
              const expanded = !isCompact || Boolean(openGroups[group.title])
              const panelId = `${baseId}-group-${index}`
              return (
                <div
                  className={`chr-footer-group${expanded ? ' is-open' : ''}`}
                  key={group.title}
                >
                  <h2 className="chr-footer-heading">
                    {isCompact ? (
                      <button
                        type="button"
                        className="chr-footer-toggle"
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        onClick={() => toggleGroup(group.title)}
                      >
                        <span>{group.title}</span>
                        <ChevronDown
                          size={16}
                          strokeWidth={2}
                          className="chr-footer-chevron"
                          aria-hidden="true"
                        />
                      </button>
                    ) : (
                      group.title
                    )}
                  </h2>
                  <ul
                    id={panelId}
                    className="chr-footer-links"
                    hidden={isCompact && !expanded}
                  >
                    {group.links.map((item) => (
                      <li key={`${group.title}-${item.label}`}>
                        <a
                          className="chr-footer-link"
                          href={href(item.path, item.params)}
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        </div>

        <div className="chr-footer-bottom">
          <p>© {year} 习课会 保留所有权利</p>
          <div className="chr-footer-legal">
            <a className="chr-footer-link" href={href('/privacy')}>
              隐私说明
            </a>
            <a className="chr-footer-link" href={href('/terms')}>
              使用说明
            </a>
            <a className="chr-footer-link" href={href('/contact')}>
              联系我们
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
