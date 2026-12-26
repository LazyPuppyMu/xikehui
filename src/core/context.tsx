import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { href, parseRoute, viewTitle, type Query } from './routes'
import { parseLocal, toggleId, validateCatalog, type LocalState } from './model'
import data from '../data/catalog.json'

const catalog = validateCatalog(data)
const questionIds = catalog.questions.map(q=>q.id)
const storageKey = 'xikehui.student.v1'
const readState = () => {
  try { return parseLocal(localStorage.getItem(storageKey), questionIds) }
  catch { return parseLocal(null, []) }
}

function go(path:string, params?:Query) {
  const next = href(path, params)
  if (next !== window.location.hash) window.location.hash = next
  else window.scrollTo(0,0)
}

function useAppState() {
  const [hash, change] = useState(() => window.location.hash)
  const route = useMemo(()=>parseRoute(hash), [hash])
  const [state, setState] = useState<LocalState>(readState)
  const [offlineStorage, warnStorage] = useState(false)
  const [message, setMessage] = useState('')
  const timer = useRef<number>(0)
  const current = useRef(state)
  const notify = useCallback((value:string) => {
    window.clearTimeout(timer.current)
    setMessage(value)
    timer.current = window.setTimeout(()=>setMessage(''), 2600)
  }, [])
  useEffect(() => {
    function onRoute() { change(window.location.hash) }
    function sync(event: StorageEvent) {
      if (event.key && event.key !== storageKey) return
      const fresh = readState()
      current.current = fresh
      setState(fresh)
    }
    window.addEventListener('hashchange', onRoute)
    window.addEventListener('storage', sync)
    return () => {
      window.clearTimeout(timer.current)
      window.removeEventListener('hashchange', onRoute)
      window.removeEventListener('storage', sync)
    }
  }, [])
  useEffect(() => { document.title = '习课会 · ' + viewTitle(route) }, [route])
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = state.preferences.motion === 'reduce' ? 'reduce' : 'system'
  }, [state.preferences.motion])

  const save = useCallback((patch:Partial<LocalState>) => {
    const next = {...current.current,...patch}
    current.current = next
    setState(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      warnStorage(false)
    } catch { warnStorage(true) }
  },[])
  const setPreference = useCallback((key:string, value:string) => {
    if (Object.hasOwn(Object.prototype, key) || current.current.preferences[key] === value) return
    save({preferences:{...current.current.preferences, [key]:value}})
  },[save])
  const site = useMemo(()=>({
    ...route, ...state, catalog, notify, go, setPreference,
    update: (patch:Query) => {
      const live = parseRoute(window.location.hash)
      const next = href(live.path, {...live.params,...patch})
      if (window.location.hash !== next) {
        window.location.hash = next
        change(window.location.hash)
      }
    },
    toggleFavorite: (id:string) => {
      if (questionIds.includes(id)) save({favorites:toggleId(current.current.favorites,id)})
    },
    toggleBasket: (id:string) => {
      if (questionIds.includes(id)) save({basket:toggleId(current.current.basket,id)})
    },
    clearBasket: () => save({basket:[]}),
  }), [route, state, notify, setPreference, save])
  return { site, message, offlineStorage }
}

const SiteContext = createContext<ReturnType<typeof useAppState>['site'] | null>(null)
export function useSite() {
  const site = useContext(SiteContext)
  if (!site) throw new Error('缺少 SiteProvider')
  return site
}

export function SiteProvider({children}:{children:ReactNode}) {
  const {site, message, offlineStorage} = useAppState()
  return <SiteContext.Provider value={site}>
    {children}
    <div role="status" aria-live="polite" aria-atomic="true" className="xkh-toast">
      {offlineStorage ? '浏览器未能保存更改。关闭页面后，本次修改可能丢失。' : message}
    </div>
  </SiteContext.Provider>
}
