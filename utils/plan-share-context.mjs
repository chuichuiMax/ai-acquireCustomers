/** 从百科分享 parts 解析前期产品上下文（与 createShare 写入结构一致） */

export function parsePlanShareContextFromParts(parts = []) {
  const block = Array.isArray(parts)
    ? parts.find((row) => String(row?.title || '').trim() === '前期产品')
    : null
  const item = block && Array.isArray(block.items) ? block.items[0] : null
  const productType = String(item?.title || '').trim()
  const content = String(item?.content || '')
  const estateMatch = content.match(/楼盘：([^\n]+)/)
  const building = estateMatch ? estateMatch[1].trim() : ''
  return { building, productType }
}

export function isPlanEstatePlansSheet(sheet = {}) {
  return /\/estate-plans\//i.test(String(sheet?.url || ''))
}

export function isPlanMaterialSharePayload(parts = [], sheets = []) {
  if (Array.isArray(sheets) && sheets.some(isPlanEstatePlansSheet)) return true
  return (
    Array.isArray(parts) &&
    parts.some((row) => String(row?.title || '').trim() === '前期产品')
  )
}

export function isUnitGalleryMaterialSharePayload(parts = [], sheets = [], title = '') {
  if (/装修案例/.test(String(title || ''))) return true
  return (
    Array.isArray(sheets) &&
    sheets.some((sheet) => /\/images\/estate-unit-gallery\//i.test(String(sheet?.url || '')))
  )
}

export function isMaterialBookingSharePayload(parts = [], sheets = [], title = '') {
  return isPlanMaterialSharePayload(parts, sheets) || isUnitGalleryMaterialSharePayload(parts, sheets, title)
}