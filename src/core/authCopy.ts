import type { AuthCapabilities } from './authContract'
import { href } from './routes'
import type { Material } from './model'

export type AuthServiceStatus = 'offline' | 'checking' | 'available' | 'unavailable'

export type AuthServiceReason =
  | 'file_protocol'
  | 'insecure_transport'
  | 'timeout'
  | 'invalid_response'
  | 'http_error'
  | 'network_error'
  | 'disabled_by_server'
  | null

export type SessionStatus = 'idle' | 'checking' | 'authenticated' | 'guest' | 'expired' | 'unknown'

export type CampusGrantStatus = 'unknown' | 'granted' | 'denied' | 'revoked'

export type TransportMode = 'offline' | 'insecure_http' | 'secure_or_local'

export const EMPTY_CAPABILITIES: AuthCapabilities = {
  login: false,
  register: false,
  reset: false,
  sendCode: false,
  sync: false,
  campusPdf: false,
}

export function detectTransportMode(
  loc?: Pick<Location, 'protocol' | 'hostname'>
): TransportMode {
  const target = loc ?? (typeof window !== 'undefined' ? window.location : undefined)
  if (!target) return 'offline'
  const protocol = target.protocol.toLowerCase()
  if (protocol === 'https:') return 'secure_or_local'
  if (protocol === 'http:') {
    const host = target.hostname.toLowerCase()
    if (host === '127.0.0.1' || host === 'localhost' || host === '[::1]' || host === '::1') {
      return 'secure_or_local'
    }
    return 'insecure_http'
  }
  return 'offline'
}

export interface CatalogCounts {
  total: number
  publicCount: number
  campusCount: number
  campusExamCount: number
}

export function getCatalogCounts(materials: ReadonlyArray<Material>): CatalogCounts {
  let publicCount = 0
  let campusCount = 0
  let campusExamCount = 0
  for (const m of materials) {
    if (m.url.startsWith('./files/campus/')) {
      campusCount += 1
      if (m.category === '真题') campusExamCount += 1
    } else {
      publicCount += 1
    }
  }
  return { total: materials.length, publicCount, campusCount, campusExamCount }
}

export interface CampusAccessContext {
  authServiceStatus: AuthServiceStatus
  authServiceReason: AuthServiceReason
  authCapabilities: AuthCapabilities
  sessionStatus: SessionStatus
  isLoggedIn: boolean
  campusGrant: CampusGrantStatus
  allowedMaterials: ReadonlyArray<string> | null
  campusFileHref: (rawUrl: string) => string
}

export interface CampusAccessDecision {
  restricted: boolean
  allowed: boolean
  action: 'open' | 'login' | 'blocked'
  href: string
  label: string
  reason?: string
}

/**
 * 统一的受限资料（./files/campus/）前端访问展示决策入口。
 * 仅负责界面展示与入口放行，真实权限校验始终由服务端执行。
 */
