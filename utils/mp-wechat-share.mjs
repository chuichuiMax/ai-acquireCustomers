/** 工作台页默认转发 / 朋友圈分享 */

const DEFAULT_TITLE = '鸿扬AI获客'
const DEFAULT_PATH = '/pages/generate/generate'

const ROUTE_TITLES = {
  'pages/generate/generate': '鸿扬AI获客 · 内容生产',
  'pages/buildings/buildings': '鸿扬AI获客 · 楼盘管理',
  'pages/materials/materials': '鸿扬AI获客 · 案例库',
  'pages/mine/mine': '鸿扬AI获客 · 我的',
  'pages/manage/manage': '鸿扬AI获客 · 生产记录',
  'pages/manage/video-detail': '鸿扬AI获客 · 视频详情',
  'pages/cover/cover': '鸿扬AI获客 · 生成图片',
  'pages/home/home': '鸿扬AI获客'
}

export function mpShareTitleForRoute(route = '') {
  const key = String(route || '').replace(/^\//, '')
  return ROUTE_TITLES[key] || DEFAULT_TITLE
}

export function currentMpPageSharePath(fallback = DEFAULT_PATH) {
  try {
    const pages = getCurrentPages()
    const page = pages.length ? pages[pages.length - 1] : null
    if (!page || !page.route) return fallback
    const route = `/${page.route}`
    const opts = page.options && typeof page.options === 'object' ? page.options : {}
    const qs = Object.keys(opts)
      .filter((key) => opts[key] != null && String(opts[key]) !== '')
      .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(opts[key])}`)
      .join('&')
    return qs ? `${route}?${qs}` : route
  } catch {
    return fallback
  }
}

export function currentMpPageShareQuery() {
  try {
    const pages = getCurrentPages()
    const page = pages.length ? pages[pages.length - 1] : null
    const opts = page && page.options && typeof page.options === 'object' ? page.options : {}
    return Object.keys(opts)
      .filter((key) => opts[key] != null && String(opts[key]) !== '')
      .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(opts[key])}`)
      .join('&')
  } catch {
    return ''
  }
}

export function buildMpShareAppMessage({ title, path, imageUrl } = {}) {
  const payload = {
    title: String(title || DEFAULT_TITLE).trim() || DEFAULT_TITLE,
    path: String(path || DEFAULT_PATH).trim() || DEFAULT_PATH
  }
  if (imageUrl) payload.imageUrl = imageUrl
  return payload
}

export function buildMpShareTimeline({ title, query } = {}) {
  const row = {
    title: String(title || DEFAULT_TITLE).trim() || DEFAULT_TITLE
  }
  const q = String(query || '').replace(/^\?/, '')
  if (q) row.query = q
  return row
}

export function defaultMpShareAppMessage() {
  const pages = getCurrentPages()
  const page = pages.length ? pages[pages.length - 1] : null
  const route = page && page.route ? String(page.route) : ''
  return buildMpShareAppMessage({
    title: mpShareTitleForRoute(route),
    path: currentMpPageSharePath()
  })
}

export function defaultMpShareTimeline() {
  const pages = getCurrentPages()
  const page = pages.length ? pages[pages.length - 1] : null
  const route = page && page.route ? String(page.route) : ''
  return buildMpShareTimeline({
    title: mpShareTitleForRoute(route),
    query: currentMpPageShareQuery()
  })
}

/** 打开右上角「转发给朋友」「分享到朋友圈」 */
export function enableMpWechatShareMenus() {
  if (typeof uni.showShareMenu !== 'function') return
  try {
    uni.showShareMenu({
      withShareTicket: true,
      menus: ['shareAppMessage', 'shareTimeline']
    })
  } catch {
    uni.showShareMenu({ menus: ['shareAppMessage'] })
  }
}

/** 仅转发好友，不开放朋友圈（楼盘详情、设计师等） */
export function enableMpWechatShareAppMessageOnly() {
  if (typeof uni.showShareMenu !== 'function') return
  uni.showShareMenu({ withShareTicket: true, menus: ['shareAppMessage'] })
}