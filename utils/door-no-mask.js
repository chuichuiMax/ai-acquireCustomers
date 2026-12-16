/**
 * 门牌/房号打码（与 PC `doorNoMask.js` 行为对齐）。
 * 使用 .js 入口，兼容未解析 `.mjs` 的 uni-app 构建链。
 */

const DOOR_WITH_SHI_RE = /\d+栋\d+室/g
const DOOR_BLOCK_RE = /\d+栋\d+/g

export function maskDoorNoText(text = '') {
  const raw = String(text == null ? '' : text)
  if (!raw) return ''
  return raw.replace(DOOR_WITH_SHI_RE, '*栋***室').replace(DOOR_BLOCK_RE, '*栋***')
}

export function formatDoorNo(text, options = {}) {
  const raw = String(text == null ? '' : text).trim()
  if (!raw) return ''
  const maskEnabled = options.maskEnabled !== false
  const canViewPlain = Boolean(options.canViewPlain)
  if (!maskEnabled || canViewPlain) return raw
  return maskDoorNoText(raw)
}