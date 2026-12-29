/** Service configuration only. Session, user grants and sync success are separate. */
const flags = ['login', 'register', 'reset', 'sendCode', 'sync', 'campusPdf'] as const
export type AuthCapabilities = Record<typeof flags[number], boolean>

export interface AuthConfig {
  version: 1
  ok: true
  authEnabled: true
  capabilities: AuthCapabilities
  turnstileSiteKey: string
  emailReady: boolean
}

export type AuthConfigResult =
  | { status: 'available'; config: AuthConfig }
  | { status: 'unavailable'; reason: 'disabled_by_server' | 'invalid_response' | 'http_error' }

function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function validFlags(value: unknown): value is AuthCapabilities {
  return record(value) && flags.every(k => Object.hasOwn(value, k) && typeof value[k] === 'boolean')
}

/** The caller owns transport checks, cancellation, timeouts and stale-response suppression. */
export async function readAuthConfig(response: Response): Promise<AuthConfigResult> {
  const invalid = { status: 'unavailable', reason: 'invalid_response' } as const
  if (response.status !== 200) return { status: 'unavailable', reason: 'http_error' }
  const media = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  if (media !== 'application/json') return invalid

  let data: unknown
  try {
    data = await response.json()
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error
    return invalid
  }
  if (!record(data) || data.ok !== true || data.version !== 1) return invalid
  if (data.authEnabled === false) return { status: 'unavailable', reason: 'disabled_by_server' }
  if (data.authEnabled !== true || !validFlags(data.capabilities)
      || typeof data.turnstileSiteKey !== 'string' || typeof data.emailReady !== 'boolean') return invalid

  const { login, register, reset, sendCode, sync, campusPdf } = data.capabilities
  const turnstileSiteKey = data.turnstileSiteKey.trim()
  const canSend = sendCode && data.emailReady && !!turnstileSiteKey && (register || reset)
  return {
    status: 'available',
    config: {
      ok: true, version: 1, authEnabled: true,
      turnstileSiteKey, emailReady: data.emailReady,
      capabilities: {
        login, register: register && canSend, reset: reset && canSend,
        sendCode: canSend, sync, campusPdf,
      },
    },
  }
}
