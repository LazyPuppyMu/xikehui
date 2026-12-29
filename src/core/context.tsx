import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { href, parseRoute, viewTitle, type Query } from './routes'
import { parseLocal, toggleId, studentCatalog, type LocalState } from './model'
import { readAuthConfig, type AuthCapabilities } from './authContract'
import {
  EMPTY_CAPABILITIES,
  detectTransportMode,
  getAuthStateCopy,
  resolveCampusAccess,
  type AuthServiceReason,
  type AuthServiceStatus,
  type CampusAccessDecision,
  type CampusGrantStatus,
  type SessionStatus,
} from './authCopy'
import data from '../data/catalog.json'

export interface AuthUser {
  id: string
  email: string
  nickname: string
  createdAt: number
}

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'error'

export interface SessionGrantsPayload {
  sessionToken?: string
  pdfPass?: string
  campusAccess?: 'granted' | 'denied' | 'revoked'
  grants?: { campusPdf?: boolean }
  allowedMaterials?: string[]
}

declare global {
  interface Window {
    __XKH_AUTH_TIMEOUT_MS__?: number
  }
}

const campus = import.meta.glob('../data/campus.local.json', { eager: true, import: 'default' })
const catalog = studentCatalog(data, campus['../data/campus.local.json'])
const questionIds = catalog.questions.map(q => q.id)
const papersOnly = import.meta.env.MODE === 'papers'
const storageKey = papersOnly ? 'xikehui.papers.v1' : 'xikehui.student.v1'
const authTokenKey = 'xikehui.auth.token.v1'
const DEFAULT_TIMEOUT_MS = 4000

const getTimeoutMs = () => {
  if (typeof window !== 'undefined' && typeof window.__XKH_AUTH_TIMEOUT_MS__ === 'number' && window.__XKH_AUTH_TIMEOUT_MS__ > 0) {
    return window.__XKH_AUTH_TIMEOUT_MS__
  }
  return DEFAULT_TIMEOUT_MS
}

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

const readInitialState = (): { state: LocalState; storageFailed: boolean } => {
  try {
    return { state: parseLocal(localStorage.getItem(storageKey), questionIds), storageFailed: false }
  } catch {
    return { state: parseLocal(null, []), storageFailed: true }
  }
}

function isJsonResponse(res: Response): boolean {
  const media = res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  return media === 'application/json'
}

function parseCampusGrant(payload?: SessionGrantsPayload): {
  grant: CampusGrantStatus
  allowedMaterials: string[] | null
} {
  if (!payload) return { grant: 'unknown', allowedMaterials: null }
  const allowedMaterials = Array.isArray(payload.allowedMaterials)
    ? payload.allowedMaterials.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    : null
  if (payload.campusAccess === 'revoked') return { grant: 'revoked', allowedMaterials }
  if (payload.campusAccess === 'denied' || payload.grants?.campusPdf === false) {
    return { grant: 'denied', allowedMaterials }
  }
  if (payload.campusAccess === 'granted' || payload.grants?.campusPdf === true || (typeof payload.pdfPass === 'string' && payload.pdfPass.trim().length > 0)) {
    return { grant: 'granted', allowedMaterials }
  }
  return { grant: 'unknown', allowedMaterials }
}

function mergeStates(local: LocalState, cloudRaw: unknown): LocalState {
  const cloud = parseLocal(typeof cloudRaw === 'string' ? cloudRaw : JSON.stringify(cloudRaw ?? null), questionIds)
  const favorites = Array.from(new Set([...cloud.favorites, ...local.favorites]))
  const basket = Array.from(new Set([...cloud.basket, ...local.basket]))
  const preferences = { ...cloud.preferences, ...local.preferences }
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

function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
  parentSignal?: AbortSignal
): { promise: Promise<Response>; cancel: () => void; wasTimedOut: () => boolean } {
  const controller = new AbortController()
  let timedOut = false
  const onParentAbort = () => controller.abort()
  if (parentSignal) {
    if (parentSignal.aborted) controller.abort()
    else parentSignal.addEventListener('abort', onParentAbort, { once: true })
  }
  const timerId = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const cleanup = () => {
    window.clearTimeout(timerId)
    parentSignal?.removeEventListener('abort', onParentAbort)
  }

  const promise = fetch(url, { ...init, signal: controller.signal }).finally(cleanup)
  return {
    promise,
    cancel: () => {
      cleanup()
      controller.abort()
    },
    wasTimedOut: () => timedOut,
  }
}

