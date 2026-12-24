import {
  ArrowRight,
  BookOpen,
  Compass,
  Info,
  Layers,
  Search,
} from 'lucide-react'
import { Empty, Page, href } from '../core/Site'

type AiPath = '/agent' | '/connect/mcp' | '/connect/mcp/manage'

function AiSubnav({ current }: { current: AiPath }) {
  return (
    <nav className="subnav" aria-label="学习助手与外部连接">
      <a
        href={href('/agent')}
        className={current === '/agent' ? 'active' : undefined}
        aria-current={current === '/agent' ? 'page' : undefined}
      >
        习课会 AI
      </a>
      <a
        href={href('/connect/mcp')}
        className={current === '/connect/mcp' ? 'active' : undefined}
        aria-current={current === '/connect/mcp' ? 'page' : undefined}
      >
        AI 工具连接
      </a>
      <a
        href={href('/connect/mcp/manage')}
        className={current === '/connect/mcp/manage' ? 'active' : undefined}
        aria-current={current === '/connect/mcp/manage' ? 'page' : undefined}
      >
        授权管理
      </a>
    </nav>
  )
}

export function SupportAi({ path }: { path: AiPath }) {
  if (path === '/agent') {
    return (
      <Page
        title="习课会 AI"
        sub={<AiSubnav current="/agent" />}
        right={
          <a className="btn primary" href={href('/practice')}>
            去题库找题
          </a>
        }
      >
        <div className="sup-layout-main-aside">
          <section className="panel sup-min0" aria-labelledby="sup-agent-heading">
            <div className="sup-panel-head">
              <h2 id="sup-agent-heading" className="sup-heading">
                习课会 AI 暂未开放
              </h2>
              <span className="sup-tag sup-tag-accent">暂未开放</span>
            </div>

            <p className="sup-lead">
              学习助手暂未开放，当前不能提问或生成回答，也不会保存聊天记录。
            </p>

            <ul className="sup-row-list" style={{ marginTop: 18 }}>
              <li className="sup-row-item">
                <div className="sup-row-main">
                  <span className="sup-subheading">个人知识库</span>
                  <span className="sup-meta">
                    可在当前浏览器记录公式要点与考前文字笔记。
                  </span>
                </div>
                <a className="btn sup-row-action" href={href('/vault', { tab: 'knowledge' })}>
                  记一条笔记
                </a>
              </li>
              <li className="sup-row-item">
                <div className="sup-row-main">
                  <span className="sup-subheading">速刷与组卷设置</span>
                  <span className="sup-meta">
                    可设置组卷结构、保存速刷偏好并预览题目。
                  </span>
                </div>
                <a className="btn sup-row-action" href={href('/review')}>
                  去速刷设置
                </a>
              </li>
              <li className="sup-row-item">
                <div className="sup-row-main">
                  <span className="sup-subheading">学习资料与找题</span>
                  <span className="sup-meta">
                    可按课程浏览学习资料，或在题库检索并收藏题目。
                  </span>
                </div>
                <a className="btn sup-row-action" href={href('/library')}>
                  看学习资料
                </a>
              </li>
            </ul>

            <div className="sup-disabled-prompt" aria-disabled="true">
              <span className="sup-disabled-prompt-text">
                问答功能暂未开放，当前不可输入或发送问题
              </span>
              <span className="sup-tag">未开放</span>
            </div>
          </section>

          <aside className="sidebar sup-min0" aria-label="当前可用工具">
            <div className="sup-side-group">
              <span className="sup-side-title">当前可用入口</span>
              <ul className="sup-side-list">
                <li>
                  <a className="sup-side-link" href={href('/library')}>
                    <span>学习资料</span>
                    <BookOpen size={15} aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a className="sup-side-link" href={href('/review')}>
                    <span>速刷设置</span>
                    <Search size={15} aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a className="sup-side-link" href={href('/compose')}>
                    <span>组卷配置</span>
                    <Layers size={15} aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a className="sup-side-link" href={href('/vault')}>
                    <span>本机学习库</span>
                    <Compass size={15} aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>

            <div className="sup-side-group">
              <span className="sup-side-title">相关说明</span>
              <p className="sup-meta">
                外部 AI 工具连接暂未开放，可先查看连接说明。
              </p>
              <a className="sup-inline-link" href={href('/connect/mcp')}>
                <span>了解 AI 工具连接</span>
                <ArrowRight size={15} aria-hidden="true" />
              </a>
            </div>
          </aside>
        </div>
      </Page>
    )
  }

  if (path === '/connect/mcp') {
    return (
      <Page
        title="AI 工具连接"
        sub={<AiSubnav current="/connect/mcp" />}
        right={
          <a className="btn" href={href('/library')}>
            浏览学习资料
          </a>
        }
      >
        <div className="sup-layout-side">
          <aside className="sidebar sup-min0" aria-label="连接状态概览">
            <div className="sup-side-group">
              <span className="sup-side-title">当前状态</span>
              <div className="sup-side-kv">
                <div className="sup-kv-row">
                  <span className="sup-kv-label">开放情况</span>
                  <span className="sup-kv-value">暂未开放</span>
                </div>
                <div className="sup-kv-row">
                  <span className="sup-kv-label">密钥与额度</span>
                  <span className="sup-kv-value">暂不签发</span>
                </div>
                <div className="sup-kv-row">
                  <span className="sup-kv-label">外部授权</span>
                  <span className="sup-kv-value">不可发起</span>
                </div>
              </div>
            </div>

            <div className="sup-side-group">
              <span className="sup-side-title">常用入口</span>
              <ul className="sup-side-list">
                <li>
                  <a className="sup-side-link" href={href('/practice')}>
                    <span>去题库找题</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a className="sup-side-link" href={href('/library')}>
                    <span>去查学习资料</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </li>
                <li>
                  <a className="sup-side-link" href={href('/connect/mcp/manage')}>
                    <span>查看授权管理</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </a>
                </li>
              </ul>
            </div>
          </aside>

          <section className="panel sup-min0" aria-labelledby="sup-mcp-heading">
            <div className="sup-panel-head">
              <h2 id="sup-mcp-heading" className="sup-heading">
                AI 工具连接暂未开放
              </h2>
              <span className="sup-tag">暂未开放</span>
            </div>

            <div className="sup-notice" style={{ marginTop: 16 }}>
              <Info size={18} className="sup-notice-icon" aria-hidden="true" />
              <div>
                <span className="sup-notice-title">目前未开放外部接入</span>
                <span className="sup-notice-text">
                  当前不会生成连接地址、访问密钥或调用配额，也不能发起外部授权。
                </span>
              </div>
            </div>

            <div className="sup-steps" aria-label="开放后的连接步骤">
              <div className="sup-step">
                <span className="sup-step-num">1</span>
                <span className="sup-subheading">先确认访问范围</span>
                <span className="sup-meta">
                  开放账号体系后，由你本人勾选允许外部工具读取的内容类别。
                </span>
              </div>
              <div className="sup-step">
                <span className="sup-step-num">2</span>
                <span className="sup-subheading">完成一次性连接</span>
                <span className="sup-meta">
                  在外部 AI 工具中通过标准授权页确认，不会要求你手写账号密码。
                </span>
              </div>
              <div className="sup-step">
                <span className="sup-step-num">3</span>
                <span className="sup-subheading">随时检查或撤回</span>
                <span className="sup-meta">
                  所有已连接的工具都会集中显示在授权管理页，可随时停止访问。
                </span>
              </div>
            </div>

            <div className="sup-actions" style={{ marginTop: 22 }}>
              <a className="btn primary" href={href('/practice')}>
                先在站内找题
              </a>
              <a className="btn" href={href('/library')}>
                先看资料目录
              </a>
              <a className="text-link" href={href('/connect/mcp/manage')}>
                查看授权管理页
              </a>
            </div>
          </section>
        </div>
      </Page>
    )
  }

  return (
    <Page
      title="授权管理"
      sub={<AiSubnav current="/connect/mcp/manage" />}
      right={
        <a className="btn" href={href('/connect/mcp')}>
          连接说明
        </a>
      }
    >
      <div className="sup-stack">
        <section className="panel">
          <Empty
            title="还没有已授权的外部工具"
            detail="外部 AI 工具连接暂未开放，不会产生授权记录，也不会签发访问密钥。"
          >
            <div className="sup-actions">
              <a className="btn primary" href={href('/practice')}>
                去题库找题
              </a>
              <a className="btn" href={href('/library')}>
                去查学习资料
              </a>
              <a className="btn" href={href('/connect/mcp')}>
                了解连接用途
              </a>
            </div>
          </Empty>
        </section>

        <section className="panel" aria-labelledby="sup-manage-rules">
          <h2 id="sup-manage-rules" className="sup-heading" style={{ marginBottom: 16 }}>
            开放后的授权原则
          </h2>
          <div className="sup-rule-grid">
            <div className="sup-rule-item">
              <span className="sup-subheading">明确确认才生效</span>
              <span className="sup-meta">
                不会默认开启任何外部连接，每次接入都需要你亲自确认可读范围。
              </span>
            </div>
            <div className="sup-rule-item">
              <span className="sup-subheading">单条记录可随时撤销</span>
              <span className="sup-meta">
                不再使用某个外部工具时，可以直接在这里停用对应授权。
              </span>
            </div>
            <div className="sup-rule-item">
              <span className="sup-subheading">不透出账号凭据</span>
              <span className="sup-meta">
                仅记录工具名称与生效时间，不向外部工具传递密码等敏感信息。
              </span>
            </div>
          </div>
        </section>
      </div>
    </Page>
  )
}
