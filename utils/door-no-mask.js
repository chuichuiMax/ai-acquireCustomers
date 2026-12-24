/**
 * 门牌打码（与 `door-no-mask.mjs` 同源，兼容 uni 构建引用 .js）。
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

export function formatDoorNo(text, options = {}) {
  const raw = String(text == null ? '' : text).trim()
  if (!raw) return ''
  const maskEnabled = options.maskEnabled !== false
  const canViewPlain = Boolean(options.canViewPlain)
  if (!maskEnabled || canViewPlain) return raw
  return maskDoorNoText(raw)
}

export function formatProjectTitle(rawTitle, options = {}) {
  const raw = String(rawTitle == null ? '' : rawTitle).trim()
  if (!raw) return '—'
  return formatDoorNo(raw, options)
}