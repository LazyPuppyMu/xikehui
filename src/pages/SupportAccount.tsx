import { ArrowRight, Info, Lock, SlidersHorizontal } from 'lucide-react'
import { Brand, Page, href, useSite } from '../core/Site'

type AuthPath = '/login' | '/register' | '/reset'

function StudyIllustration() {
  return (
    <svg
      className="sup-auth-svg"
      viewBox="0 0 260 184"
      fill="none"
      aria-hidden="true"
    >
      <rect
        x="18"
        y="128"
        width="224"
        height="34"
        rx="10"
        fill="#ffffff"
        stroke="#cfdfef"
        strokeWidth="1.5"
      />
      <path
        d="M38 145H122M138 145H222"
        stroke="#dbe7f3"
        strokeWidth="2"
        strokeLinecap="round"
      />

      <path
        d="M36 46C36 41.5817 39.5817 38 44 38H116C123.732 38 130 44.268 130 52V134C130 128.477 125.523 124 120 124H44C39.5817 124 36 120.418 36 116V46Z"
        fill="#ffffff"
        stroke="#316497"
        strokeWidth="1.8"
      />
      <path
        d="M224 46C224 41.5817 220.418 38 216 38H144C136.268 38 130 44.268 130 52V134C130 128.477 134.477 124 140 124H216C220.418 124 224 120.418 224 116V46Z"
        fill="#ffffff"
        stroke="#316497"
        strokeWidth="1.8"
      />

      <path
        d="M178 38V74L187 67L196 74V38"
        fill="#edf4fb"
        stroke="#316497"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      <line
        x1="54"
        y1="62"
        x2="110"
        y2="62"
        stroke="#101d34"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.72"
      />
      <line
        x1="54"
        y1="78"
        x2="112"
        y2="78"
        stroke="#9bb3cb"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="54"
        y1="92"
        x2="102"
        y2="92"
        stroke="#9bb3cb"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="54"
        y1="106"
        x2="90"
        y2="106"
        stroke="#cfdfef"
        strokeWidth="2"
        strokeLinecap="round"
      />

      <rect
        x="148"
        y="84"
        width="56"
        height="22"
        rx="6"
        fill="#f5f9fd"
        stroke="#cfdfef"
        strokeWidth="1.5"
      />
      <line
        x1="158"
        y1="95"
        x2="194"
        y2="95"
        stroke="#316497"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <line
        x1="148"
        y1="62"
        x2="168"
        y2="62"
        stroke="#9bb3cb"
        strokeWidth="2"
        strokeLinecap="round"
      />

      <rect
        x="176"
        y="12"
        width="54"
        height="18"
        rx="9"
        fill="#ffffff"
        stroke="#cfdfef"
        strokeWidth="1.4"
      />
      <circle cx="187" cy="21" r="3" fill="#316497" />
      <line
        x1="195"
        y1="21"
        x2="219"
        y2="21"
        stroke="#9bb3cb"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

function AuthSubnav({ current }: { current: AuthPath }) {
  return (
    <nav className="subnav" aria-label="账号入口切换">
      <a
        href={href('/login')}
        className={current === '/login' ? 'active' : undefined}
        aria-current={current === '/login' ? 'page' : undefined}
      >
        登录
      </a>
      <a
        href={href('/register')}
        className={current === '/register' ? 'active' : undefined}
        aria-current={current === '/register' ? 'page' : undefined}
      >
        注册
      </a>
      <a
        href={href('/reset')}
        className={current === '/reset' ? 'active' : undefined}
        aria-current={current === '/reset' ? 'page' : undefined}
      >
        重置密码
      </a>
    </nav>
  )
}

interface AuthMeta {
  title: string
  heading: string
  notice: string
  captionTitle: string
  captionText: string
  submitLabel: string
  fields: { id: string; label: string; placeholder: string }[]
  otherLinks: { label: string; path: AuthPath }[]
}

const AUTH_CONFIG: Record<AuthPath, AuthMeta> = {
  '/login': {
    title: '登录',
    heading: '登录入口暂未开放',
    notice:
      '登录功能暂未开放，当前不需要账号。输入框已禁用，不会收集密码或个人信息。',
    captionTitle: '当前无需登录',
    captionText: '可在当前浏览器保存收藏、选题、笔记、组卷与速刷配置。',
    submitLabel: '登录（暂未开放）',
    fields: [
      { id: 'sup-login-account', label: '邮箱或账号', placeholder: '账号开放后在此输入' },
      { id: 'sup-login-pass', label: '登录密码', placeholder: '当前不可填写密码' },
    ],
    otherLinks: [
      { label: '查看注册说明', path: '/register' },
      { label: '查看重置密码', path: '/reset' },
    ],
  },
  '/register': {
    title: '注册',
    heading: '新账号注册暂未开放',
    notice:
      '注册功能暂未开放。输入框已禁用，不会收集邮箱、手机号或密码。',
    captionTitle: '当前无需注册',
    captionText: '不开放账号注册，也不会收集学号或学校身份信息。',
    submitLabel: '创建账号（暂未开放）',
    fields: [
      { id: 'sup-reg-email', label: '常用邮箱', placeholder: '注册开放后在此输入' },
      { id: 'sup-reg-pass', label: '设置密码', placeholder: '当前不可填写密码' },
      { id: 'sup-reg-confirm', label: '确认密码', placeholder: '当前不可填写密码' },
    ],
    otherLinks: [
      { label: '回到登录页', path: '/login' },
      { label: '查看重置密码', path: '/reset' },
    ],
  },
  '/reset': {
    title: '重置密码',
    heading: '密码找回暂未开放',
    notice:
      '账号功能暂未开放，没有已注册账户需要重置密码。输入框已禁用，不会发送验证码或收集邮箱。',
    captionTitle: '当前没有云端密码记录',
    captionText: '本机保存的设置与笔记存放在当前浏览器，不依赖密码登录。',
    submitLabel: '发送重置说明（暂未开放）',
    fields: [
      { id: 'sup-reset-email', label: '绑定邮箱', placeholder: '账号开放后在此输入' },
      { id: 'sup-reset-code', label: '校验码', placeholder: '当前不可获取或填写' },
    ],
    otherLinks: [
      { label: '回到登录页', path: '/login' },
      { label: '查看注册说明', path: '/register' },
    ],
  },
}

export function SupportAuth({ path }: { path: AuthPath }) {
  const meta = AUTH_CONFIG[path]

  return (
    <Page
      title={meta.title}
      sub={<AuthSubnav current={path} />}
      right={
        <a className="btn" href={href('/')}>
          返回首页浏览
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
                <Lock size={14} aria-hidden="true" />
                <span>未开放状态</span>
              </span>
              <h2 className="sup-heading">{meta.heading}</h2>
            </div>

            <div className="sup-notice">
              <Info size={18} className="sup-notice-icon" aria-hidden="true" />
              <span className="sup-notice-text">{meta.notice}</span>
            </div>

            <form
              onSubmit={(event) => {
                event.preventDefault()
              }}
              aria-label={`${meta.title}示意窗口`}
            >
              <fieldset disabled className="sup-auth-fields">
                <legend className="sr-only">{meta.heading}</legend>
                {meta.fields.map((field) => (
                  <div key={field.id} className="sup-field">
                    <label className="sup-field-label" htmlFor={field.id}>
                      {field.label}
                    </label>
                    <input
                      id={field.id}
                      type="text"
                      className="sup-input-disabled"
                      value=""
                      readOnly
                      disabled
                      tabIndex={-1}
                      placeholder={field.placeholder}
                      aria-disabled="true"
                    />
                  </div>
                ))}
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  className="sup-btn-disabled"
                >
                  {meta.submitLabel}
                </button>
              </fieldset>
            </form>

            <div className="sup-auth-footer">
              <div className="sup-actions">
                <a className="btn primary" href={href('/library')}>
                  继续浏览资料
                </a>
                <a className="btn" href={href('/me')}>
                  账号设置
                </a>
              </div>
              <div className="sup-actions">
                {meta.otherLinks.map((item) => (
                  <a key={item.path} className="text-link" href={href(item.path)}>
                    {item.label}
                  </a>
                ))}
              </div>
            </div>

            <p className="sup-meta">
              了解本地数据保存范围，可查阅{' '}
              <a className="text-link" href={href('/privacy')}>
                隐私说明
              </a>{' '}
              与{' '}
              <a className="text-link" href={href('/terms')}>
                使用说明
              </a>
              。
            </p>
          </div>
        </div>
      </div>
    </Page>
  )
}

export function SupportMe() {
  const { params, preferences, setPreference, notify } = useSite()
  const isPoints = params.tab === 'points'
  const reducedMotion = preferences.motion === 'reduce'

  function handleToggleMotion() {
    const next = reducedMotion ? 'system' : 'reduce'
    setPreference('motion', next)
    notify(next === 'reduce' ? '已开启减少动画，设置保存在当前浏览器' : '已恢复跟随系统动画设置')
  }

  return (
    <Page
      title="账号设置"
      right={
        <a className="btn" href={href('/login')}>
          登录入口说明
        </a>
      }
    >
      <div className="sup-stack">
        <div className="sup-tabs-scroll">
          <nav className="tabs" aria-label="账号设置分类">
            <a
              href={href('/me')}
              className={!isPoints ? 'active' : undefined}
              aria-current={!isPoints ? 'page' : undefined}
            >
              账号与偏好
            </a>
            <a
              href={href('/me', { tab: 'points' })}
              className={isPoints ? 'active' : undefined}
              aria-current={isPoints ? 'page' : undefined}
            >
              积分与权益
            </a>
          </nav>
        </div>

        {!isPoints ? (
          <div className="sup-layout-side">
            <aside className="sidebar sup-min0" aria-label="当前游客状态">
              <div className="sup-side-group">
                <span className="sup-side-title">当前使用状态</span>
                <div className="sup-side-kv">
                  <div className="sup-kv-row">
                    <span className="sup-kv-label">访问方式</span>
                    <span className="sup-kv-value">游客模式</span>
                  </div>
                  <div className="sup-kv-row">
                    <span className="sup-kv-label">记录存放位置</span>
                    <span className="sup-kv-value">当前浏览器本地</span>
                  </div>
                  <div className="sup-kv-row">
                    <span className="sup-kv-label">跨设备同步</span>
                    <span className="sup-kv-value">暂未开放</span>
                  </div>
                </div>
              </div>

              <div className="sup-side-group">
                <span className="sup-side-title">相关页面</span>
                <ul className="sup-side-list">
                  <li>
                    <a className="sup-side-link" href={href('/vault')}>
                      <span>进入学习库</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </a>
                  </li>
                  <li>
                    <a className="sup-side-link" href={href('/privacy')}>
                      <span>查看隐私说明</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </a>
                  </li>
                  <li>
                    <a className="sup-side-link" href={href('/me', { tab: 'points' })}>
                      <span>积分与权益说明</span>
                      <ArrowRight size={14} aria-hidden="true" />
                    </a>
                  </li>
                </ul>
              </div>
            </aside>

            <div className="sup-stack sup-min0">
              <section className="panel" aria-labelledby="sup-motion-heading">
                <div className="sup-panel-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <SlidersHorizontal size={17} color="var(--blue)" aria-hidden="true" />
                    <h2 id="sup-motion-heading" className="sup-heading">
                      本机显示偏好
                    </h2>
                  </div>
                  <span className="sup-tag sup-tag-accent">立即生效</span>
                </div>

                <div className="sup-setting-row">
                  <div className="sup-setting-copy">
                    <label
                      htmlFor="sup-motion-switch"
                      className="sup-subheading"
                      style={{ cursor: 'pointer' }}
                    >
                      减少动画
                    </label>
                    <p className="sup-meta" id="sup-motion-desc">
                      开启后会减弱页面动效，关闭时跟随系统设置，仅保存在当前浏览器。
                    </p>
                  </div>

                  <div className="sup-switch-wrap">
                    <span className="sup-switch-state">
                      {reducedMotion ? '已开启' : '跟随系统'}
                    </span>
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
                  <input type="checkbox" checked={preferences['home.noIntro'] === '1'}
                    onChange={event => setPreference('home.noIntro', event.currentTarget.checked ? '1' : '0')} />
                  <span>不再自动播放开场</span>
                </label>
              </section>

              <section className="panel" aria-labelledby="sup-guest-scope">
                <div className="sup-panel-head">
                  <h2 id="sup-guest-scope" className="sup-heading">
                    游客模式使用范围
                  </h2>
                  <span className="sup-tag">无需登录</span>
                </div>

                <div className="sup-compare-grid">
                  <div className="sup-compare-col">
                    <span className="sup-subheading">现在可以直接使用</span>
                    <ul className="sup-plain-list">
                      <li>浏览资料、网课并搜索预览题目</li>
                      <li>设置组卷结构、管理本地收藏、手动选题与个人笔记</li>
                      <li>在当前浏览器保存速刷设置与减少动画偏好</li>
                    </ul>
                  </div>

                  <div className="sup-compare-col">
                    <span className="sup-subheading">游客模式的限制</span>
                    <ul className="sup-plain-list muted">
                      <li>在线出卷、在线答题、登录、投稿、积分、AI 助手与外部工具连接暂未开放</li>
                      <li>本机数据仅留在当前浏览器，换设备或换浏览器不会自动同步</li>
                      <li>清除站点数据会删除本机记录。无痕窗口中的记录只在本次会话保留</li>
                    </ul>
                  </div>
                </div>

                <div className="sup-actions" style={{ marginTop: 18 }}>
                  <a className="btn primary" href={href('/vault')}>
                    管理本机学习库
                  </a>
                  <a className="btn" href={href('/help')}>
                    查看使用帮助
                  </a>
                </div>
              </section>
            </div>
          </div>
        ) : (
          <section className="panel" aria-labelledby="sup-points-heading">
            <div className="sup-panel-head">
              <h2 id="sup-points-heading" className="sup-heading">
                积分与权益说明
              </h2>
              <span className="sup-tag">暂未启用</span>
            </div>

            <div className="sup-notice">
              <Info size={18} className="sup-notice-icon" aria-hidden="true" />
              <div>
                <span className="sup-notice-title">积分与权益暂未开放</span>
                <span className="sup-notice-text">
                  当前未启用账号，不会生成积分、等级、会员身份或奖励记录。
                </span>
              </div>
            </div>

            <ul className="sup-row-list" style={{ marginTop: 18 }}>
              <li className="sup-row-item">
                <div className="sup-row-main">
                  <span className="sup-subheading">现有功能无需积分</span>
                  <span className="sup-meta">
                    站内已开放的页面与本机保存功能均可直接使用，不需要积分或兑换。
                  </span>
                </div>
              </li>
              <li className="sup-row-item">
                <div className="sup-row-main">
                  <span className="sup-subheading">暂无积分规则</span>
                  <span className="sup-meta">
                    账号体系开放前不统计积分，也没有余额或兑换项。
                  </span>
                </div>
              </li>
            </ul>

            <div className="sup-actions" style={{ marginTop: 20 }}>
              <a className="btn primary" href={href('/me')}>
                返回账号与偏好
              </a>
              <a className="btn" href={href('/vault', { tab: 'contribute' })}>
                查看资料贡献说明
              </a>
              <a className="text-link" href={href('/help')}>
                查看使用帮助
              </a>
            </div>
          </section>
        )}
      </div>
    </Page>
  )
}