export function resolveCampusAccess(
  rawUrl: string,
  ctx: CampusAccessContext,
  materialId?: string
): CampusAccessDecision {
  const cleanPath = rawUrl.split(/[?#]/)[0]
  const restricted = cleanPath.startsWith('./files/campus/')
  if (!restricted) {
    return { restricted: false, allowed: true, action: 'open', href: rawUrl, label: '查看资料' }
  }

  if (ctx.authServiceStatus === 'offline') {
    return { restricted: true, allowed: true, action: 'open', href: rawUrl, label: '查看资料' }
  }

  if (ctx.authServiceStatus === 'checking') {
    return {
      restricted: true,
      allowed: false,
      action: 'blocked',
      href: '',
      label: '正在确认权限',
      reason: '正在确认账号与资料服务状态，请稍候',
    }
  }

  if (ctx.authServiceStatus === 'unavailable') {
    if (ctx.authServiceReason === 'insecure_transport') {
      return {
        restricted: true,
        allowed: false,
        action: 'blocked',
        href: '',
        label: '请改用 HTTPS 访问',
        reason: '当前为明文 HTTP 连接，不提供受限资料权限校验',
      }
    }
    return {
      restricted: true,
      allowed: false,
      action: 'blocked',
      href: '',
      label: '权限服务暂不可用',
      reason: '账号服务暂不可用，暂无法验证受限资料访问权限',
    }
  }

  // authServiceStatus === 'available'
  if (!ctx.authCapabilities.campusPdf) {
    return {
      restricted: true,
      allowed: false,
      action: 'blocked',
      href: '',
      label: '暂未开放访问',
      reason: '当前服务未开放校内受限资料的在线访问',
    }
  }

  if (ctx.sessionStatus === 'checking') {
    return {
      restricted: true,
      allowed: false,
      action: 'blocked',
      href: '',
      label: '正在核验会话',
      reason: '正在确认当前登录状态',
    }
  }

  if (ctx.sessionStatus === 'unknown') {
    return {
      restricted: true,
      allowed: false,
      action: 'blocked',
      href: '',
      label: '会话状态未知',
      reason: '暂无法确认登录会话，请稍后重试',
    }
  }

  if (!ctx.isLoggedIn) {
    return {
      restricted: true,
      allowed: false,
      action: 'login',
      href: href('/login', { needAuth: '1' }),
      label: ctx.sessionStatus === 'expired' ? '重新登录后查看' : '登录后查看',
      reason:
        ctx.sessionStatus === 'expired'
          ? '登录状态已过期，请重新登录后查看已获准资料'
          : '该资料需登录后按账号授权范围查看',
    }
  }

  // 已登录：逐项与授权状态检查，禁止仅因登录成功默认放行整库
  if (ctx.campusGrant === 'revoked') {
    return {
      restricted: true,
      allowed: false,
      action: 'blocked',
      href: '',
      label: '访问权限已撤回',
      reason: '当前账号的校内资料访问权限已撤回',
    }
  }

  if (ctx.campusGrant === 'denied' || ctx.campusGrant === 'unknown') {
    return {
      restricted: true,
      allowed: false,
      action: 'blocked',
      href: '',
      label: '当前账号暂无权限',
      reason: '已登录，但当前账号尚未获得该校内资料的访问许可',
    }
  }

  if (ctx.allowedMaterials !== null) {
    const permitted =
      (materialId && ctx.allowedMaterials.includes(materialId)) ||
      ctx.allowedMaterials.includes(cleanPath)
    if (!permitted) {
      return {
        restricted: true,
        allowed: false,
        action: 'blocked',
        href: '',
        label: '该资料未在授权范围',
        reason: '当前账号未获得该份资料的单独访问许可',
      }
    }
  }

  return {
    restricted: true,
    allowed: true,
    action: 'open',
    href: ctx.campusFileHref(rawUrl),
    label: '查看资料',
  }
}

export interface AuthStateCopy {
  bannerTitle: string
  bannerDetail: string
  canRetry: boolean
  meAccessLabel: string
  meSyncFallback: string
  helpSideScope: string
  helpVaultAnswer: string
  helpUnopenedAnswer: string
  chromeHelpIntro: string
  privacyAccountTitle: string
  privacyAccountParagraph: string
  termsScopeLocalNote: string
  termsUnopenedParagraph: string
  vaultProfileDesc: string
  vaultProfileEmptyDetail: string
}

export function getAuthStateCopy(params: {
  status: AuthServiceStatus
  reason: AuthServiceReason
  capabilities: AuthCapabilities
  sessionStatus: SessionStatus
  isLoggedIn: boolean
  offlineStorage: boolean
}): AuthStateCopy {
  const { status, reason, capabilities, sessionStatus, isLoggedIn, offlineStorage } = params

  const storageNote = offlineStorage
    ? '当前浏览器存储受限，关闭页面后本机改动可能无法留存。'
    : '收藏的题目、选题篮、文字笔记与显示偏好保存在当前浏览器本机。'

  if (status === 'offline') {
    return {
      bannerTitle: '离线版不支持在线账号',
      bannerDetail: offlineStorage
        ? '当前为离线文件模式，且浏览器存储受限，不提供账号登录与云同步。'
        : '离线版仅保存本机记录，不提供账号登录、注册、验证码与云端同步。',
      canRetry: false,
      meAccessLabel: '离线本机模式',
      meSyncFallback: '离线版不可用（仅本机）',
      helpSideScope: '当前为离线版，在线出卷、答题、账号、投稿、积分、AI 与在线收件均未启用。',
      helpVaultAnswer: `${storageNote}当前为离线版，不会自动云同步；错题本与学习档案暂未开放自动统计。`,
      helpUnopenedAnswer:
        '当前为离线版，账号登录、注册、云同步、积分、投稿、习课会 AI 和外部 AI 工具连接均未启用，不会收集密码。如需减弱动效，可在账号设置页开启减少动画。',
      chromeHelpIntro:
        '可按课程查资料、搜题预览、设置组卷结构，并在本机管理收藏、选题与笔记。当前为离线版，不提供在线账号、出卷、答题、投稿、积分和 AI。',
      privacyAccountTitle: '离线模式下的账号与数据说明',
      privacyAccountParagraph:
        '当前以离线文件方式运行，账号表单已停用，不会发起认证或同步请求，也不会收集密码。',
      termsScopeLocalNote: '当前为离线版，本机保存的内容不会云端同步，如需长期留存请自行备份。',
      termsUnopenedParagraph:
        '当前为离线版，在线出卷、在线答题、账号登录、注册、云端同步、投稿审核、积分、AI 助手、外部 AI 工具连接与在线收件均未启用。',
      vaultProfileDesc: offlineStorage
        ? '浏览器本机存储受限，暂无法稳定保存记录'
        : '离线版仅统计当前浏览器里已保存的内容',
      vaultProfileEmptyDetail:
        '当前为离线版，在线作答统计与云端学习档案未启用，不会生成刷题数、正确率或学习曲线。',
    }
  }

  if (status === 'checking') {
    return {
      bannerTitle: '正在确认账号服务',
      bannerDetail: '正在检查当前站点的账号与同步能力，确认完成前暂不开放凭据输入。',
      canRetry: false,
      meAccessLabel: '正在检查服务',
      meSyncFallback: '正在确认同步能力',
      helpSideScope: '正在确认账号服务状态；在线出卷、答题、投稿、积分、AI 与在线收件暂未开放。',
      helpVaultAnswer: `${storageNote}正在确认账号与同步服务状态；错题本与学习档案暂未开放自动统计。`,
      helpUnopenedAnswer:
        '正在确认当前站点的账号服务状态。在线出卷、答题、积分、投稿、习课会 AI 和外部 AI 工具连接暂未开放。如需减弱动效，可在账号设置页开启减少动画。',
      chromeHelpIntro:
        '可按课程查资料、搜题预览、设置组卷结构，并在本机管理收藏、选题与笔记。正在确认账号服务；在线出卷、答题、投稿、积分和 AI 暂未开放。',
      privacyAccountTitle: '账号服务确认中的数据说明',
      privacyAccountParagraph:
        '正在确认站点账号服务能力，确认完成前不挂载可输入的密码表单，仅读取公开配置，不提交账号凭据。',
      termsScopeLocalNote: '未登录或服务未确认前，记录仅保存在当前浏览器本机。',
      termsUnopenedParagraph:
        '在线出卷、在线答题、投稿审核、积分、AI 助手、外部 AI 工具连接与在线收件暂未开放；账号服务状态正在确认中。',
      vaultProfileDesc: '正在确认账号服务，以下仅展示当前浏览器已保存内容',
      vaultProfileEmptyDetail:
        '在线作答统计暂未开放，不会生成刷题数、正确率或学习曲线。',
    }
  }

  if (status === 'unavailable') {
    const isInsecure = reason === 'insecure_transport'
    return {
      bannerTitle: isInsecure ? '当前连接不安全，已停用账号功能' : '账号服务暂不可用',
      bannerDetail: isInsecure
        ? '当前页面通过明文 HTTP 访问，为保护账号安全已禁用凭据输入、验证码与同步。请改用 HTTPS 正式站访问，或继续使用本机学习库。'
        : '账号服务暂不可用，仍可使用本机学习库浏览公开资料、收藏题目与记录笔记。',
      canRetry: !isInsecure,
      meAccessLabel: isInsecure ? '非安全连接（游客）' : '本机游客模式',
      meSyncFallback: isInsecure ? '明文 HTTP 已禁用同步' : '服务暂不可用（仅本机）',
      helpSideScope: isInsecure
        ? '当前为明文 HTTP 连接，账号与同步已停用；在线出卷、答题、投稿、积分、AI 与在线收件暂未开放。'
        : '账号服务暂不可用，仍可使用本机复习功能；在线出卷、答题、投稿、积分、AI 与在线收件暂未开放。',
      helpVaultAnswer: `${storageNote}当前账号服务不可用，记录不会上传云端；错题本与学习档案暂未开放自动统计。`,
      helpUnopenedAnswer: isInsecure
        ? '当前通过明文 HTTP 访问，站点已自动停用登录、注册与同步以防凭据泄露，请切换至 HTTPS 访问。在线出卷、答题、积分、投稿与 AI 暂未开放。'
        : '当前站点的账号服务暂不可用，页面已停用凭据输入，不会收集密码。在线出卷、答题、积分、投稿、习课会 AI 与外部 AI 工具连接暂未开放。',
      chromeHelpIntro:
        '可按课程查资料、搜题预览、设置组卷结构，并在本机管理收藏、选题与笔记。账号服务暂不可用；在线出卷、答题、投稿、积分和 AI 暂未开放。',
      privacyAccountTitle: '当前未启用账号凭据提交',
      privacyAccountParagraph: isInsecure
        ? '当前为明文 HTTP 访问，账号表单与同步请求均已禁用，不会发送密码或认证信息。'
        : '账号服务当前不可用，凭据输入已禁用，不会向后端提交密码或个人账号信息。',
      termsScopeLocalNote: '账号服务暂不可用，本机保存的内容不会云端同步，如需长期留存请自行备份。',
      termsUnopenedParagraph:
        '账号服务当前不可用；在线出卷、在线答题、投稿审核、积分、AI 助手、外部 AI 工具连接与在线收件暂未开放。',
      vaultProfileDesc: '账号服务暂不可用，当前仅统计本机浏览器内已保存的内容',
      vaultProfileEmptyDetail:
        '在线作答统计暂未开放，当前账号服务不可用，不会生成刷题数、正确率或学习曲线。',
    }
  }

  // status === 'available'
  const syncEnabled = capabilities.sync
  const sessionNote = isLoggedIn
    ? syncEnabled
      ? '已登录，可在已开放能力下按需同步收藏、选题与笔记。'
      : '已登录，但当前服务未开放云端同步，学习记录仅保存在本机。'
    : sessionStatus === 'expired'
      ? '登录会话已过期，当前记录仅保存在本机，重新登录后可恢复在线功能。'
      : '未登录时记录保存在本机；登录后可按已开放能力使用在线功能。'

  return {
    bannerTitle: '账号服务可用',
    bannerDetail: sessionNote,
    canRetry: false,
    meAccessLabel: isLoggedIn
      ? '已登录'
      : sessionStatus === 'expired'
        ? '会话已过期（游客）'
        : sessionStatus === 'unknown'
          ? '会话待确认'
          : '游客模式',
    meSyncFallback: !syncEnabled
      ? '服务未开放云同步（仅本机）'
      : !isLoggedIn
        ? '未登录（仅本机）'
        : '待同步',
    helpSideScope:
      '当前站点已接通账号服务（按开放能力使用）；在线出卷、答题、投稿、积分、AI 与在线收件暂未开放。',
    helpVaultAnswer: `${storageNote}${syncEnabled ? '登录后可按云同步结果跨设备同步。' : '当前服务未开放云同步，换设备不会自动同步。'}错题本与学习档案暂未开放自动统计。`,
    helpUnopenedAnswer:
      '当前站点已按服务端配置开放部分账号能力；在线出卷、答题、积分、投稿、习课会 AI 和外部 AI 工具连接暂未开放。如需减弱动效，可在账号设置页开启减少动画。',
    chromeHelpIntro:
      '可按课程查资料、搜题预览、设置组卷结构，并在本机管理收藏、选题与笔记。未登录时记录保存在本机；在线出卷、答题、投稿、积分和 AI 暂未开放。',
    privacyAccountTitle: '在线账号与数据流说明',
    privacyAccountParagraph:
      '仅在你主动注册、登录或触发已开放的同步能力时，浏览器才会向同源 HTTPS 接口发送邮箱、凭据或学习记录；未登录时所有记录仅存本机。',
    termsScopeLocalNote: syncEnabled
      ? '未登录时记录仅保存在本机；登录后同步结果以页面实际提示为准，建议重要笔记另行备份。'
      : '当前服务未开放云端同步，本机保存的内容如需长期留存请自行备份。',
    termsUnopenedParagraph:
      '在线出卷、在线答题、投稿审核、积分、AI 助手、外部 AI 工具连接与在线收件暂未开放；账号相关功能以当前服务端实际开放能力为准。',
    vaultProfileDesc: isLoggedIn && syncEnabled
      ? '展示已保存的收藏、选题与笔记（跨设备同步以同步状态为准）'
      : '当前仅统计本机浏览器里已保存的内容',
    vaultProfileEmptyDetail:
      '在线作答统计暂未开放，不会生成刷题数、正确率或学习曲线。',
  }
}
