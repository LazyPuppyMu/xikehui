import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Cloud, Info, Lock, LogOut, Mail, RefreshCw, ShieldCheck, SlidersHorizontal, User } from 'lucide-react'
import { Brand, Page, href, useSite } from '../core/Site'
import type { AuthUser } from '../core/context'

type AuthPath = '/login' | '/register' | '/reset'

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: {
        sitekey: string
        callback: (token: string) => void
        'expired-callback'?: () => void
        'error-callback'?: () => void
      }) => string
      reset: (widgetId?: string) => void
      remove: (widgetId?: string) => void
    }
  }
}

function StudyIllustration() {
  return (
    <svg className="sup-auth-svg" viewBox="0 0 260 184" fill="none" aria-hidden="true">
      <rect x="18" y="128" width="224" height="34" rx="10" fill="#ffffff" stroke="#cfdfef" strokeWidth="1.5" />
      <path d="M38 145H122M138 145H222" stroke="#dbe7f3" strokeWidth="2" strokeLinecap="round" />
      <path d="M36 46C36 41.5817 39.5817 38 44 38H116C123.732 38 130 44.268 130 52V134C130 128.477 125.523 124 120 124H44C39.5817 124 36 120.418 36 116V46Z" fill="#ffffff" stroke="#316497" strokeWidth="1.8" />
      <path d="M224 46C224 41.5817 220.418 38 216 38H144C136.268 38 130 44.268 130 52V134C130 128.477 134.477 124 140 124H216C220.418 124 224 120.418 224 116V46Z" fill="#ffffff" stroke="#316497" strokeWidth="1.8" />
      <path d="M178 38V74L187 67L196 74V38" fill="#edf4fb" stroke="#316497" strokeWidth="1.6" strokeLinejoin="round" />
      <line x1="54" y1="62" x2="110" y2="62" stroke="#101d34" strokeWidth="2" strokeLinecap="round" opacity="0.72" />
      <line x1="54" y1="78" x2="112" y2="78" stroke="#9bb3cb" strokeWidth="2" strokeLinecap="round" />
      <line x1="54" y1="92" x2="102" y2="92" stroke="#9bb3cb" strokeWidth="2" strokeLinecap="round" />
      <line x1="54" y1="106" x2="90" y2="106" stroke="#cfdfef" strokeWidth="2" strokeLinecap="round" />
      <rect x="148" y="84" width="56" height="22" rx="6" fill="#f5f9fd" stroke="#cfdfef" strokeWidth="1.5" />
      <line x1="158" y1="95" x2="194" y2="95" stroke="#316497" strokeWidth="2" strokeLinecap="round" />
      <line x1="148" y1="62" x2="168" y2="62" stroke="#9bb3cb" strokeWidth="2" strokeLinecap="round" />
      <rect x="176" y="12" width="54" height="18" rx="9" fill="#ffffff" stroke="#cfdfef" strokeWidth="1.4" />
      <circle cx="187" cy="21" r="3" fill="#316497" />
      <line x1="195" y1="21" x2="219" y2="21" stroke="#9bb3cb" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function AuthSubnav({ current }: { current: AuthPath }) {
  return (
    <nav className="subnav" aria-label="账号入口切换">
      <a href={href('/login')} className={current === '/login' ? 'active' : undefined} aria-current={current === '/login' ? 'page' : undefined}>
        登录
      </a>
      <a href={href('/register')} className={current === '/register' ? 'active' : undefined} aria-current={current === '/register' ? 'page' : undefined}>
        注册
      </a>
      <a href={href('/reset')} className={current === '/reset' ? 'active' : undefined} aria-current={current === '/reset' ? 'page' : undefined}>
        重置密码
      </a>
    </nav>
  )
}

function TurnstileBox({ siteKey, onToken }: { siteKey: string; onToken: (token: string) => void }) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    if (!siteKey) return
    let active = true

    const renderWidget = () => {
      if (!active || !hostRef.current || !window.turnstile) return
      if (widgetIdRef.current) {
        try { window.turnstile.remove(widgetIdRef.current) } catch { /* ignore */ }
      }
      widgetIdRef.current = window.turnstile.render(hostRef.current, {
        sitekey: siteKey,
        callback: (token) => onToken(token),
        'expired-callback': () => onToken(''),
        'error-callback': () => onToken(''),
      })
    }

    if (window.turnstile) {
      renderWidget()
    } else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-turnstile="1"]')
      if (existing) {
        existing.addEventListener('load', renderWidget)
      } else {
        const script = document.createElement('script')
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        script.async = true
        script.defer = true
        script.dataset.turnstile = '1'
        script.addEventListener('load', renderWidget)
        document.head.appendChild(script)
      }
    }

    return () => {
      active = false
      if (widgetIdRef.current && window.turnstile) {
        try { window.turnstile.remove(widgetIdRef.current) } catch { /* ignore */ }
      }
    }
  }, [siteKey, onToken])

  if (!siteKey) return null
  return <div className="sup-turnstile-wrap" ref={hostRef} />
}

