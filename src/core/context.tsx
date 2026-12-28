import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { href, parseRoute, viewTitle, type Query } from './routes'
import { parseLocal, toggleId, studentCatalog, type LocalState } from './model'
import data from '../data/catalog.json'

export interface AuthUser {
  id: string
  email: string
  nickname: string
  createdAt: number
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

const campus = import.meta.glob('../data/campus.local.json', { eager: true, import: 'default' })
const catalog = studentCatalog(data, campus['../data/campus.local.json'])
const questionIds = catalog.questions.map(q => q.id)
const storageKey = 'xikehui.student.v1'
const authTokenKey = 'xikehui.auth.token.v1'
const isHttpOrigin = () => typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.protocol === 'http:')

const readAuthToken = () => {
  try { return localStorage.getItem(authTokenKey) || '' }
  catch { return '' }
}
const writeAuthToken = (token: string) => {
  try {
    if (token) localStorage.setItem(authTokenKey, token)
    else localStorage.removeItem(authTokenKey)
  } catch { /* ignore */ }
}

const readState = () => {
  try { return parseLocal(localStorage.getItem(storageKey), questionIds) }
  catch { return parseLocal(null, []) }
}

function mergeStates(local: LocalState, cloudRaw: unknown): LocalState {
  const cloud = parseLocal(typeof cloudRaw === 'string' ? cloudRaw : JSON.stringify(cloudRaw ?? null), questionIds)
  const favorites = Array.from(new Set([...cloud.favorites, ...local.favorites]))
  const basket = Array.from(new Set([...cloud.basket, ...local.basket]))
  const preferences = { ...cloud.preferences, ...local.preferences }
  // Merge vault notes by note id if both exist
  if (cloud.preferences['vault.notes'] && local.preferences['vault.notes'] && cloud.preferences['vault.notes'] !== local.preferences['vault.notes']) {
    try {
      const cNotes = JSON.parse(cloud.preferences['vault.notes']) as Array<{ id: string; updatedAt?: string }>
      const lNotes = JSON.parse(local.preferences['vault.notes']) as Array<{ id: string; updatedAt?: string }>
      if (Array.isArray(cNotes) && Array.isArray(lNotes)) {
        const byId = new Map<string, { id: string; updatedAt?: string }>()
        for (const n of cNotes) if (n?.id) byId.set(n.id, n)
        for (const n of lNotes) {
          if (!n?.id) continue
          const prev = byId.get(n.id)
          if (!prev || (n.updatedAt || '') >= (prev.updatedAt || '')) byId.set(n.id, n)
        }
        preferences['vault.notes'] = JSON.stringify([...byId.values()].slice(0, 20))
      }
    } catch { /* keep local preference */ }
  }
  return { favorites, basket, preferences }
}

function go(path: string, params?: Query) {
  const next = href(path, params)
  if (next !== window.location.hash) window.location.hash = next
  else window.scrollTo(0, 0)
}

