/**
 * 门牌/房号打码（与 PC `doorNoMask.js` 行为对齐）。
 * 例：金辉楚樾云著5栋1901室 → 金辉楚樾云著*栋***室
 */

const DOOR_WITH_SHI_RE = /\d+栋\d+室/g
const DOOR_BLOCK_RE = /\d+栋\d+/g

export function maskDoorNoText(text = '') {
  const raw = String(text == null ? '' : text)
  if (!raw) return ''
  return raw.replace(DOOR_WITH_SHI_RE, '*栋***室').replace(DOOR_BLOCK_RE, '*栋***')
}

/**
 * @param {string} text
 * @param {{ maskEnabled?: boolean, canViewPlain?: boolean }} [options]
 */
export function formatDoorNo(text, options = {}) {
  const raw = String(text == null ? '' : text).trim()
  if (!raw) return ''
  const maskEnabled = options.maskEnabled !== false
  const canViewPlain = Boolean(options.canViewPlain)
  if (!maskEnabled || canViewPlain) return raw
  return maskDoorNoText(raw)
}