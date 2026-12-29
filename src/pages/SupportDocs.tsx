import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock,
  Copy,
  FolderOpen,
  Info,
  Layers,
  Search,
} from 'lucide-react'
import { Empty, Page, SearchBox, href, useSite } from '../core/Site'

type FaqTopic = 'all' | 'search' | 'practice' | 'vault' | 'scope'

interface FaqItem {
  id: string
  topic: Exclude<FaqTopic, 'all'>
  question: string
  answer: string
  keywords: string
  links: { label: string; to: string; params?: Record<string, string | undefined> }[]
}

const FAQ_TOPICS: { id: FaqTopic; label: string }[] = [
  { id: 'all', label: '全部问题' },
  { id: 'search', label: '资料与找题' },
  { id: 'practice', label: '组卷与速刷' },
  { id: 'vault', label: '学习库与贡献' },
  { id: 'scope', label: '收录与账号' },
]

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-search',
    topic: 'search',
    question: '怎么分别搜索资料和真题？',
    answer:
      '找课件、笔记或原卷可以去学习资料页按课程筛选，找单道真题或练习题可以去题库找题页按课程、题型或关键词检索，找到后还能预览题目并加入收藏或手动选题。',
    keywords: '学习资料 真题 练习题 搜索 筛选 课程 预览 收藏 选题',
    links: [
      { label: '去学习资料', to: '/library' },
      { label: '去题库找题', to: '/practice' },
    ],
  },
  {
    id: 'faq-campus',
    topic: 'scope',
    question: '如何核对一道题的出处？',
    answer:
      '每道题下方会标出所属原卷和页码，点击来源标签可直接查看对应原文件核对上下文。若发现题干或答案有误，可先在联系页复制反馈模板，记录问题。',
    keywords: '出处 来源 原卷 页码 原文件 试卷 课件 核对',
    links: [
      { label: '查看贡献说明', to: '/vault', params: { tab: 'contribute' } },
      { label: '查看使用说明', to: '/terms' },
    ],
  },
  {
    id: 'faq-compose',
    topic: 'practice',
    question: '组卷页现在可以做什么？',
    answer:
      '可以在智能组卷页按题型和分值设置组卷结构并保存本机配置，也可以在手动组卷页管理选题篮。在线出卷和组卷历史暂未开放。',
    keywords: '智能组卷 手动组卷 组卷篮 历史 试卷 配置 发卷',
    links: [
      { label: '去智能组卷', to: '/compose' },
      { label: '去手动组卷', to: '/compose', params: { mode: 'manual' } },
      { label: '查看组卷历史', to: '/compose', params: { history: '1' } },
    ],
  },
  {
    id: 'faq-review',
    topic: 'practice',
    question: '考前速刷和刷考点怎么用？',
    answer:
      '可以在刷题页保存每组题数和出题方式并预览题目，也能在刷考点页按考点浏览。在线答题和自动判分暂未开放。',
    keywords: '刷题 速刷 设置 刷考点 考点 作答',
    links: [
      { label: '开始刷题', to: '/review' },
      { label: '去刷考点', to: '/knowledge' },
    ],
  },
  {
    id: 'faq-vault',
    topic: 'vault',
    question: '学习库里哪些内容会保存在本地？',
    answer:
      '收藏的题目、选题篮、个人知识库的文字笔记和未保存草稿都保存在当前浏览器本地。换设备或换浏览器不会自动同步，清理站点数据后会清空。错题本与学习档案暂未开放自动统计。',
    keywords: '学习库 错题本 收藏 个人知识库 学习档案 本地 浏览器 保存 草稿',
    links: [
      { label: '打开学习库', to: '/vault' },
      { label: '查看我的收藏', to: '/vault', params: { tab: 'favorites' } },
      { label: '个人知识库', to: '/vault', params: { tab: 'knowledge' } },
    ],
  },
  {
    id: 'faq-contribute',
    topic: 'vault',
    question: '想分享自己整理的复习笔记，现在能上传吗？',
    answer:
      '在线投稿和审核暂未开放。可以先在贡献资料页查看整理要求和隐私自查清单，当前不会收集文件或个人信息。',
    keywords: '贡献 资料 上传 审核 笔记 授权 版权',
    links: [
      { label: '查看贡献资料页', to: '/vault', params: { tab: 'contribute' } },
      { label: '查看联系我们', to: '/contact' },
    ],
  },
  {
    id: 'faq-courses',
    topic: 'search',
    question: '精选网课页怎么查找课程视频？',
    answer:
      '进入精选网课页可按课程分组浏览已收录的公开网课和讲解链接，需要时可切换课程或搜索关键词。',
    keywords: '精选网课 网课 视频 课程 讲师',
    links: [{ label: '去精选网课', to: '/courses' }],
  },
  {
    id: 'faq-unopened',
    topic: 'scope',
    question: '为什么登录、积分和学习助手显示未开放？',
    answer:
      '账号登录、注册、积分、投稿、习课会 AI 和外部 AI 工具连接均未开放，不会收集密码，也不会生成积分或额度。如需减弱动效，可在账号设置页开启减少动画。',
    keywords: '登录 注册 积分 权益 AI 助手 连接 减少动画 未开放',
    links: [
      { label: '去账号设置', to: '/me' },
      { label: '查看学习助手说明', to: '/agent' },
    ],
  },
]

