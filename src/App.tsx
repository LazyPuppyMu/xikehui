import { useLayoutEffect, useRef, type ComponentType } from 'react'
import { Empty, Page, SiteProvider, href, useSite } from './core/Site'
import { viewTitle, type RoutePath } from './core/routes'
import { Footer } from './shell/Chrome'
import Home from './pages/Home'
import Library from './pages/Library'
import Practice from './pages/Practice'
import Compose from './pages/Compose'
import Review from './pages/Review'
import Courses from './pages/Courses'
import Vault from './pages/Vault'
import Support from './pages/Support'
import Papers from './papers/Papers'

function NotFound() {
  return <Page title="找不到页面">
    <Empty title="这个地址暂时无法打开" detail="检查链接，或回到首页重新查找。">
      <a className="btn primary" href={href('/')}>返回首页</a>
    </Empty>
  </Page>
}

const views: Record<RoutePath, ComponentType> = {
  '/': Home, '/library': Library, '/practice': Practice, '/compose': Compose,
  '/review': Review, '/knowledge': Review, '/courses': Courses, '/vault': Vault,
  '/agent': Support, '/connect/mcp': Support, '/connect/mcp/manage': Support,
  '/me': Support, '/login': Support, '/register': Support, '/reset': Support,
  '/privacy': Support, '/terms': Support, '/contact': Support, '/help': Support,
  '/404': NotFound,
}

function Screens() {
  const site = useSite()
  const View = views[site.path]
  const current = viewTitle(site)
  const last = useRef(current)
  useLayoutEffect(() => {
    if (current === last.current) return
    last.current = current
    window.scrollTo(0,0)
    const heading = document.querySelector('main h1') as HTMLElement | null
    if (heading) {
      heading.tabIndex = -1
      heading.focus({preventScroll:true})
    }
  },[current])
  return <>
    <a className="skip-link" href="#content" onClick={event=>{
      event.preventDefault()
      const target = document.querySelector<HTMLElement>('main h1')
      if (target) {
        target.tabIndex = -1
        target.focus()
      }
    }}>跳到主要内容</a>
    <main id="content" className={site.path === '/' ? 'home-page' + (site.preferences.motion === 'reduce' ? ' home-reduced-motion' : '') : undefined}>
      <View key={site.path}/>
    </main>
    <Footer/>
  </>
}

export function App() {
  return <SiteProvider>{import.meta.env.MODE === 'papers' ? <Papers/> : <Screens/>}</SiteProvider>
}
