export const ACTIVE_GENERATION_KEY = 'mp_active_generation'
export const WORKSPACE_HOME_PATH = '/pages/generate/generate'

const WORKSPACE_STAY_PREFIXES = ['subpages/buildings/', 'subpages/mine/', 'subpages/generate/']

export const WORKSPACE_STAY_ROUTES = new Set([
  'pages/generate/generate',
  'subpages/generate/locked',
  'subpages/generate/result',
  'subpages/generate/manage',
  'subpages/generate/video-detail',
  'pages/buildings/buildings',
  'subpages/buildings/detail',
  'subpages/buildings/news-create',
  'subpages/buildings/sweep-create',
  'subpages/buildings/sweep-grid',
  'subpages/buildings/sweep-block-create',
  'subpages/buildings/unit-gallery',
  'subpages/buildings/unit-folder',
  'subpages/buildings/construction-info',
  'subpages/buildings/designer-profile',
  'subpages/buildings/designer-case',
  'subpages/buildings/pm-qualification',
  'subpages/buildings/estate-h5-share',
  'subpages/mine/encyclopedia',
  'subpages/mine/encyclopedia-file',
  'subpages/mine/encyclopedia-share',
  'subpages/mine/encyclopedia-preview',
  'pages/materials/materials',
  'pages/cover/cover',
  'pages/mine/mine',
  'subpages/mine/leads',
  'subpages/mine/lead-detail',
  'subpages/mine/requirement-list',
  'subpages/mine/requirement-list-fill',
  'subpages/mine/works',
  'subpages/mine/uploads'
])

export function saveActiveGeneration(taskId, serviceEntry) {
  if (!taskId) return false
  try {
    uni.setStorageSync(ACTIVE_GENERATION_KEY, {
      taskId: String(taskId),
      serviceEntry: serviceEntry ? String(serviceEntry) : '',
      savedAt: Date.now()
    })
    return true
  } catch (error) {
    return false
  }
}

export function getActiveGeneration() {
  try {
    const value = uni.getStorageSync(ACTIVE_GENERATION_KEY)
    const taskId = value && value.taskId
    if (!taskId) return null
    return {
      taskId: String(taskId),
      serviceEntry: value.serviceEntry ? String(value.serviceEntry) : ''
    }
  } catch (error) {
    return null
  }
}

export function clearActiveGeneration() {
  try {
    uni.removeStorageSync(ACTIVE_GENERATION_KEY)
  } catch (error) {
    /* 本地缓存清理失败不影响页面离开 */
  }
}

export function buildLockedPath(session) {
  if (!session || !session.taskId) return ''
  return `/subpages/generate/locked?task_id=${encodeURIComponent(session.taskId)}&service_entry=${encodeURIComponent(
    session.serviceEntry || ''
  )}`
}

export function isWorkspaceStayRoute(route) {
  const path = String(route || '').replace(/^\//, '')
  if (!path) return false
  if (WORKSPACE_STAY_ROUTES.has(path)) return true
  return WORKSPACE_STAY_PREFIXES.some((prefix) => path.startsWith(prefix))
}

export function resolveAllowedShowUrl(route, session) {
  if (isWorkspaceStayRoute(route)) return ''
  if (session && session.taskId) return buildLockedPath(session)
  return WORKSPACE_HOME_PATH
}
