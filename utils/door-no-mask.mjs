/**
 * 门牌/房号打码（与 PC `doorNoMask.js` 行为对齐）。
 * 保留栋号，仅隐藏房号/室号。
 */

const DOOR_WITH_SHI_RE = /(\d+)栋(\d+)室/g
const DOOR_BLOCK_RE = /(\d+)栋(\d+)(?!室)/g
const HYPHEN_PAIR_RE = /(\d+)-(\d+)/g
const DOOR_ONLY_SHI_RE = /(\d+)室/g

export function maskDoorNoText(text = '') {
  const raw = String(text == null ? '' : text)
  if (!raw) return ''
  return raw
    .replace(DOOR_WITH_SHI_RE, '$1栋***室')
    .replace(DOOR_BLOCK_RE, '$1栋***')
    .replace(HYPHEN_PAIR_RE, '$1-***')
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

/**
 * @param {string} rawTitle
 * @param {{ maskEnabled?: boolean, canViewPlain?: boolean }} [options]
 */
export function formatProjectTitle(rawTitle, options = {}) {
  const raw = String(rawTitle == null ? '' : rawTitle).trim()
  if (!raw) return '—'
  return formatDoorNo(raw, options)
}