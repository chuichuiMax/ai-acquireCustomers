import { encyclopediaImageDisplayUrl } from './encyclopedia-files.mjs'
import { publicMediaUrl as defaultPublicMediaUrl } from './request.js'

export function encyclopediaShareGalleryImages(sheets = [], publicMediaUrl = defaultPublicMediaUrl) {
  return (Array.isArray(sheets) ? sheets : [])
    .map((sheet, index) => {
      const previewPath = String(sheet?.url || '').trim()
      const displayUrl = encyclopediaImageDisplayUrl(previewPath, publicMediaUrl, () => '')
      if (!displayUrl) return null
      return {
        id: `encyclopedia-${index}`,
        name: String(sheet?.title || '').trim(),
        displayUrl,
        previewUrl: displayUrl
      }
    })
    .filter(Boolean)
}

export function encyclopediaShareCoverUrl(sheets = [], publicMediaUrl = defaultPublicMediaUrl) {
  const gallery = encyclopediaShareGalleryImages(sheets, publicMediaUrl)
  return gallery[0]?.displayUrl || ''
}

export function encyclopediaSharerToAdvisor(sharer = {}) {
  return {
    name: String(sharer.name || '').trim(),
    phone: String(sharer.phone || '').trim(),
    role: String(sharer.role || '').trim() || '家装顾问',
    branch: String(sharer.branch || '').trim()
  }
}

/** 兼容 getShare 扁平结构或带 outline 的旧响应 */
export function normalizeEncyclopediaSharePayload(data = {}) {
  const root = data && (data.id || data.title) ? data : data && data.share ? data.share : {}
  const outline = root.outline && typeof root.outline === 'object' ? root.outline : {}
  const sheets = Array.isArray(root.sheets) && root.sheets.length
    ? root.sheets
    : Array.isArray(outline.sheets)
      ? outline.sheets
      : []
  const parts = Array.isArray(root.parts) && root.parts.length
    ? root.parts
    : Array.isArray(outline.parts)
      ? outline.parts
      : []
  const sharer =
    (root.sharer && typeof root.sharer === 'object' ? root.sharer : null) ||
    (outline.sharer && typeof outline.sharer === 'object' ? outline.sharer : null) ||
    {}
  return {
    title: String(root.title || outline.title || '').trim(),
    parts,
    sheets,
    sharer
  }
}