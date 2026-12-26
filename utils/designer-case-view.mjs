import { mediaUrl } from './request.js'

export const DESIGNER_CASE_PREVIEW_KEY = 'designer-case-preview-v1'
export const DESIGNER_SHARE_CASES_KEY = 'designer-share-cases-v1'

function remoteAsset(path) {
  const raw = String(path || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw
  return mediaUrl(raw)
}

/** 官网设计师案例 → 与 `case-share-content` 同构的展示数据 */
export function designerCaseToShareView(item = {}) {
  const picRows = Array.isArray(item.pics) ? item.pics : []
  const picUrls = picRows.map((row) => remoteAsset(row && row.url)).filter(Boolean)
  const thumb = remoteAsset(item.thumb || item.image)
  const coverUrl = thumb || picUrls[0] || ''
  const galleryUrls = []
  const seen = new Set()
  const push = (url) => {
    if (!url || seen.has(url)) return
    seen.add(url)
    galleryUrls.push(url)
  }
  if (coverUrl) push(coverUrl)
  for (const url of picUrls) push(url)

  const images = galleryUrls.slice(1).map((displayUrl, index) => ({
    id: `designer-case-${index}`,
    displayUrl,
    previewUrl: displayUrl
  }))

  const building = String(item.loupan || item.title || '').trim()
  const layout = String(item.huxing || '').trim()
  const areaRaw = String(item.ztmianji || '').trim()
  const style = String(item.fengge || '').trim()

  return {
    caseInfo: {
      title: building || String(item.title || '案例').trim() || '案例',
      building,
      layout,
      area: areaRaw,
      style,
      sharerName: '',
      sharerPhone: ''
    },
    coverUrl,
    images
  }
}

export function storeDesignerCasePreview(item) {
  uni.setStorageSync(DESIGNER_CASE_PREVIEW_KEY, JSON.stringify(item || {}))
}

export function loadDesignerCasePreview() {
  try {
    const raw = uni.getStorageSync(DESIGNER_CASE_PREVIEW_KEY)
    if (!raw) return null
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed : null
  } catch {
    return null
  }
}

export function storeDesignerShareCases(cases) {
  const list = Array.isArray(cases) ? cases : []
  uni.setStorageSync(DESIGNER_SHARE_CASES_KEY, JSON.stringify(list))
}

export function loadDesignerShareCases() {
  try {
    const raw = uni.getStorageSync(DESIGNER_SHARE_CASES_KEY)
    if (!raw) return []
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function caseRowKey(item, index = 0) {
  if (item?.id != null && item.id !== '') return String(item.id)
  if (item?.catid != null && item.catid !== '') return `cat-${item.catid}`
  return `idx-${index}`
}

/** 分享页列表项可能缺字段，用缓存列表按 id/index 补全 */
export function resolveDesignerCaseItem(item, index) {
  const cached = loadDesignerShareCases()
  if (!cached.length) return item || null
  const key = caseRowKey(item, index)
  const hit = cached.find((row, i) => caseRowKey(row, i) === key)
  if (!hit) return item || null
  return { ...hit, ...item }
}

function designerCaseHasGallery(item) {
  if (!item || typeof item !== 'object') return false
  if (String(item.thumb || item.image || '').trim()) return true
  return Array.isArray(item.pics) && item.pics.some((row) => row && String(row.url || '').trim())
}

export function openDesignerCaseDetail(item, index) {
  const resolved = resolveDesignerCaseItem(item, index)
  if (!designerCaseHasGallery(resolved)) return false
  storeDesignerCasePreview(resolved)
  const idx = index != null && index !== '' ? Number(index) : NaN
  const query = Number.isFinite(idx) ? `?index=${idx}` : ''
  uni.navigateTo({ url: `/subpages/buildings/designer-case${query}` })
  return true
}