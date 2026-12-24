import './support.css'
import { Empty, Page, href, useSite } from '../core/Site'
import { SupportAi } from './SupportAi'
import { SupportAuth, SupportMe } from './SupportAccount'
import { SupportContact, SupportHelp, SupportPolicy } from './SupportDocs'

function normalizePath(raw: string): string {
  if (!raw || raw === '/') {
    return '/'
  }
  return raw.endsWith('/') ? raw.slice(0, -1) : raw
}

export default function Support() {
  const { path } = useSite()
  const current = normalizePath(path)

  switch (current) {
    case '/agent':
    case '/connect/mcp':
    case '/connect/mcp/manage':
      return <SupportAi path={current} />
    case '/login':
    case '/register':
    case '/reset':
      return <SupportAuth path={current} />
    case '/me':
      return <SupportMe />
    case '/help':
      return <SupportHelp />
    case '/contact':
      return <SupportContact />
    case '/privacy':
    case '/terms':
      return <SupportPolicy path={current} />
    default:
      return (
        <Page title="页面未找到">
          <div className="panel">
            <Empty
              title="没有找到对应页面"
              detail="可以先回到首页，或打开使用帮助查看当前已开放的复习功能。"
            >
              <div className="sup-actions">
                <a className="btn primary" href={href('/')}>
                  回到首页
                </a>
                <a className="btn" href={href('/help')}>
                  查看使用帮助
                </a>
              </div>
            </Empty>
          </div>
        </Page>
      )
  }
}
