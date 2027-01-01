import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { href, parseRoute, viewTitle, type Query } from './routes'
import { parseLocal, toggleId, studentCatalog, validateCatalog, type Catalog, type LocalState } from './model'
import {
  addMistake as addMistakeItem,
  clearMistakes as clearAllMistakes,
  readStudyMemory,
  recordRecentMaterial,
  removeMistake as removeMistakeItem,
  setSepiaMode,
  toggleDoneMaterial,
  toggleMistake as toggleMistakeItem,
  writeStudyMemory,
  type StudyMemory,
} from './studyMemory'
import data from '../data/catalog.json'

declare global {
  interface Window {
    __XKH_CATALOG_URL__?: string
  }
}

export interface AuthUser {
  id: string
  email: string
  nickname: string
  createdAt: number
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

const campus = import.meta.glob('../data/campus.local.json', { eager: true, import: 'default' })
const initialCatalog: Catalog = studentCatalog(data, campus['../data/campus.local.json'])
const storageKey = 'xikehui.student.v1'
const legacyAuthTokenKey = 'xikehui.auth.token.v1'
const isHttpOrigin = () => typeof window !== 'undefined' && (window.location.protocol === 'https:' || window.location.protocol === 'http:')

const clearLegacyAuthToken = () => {
  try { localStorage.removeItem(legacyAuthTokenKey) }
  catch { /* ignore */ }
}

const readState = (ids: string[]) => {
  try { return parseLocal(localStorage.getItem(storageKey), ids) }
  catch { return parseLocal(null, []) }
}

function mergeStates(local: LocalState, cloudRaw: unknown, ids: string[]): LocalState {
  const cloud = parseLocal(typeof cloudRaw === 'string' ? cloudRaw : JSON.stringify(cloudRaw ?? null), ids)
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
  const [catalog, setCatalog] = useState<Catalog>(initialCatalog)
  const [catalogLoading, setCatalogLoading] = useState<boolean>(
    () => typeof window !== 'undefined' && isHttpOrigin() && Boolean(window.__XKH_CATALOG_URL__),
  )
  const questionIds = useMemo(() => catalog.questions.map(q => q.id), [catalog.questions])
  const questionIdsRef = useRef<string[]>(questionIds)
  questionIdsRef.current = questionIds
  const [state, setState] = useState<LocalState>(() => readState(initialCatalog.questions.map(q => q.id)))
  const [memory, setMemory] = useState<StudyMemory>(readStudyMemory)
  const [offlineStorage, warnStorage] = useState(false)
  const [message, setMessage] = useState('')
  const [user, setUserState] = useState<AuthUser | null>(null)
  const [authLoaded, setAuthLoaded] = useState(false)
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')

  const timer = useRef<number>(0)
  const syncTimer = useRef<number>(0)
  const current = useRef(state)
  const userRef = useRef<AuthUser | null>(null)
  const catalogReadyRef = useRef<boolean>(
    !(typeof window !== 'undefined' && isHttpOrigin() && Boolean(window.__XKH_CATALOG_URL__)),
  )
  const pendingSyncRef = useRef<boolean>(false)

  const authHeaders = useCallback((extra: Record<string, string> = {}) => ({ ...extra }), [])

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
        const merged = mergeStates(current.current, json.state, questionIdsRef.current)
        persistLocal(merged)
        await pushCloudState(merged)
      } else {
        await pushCloudState(current.current)
      }
    } catch {
      setSyncStatus('error')
    }
  }, [authHeaders, persistLocal, pushCloudState])

  const setUser = useCallback((nextUser: AuthUser | null) => {
    userRef.current = nextUser
    setUserState(nextUser)
    if (nextUser) {
      if (catalogReadyRef.current) void pullAndMergeCloud()
      else pendingSyncRef.current = true
    } else {
      clearLegacyAuthToken()
      pendingSyncRef.current = false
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
    clearLegacyAuthToken()
    setUserState(null)
    setSyncStatus('idle')
    notify('已退出登录')
  }, [authHeaders, notify])

  useEffect(() => {
    let cancelled = false
    clearLegacyAuthToken()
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
          const json = (await res.json()) as { user?: AuthUser | null }
          if (json.user) {
            userRef.current = json.user
            setUserState(json.user)
            if (catalogReadyRef.current) void pullAndMergeCloud()
            else pendingSyncRef.current = true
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
    let cancelled = false
    const url = typeof window !== 'undefined' ? window.__XKH_CATALOG_URL__ : undefined
    if (!isHttpOrigin() || !url) {
      catalogReadyRef.current = true
      setCatalogLoading(false)
      if (pendingSyncRef.current && userRef.current) {
        pendingSyncRef.current = false
        void pullAndMergeCloud()
      }
      return
    }
    setCatalogLoading(true)
    fetch(url, { cache: 'force-cache' })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status)
        return res.json()
      })
      .then((raw) => {
        if (cancelled) return
        const full = validateCatalog(raw)
        const ids = full.questions.map((q) => q.id)
        questionIdsRef.current = ids
        setCatalog(full)
        const fresh = readState(ids)
        current.current = fresh
        setState(fresh)
      })
      .catch(() => { /* fallback gracefully to inline catalog */ })
      .finally(() => {
        if (cancelled) return
        catalogReadyRef.current = true
        setCatalogLoading(false)
        if (pendingSyncRef.current && userRef.current) {
          pendingSyncRef.current = false
          void pullAndMergeCloud()
        }
      })
    return () => { cancelled = true }
  }, [pullAndMergeCloud])

  useEffect(() => {
    if (route.path === '/library') {
      try {
        sessionStorage.setItem('xkh.last.library.hash', window.location.hash || '#/library')
      } catch { /* ignore */ }
    }
  }, [route])

  useEffect(() => {
    function onRoute() { change(window.location.hash) }
    function sync(event: StorageEvent) {
      if (event.key && event.key !== storageKey) return
      const fresh = readState(questionIdsRef.current)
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

  const campusFileHref = useCallback((rawUrl: string) => rawUrl, [])

  const markRecent = useCallback((id: string) => {
    setMemory((prev) => {
      if (prev.recentIds[0] === id) return prev
      const next = recordRecentMaterial(prev, id, 12)
      writeStudyMemory(next)
      return next
    })
  }, [])

  const toggleDone = useCallback((id: string) => {
    setMemory((prev) => {
      const next = toggleDoneMaterial(prev, id)
      writeStudyMemory(next)
      return next
    })
  }, [])

  const toggleMistake = useCallback((id: string) => {
    setMemory((prev) => {
      const next = toggleMistakeItem(prev, id)
      writeStudyMemory(next)
      return next
    })
  }, [])

  const addMistake = useCallback((id: string) => {
    setMemory((prev) => {
      const next = addMistakeItem(prev, id)
      if (next !== prev) writeStudyMemory(next)
      return next
    })
  }, [])

  const removeMistake = useCallback((id: string) => {
    setMemory((prev) => {
      const next = removeMistakeItem(prev, id)
      if (next !== prev) writeStudyMemory(next)
      return next
    })
  }, [])

  const clearMistakes = useCallback(() => {
    setMemory((prev) => {
      const next = clearAllMistakes(prev)
      if (next !== prev) writeStudyMemory(next)
      return next
    })
  }, [])

  const setSepia = useCallback((enabled: boolean) => {
    setMemory((prev) => {
      const next = setSepiaMode(prev, enabled)
      if (next !== prev) writeStudyMemory(next)
      return next
    })
  }, [])

  const site = useMemo(() => ({
    ...route,
    ...state,
    catalog,
    catalogLoading,
    recentIds: memory.recentIds,
    doneIds: memory.doneIds,
    mistakeIds: memory.mistakeIds,
    sepia: memory.sepia,
    markRecent,
    toggleDone,
    toggleMistake,
    addMistake,
    removeMistake,
    clearMistakes,
    setSepia,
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
      if (questionIdsRef.current.includes(id)) save({ favorites: toggleId(current.current.favorites, id) })
    },
    toggleBasket: (id: string) => {
      if (questionIdsRef.current.includes(id)) save({ basket: toggleId(current.current.basket, id) })
    },
    clearBasket: () => save({ basket: [] }),
  }), [route, state, catalog, catalogLoading, memory, markRecent, toggleDone, toggleMistake, addMistake, removeMistake, clearMistakes, setSepia, notify, setPreference, save, user, authLoaded, syncStatus, authHeaders, campusFileHref, setUser, syncNow, logout])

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
