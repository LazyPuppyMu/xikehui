/** Offline and HTTP builds share exactly the same deep links. */
export const routeTitles = {
  '/': '校园复习资料站', '/library': '学习资料', '/reader': '资料阅读', '/practice': '找题组卷', '/compose': '智能组卷',
  '/review': '考前速刷', '/knowledge': '刷考点', '/courses': '精选网课', '/vault': '学习库',
  '/agent': '习课会 AI', '/connect/mcp': 'AI 工具连接', '/connect/mcp/manage': '授权管理',
  '/me': '账号设置', '/login': '登录', '/register': '注册', '/reset': '重置密码',
  '/privacy': '隐私说明', '/terms': '使用说明', '/contact': '联系我们', '/help': '使用帮助',
  '/404': '找不到页面',
} as const

export type RoutePath = keyof typeof routeTitles
export type Query = Record<string, string | undefined>
export interface Route { path: RoutePath; params: Query }
export const paths = Object.keys(routeTitles) as RoutePath[]

const cleanPath = (path: string): RoutePath =>
  Object.hasOwn(routeTitles, path) ? path as RoutePath : '/404'
const isKey = (key: string) => /^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(key) && !Object.hasOwn(Object.prototype, key)

export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '') || '/'
  const sep = raw.indexOf('?')
  const path = cleanPath(sep === -1 ? raw : raw.slice(0, sep))
  const params: Query = {}
  if (sep !== -1) {
    for (const [key, value] of new URLSearchParams(raw.slice(sep + 1))) {
      if (value && isKey(key)) params[key] = value.slice(0, 600)
    }
  }
  return {path, params}
}

export function href(path: string, params: Query = {}) {
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value && isKey(key)) query.set(key, value.slice(0, 600))
  }
  return '#' + cleanPath(path) + (query.size ? '?' + query : '')
}

export function viewTitle({path, params}: Route) {
  if (path === '/vault') {
    const tabs = new Map([['mistakes','错题本'],['favorites','我的收藏'],['knowledge','个人知识库'],
                          ['profile','学习档案'],['contribute','贡献资料']])
    return tabs.get(params.tab || 'mistakes') || routeTitles[path]
  }
  if (path === '/compose' && params.history === '1') return '历史试卷'
  if (path === '/compose' && params.mode === 'manual') return '手动挑题'
  if (path === '/me' && params.tab === 'points') return '积分与权益'
  return routeTitles[path]
}
