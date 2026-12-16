import { BASE_URL, TOKEN_KEY } from '../config'
import { clearPersistedEmployeeCode } from './requirement-list-employee.mjs'
import { resetInternalAccess } from './internal-access'

const STORAGE_KEY = 'mp_api_base_url'

/** 切换测试/生产等 API 根地址时，旧 JWT 不能复用，避免 /api/mp/me 500 或鉴权异常 */
export function clearSessionIfApiHostChanged() {
  let prev = ''
  try {
    prev = String(uni.getStorageSync(STORAGE_KEY) || '').trim()
  } catch {
    prev = ''
  }
  const next = String(BASE_URL || '').trim().replace(/\/$/, '')
  if (prev && prev !== next) {
    try {
      uni.removeStorageSync(TOKEN_KEY)
    } catch {
      /* ignore */
    }
    clearPersistedEmployeeCode()
    resetInternalAccess()
  }
  if (next) {
    try {
      uni.setStorageSync(STORAGE_KEY, next)
    } catch {
      /* ignore */
    }
  }
}