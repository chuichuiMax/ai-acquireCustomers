/**
 * 门牌/房号打码（与 PC `doorNoMask.js` 行为对齐）。
 * 例：金辉楚樾云著5栋1901室 → 金辉楚樾云著*栋***室
 */

const DOOR_WITH_SHI_RE = /\d+栋\d+室/g
const DOOR_BLOCK_RE = /\d+栋\d+/g
/** 如 P35-102栋、A12-3栋 */
const DOOR_ALPHA_DASH_BUILD_RE = /[A-Za-z]\d+(?:-\d+)+栋/g
/** 如 P35栋、A1栋 */
const DOOR_ALPHA_BUILD_RE = /[A-Za-z]\d+栋/g
/** 仅有栋号、无房号，如 3栋 */
const DOOR_ONLY_BUILD_RE = /\d+栋(?!\d)/g
/** 仅有室号，如 1901室（无栋段时） */
const DOOR_ONLY_SHI_RE = /\d+室/g

export function maskDoorNoText(text = '') {
  const raw = String(text == null ? '' : text)
  if (!raw) return ''
  return raw
    .replace(DOOR_WITH_SHI_RE, '*栋***室')
    .replace(DOOR_BLOCK_RE, '*栋***')
    .replace(DOOR_ALPHA_DASH_BUILD_RE, '*栋')
    .replace(DOOR_ALPHA_BUILD_RE, '*栋')
    .replace(DOOR_ONLY_BUILD_RE, '*栋')
    .replace(DOOR_ONLY_SHI_RE, '***室')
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