function useAppState() {
  const [hash, change] = useState(() => window.location.hash)
  const route = useMemo(() => parseRoute(hash), [hash])
  const [state, setState] = useState<LocalState>(readState)
  const [offlineStorage, warnStorage] = useState(false)
  const [message, setMessage] = useState('')
  const [user, setUserState] = useState<AuthUser | null>(null)
  const [pdfPass, setPdfPass] = useState('')
  const [authLoaded, setAuthLoaded] = useState(false)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')

  const timer = useRef<number>(0)
  const syncTimer = useRef<number>(0)
  const current = useRef(state)
  const userRef = useRef<AuthUser | null>(null)
  const tokenRef = useRef<string>(readAuthToken())

  const authHeaders = useCallback((extra: Record<string, string> = {}) => {
    const h: Record<string, string> = { ...extra }
    if (tokenRef.current) h.authorization = `Bearer ${tokenRef.current}`
    return h
  }, [])

  const notify = useCallback((value: string) => {
    window.clearTimeout(timer.current)
    setMessage(value)
    timer.current = window.setTimeout(() => setMessage(''), 2600)
  }, [])

  const persistLocal = useCallback((next: LocalState) => {
    current.current = next
    setState(next)
    try {
      localStorage.setItem(storageKey, JSON.stringify(next))
      warnStorage(false)
    } catch { warnStorage(true) }
  }, [])

  const pushCloudState = useCallback(async (payload: LocalState) => {
    if (!isHttpOrigin() || !userRef.current) return
    setSyncStatus('syncing')
    try {
      const res = await fetch('/api/sync', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: authHeaders({ 'content-type': 'application/json' }),
        body: JSON.stringify({ state: payload }),
      })
      if (res.ok) setSyncStatus('synced')
      else setSyncStatus('error')
    } catch {
      setSyncStatus('error')
    }
  }, [authHeaders])

  const pullAndMergeCloud = useCallback(async () => {
    if (!isHttpOrigin() || !userRef.current) return
    setSyncStatus('syncing')
    try {
      const res = await fetch('/api/sync', {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: authHeaders(),
      })
      if (!res.ok) {
        setSyncStatus('error')
        return
      }
      const json = (await res.json()) as { state?: unknown }
      if (json.state) {
        const merged = mergeStates(current.current, json.state)
        persistLocal(merged)
        await pushCloudState(merged)
      } else {
        await pushCloudState(current.current)
      }
    } catch {
      setSyncStatus('error')
    }
  }, [authHeaders, persistLocal, pushCloudState])

  const setUser = useCallback((nextUser: AuthUser | null, opts?: { sessionToken?: string; pdfPass?: string }) => {
    userRef.current = nextUser
    setUserState(nextUser)
    if (nextUser) {
      if (opts?.sessionToken) {
        tokenRef.current = opts.sessionToken
        writeAuthToken(opts.sessionToken)
      }
      if (opts?.pdfPass) setPdfPass(opts.pdfPass)
      void pullAndMergeCloud()
    } else {
      tokenRef.current = ''
      writeAuthToken('')
      setPdfPass('')
      setSyncStatus('idle')
    }
  }, [pullAndMergeCloud])

  const logout = useCallback(async () => {
    if (isHttpOrigin()) {
      try {
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: authHeaders() })
      } catch { /* ignore */ }
    }
    userRef.current = null
    tokenRef.current = ''
    writeAuthToken('')
    setPdfPass('')
    setUserState(null)
    setSyncStatus('idle')
    notify('已退出登录')
  }, [authHeaders, notify])

  useEffect(() => {
    let cancelled = false
    async function initAuth() {
      if (!isHttpOrigin()) {
        setAuthLoaded(true)
        return
      }
      try {
        const res = await fetch('/api/auth/me', {
          credentials: 'same-origin',
          cache: 'no-store',
          headers: authHeaders(),
        })
        if (!cancelled && res.ok) {
          const json = (await res.json()) as { user?: AuthUser | null; sessionToken?: string; pdfPass?: string }
          if (json.user) {
            userRef.current = json.user
            if (json.sessionToken) {
              tokenRef.current = json.sessionToken
              writeAuthToken(json.sessionToken)
            }
            if (json.pdfPass) setPdfPass(json.pdfPass)
            setUserState(json.user)
            void pullAndMergeCloud()
          } else if (tokenRef.current) {
            tokenRef.current = ''
            writeAuthToken('')
          }
        }
      } catch { /* offline or local preview without backend */ }
      finally {
        if (!cancelled) setAuthLoaded(true)
      }
    }
    void initAuth()
    return () => { cancelled = true }
  }, [authHeaders, pullAndMergeCloud])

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
      window.clearTimeout(syncTimer.current)
      window.removeEventListener('hashchange', onRoute)
      window.removeEventListener('storage', sync)
    }
  }, [])

  useEffect(() => { document.title = '习课会 · ' + viewTitle(route) }, [route])
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = state.preferences.motion === 'reduce' ? 'reduce' : 'system'
  }, [state.preferences.motion])

  const save = useCallback((patch: Partial<LocalState>) => {
    const next = { ...current.current, ...patch }
    persistLocal(next)
    if (userRef.current && isHttpOrigin()) {
      window.clearTimeout(syncTimer.current)
      syncTimer.current = window.setTimeout(() => {
        void pushCloudState(current.current)
      }, 800)
    }
  }, [persistLocal, pushCloudState])

  const setPreference = useCallback((key: string, value: string) => {
    if (Object.hasOwn(Object.prototype, key) || current.current.preferences[key] === value) return
    save({ preferences: { ...current.current.preferences, [key]: value } })
  }, [save])

  const syncNow = useCallback(async () => {
    if (!userRef.current) return
    await pullAndMergeCloud()
    notify('学习记录已与云端同步')
  }, [pullAndMergeCloud, notify])

  const campusFileHref = useCallback((rawUrl: string) => {
    if (!pdfPass || !rawUrl.startsWith('./files/campus/')) return rawUrl
    const hashIdx = rawUrl.indexOf('#')
    const base = hashIdx === -1 ? rawUrl : rawUrl.slice(0, hashIdx)
    const hash = hashIdx === -1 ? '' : rawUrl.slice(hashIdx)
    const sep = base.includes('?') ? '&' : '?'
    return `${base}${sep}p=${encodeURIComponent(pdfPass)}${hash}`
  }, [pdfPass])

  const site = useMemo(() => ({
    ...route,
    ...state,
    catalog,
    notify,
    go,
    setPreference,
    user,
    authLoaded,
    syncStatus,
    authHeaders,
    campusFileHref,
    setUser,
    syncNow,
    logout,
    update: (patch: Query) => {
      const live = parseRoute(window.location.hash)
      const next = href(live.path, { ...live.params, ...patch })
      if (window.location.hash !== next) {
        window.location.hash = next
        change(window.location.hash)
      }
    },
    toggleFavorite: (id: string) => {
      if (questionIds.includes(id)) save({ favorites: toggleId(current.current.favorites, id) })
    },
    toggleBasket: (id: string) => {
      if (questionIds.includes(id)) save({ basket: toggleId(current.current.basket, id) })
    },
    clearBasket: () => save({ basket: [] }),
  }), [route, state, notify, setPreference, save, user, authLoaded, syncStatus, authHeaders, campusFileHref, setUser, syncNow, logout])

  return { site, message, offlineStorage }
}

const SiteContext = createContext<ReturnType<typeof useAppState>['site'] | null>(null)
export function useSite() {
  const site = useContext(SiteContext)
  if (!site) throw new Error('缺少 SiteProvider')
  return site
}

export function SiteProvider({ children }: { children: ReactNode }) {
  const { site, message, offlineStorage } = useAppState()
  return (
    <SiteContext.Provider value={site}>
      {children}
      <div role="status" aria-live="polite" aria-atomic="true" className="xkh-toast">
        {offlineStorage ? '浏览器未能保存更改。关闭页面后，本次修改可能丢失。' : message}
      </div>
    </SiteContext.Provider>
  )
}