const AUTH_TITLES: Record<AuthPath, { title: string; heading: string; submit: string; captionTitle: string; captionText: string }> = {
  '/login': {
    title: '登录',
    heading: '登录习课会账号',
    submit: '登录',
    captionTitle: '登录后立即解锁',
    captionText: '查看并下载全部校内历年真题 PDF，同时在多设备间云端同步你的收藏、选题与个人笔记。',
  },
  '/register': {
    title: '注册',
    heading: '注册习课会账号',
    submit: '完成注册并登录',
    captionTitle: '支持所有常用邮箱',
    captionText: 'QQ 邮箱、163 邮箱、Gmail 及校园邮箱均可直接接收 6 位验证码完成注册。',
  },
  '/reset': {
    title: '重置密码',
    heading: '通过邮箱重置密码',
    submit: '重置密码并登录',
    captionTitle: '安全找回密码',
    captionText: '验证注册邮箱收到的 6 位验证码即可设置新密码，旧设备的登录态会自动失效。',
  },
}

export function SupportAuth({ path }: { path: AuthPath }) {
  const { params, user, setUser, notify, go } = useSite()
  const meta = AUTH_TITLES[path]
  const needAuth = params.needAuth === '1'

  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [nickname, setNickname] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [sending, setSending] = useState(false)
  const [cooldown, setCooldown] = useState(0)
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')

  useEffect(() => {
    setError('')
    setInfoMsg('')
    setCode('')
    setPassword('')
    setConfirm('')
    setTurnstileToken('')
  }, [path])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = window.setTimeout(() => setCooldown((c) => Math.max(0, c - 1)), 1000)
    return () => window.clearTimeout(t)
  }, [cooldown])

  useEffect(() => {
    if (path === '/login') return
    if (window.location.protocol !== 'https:' && window.location.protocol !== 'http:') return
    let cancelled = false
    fetch('/api/auth/config', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { turnstileSiteKey?: string } | null) => {
        if (!cancelled && data?.turnstileSiteKey) {
          setTurnstileSiteKey(data.turnstileSiteKey)
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [path])

  async function handleSendCode() {
    setError('')
    setInfoMsg('')
    const trimmed = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setError('请先输入有效的邮箱地址')
      return
    }
    if (turnstileSiteKey && !turnstileToken) {
      setError('请先完成下方人机验证')
      return
    }
    setSending(true)
    try {
      const res = await fetch('/api/auth/send-code', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: trimmed,
          purpose: path === '/reset' ? 'reset' : 'register',
          turnstileToken,
        }),
      })
      const data = (await res.json().catch(() => ({}))) as { error?: string; cooldown?: number }
      if (!res.ok) {
        setError(data.error || '验证码发送失败，请稍后重试')
        return
      }
      setCooldown(data.cooldown || 60)
      setInfoMsg('6 位验证码已发往你的邮箱，10 分钟内有效（若未收到请顺手检查垃圾箱）。')
    } catch {
      setError('网络请求失败，请检查网络连接后重试')
    } finally {
      setSending(false)
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setInfoMsg('')
    const trimmed = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed)) {
      setError('请输入有效的邮箱地址')
      return
    }
    if (path !== '/login') {
      if (!/^\d{6}$/.test(code.trim())) {
        setError('请输入邮箱收到的 6 位数字验证码')
        return
      }
      if (password.length < 8) {
        setError('密码至少需要 8 位')
        return
      }
      if (password !== confirm) {
        setError('两次输入的密码不一致')
        return
      }
    } else if (!password) {
      setError('请输入密码')
      return
    }

    setBusy(true)
    try {
      const endpoint =
        path === '/login'
          ? '/api/auth/login'
          : path === '/register'
            ? '/api/auth/register'
            : '/api/auth/reset'
      const payload =
        path === '/login'
          ? { email: trimmed, password }
          : path === '/register'
            ? { email: trimmed, code: code.trim(), password, nickname: nickname.trim() }
            : { email: trimmed, code: code.trim(), password }

      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = (await res.json().catch(() => ({}))) as { user?: AuthUser; sessionToken?: string; pdfPass?: string; error?: string }
      if (!res.ok || !data.user) {
        setError(data.error || '操作失败，请稍后重试')
        return
      }
      setUser(data.user, { sessionToken: data.sessionToken, pdfPass: data.pdfPass })
      notify(path === '/register' ? '注册成功，已自动登录并开启云同步' : path === '/reset' ? '密码已重置并登录' : '登录成功，已解锁全部真题并同步学习记录')
      go(needAuth ? '/library' : '/me')
    } catch {
      setError('网络请求失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Page
      title={meta.title}
      sub={<AuthSubnav current={path} />}
      right={
        <a className="btn" href={href('/library')}>
          返回学习资料
        </a>
      }
    >
      <div className="sup-auth-wrap">
        <div className="panel sup-auth-card">
          <div className="sup-auth-visual">
            <Brand className="sup-auth-brand" />
            <StudyIllustration />
            <div className="sup-auth-caption">
              <span className="sup-subheading">{meta.captionTitle}</span>
              <p className="sup-meta">{meta.captionText}</p>
            </div>
          </div>

          <div className="sup-auth-body">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span className="sup-eyebrow">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>习课会账号系统</span>
              </span>
              <h2 className="sup-heading">{meta.heading}</h2>
            </div>

            {needAuth && !user && (
              <div className="sup-notice">
                <Lock size={18} className="sup-notice-icon" aria-hidden="true" />
                <span className="sup-notice-text">
                  校内历年真题 PDF 仅限登录用户查看和下载。登录或免费注册后即可立即打开全部真题。
                </span>
              </div>
            )}

            {user ? (
              <div className="sup-stack">
                <div className="sup-success-box">
                  <CheckCircle2 size={18} aria-hidden="true" />
                  <span>当前已登录为 {user.nickname}（{user.email}）</span>
                </div>
                <div className="sup-actions">
                  <a className="btn primary" href={href('/library')}>前往查看真题资料</a>
                  <a className="btn" href={href('/me')}>进入个人中心</a>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="sup-auth-fields" noValidate>
                <div className="sup-field">
                  <label className="sup-field-label" htmlFor="sup-email">常用邮箱</label>
                  <input
                    id="sup-email"
                    type="email"
                    autoComplete="email"
                    className="sup-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="支持 QQ / 163 / Gmail / 校园邮箱"
                    required
                  />
                </div>

                {path !== '/login' && (
                  <>
                    <TurnstileBox siteKey={turnstileSiteKey} onToken={setTurnstileToken} />
                    <div className="sup-field">
                      <label className="sup-field-label" htmlFor="sup-code">邮箱验证码</label>
                      <div className="sup-code-row">
                        <input
                          id="sup-code"
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          className="sup-input"
                          value={code}
                          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="输入 6 位数字验证码"
                          required
                        />
                        <button
                          type="button"
                          className="btn sup-code-btn"
                          disabled={sending || cooldown > 0}
                          onClick={handleSendCode}
                        >
                          <Mail size={15} aria-hidden="true" />
                          <span>{sending ? '发送中...' : cooldown > 0 ? `${cooldown}s 后重试` : '发送验证码'}</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {path === '/register' && (
                  <div className="sup-field">
                    <label className="sup-field-label" htmlFor="sup-nick">昵称（选填）</label>
                    <input
                      id="sup-nick"
                      type="text"
                      maxLength={24}
                      className="sup-input"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      placeholder="留空则默认使用邮箱前缀"
                    />
                  </div>
                )}

                <div className="sup-field">
                  <label className="sup-field-label" htmlFor="sup-pass">
                    {path === '/reset' ? '设置新密码' : path === '/register' ? '设置密码' : '登录密码'}
                  </label>
                  <input
                    id="sup-pass"
                    type="password"
                    autoComplete={path === '/login' ? 'current-password' : 'new-password'}
                    className="sup-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={path === '/login' ? '输入登录密码' : '至少 8 位字符'}
                    required
                  />
                </div>

                {path !== '/login' && (
                  <div className="sup-field">
                    <label className="sup-field-label" htmlFor="sup-confirm">确认密码</label>
                    <input
                      id="sup-confirm"
                      type="password"
                      autoComplete="new-password"
                      className="sup-input"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      placeholder="再次输入密码"
                      required
                    />
                  </div>
                )}

                {error && <div className="sup-error-box" role="alert">{error}</div>}
                {infoMsg && <div className="sup-success-box" role="status">{infoMsg}</div>}

                <button type="submit" disabled={busy} className="btn primary sup-submit-btn">
                  {busy ? '处理中...' : meta.submit}
                </button>
              </form>
            )}

            <div className="sup-auth-footer">
              <div className="sup-actions">
                {path !== '/login' && <a className="text-link" href={href('/login')}>已有账号？去登录</a>}
                {path !== '/register' && <a className="text-link" href={href('/register')}>没有账号？免费注册</a>}
                {path !== '/reset' && <a className="text-link" href={href('/reset')}>忘记密码？</a>}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Page>
  )
}

export function SupportMe() {
  const { params, preferences, setPreference, notify, user, setUser, authHeaders, syncStatus, syncNow, logout, favorites, basket } = useSite()
  const isPoints = params.tab === 'points'
  const reducedMotion = preferences.motion === 'reduce'
  const [editNick, setEditNick] = useState(user?.nickname || '')
  const [savingNick, setSavingNick] = useState(false)

  useEffect(() => {
    setEditNick(user?.nickname || '')
  }, [user?.nickname])

  function handleToggleMotion() {
    const next = reducedMotion ? 'system' : 'reduce'
    setPreference('motion', next)
    notify(next === 'reduce' ? '已开启减少动画' : '已恢复跟随系统动画设置')
  }

  async function handleSaveNickname(event: FormEvent) {
    event.preventDefault()
    if (!user || !editNick.trim()) return
    setSavingNick(true)
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: authHeaders({ 'content-type': 'application/json' }),
        body: JSON.stringify({ nickname: editNick.trim() }),
      })
      const data = (await res.json().catch(() => ({}))) as { user?: AuthUser; error?: string }
      if (res.ok && data.user) {
        setUser(data.user)
        notify('昵称已更新')
      } else {
        notify(data.error || '昵称更新失败')
      }
    } catch {
      notify('网络异常，请稍后重试')
    } finally {
      setSavingNick(false)
    }
  }

  const syncLabel =
    !user ? '未登录（仅本机）' : syncStatus === 'syncing' ? '同步中...' : syncStatus === 'synced' ? '已云端同步' : syncStatus === 'error' ? '同步异常，可手动重试' : '已开启云同步'

  return (
    <Page
      title="个人中心"
      right={
        user ? (
          <button type="button" className="btn" onClick={() => void logout()}>
            <LogOut size={15} aria-hidden="true" />
            <span>退出登录</span>
          </button>
        ) : (
          <a className="btn primary" href={href('/login')}>
            登录 / 注册
          </a>
        )
      }
    >
      <div className="sup-stack">
        <div className="sup-tabs-scroll">
          <nav className="tabs" aria-label="账号设置分类">
            <a href={href('/me')} className={!isPoints ? 'active' : undefined} aria-current={!isPoints ? 'page' : undefined}>
              账号与云同步
            </a>
            <a href={href('/me', { tab: 'points' })} className={isPoints ? 'active' : undefined} aria-current={isPoints ? 'page' : undefined}>
              积分与权益
            </a>
          </nav>
        </div>

        {!isPoints ? (
          <div className="sup-layout-side">
            <aside className="sidebar sup-min0" aria-label="当前账号状态">
              <div className="sup-side-group">
                <span className="sup-side-title">当前使用状态</span>
                <div className="sup-side-kv">
                  <div className="sup-kv-row">
                    <span className="sup-kv-label">访问方式</span>
                    <span className="sup-kv-value">{user ? '已登录会员' : '游客模式'}</span>
                  </div>
                  {user && (
                    <div className="sup-kv-row">
                      <span className="sup-kv-label">登录邮箱</span>
                      <span className="sup-kv-value" style={{ wordBreak: 'break-all' }}>{user.email}</span>
                    </div>
                  )}
                  <div className="sup-kv-row">
                    <span className="sup-kv-label">真题 PDF 权限</span>
                    <span className="sup-kv-value">{import.meta.env.MODE === 'classic' ? '免费查看与下载' : (user ? '已解锁全部 396 份' : '仅公开基础 24 份')}</span>
                  </div>
                  <div className="sup-kv-row">
                    <span className="sup-kv-label">跨设备云同步</span>
                    <span className="sup-kv-value">{syncLabel}</span>
                  </div>
                </div>
              </div>

              <div className="sup-side-group">
                <span className="sup-side-title">快捷入口</span>
                <ul className="sup-side-list">
                  <li>
                    <a className="sup-side-link" href={href('/library')}>
                      <span>浏览真题与资料</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </a>
                  </li>
                  <li>
                    <a className="sup-side-link" href={href('/vault')}>
                      <span>管理收藏与笔记</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </a>
                  </li>
                  <li>
                    <a className="sup-side-link" href={href('/reset')}>
                      <span>重置密码</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </a>
                  </li>
                </ul>
              </div>
            </aside>

            <div className="sup-stack sup-min0">
              {user ? (
                <section className="panel" aria-labelledby="sup-profile-heading">
                  <div className="sup-panel-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <User size={17} color="var(--blue)" aria-hidden="true" />
                      <h2 id="sup-profile-heading" className="sup-heading">个人资料与云端同步</h2>
                    </div>
                    <span className="sup-tag sup-tag-accent">{syncLabel}</span>
                  </div>

                  <form onSubmit={handleSaveNickname} className="sup-auth-fields" style={{ marginBottom: 18 }}>
                    <div className="sup-field">
                      <label className="sup-field-label" htmlFor="sup-me-nick">显示昵称</label>
                      <div className="sup-code-row">
                        <input
                          id="sup-me-nick"
                          type="text"
                          maxLength={24}
                          className="sup-input"
                          value={editNick}
                          onChange={(e) => setEditNick(e.target.value)}
                        />
                        <button type="submit" className="btn primary" disabled={savingNick}>
                          {savingNick ? '保存中...' : '保存昵称'}
                        </button>
                      </div>
                    </div>
                  </form>

                  <div className="sup-setting-row">
                    <div className="sup-setting-copy">
                      <span className="sup-subheading">学习记录云端同步</span>
                      <p className="sup-meta">
                        当前已记录 {favorites.length} 道收藏题目、{basket.length} 道组卷备选题，以及个人知识库笔记与显示偏好。换设备登录同一邮箱即可自动恢复。
                      </p>
                    </div>
                    <button type="button" className="btn" onClick={() => void syncNow()}>
                      <RefreshCw size={15} aria-hidden="true" />
                      <span>立即同步</span>
                    </button>
                  </div>
                </section>
              ) : (
                <section className="panel" aria-labelledby="sup-guest-cta">
                  <div className="sup-panel-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Cloud size={17} color="var(--blue)" aria-hidden="true" />
                      <h2 id="sup-guest-cta" className="sup-heading">登录以解锁全部真题与云同步</h2>
                    </div>
                    <span className="sup-tag">免费注册</span>
                  </div>
                  <p className="sup-meta" style={{ marginBottom: 16 }}>
                    注册只需常用邮箱（QQ / 163 / Gmail / 校园邮箱均可）。{import.meta.env.MODE === 'classic' ? '历年真题无需登录即可查看和下载。登录后可同步收藏、选题与笔记。' : '登录后即可查看并下载全部 207 套历年真题 PDF，并将当前浏览器的收藏、选题与笔记自动同步到云端。'}
                  </p>
                  <div className="sup-actions">
                    <a className="btn primary" href={href('/login')}>立即登录</a>
                    <a className="btn" href={href('/register')}>免费注册账号</a>
                  </div>
                </section>
              )}

              <section className="panel" aria-labelledby="sup-motion-heading">
                <div className="sup-panel-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <SlidersHorizontal size={17} color="var(--blue)" aria-hidden="true" />
                    <h2 id="sup-motion-heading" className="sup-heading">显示偏好</h2>
                  </div>
                  <span className="sup-tag sup-tag-accent">立即生效</span>
                </div>

                <div className="sup-setting-row">
                  <div className="sup-setting-copy">
                    <label htmlFor="sup-motion-switch" className="sup-subheading" style={{ cursor: 'pointer' }}>
                      减少动画
                    </label>
                    <p className="sup-meta" id="sup-motion-desc">
                      开启后会减弱页面动效，关闭时跟随系统设置。
                    </p>
                  </div>
                  <div className="sup-switch-wrap">
                    <span className="sup-switch-state">{reducedMotion ? '已开启' : '跟随系统'}</span>
                    <button
                      id="sup-motion-switch"
                      type="button"
                      role="switch"
                      aria-checked={reducedMotion}
                      aria-describedby="sup-motion-desc"
                      className="sup-switch"
                      onClick={handleToggleMotion}
                    >
                      <span className="sr-only">切换减少动画</span>
                    </button>
                  </div>
                </div>
                <label className="sup-auto-intro">
                  <input
                    type="checkbox"
                    checked={preferences['home.noIntro'] === '1'}
                    onChange={(event) => setPreference('home.noIntro', event.currentTarget.checked ? '1' : '0')}
                  />
                  <span>不再自动播放开场</span>
                </label>
              </section>
            </div>
          </div>
        ) : (
          <section className="panel" aria-labelledby="sup-points-heading">
            <div className="sup-panel-head">
              <h2 id="sup-points-heading" className="sup-heading">积分与权益说明</h2>
              <span className="sup-tag">免费开放</span>
            </div>
            <div className="sup-notice">
              <Info size={18} className="sup-notice-icon" aria-hidden="true" />
              <div>
                <span className="sup-notice-title">当前全部功能免费开放</span>
                <span className="sup-notice-text">
                  注册登录习课会账号即可免费查看全部真题与开启云端同步，无需消耗积分。
                </span>
              </div>
            </div>
            <div className="sup-actions" style={{ marginTop: 20 }}>
              <a className="btn primary" href={href('/me')}>返回个人中心</a>
              <a className="btn" href={href('/library')}>前往学习资料</a>
            </div>
          </section>
        )}
      </div>
    </Page>
  )
}