export function SupportHelp() {
  const { params, update, authCopy } = useSite()
  const [topic, setTopic] = useState<FaqTopic>('all')
  const [openIds, setOpenIds] = useState<string[]>(['faq-search', 'faq-campus'])

  const faqItems = FAQ_ITEMS.map((item) => {
    if (item.id === 'faq-vault') return { ...item, answer: authCopy.helpVaultAnswer }
    if (item.id === 'faq-unopened') return { ...item, answer: authCopy.helpUnopenedAnswer }
    return item
  })

  const keyword = (params.q ?? '').trim().toLowerCase()

  useEffect(() => {
    if (!keyword) {
      return
    }
    const matched = faqItems.filter((item) =>
      `${item.question} ${item.answer} ${item.keywords}`.toLowerCase().includes(keyword),
    ).map((item) => item.id)
    setOpenIds(matched)
  }, [keyword])

  const filtered = faqItems.filter((item) => {
    if (topic !== 'all' && item.topic !== topic) {
      return false
    }
    if (!keyword) {
      return true
    }
    const haystack = `${item.question} ${item.answer} ${item.keywords}`.toLowerCase()
    return haystack.includes(keyword)
  })

  const allExpanded =
    filtered.length > 0 && filtered.every((item) => openIds.includes(item.id))

  function toggleItem(id: string) {
    setOpenIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  function handleToggleAll() {
    if (allExpanded) {
      setOpenIds([])
      return
    }
    setOpenIds(filtered.map((item) => item.id))
  }

  return (
    <Page
      title="使用帮助"
      right={<SearchBox placeholder="在帮助里搜关键词" label="筛选" />}
    >
      <div className="sup-stack">
        <section aria-label="常用复习入口">
          <div className="sup-quick-strip">
            <a className="sup-quick-item" href={href('/library')}>
              <div className="sup-quick-top">
                <BookOpen size={17} aria-hidden="true" />
                <ArrowRight size={14} aria-hidden="true" />
              </div>
              <span className="sup-quick-title">学习资料</span>
              <span className="sup-quick-desc">按课程查找课件、讲义与原卷</span>
            </a>

            <a className="sup-quick-item" href={href('/practice')}>
              <div className="sup-quick-top">
                <Search size={17} aria-hidden="true" />
                <ArrowRight size={14} aria-hidden="true" />
              </div>
              <span className="sup-quick-title">题库找题</span>
              <span className="sup-quick-desc">按课程或关键词搜题、预览与收藏</span>
            </a>

            <a className="sup-quick-item" href={href('/compose')}>
              <div className="sup-quick-top">
                <Layers size={17} aria-hidden="true" />
                <ArrowRight size={14} aria-hidden="true" />
              </div>
              <span className="sup-quick-title">智能组卷</span>
              <span className="sup-quick-desc">设置组卷结构与手动选题，暂未开放出卷</span>
            </a>

            <a className="sup-quick-item" href={href('/review')}>
              <div className="sup-quick-top">
                <Clock size={17} aria-hidden="true" />
                <ArrowRight size={14} aria-hidden="true" />
              </div>
              <span className="sup-quick-title">速刷与考点</span>
              <span className="sup-quick-desc">保存速刷设置与预览题目，暂未开放答题</span>
            </a>

            <a className="sup-quick-item" href={href('/vault')}>
              <div className="sup-quick-top">
                <FolderOpen size={17} aria-hidden="true" />
                <ArrowRight size={14} aria-hidden="true" />
              </div>
              <span className="sup-quick-title">学习库与贡献</span>
              <span className="sup-quick-desc">管理本地收藏、笔记与投稿说明</span>
            </a>
          </div>
        </section>

        <div className="sup-layout-side">
          <aside className="sidebar sup-min0" aria-label="帮助分类与范围提示">
            <div className="sup-side-group">
              <span className="sup-side-title">按主题筛选</span>
              <ul className="sup-side-list sup-side-list-horizontal">
                {FAQ_TOPICS.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`sup-side-btn${topic === item.id ? ' active' : ''}`}
                      onClick={() => setTopic(item.id)}
                      aria-pressed={topic === item.id}
                    >
                      <span>{item.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="sup-side-group">
              <span className="sup-side-title">功能范围</span>
              <p className="sup-meta">
                {authCopy.helpSideScope}
              </p>
              <a className="sup-inline-link" href={href('/contact')}>
                <span>准备反馈内容</span>
                <ArrowRight size={14} aria-hidden="true" />
              </a>
            </div>
          </aside>

          <section className="panel sup-min0" aria-labelledby="sup-faq-heading">
            <div className="sup-faq-head">
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                <h2 id="sup-faq-heading" className="sup-heading">
                  常见操作指南
                </h2>
                {keyword ? (
                  <span className="sup-tag sup-tag-accent sup-query-tag" title={params.q}>
                    当前筛选词「{params.q}」
                  </span>
                ) : null}
              </div>

              <div className="sup-actions">
                {keyword ? (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => update({ q: undefined })}
                  >
                    清空筛选
                  </button>
                ) : null}
                {filtered.length > 0 ? (
                  <button type="button" className="btn" onClick={handleToggleAll}>
                    {allExpanded ? '全部收起' : '全部展开'}
                  </button>
                ) : null}
              </div>
            </div>

            {filtered.length === 0 ? (
              <div style={{ paddingTop: 18 }}>
                <Empty
                  title="没有找到匹配的帮助条目"
                  detail="可以换一个更短的关键词，或者切回全部问题查看完整指南。"
                >
                  <div className="sup-actions">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => {
                        setTopic('all')
                        update({ q: undefined })
                      }}
                    >
                      查看全部问题
                    </button>
                    <a className="btn" href={href('/contact')}>
                      查看联系与反馈说明
                    </a>
                  </div>
                </Empty>
              </div>
            ) : (
              <div className="sup-faq-list">
                {filtered.map((item) => {
                  const isOpen = openIds.includes(item.id)
                  const panelId = `${item.id}-panel`
                  return (
                    <div key={item.id} className="sup-faq-item">
                      <button
                        type="button"
                        className="sup-faq-trigger"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(item.id)}
                      >
                        <span className="sup-faq-q">{item.question}</span>
                        <ChevronDown
                          size={18}
                          className={`sup-faq-chevron${isOpen ? ' open' : ''}`}
                          aria-hidden="true"
                        />
                      </button>

                      {isOpen ? (
                        <div id={panelId} className="sup-faq-body">
                          <p className="sup-body">{item.answer}</p>
                          <div className="sup-actions">
                            {item.links.map((link) => (
                              <a
                                key={`${item.id}-${link.label}`}
                                className="sup-inline-link"
                                href={href(link.to, link.params)}
                              >
                                <span>{link.label}</span>
                                <ArrowRight size={14} aria-hidden="true" />
                              </a>
                            ))}
                          </div>
                        </div>
                      ) : null}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </Page>
  )
}

type TemplateKind = 'bug' | 'errata' | 'rights'

const FEEDBACK_TEMPLATES: Record<
  TemplateKind,
  { label: string; summary: string; body: string }
> = {
  bug: {
    label: '功能异常',
    summary: '页面显示错位、筛选无效或本地保存出现异常时使用',
    body: [
      '【反馈类型】功能异常',
      '【所在页面】填写页面名称，例如学习资料、找题或智能组卷',
      '【操作步骤】按顺序写下点击或筛选的操作',
      '【实际现象】页面当前出现了什么问题',
      '【期望表现】你希望页面如何正常工作',
      '【设备与浏览器】例如电脑端浏览器或手机端浏览器名称',
    ].join('\n'),
  },
  errata: {
    label: '题目或资料勘误',
    summary: '发现题目答案有误、解析笔误或资料归类不准时使用',
    body: [
      '【反馈类型】题目或资料勘误',
      '【对应课程】填写课程名称',
      '【条目名称或题干关键词】便于定位具体资料或题目',
      '【具体位置】填写页码、题号或选项位置',
      '【建议修改内容】写明你核对后的正确结果与参考依据',
    ].join('\n'),
  },
  rights: {
    label: '建议与版权提醒',
    summary: '提出功能改进想法，或提醒内容来源与授权问题时使用',
    body: [
      '【反馈类型】建议或版权提醒',
      '【涉及页面或条目】写明对应页面名称或资料标题',
      '【具体说明】简述改进建议，或说明权利归属与处理诉求',
      '【补充备注】如需附带参考来源或说明可写在这里',
    ].join('\n'),
  },
}

function copyTextLocally(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(text)
      .then(() => true)
      .catch(() => fallbackCopy(text))
  }
  return Promise.resolve(fallbackCopy(text))
}

function fallbackCopy(text: string): boolean {
  if (typeof document === 'undefined') {
    return false
  }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    area.style.pointerEvents = 'none'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

export function SupportContact() {
  const { notify } = useSite()
  const [kind, setKind] = useState<TemplateKind>('bug')
  const [copied, setCopied] = useState(false)
  const timerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const current = FEEDBACK_TEMPLATES[kind]

  async function handleCopy() {
    const ok = await copyTextLocally(current.body)
    if (ok) {
      setCopied(true)
      notify('已复制反馈模板到本地剪贴板，不会发送任何内容')
      if (timerRef.current !== undefined) {
        window.clearTimeout(timerRef.current)
      }
      timerRef.current = window.setTimeout(() => {
        setCopied(false)
      }, 2200)
    } else {
      notify('浏览器未允许自动复制，请直接手动选中模板文字复制')
    }
  }

  return (
    <Page
      title="联系我们"
      right={
        <a className="btn" href={href('/help')}>
          先看使用帮助
        </a>
      }
    >
      <div className="sup-stack">
        <div className="sup-notice">
          <Info size={18} className="sup-notice-icon" aria-hidden="true" />
          <div>
            <span className="sup-notice-title">在线收件渠道暂未开放</span>
            <span className="sup-notice-text">
              当前没有对外公开的收件邮箱、工单表单或社群账号，本页不收集也不发送任何信息。你可以先复制下方本地模板整理好问题，等正式收件方式公布后直接发出。
            </span>
          </div>
        </div>

        <div className="sup-layout-split">
          <section className="panel sup-min0" aria-labelledby="sup-contact-points">
            <div className="sup-panel-head">
              <h2 id="sup-contact-points" className="sup-heading">
                整理反馈时建议写清这些要点
              </h2>
              <span className="sup-tag">便于核对</span>
            </div>

            <ol className="sup-checklist">
              <li className="sup-check-item">
                <span className="sup-step-num">1</span>
                <div className="sup-row-main">
                  <span className="sup-subheading">注明所在页面和功能名称</span>
                  <span className="sup-meta">
                    说明问题发生在学习资料、找题、智能组卷还是学习库，尽量附上当前筛选条件。
                  </span>
                </div>
              </li>
              <li className="sup-check-item">
                <span className="sup-step-num">2</span>
                <div className="sup-row-main">
                  <span className="sup-subheading">写清复现顺序和实际现象</span>
                  <span className="sup-meta">
                    按前后步骤写出你点了哪里，以及页面展示的结果和你预期有什么不同。
                  </span>
                </div>
              </li>
              <li className="sup-check-item">
                <span className="sup-step-num">3</span>
                <div className="sup-row-main">
                  <span className="sup-subheading">题目勘误请标明题干和依据</span>
                  <span className="sup-meta">
                    指出课程名称、题干关键词和具体页码或选项，方便后续逐条复核。
                  </span>
                </div>
              </li>
              <li className="sup-check-item">
                <span className="sup-step-num">4</span>
                <div className="sup-row-main">
                  <span className="sup-subheading">不要在反馈里附带个人隐私</span>
                  <span className="sup-meta">
                    整理文本时不需要填写学号、手机号或密码，仅保留与问题相关的页面信息即可。
                  </span>
                </div>
              </li>
            </ol>

            <div className="sup-actions" style={{ marginTop: 22 }}>
              <a className="sup-inline-link" href={href('/privacy')}>
                <span>查看隐私说明</span>
                <ArrowRight size={14} aria-hidden="true" />
              </a>
              <a className="sup-inline-link" href={href('/terms')}>
                <span>查看使用说明</span>
                <ArrowRight size={14} aria-hidden="true" />
              </a>
            </div>
          </section>

          <section className="panel sup-min0" aria-labelledby="sup-template-heading">
            <div className="sup-panel-head">
              <h2 id="sup-template-heading" className="sup-heading">
                本地反馈模板
              </h2>
              <div className="sup-tabs-scroll">
                <div className="segmented" role="group" aria-label="选择模板类型">
                  {(Object.keys(FEEDBACK_TEMPLATES) as TemplateKind[]).map((item) => (
                    <button
                      key={item}
                      type="button"
                      className={kind === item ? 'active' : undefined}
                      onClick={() => {
                        setKind(item)
                        setCopied(false)
                      }}
                    >
                      {FEEDBACK_TEMPLATES[item].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <p className="sup-meta" style={{ marginBottom: 12 }}>
              {current.summary}
            </p>

            <pre className="sup-template-box">{current.body}</pre>

            <div className="sup-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn primary" onClick={handleCopy}>
                {copied ? (
                  <>
                    <Check size={15} aria-hidden="true" />
                    <span>已复制到剪贴板</span>
                  </>
                ) : (
                  <>
                    <Copy size={15} aria-hidden="true" />
                    <span>复制反馈模板</span>
                  </>
                )}
              </button>
              <span className="sup-meta">只复制到本机剪贴板，不会执行网络发送</span>
            </div>
          </section>
        </div>
      </div>
    </Page>
  )
}

interface DocSection {
  id: string
  index: string
  title: string
  paragraphs: string[]
}

const PRIVACY_SECTIONS: DocSection[] = [
  {
    id: 'sup-priv-local',
    index: '01',
    title: '浏览器本地保存的数据范围',
    paragraphs: [
      '收藏题目、手动选题、个人笔记、未保存草稿、组卷和速刷配置以及减少动画等显示偏好，都只保存在当前本机浏览器中。',
      '这些记录不会上传，换设备或换浏览器不会自动同步，清除站点数据会删除这些记录。无痕窗口中的记录只在本次会话保留。',
    ],
  },
  {
    id: 'sup-priv-account',
    index: '02',
    title: '未启用在线账户与个人信息收集',
    paragraphs: [
      '账号登录、注册、重置密码与学习助手均未开放，页面输入控件已禁用，不会收集姓名、学号、手机号、密码或其他个人信息。',
    ],
  },
  {
    id: 'sup-priv-share',
    index: '03',
    title: '分享链接可能包含的查询内容',
    paragraphs: [
      '搜索、筛选或切换标签页时，地址栏链接会带有查询词或筛选参数。分享链接前请留意地址内容。',
    ],
  },
  {
    id: 'sup-priv-nature',
    index: '04',
    title: '适用范围与说明性质',
    paragraphs: [
      '本页用于说明当前的数据存放方式与边界，不构成正式法律文件。',
    ],
  },
]

const TERMS_SECTIONS: DocSection[] = [
  {
    id: 'sup-terms-scope',
    index: '01',
    title: '当前服务范围与本地使用约定',
    paragraphs: [
      '站内支持浏览已收录资料与网课、搜索并预览题目、设置组卷结构，以及在本机浏览器管理收藏、手动选题、文字笔记和显示偏好。',
      '本机保存的内容不会云端同步，如需长期留存请自行备份。',
    ],
  },
  {
    id: 'sup-terms-unopened',
    index: '02',
    title: '尚未开放的在线功能说明',
    paragraphs: [
      '在线出卷、在线答题、账号登录、注册、云端同步、投稿审核、积分、AI 助手、外部 AI 工具连接与在线收件暂未开放。',
      '相关页面仅用于说明当前状态，不提供付费服务或虚拟额度。',
    ],
  },
  {
    id: 'sup-terms-rights',
    index: '03',
    title: '资料来源与素材授权要求',
    paragraphs: [
      '标有“原卷”的文件仅供本地复习，使用和分享请遵守学校与来源方要求。自编练习、真题摘录和整理解析仅供参考，核对题目时请打开对应的原文件。',
      '资料卡上的“含答案”表示文件内附有答案。题库里的参考答案由习课会整理，未经过任课教师审定。',
      '若对已收录内容的出处或授权有疑问，可先在联系页复制反馈模板，记录问题。',
    ],
  },
  {
    id: 'sup-terms-notice',
    index: '04',
    title: '使用提醒与文件性质',
    paragraphs: [
      '本页仅作为当前阶段的使用说明，不构成正式法律文件。',
    ],
  },
]

function LegalSubnav({ current }: { current: '/privacy' | '/terms' }) {
  return (
    <nav className="subnav" aria-label="站内说明文档">
      <a
        href={href('/privacy')}
        className={current === '/privacy' ? 'active' : undefined}
        aria-current={current === '/privacy' ? 'page' : undefined}
      >
        隐私说明
      </a>
      <a
        href={href('/terms')}
        className={current === '/terms' ? 'active' : undefined}
        aria-current={current === '/terms' ? 'page' : undefined}
      >
        使用说明
      </a>
    </nav>
  )
}

export function SupportPolicy({ path }: { path: '/privacy' | '/terms' }) {
  const { preferences, authCopy } = useSite()
  const isPrivacy = path === '/privacy'
  const sections = isPrivacy
    ? PRIVACY_SECTIONS.map((s) =>
        s.id === 'sup-priv-account'
          ? { ...s, title: authCopy.privacyAccountTitle, paragraphs: [authCopy.privacyAccountParagraph] }
          : s,
      )
    : TERMS_SECTIONS.map((s) => {
        if (s.id === 'sup-terms-scope') {
          return { ...s, paragraphs: [s.paragraphs[0], authCopy.termsScopeLocalNote] }
        }
        if (s.id === 'sup-terms-unopened') {
          return { ...s, paragraphs: [authCopy.termsUnopenedParagraph, s.paragraphs[1]] }
        }
        return s
      })

  function scrollToSection(id: string) {
    const target = document.getElementById(id)
    if (!target) {
      return
    }
    const prefersReduce =
      preferences.motion === 'reduce' ||
      (typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
    target.scrollIntoView({ behavior: prefersReduce ? 'auto' : 'smooth', block: 'start' })
  }

  return (
    <Page
      title={isPrivacy ? '隐私说明' : '使用说明'}
      sub={<LegalSubnav current={path} />}
      right={
        <a className="btn" href={href('/help')}>
          使用帮助
        </a>
      }
    >
      <div className="sup-layout-side">
        <aside className="sidebar sup-min0" aria-label="文档目录与范围">
          <div className="sup-side-group">
            <span className="sup-side-title">范围概要</span>
            <div className="sup-side-kv">
              <div className="sup-kv-row">
                <span className="sup-kv-label">适用阶段</span>
                <span className="sup-kv-value">当前阶段</span>
              </div>
              <div className="sup-kv-row">
                <span className="sup-kv-label">在线账户</span>
                <span className="sup-kv-value">{authCopy.meAccessLabel}</span>
              </div>
              <div className="sup-kv-row">
                <span className="sup-kv-label">文档性质</span>
                <span className="sup-kv-value">不构成正式法律文件</span>
              </div>
            </div>
          </div>

          <div className="sup-side-group">
            <span className="sup-side-title">本页章节</span>
            <ul className="sup-side-list">
              {sections.map((section) => (
                <li key={section.id}>
                  <button
                    type="button"
                    className="sup-side-btn"
                    onClick={() => scrollToSection(section.id)}
                  >
                    <span>
                      {section.index} {section.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </aside>

        <article className="panel sup-min0 sup-doc-article">
          <div className="sup-notice">
            <Info size={18} className="sup-notice-icon" aria-hidden="true" />
            <span className="sup-notice-text">
              {isPrivacy
                ? '本页按当前阶段如实说明数据存放方式与边界，不构成正式法律文件。'
                : '本页按当前阶段说明可用范围与未开放功能，不构成正式法律文件。'}
            </span>
          </div>

          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="sup-doc-section"
              aria-labelledby={`${section.id}-title`}
            >
              <h2 id={`${section.id}-title`} className="sup-doc-title">
                <span className="sup-doc-index">{section.index}</span>
                <span>{section.title}</span>
              </h2>
              {section.paragraphs.map((text, idx) => (
                <p key={idx} className="sup-body">
                  {text}
                </p>
              ))}
            </section>
          ))}

          <div className="sup-actions">
            <a
              className="btn"
              href={href(isPrivacy ? '/terms' : '/privacy')}
            >
              {isPrivacy ? '继续看使用说明' : '继续看隐私说明'}
            </a>
            <a className="text-link" href={href('/contact')}>
              查看联系与反馈方式
            </a>
            <a className="text-link" href={href('/me')}>
              查看账号设置
            </a>
          </div>
        </article>
      </div>
    </Page>
  )
}