function useAppState() {
  const initialTransport = useMemo(() => detectTransportMode(), [])
  const initialLocal = useMemo(() => readInitialState(), [])

  const [hash, change] = useState(() => window.location.hash)
  const route = useMemo(() => parseRoute(hash), [hash])
  const [state, setState] = useState<LocalState>(initialLocal.state)
  const [offlineStorage, warnStorage] = useState(initialLocal.storageFailed)
  const [message, setMessage] = useState('')

  const [authServiceStatus, setAuthServiceStatus] = useState<AuthServiceStatus>(() =>
    initialTransport === 'offline' ? 'offline' : initialTransport === 'insecure_http' ? 'unavailable' : 'checking'
  )
  const [authServiceReason, setAuthServiceReason] = useState<AuthServiceReason>(() =>
    initialTransport === 'offline' ? 'file_protocol' : initialTransport === 'insecure_http' ? 'insecure_transport' : null
  )
  const [authCapabilities, setAuthCapabilities] = useState<AuthCapabilities>(EMPTY_CAPABILITIES)
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('')
  const [emailReady, setEmailReady] = useState(false)

  const [user, setUserState] = useState<AuthUser | null>(null)
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>(() =>
    initialTransport === 'secure_or_local' ? 'checking' : 'idle'
  )
  const [pdfPass, setPdfPass] = useState('')
  const [campusGrant, setCampusGrant] = useState<CampusGrantStatus>('unknown')
  const [allowedMaterials, setAllowedMaterials] = useState<string[] | null>(null)
  const [authLoaded, setAuthLoaded] = useState(initialTransport !== 'secure_or_local')
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')

  const timer = useRef<number>(0)
  const syncTimer = useRef<number>(0)
  const current = useRef(state)
  const userRef = useRef<AuthUser | null>(null)
  const tokenRef = useRef<string>(papersOnly ? '' : readAuthToken())
  const serviceStatusRef = useRef<AuthServiceStatus>(authServiceStatus)
  const capabilitiesRef = useRef<AuthCapabilities>(EMPTY_CAPABILITIES)

  const probeSeqRef = useRef(0)
  const probeAbortRef = useRef<AbortController | null>(null)
  const sessionSeqRef = useRef(0)
  const sessionAbortRef = useRef<AbortController | null>(null)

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
    } catch {
      warnStorage(true)
    }
  }, [])

  const canUseSync = useCallback(() => {
    return (
      detectTransportMode() === 'secure_or_local' &&
      serviceStatusRef.current === 'available' &&
      capabilitiesRef.current.sync &&
      Boolean(userRef.current)
    )
  }, [])

  const pushCloudState = useCallback(async (payload: LocalState, seqOverride?: number, signalOverride?: AbortSignal): Promise<boolean> => {
    if (!canUseSync()) return false
    const seq = seqOverride ?? sessionSeqRef.current
    setSyncStatus('syncing')
    const req = fetchWithTimeout(
      '/api/sync',
      {
        method: 'PUT',
        credentials: 'same-origin',
        headers: authHeaders({ 'content-type': 'application/json' }),
        body: JSON.stringify({ state: payload }),
      },
      getTimeoutMs(),
      signalOverride
    )
    try {
      const res = await req.promise
      if (seq !== sessionSeqRef.current) return false
      if (res.ok) {
        setSyncStatus('synced')
        return true
      }
      setSyncStatus('error')
      return false
    } catch {
      if (seq !== sessionSeqRef.current) return false
      setSyncStatus('error')
      return false
    }
  }, [authHeaders, canUseSync])

  const pullAndMergeCloud = useCallback(async (seqOverride?: number, signalOverride?: AbortSignal): Promise<boolean> => {
    if (!canUseSync()) return false
    const seq = seqOverride ?? sessionSeqRef.current
    setSyncStatus('syncing')
    const req = fetchWithTimeout(
      '/api/sync',
      {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: authHeaders({ accept: 'application/json' }),
      },
      getTimeoutMs(),
      signalOverride
    )
    try {
      const res = await req.promise
      if (seq !== sessionSeqRef.current) return false
      if (!res.ok || !isJsonResponse(res)) {
        // 同步读取失败：绝不视作云端空白并写回，保留本机数据
        setSyncStatus('error')
        return false
      }
      const json = (await res.json().catch(() => null)) as { state?: unknown } | null
      if (seq !== sessionSeqRef.current) return false
      if (!json || typeof json !== 'object') {
        setSyncStatus('error')
        return false
      }
      if (json.state !== undefined && json.state !== null) {
        const merged = mergeStates(current.current, json.state)
        if (seq !== sessionSeqRef.current) return false
        persistLocal(merged)
        return await pushCloudState(merged, seq, signalOverride)
      }
      // 明确返回 state: null 时才将当前本机记录推送上云
      return await pushCloudState(current.current, seq, signalOverride)
    } catch {
      if (seq !== sessionSeqRef.current) return false
      setSyncStatus('error')
      return false
    }
  }, [authHeaders, canUseSync, persistLocal, pushCloudState])

  const resetSessionMemory = useCallback((nextStatus: SessionStatus = 'guest') => {
    window.clearTimeout(syncTimer.current)
    sessionSeqRef.current += 1
    sessionAbortRef.current?.abort()
    sessionAbortRef.current = null
    userRef.current = null
    setUserState(null)
    setPdfPass('')
    setCampusGrant('unknown')
    setAllowedMaterials(null)
    setSyncStatus('idle')
    setSessionStatus(nextStatus)
  }, [])

  const setUser = useCallback((nextUser: AuthUser | null, opts?: SessionGrantsPayload) => {
    window.clearTimeout(syncTimer.current)
    sessionSeqRef.current += 1
    sessionAbortRef.current?.abort()
    const controller = new AbortController()
    sessionAbortRef.current = controller
    const seq = sessionSeqRef.current

    userRef.current = nextUser
    setUserState(nextUser)
    if (nextUser) {
      if (opts?.sessionToken) {
        tokenRef.current = opts.sessionToken
        writeAuthToken(opts.sessionToken)
      }
      if (typeof opts?.pdfPass === 'string') setPdfPass(opts.pdfPass)
      else setPdfPass('')
      const parsedGrant = parseCampusGrant(opts)
      setCampusGrant(parsedGrant.grant)
      setAllowedMaterials(parsedGrant.allowedMaterials)
      setSessionStatus('authenticated')
      setAuthLoaded(true)
      if (capabilitiesRef.current.sync && serviceStatusRef.current === 'available') {
        void pullAndMergeCloud(seq, controller.signal)
      } else {
        setSyncStatus('idle')
      }
    } else {
      tokenRef.current = ''
      writeAuthToken('')
      setPdfPass('')
      setCampusGrant('unknown')
      setAllowedMaterials(null)
      setSyncStatus('idle')
      setSessionStatus('guest')
    }
  }, [pullAndMergeCloud])

  const logout = useCallback(async () => {
    const canNotifyServer =
      detectTransportMode() === 'secure_or_local' && serviceStatusRef.current === 'available'
    const headers = authHeaders()
    resetSessionMemory('guest')
    tokenRef.current = ''
    writeAuthToken('')
    if (canNotifyServer) {
      try {
        await fetchWithTimeout(
          '/api/auth/logout',
          { method: 'POST', credentials: 'same-origin', headers },
          getTimeoutMs()
        ).promise
      } catch { /* ignore */ }
    }
    notify('已退出登录')
  }, [authHeaders, notify, resetSessionMemory])

  const restoreSession = useCallback(async (probeSeq: number, parentSignal: AbortSignal) => {
    sessionSeqRef.current += 1
    sessionAbortRef.current?.abort()
    const sessionController = new AbortController()
    sessionAbortRef.current = sessionController
    const seq = sessionSeqRef.current

    const onParentAbort = () => sessionController.abort()
    parentSignal.addEventListener('abort', onParentAbort, { once: true })

    setSessionStatus('checking')
    const hadToken = Boolean(tokenRef.current)
    const req = fetchWithTimeout(
      '/api/auth/me',
      {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: authHeaders({ accept: 'application/json' }),
      },
      getTimeoutMs(),
      sessionController.signal
    )

    try {
      const res = await req.promise
      if (probeSeq !== probeSeqRef.current || seq !== sessionSeqRef.current) return

      if (res.status === 401) {
        tokenRef.current = ''
        writeAuthToken('')
        userRef.current = null
        setUserState(null)
        setPdfPass('')
        setCampusGrant('unknown')
        setAllowedMaterials(null)
        setSyncStatus('idle')
        setSessionStatus(hadToken ? 'expired' : 'guest')
        setAuthLoaded(true)
        return
      }

      if (!res.ok || !isJsonResponse(res)) {
        // 5xx 或非 JSON 属于会话未知，不清除本机资料、不误判服务配置为离线
        setSessionStatus('unknown')
        setAuthLoaded(true)
        return
      }

      const json = (await res.json().catch(() => null)) as ({
        user?: AuthUser | null
      } & SessionGrantsPayload) | null
      if (probeSeq !== probeSeqRef.current || seq !== sessionSeqRef.current) return

      if (!json || typeof json !== 'object') {
        setSessionStatus('unknown')
        setAuthLoaded(true)
        return
      }

      if (json.user && typeof json.user.id === 'string') {
        userRef.current = json.user
        if (json.sessionToken) {
          tokenRef.current = json.sessionToken
          writeAuthToken(json.sessionToken)
        }
        setPdfPass(typeof json.pdfPass === 'string' ? json.pdfPass : '')
        const parsedGrant = parseCampusGrant(json)
        setCampusGrant(parsedGrant.grant)
        setAllowedMaterials(parsedGrant.allowedMaterials)
        setUserState(json.user)
        setSessionStatus('authenticated')
        setAuthLoaded(true)
        if (capabilitiesRef.current.sync) {
          void pullAndMergeCloud(seq, sessionController.signal)
        } else {
          setSyncStatus('idle')
        }
      } else {
        if (tokenRef.current) {
          tokenRef.current = ''
          writeAuthToken('')
        }
        userRef.current = null
        setUserState(null)
        setPdfPass('')
        setCampusGrant('unknown')
        setAllowedMaterials(null)
        setSyncStatus('idle')
        setSessionStatus('guest')
        setAuthLoaded(true)
      }
    } catch {
      if (probeSeq !== probeSeqRef.current || seq !== sessionSeqRef.current) return
      setSessionStatus('unknown')
      setAuthLoaded(true)
    } finally {
      parentSignal.removeEventListener('abort', onParentAbort)
    }
  }, [authHeaders, pullAndMergeCloud])

  const probeAuthService = useCallback(async () => {
    probeSeqRef.current += 1
    probeAbortRef.current?.abort()
    const seq = probeSeqRef.current

    const mode = detectTransportMode()
    if (mode === 'offline') {
      serviceStatusRef.current = 'offline'
      capabilitiesRef.current = EMPTY_CAPABILITIES
      setAuthServiceStatus('offline')
      setAuthServiceReason('file_protocol')
      setAuthCapabilities(EMPTY_CAPABILITIES)
      setTurnstileSiteKey('')
      setEmailReady(false)
      resetSessionMemory('idle')
      setAuthLoaded(true)
      return
    }

    if (mode === 'insecure_http') {
      serviceStatusRef.current = 'unavailable'
      capabilitiesRef.current = EMPTY_CAPABILITIES
      setAuthServiceStatus('unavailable')
      setAuthServiceReason('insecure_transport')
      setAuthCapabilities(EMPTY_CAPABILITIES)
      setTurnstileSiteKey('')
      setEmailReady(false)
      resetSessionMemory('idle')
      setAuthLoaded(true)
      return
    }

    const controller = new AbortController()
    probeAbortRef.current = controller
    serviceStatusRef.current = 'checking'
    capabilitiesRef.current = EMPTY_CAPABILITIES
    setAuthServiceStatus('checking')
    setAuthServiceReason(null)
    setAuthCapabilities(EMPTY_CAPABILITIES)
    setTurnstileSiteKey('')
    setEmailReady(false)
    setAuthLoaded(false)

    const req = fetchWithTimeout(
      '/api/auth/config',
      {
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { accept: 'application/json' },
      },
      getTimeoutMs(),
      controller.signal
    )

    try {
      const res = await req.promise
      if (seq !== probeSeqRef.current) return
      const parsed = await readAuthConfig(res)
      if (seq !== probeSeqRef.current) return

      if (parsed.status === 'available') {
        serviceStatusRef.current = 'available'
        capabilitiesRef.current = parsed.config.capabilities
        setAuthServiceStatus('available')
        setAuthServiceReason(null)
        setAuthCapabilities(parsed.config.capabilities)
        setTurnstileSiteKey(parsed.config.turnstileSiteKey)
        setEmailReady(parsed.config.emailReady)
        // 会话恢复与 login 开关解耦：新登录暂停不等于已有会话失效
        await restoreSession(seq, controller.signal)
      } else {
        serviceStatusRef.current = 'unavailable'
        capabilitiesRef.current = EMPTY_CAPABILITIES
        setAuthServiceStatus('unavailable')
        setAuthServiceReason(parsed.reason)
        setAuthCapabilities(EMPTY_CAPABILITIES)
        setTurnstileSiteKey('')
        setEmailReady(false)
        resetSessionMemory('idle')
        setAuthLoaded(true)
      }
    } catch {
      if (seq !== probeSeqRef.current) return
      serviceStatusRef.current = 'unavailable'
      capabilitiesRef.current = EMPTY_CAPABILITIES
      setAuthServiceStatus('unavailable')
      setAuthServiceReason(req.wasTimedOut() ? 'timeout' : 'network_error')
      setAuthCapabilities(EMPTY_CAPABILITIES)
      setTurnstileSiteKey('')
      setEmailReady(false)
      resetSessionMemory('idle')
      setAuthLoaded(true)
    }
  }, [resetSessionMemory, restoreSession])

  useEffect(() => {
    if (papersOnly) return
    void probeAuthService()
    return () => {
      probeSeqRef.current += 1
      probeAbortRef.current?.abort()
      sessionSeqRef.current += 1
      sessionAbortRef.current?.abort()
    }
  }, [probeAuthService])

  useEffect(() => {
    function onRoute() { change(window.location.hash) }
    function sync(event: StorageEvent) {
      if (event.key && event.key !== storageKey) return
      const { state: fresh, storageFailed } = readInitialState()
      current.current = fresh
      setState(fresh)
      warnStorage(storageFailed)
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

  useEffect(() => {
    const title = route.path === '/' ? '免费真题' : route.path === '/compose' ? '基础组卷'
      : route.path === '/practice' ? '挑选题目' : '历年原卷'
    document.title = '习课会 · ' + (papersOnly ? title : viewTitle(route))
  }, [route])
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = state.preferences.motion === 'reduce' ? 'reduce' : 'system'
  }, [state.preferences.motion])

  const save = useCallback((patch: Partial<LocalState>) => {
    const next = { ...current.current, ...patch }
    persistLocal(next)
    if (canUseSync()) {
      const seq = sessionSeqRef.current
      window.clearTimeout(syncTimer.current)
      syncTimer.current = window.setTimeout(() => {
        if (seq !== sessionSeqRef.current) return
        void pushCloudState(current.current, seq, sessionAbortRef.current?.signal)
      }, 800)
    }
  }, [canUseSync, persistLocal, pushCloudState])

  const setPreference = useCallback((key: string, value: string) => {
    if (Object.hasOwn(Object.prototype, key) || current.current.preferences[key] === value) return
    save({ preferences: { ...current.current.preferences, [key]: value } })
  }, [save])

  const syncNow = useCallback(async () => {
    if (!canUseSync()) {
      notify('当前无法云端同步，记录已保留在本机')
      return
    }
    const ok = await pullAndMergeCloud(sessionSeqRef.current, sessionAbortRef.current?.signal)
    notify(ok ? '学习记录已与云端同步' : '同步失败，记录已保留在本机')
  }, [canUseSync, notify, pullAndMergeCloud])

  const campusFileHref = useCallback((rawUrl: string) => {
    if (!pdfPass || !rawUrl.startsWith('./files/campus/')) return rawUrl
    const hashIdx = rawUrl.indexOf('#')
    const base = hashIdx === -1 ? rawUrl : rawUrl.slice(0, hashIdx)
    const hashPart = hashIdx === -1 ? '' : rawUrl.slice(hashIdx)
    const sep = base.includes('?') ? '&' : '?'
    return `${base}${sep}p=${encodeURIComponent(pdfPass)}${hashPart}`
  }, [pdfPass])

  const checkCampusAccess = useCallback((rawUrl: string, materialId?: string): CampusAccessDecision => {
    return resolveCampusAccess(
      rawUrl,
      {
        authServiceStatus,
        authServiceReason,
        authCapabilities,
        sessionStatus,
        isLoggedIn: Boolean(user),
        campusGrant,
        allowedMaterials,
        campusFileHref,
      },
      materialId
    )
  }, [
    authServiceStatus,
    authServiceReason,
    authCapabilities,
    sessionStatus,
    user,
    campusGrant,
    allowedMaterials,
    campusFileHref,
  ])

  const authCopy = useMemo(() => {
    return getAuthStateCopy({
      status: authServiceStatus,
      reason: authServiceReason,
      capabilities: authCapabilities,
      sessionStatus,
      isLoggedIn: Boolean(user),
      offlineStorage,
    })
  }, [authServiceStatus, authServiceReason, authCapabilities, sessionStatus, user, offlineStorage])

  const retryAuthProbe = useCallback(() => {
    if (detectTransportMode() !== 'secure_or_local') return
    void probeAuthService()
  }, [probeAuthService])

  const site = useMemo(() => ({
    ...route,
    ...state,
    catalog,
    notify,
    go,
    setPreference,
    offlineStorage,
    authServiceStatus,
    authServiceReason,
    authCapabilities,
    turnstileSiteKey,
    emailReady,
    sessionStatus,
    campusGrant,
    allowedMaterials,
    authCopy,
    retryAuthProbe,
    user,
    authLoaded,
    syncStatus,
    authHeaders,
    campusFileHref,
    resolveCampusAccess: checkCampusAccess,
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
  }), [
    route,
    state,
    notify,
    setPreference,
    save,
    offlineStorage,
    authServiceStatus,
    authServiceReason,
    authCapabilities,
    turnstileSiteKey,
    emailReady,
    sessionStatus,
    campusGrant,
    allowedMaterials,
    authCopy,
    retryAuthProbe,
    user,
    authLoaded,
    syncStatus,
    authHeaders,
    campusFileHref,
    checkCampusAccess,
    setUser,
    syncNow,
    logout,
  ])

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
