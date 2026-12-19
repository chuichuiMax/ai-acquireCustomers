import { safeReLaunch } from './safe-navigation'
import { mpMeApi } from '../apis/mp'
import { errorMessage, getToken, setToken } from './request'
import {
  createCachedInternalAccessEvaluator,
  employeeFromMe,
  evaluateInternalAccess,
  hasMiniProgramAccess
} from './internal-access-policy.mjs'
import {
  clearPersistedEmployeeCode,
  extractEmployeeWorkCode,
  persistEmployeeCode
} from './requirement-list-employee.mjs'
import { getActiveGeneration, resolveAllowedShowUrl, WORKSPACE_HOME_PATH } from './active-generation.mjs'
import { startLeadReminder, stopLeadReminder } from './lead-reminder'
import {
  defaultMpShareAppMessage,
  defaultMpShareTimeline,
  enableMpWechatShareMenus
} from './mp-wechat-share.mjs'

export const INTERNAL_HOME_PATH = WORKSPACE_HOME_PATH
export const LOGIN_PATH = '/pages/login/login'

const accessEvaluator = createCachedInternalAccessEvaluator(evaluateInternalAccess)
let retryPrompt = null

function currentRoute() {
  try {
    const pages = getCurrentPages()
    return pages.length ? pages[pages.length - 1].route : ''
  } catch (error) {
    return ''
  }
}

function redirectToLogin() {
  if (currentRoute() === 'pages/login/login') return
  safeReLaunch(LOGIN_PATH)
}

function accessRetryMessage(error) {
  const status = error && error.statusCode
  if (status === 404) {
    return '身份接口不可用，请联系管理员检查服务版本后重试。'
  }
  if (status === 401 || status === 403) {
    return '登录已失效，请重新用工号登录。'
  }
  if (status === 500 || status === 502 || status === 503) {
    return '服务端处理身份失败（多为切换环境后旧登录失效）。请完全关闭小程序后重新打开，并用工号登录；仍失败请联系管理员查看生产 api 日志。'
  }
  return `${errorMessage(error)}，请检查网络或稍后重试。`
}

async function promptAccessRetry(error) {
  const status = error && error.statusCode
  const forceRelogin = status === 401 || status === 403
  if (!retryPrompt) {
    retryPrompt = new Promise((resolve, reject) => {
      uni.showModal({
        title: '暂时无法验证员工身份',
        content: accessRetryMessage(error),
        confirmText: forceRelogin ? '去登录' : '重试',
        showCancel: false,
        success: resolve,
        fail: reject
      })
    }).finally(() => { retryPrompt = null })
  }
  await retryPrompt
  if (forceRelogin || status === 500 || status === 502 || status === 503) {
    setToken('')
    clearPersistedEmployeeCode()
    accessEvaluator.clear()
    redirectToLogin()
    throw { code: 'INTERNAL_ACCESS_STALE' }
  }
}

export function resetInternalAccess() {
  accessEvaluator.clear()
}

export function acceptConfirmedLogin(data) {
  if (!data || typeof data.access_token !== 'string' || !data.access_token.trim()
    || !data.employee || !data.employee.id || !data.employee.login_account || !hasMiniProgramAccess(data)) {
    throw new Error('登录响应异常，请联系管理员')
  }
  setToken(data.access_token)
  persistEmployeeCode(extractEmployeeWorkCode(data.employee))
  accessEvaluator.confirm(data.access_token)
}

export async function requireInternalAccess({ redirect = true } = {}) {
  const token = getToken()
  const route = currentRoute()
  while (true) {
    const decision = await accessEvaluator.evaluate(token, async () => {
      const data = await mpMeApi.get({ silentAuth: true })
      const code = extractEmployeeWorkCode(employeeFromMe(data))
      if (code) persistEmployeeCode(code)
      return data
    })
    if (getToken() !== token) {
      throw { code: 'INTERNAL_ACCESS_STALE' }
    }
    if (decision.status === 'unavailable') {
      if (route && currentRoute() !== route) throw { code: 'INTERNAL_ACCESS_STALE' }
      await promptAccessRetry(decision.error)
      if (getToken() !== token || (route && currentRoute() !== route)) throw { code: 'INTERNAL_ACCESS_STALE' }
      continue
    }
    if (decision.clearToken) {
      setToken('')
      clearPersistedEmployeeCode()
      accessEvaluator.clear()
    }
    if (decision.status === 'forbidden') {
      uni.showToast({ title: '当前员工账号没有小程序访问权限', icon: 'none' })
    }
    if (!decision.allowed && redirect && (!route || currentRoute() === route)) redirectToLogin()
    return decision.allowed
  }
}

export async function enterInternalWorkspace() {
  if (!(await requireInternalAccess())) return false
  const resumeUrl = resolveAllowedShowUrl(currentRoute(), getActiveGeneration())
  safeReLaunch(resumeUrl || INTERNAL_HOME_PATH)
  return true
}

export const internalPageMixin = {
  onShareAppMessage() {
    if (this.internalAccessGranted === false) return undefined
    if (typeof this.mpShareAppMessage === 'function') {
      const custom = this.mpShareAppMessage()
      if (custom === false) return undefined
      if (custom && typeof custom === 'object') return custom
    }
    return defaultMpShareAppMessage()
  },
  onShareTimeline() {
    if (this.internalAccessGranted === false) return undefined
    if (typeof this.mpShareTimeline === 'function') {
      const custom = this.mpShareTimeline()
      if (custom === false) return undefined
      if (custom && typeof custom === 'object') return custom
    }
    return defaultMpShareTimeline()
  },
  onShow() {
    this._leadReminderVisible = true
    if (this.internalAccessGranted) {
      startLeadReminder(this)
      enableMpWechatShareMenus()
    }
  },
  onHide() {
    this._leadReminderVisible = false
    stopLeadReminder(this)
  },
  onUnload() {
    this._leadReminderVisible = false
    stopLeadReminder(this)
  },
  data() {
    return {
      internalAccessGranted: false,
      internalAccessCheck: null
    }
  },
  methods: {
    async ensureInternalAccess() {
      if (this.internalAccessGranted) return true
      if (!this.internalAccessCheck) this.internalAccessCheck = requireInternalAccess()

      try {
        this.internalAccessGranted = await this.internalAccessCheck
        if (this.internalAccessGranted && this._leadReminderVisible) {
          startLeadReminder(this)
          enableMpWechatShareMenus()
        }
        return this.internalAccessGranted
      } catch (error) {
        if (error.code !== 'INTERNAL_ACCESS_STALE') {
          uni.showToast({ title: errorMessage(error), icon: 'none' })
        }
        return false
      } finally {
        this.internalAccessCheck = null
      }
    }
  }
}
