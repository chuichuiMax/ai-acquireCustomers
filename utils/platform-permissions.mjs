import { employeeFromMe } from './internal-access-policy.mjs'

export const DOOR_MASK_CONFIG_PERMISSION = 'estate_data.door_mask_config'

const MP_ME_PERMISSIONS_KEY = 'mp_platform_permissions_v1'

let memoryPermissions = null

function normalizePermissionList(source) {
  if (!source) return []
  if (Array.isArray(source)) {
    return source
      .map((entry) => {
        if (typeof entry === 'string') return entry.trim()
        if (entry && typeof entry === 'object') {
          return String(entry.code || entry.key || entry.permission || '').trim()
        }
        return ''
      })
      .filter(Boolean)
  }
  if (typeof source === 'object') {
    return Object.entries(source)
      .filter(([, allowed]) => Boolean(allowed))
      .map(([key]) => String(key).trim())
      .filter(Boolean)
  }
  return []
}

function permissionsFromMe(me) {
  if (!me || typeof me !== 'object') return []
  const buckets = [
    me.permissions,
    me.platform_permissions,
    me.role_permissions,
    me.data_permissions
  ]
  const employee = employeeFromMe(me)
  if (employee) {
    buckets.push(
      employee.permissions,
      employee.platform_permissions,
      employee.role_permissions,
      employee.data_permissions
    )
  }
  const merged = []
  for (let i = 0; i < buckets.length; i += 1) {
    merged.push(...normalizePermissionList(buckets[i]))
  }
  if (merged.length) return [...new Set(merged)]
  if (me.user && typeof me.user === 'object' && me.user !== me) {
    return permissionsFromMe(me.user)
  }
  return []
}

export function rememberPlatformPermissions(me) {
  const list = permissionsFromMe(me)
  memoryPermissions = list
  try {
    uni.setStorageSync(MP_ME_PERMISSIONS_KEY, list)
  } catch {
    /* ignore */
  }
  return list
}

function loadStoredPermissions() {
  if (memoryPermissions) return memoryPermissions
  try {
    const raw = uni.getStorageSync(MP_ME_PERMISSIONS_KEY)
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    memoryPermissions = Array.isArray(parsed) ? parsed : []
  } catch {
    memoryPermissions = []
  }
  return memoryPermissions
}

export function canPlatformPermission(permission) {
  const key = String(permission || '').trim()
  if (!key) return false
  return loadStoredPermissions().includes(key)
}

export function clearPlatformPermissions() {
  memoryPermissions = null
  try {
    uni.removeStorageSync(MP_ME_PERMISSIONS_KEY)
  } catch {
    /* ignore */
  }
}
