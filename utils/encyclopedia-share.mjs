import { employeeFromMe } from './internal-access-policy.mjs'
import { encyclopediaSheetKind } from './encyclopedia-files.mjs'

export const ENCYCLOPEDIA_SHARE_PREVIEW_KEY = 'encyclopedia_mp_share_preview'
export const ENCYCLOPEDIA_ARTICLE_PREVIEW_KEY = 'encyclopedia_mp_article_preview'
export const ENCYCLOPEDIA_SHARE_SELECTION_KEY = 'encyclopedia_mp_share_selection'
export const ENCYCLOPEDIA_OPEN_SHARE_SHEET_KEY = 'encyclopedia_mp_open_share_sheet'

export function buildEncyclopediaH5Link(baseUrl, shareId, shareToken = '') {
  const root = String(baseUrl || '').replace(/\/$/, '')
  const id = String(shareId || '').trim()
  if (!root || !id) return ''
  const token = String(shareToken || '').trim()
  const query = token
    ? `?shareToken=${encodeURIComponent(token)}`
    : ''
  return `${root}/share/encyclopedia/${encodeURIComponent(id)}${query}`
}

export function buildEncyclopediaMpSharePath(shareId, shareToken = '') {
  const id = String(shareId || '').trim()
  if (!id) return '/subpages/mine/encyclopedia'
  const token = String(shareToken || '').trim()
  let path = `/subpages/mine/encyclopedia-share?shareId=${encodeURIComponent(id)}`
  if (token) path += `&shareToken=${encodeURIComponent(token)}`
  return path
}

export function encyclopediaPartItemKeys(partIndex, part, partItems) {
  const items = typeof partItems === 'function' ? partItems(part) : []
  return (Array.isArray(items) ? items : []).map((_, itemIndex) => `${partIndex}-${itemIndex}`)
}

export function encyclopediaCheckState(ids, selectedKeys) {
  const keys = Array.isArray(ids) ? ids : []
  const selected = new Set(Array.isArray(selectedKeys) ? selectedKeys : [])
  const picked = keys.filter((id) => selected.has(id)).length
  if (!keys.length || picked === 0) return 'none'
  return picked === keys.length ? 'all' : 'some'
}

export function encyclopediaPartCheckState(partIndex, part, selectedKeys, partItems) {
  return encyclopediaCheckState(encyclopediaPartItemKeys(partIndex, part, partItems), selectedKeys)
}

export function encyclopediaDocumentCheckState(parts, selectedKeys, partItems) {
  const rows = Array.isArray(parts) ? parts : []
  const keys = rows.flatMap((part, pi) => encyclopediaPartItemKeys(pi, part, partItems))
  return encyclopediaCheckState(keys, selectedKeys)
}

export function toggleEncyclopediaPartSelection(partIndex, part, selectedKeys, partItems) {
  const ids = encyclopediaPartItemKeys(partIndex, part, partItems)
  const state = encyclopediaCheckState(ids, selectedKeys)
  const set = new Set(Array.isArray(selectedKeys) ? selectedKeys : [])
  if (state === 'all') {
    ids.forEach((id) => set.delete(id))
  } else {
    ids.forEach((id) => set.add(id))
  }
  return [...set]
}

export function toggleEncyclopediaDocumentSelection(parts, selectedKeys, partItems) {
  const rows = Array.isArray(parts) ? parts : []
  const ids = rows.flatMap((part, pi) => encyclopediaPartItemKeys(pi, part, partItems))
  const state = encyclopediaCheckState(ids, selectedKeys)
  if (state === 'all') return []
  return ids
}

/** 勾选章节 → 与 PC / 后端 prepare_share_outline 一致的 parts 结构 */
export function encyclopediaSheetKey(sheet, index = 0) {
  const url = String(sheet?.url || '').trim()
  return url || `sheet-${index}`
}

export function encyclopediaSheetKeys(tabs) {
  return (Array.isArray(tabs) ? tabs : []).map((sheet, index) => encyclopediaSheetKey(sheet, index))
}

export function toggleEncyclopediaSheetDocumentSelection(tabs, selectedKeys) {
  const ids = encyclopediaSheetKeys(tabs)
  const state = encyclopediaCheckState(ids, selectedKeys)
  if (state === 'all') return []
  return ids
}

/** 勾选图片页 → 与 PC / 后端 prepare_share_outline 一致的 sheets 结构 */
export function collectEncyclopediaShareSheets(tabs, selectedKeys) {
  const keys = new Set(Array.isArray(selectedKeys) ? selectedKeys : [])
  return (Array.isArray(tabs) ? tabs : [])
    .map((sheet, index) => ({ sheet, index }))
    .filter(({ sheet, index }) => {
      const url = String(sheet?.url || '').trim()
      return url && keys.has(encyclopediaSheetKey(sheet, index))
    })
    .map(({ sheet }) => {
      const url = String(sheet.url).split('?')[0]
      const kind = sheet.kind || encyclopediaSheetKind(sheet)
      const fallbackTitle = kind === 'video' ? '视频' : kind === 'pdf' ? 'PDF' : '图片'
      return {
        title: String(sheet.title || '').trim() || fallbackTitle,
        url,
        kind
      }
    })
}

/** 与当前勾选内容绑定的指纹；勾选变化后必须重新 createShare，避免 H5 仍指向旧分享。 */
export function buildEncyclopediaSharePayloadKey(title, parts, sheets) {
  return JSON.stringify({
    title: String(title || '').trim(),
    parts: Array.isArray(parts) ? parts : [],
    sheets: Array.isArray(sheets) ? sheets : []
  })
}

export function collectEncyclopediaShareParts(parts, selectedKeys, partItems) {
  const rows = Array.isArray(parts) ? parts : []
  const keys = new Set(Array.isArray(selectedKeys) ? selectedKeys : [])
  const out = []
  rows.forEach((part, pi) => {
    const items = partItems(part).map((item, ii) => ({ item, ii }))
    const picked = items.filter(({ ii }) => keys.has(`${pi}-${ii}`))
    if (!picked.length) return
    out.push({
      title: part.title || '',
      items: picked.map(({ item }) => ({
        title: item.title || '',
        content: item.content || ''
      }))
    })
  })
  return out
}

export function sharerFromMe(me) {
  const employee = employeeFromMe(me) || {}
  const branch = String(
    employee.current_branch ||
      employee.current_department ||
      employee.branch ||
      employee.department_name ||
      employee.department ||
      ''
  ).trim()
  const role = String(employee.role || employee.title || '').trim() || '家装顾问'
  return {
    name: String(employee.name || me?.username || '').trim() || '顾问',
    role,
    branch,
    phone: String(employee.login_account || employee.phone || employee.phone_number || '').trim()
  }
}

export function sharerSubtitle(sharer = {}) {
  const role = String(sharer.role || '家装顾问').trim()
  const branch = String(sharer.branch || '').trim()
  return branch ? `${role} · ${branch}` : role
}

export function extractShareId(payload) {
  if (!payload || typeof payload !== 'object') return ''
  return String(payload.share?.id || payload.id || '').trim()
}