/** 楼盘公开图：走站点 /public/ 反代（私有 OSS 桶不可小程序直连）；与 PC `estatePublicImage.js` 同源 */

import { encodePublicSitePath } from './request.js'

const RASTER_EXT = /\.(jpe?g|png|webp|gif|heic|heif|bmp)(\?|#|$)/i
const ESTATE_PUBLIC_MARKERS = [
  '/estate-huxing/',
  '/images/estate-',
  '/videos/estate-',
  '/files/estate-',
  '/estate-plans/'
]
const ALREADY_OPTIMIZED_RE = /(?:x-oss-process|imageMogr2|imageView2|format=webp|\/format,webp)/i
const LOCAL_PREVIEW_RE = /^(wxfile:|file:|blob:|data:|http:\/\/tmp\/|https:\/\/tmp\/)/i

let ossPublicBaseUrl = ''

/** @deprecated 私有桶场景下展示应走 apiBase + /public/，勿依赖 OSS 直链 */
export function setEstateOssPublicBaseUrl(url) {
  const base = String(url || '').trim().replace(/\/$/, '')
  if (base) ossPublicBaseUrl = base
}

export function getEstateOssPublicBaseUrl() {
  return ossPublicBaseUrl
}

function stripProcessQuery(url) {
  if (!url) return ''
  return String(url).split('?')[0].split('#')[0]
}

/** 微信小程序等环境 `new URL()` 可能不可用，用正则兜底解析 pathname */
export function pathnameFromAbsoluteUrl(url) {
  const text = stripProcessQuery(url).trim()
  if (!/^https?:\/\//i.test(text)) return ''
  try {
    const pathname = new URL(text).pathname || ''
    if (pathname) return pathname
  } catch {
    /* regex fallback */
  }
  const matched = /^https?:\/\/[^/?#]+(\/[^?#]*)/i.exec(text)
  return matched && matched[1] ? matched[1] : ''
}

function normalizeStoredPath(path) {
  const raw = String(path || '').trim()
  if (!raw) return ''
  if (LOCAL_PREVIEW_RE.test(raw)) return raw
  if (raw.startsWith('/public/http://') || raw.startsWith('/public/https://')) {
    return normalizeStoredPath(raw.slice('/public/'.length))
  }
  if (raw.startsWith('/public/')) return raw.split('?')[0]
  if (/^https?:\/\//i.test(raw)) {
    const pathname = pathnameFromAbsoluteUrl(raw)
    if (pathname.startsWith('/public/')) return pathname
    if (pathname) return pathname
    return raw.split('?')[0]
  }
  const key = raw.replace(/^\/+/, '')
  if (key.startsWith('public/')) return `/${key.split('?')[0]}`
  if (key.startsWith('http://') || key.startsWith('https://')) return normalizeStoredPath(key)
  return `/public/${key.split('?')[0]}`
}

export function estatePublicSitePath(path) {
  const raw = stripProcessQuery(path).trim()
  if (!raw || LOCAL_PREVIEW_RE.test(raw)) return raw
  if (raw.startsWith('/public/')) return raw
  if (/^https?:\/\//i.test(raw)) {
    const pathname = pathnameFromAbsoluteUrl(raw)
    if (pathname.startsWith('/public/')) return pathname
    if (pathname) {
      for (const marker of ESTATE_PUBLIC_MARKERS) {
        const idx = pathname.indexOf(marker)
        if (idx >= 0) return `/public${pathname.slice(idx)}`
      }
      if (/^\/(images|videos|files)\//.test(pathname)) return `/public${pathname}`
    }
    return raw
  }
  const site = normalizeStoredPath(raw)
  return site.startsWith('/public/') ? site : raw
}

/** @deprecated 使用 estatePublicSitePath */
export function normalizeEstateMediaPath(path) {
  return estatePublicSitePath(path) || normalizeStoredPath(path)
}

function estatePublicObjectKey(path) {
  const site = estatePublicSitePath(path) || normalizeStoredPath(path)
  if (!site || LOCAL_PREVIEW_RE.test(site)) return ''
  if (/^https?:\/\//i.test(site)) {
    if (!/aliyuncs\.com|oss-cn-|oss-accelerate/i.test(site)) return ''
    try {
      const u = new URL(site)
      return (u.pathname || '').replace(/^\/+/, '')
    } catch {
      return ''
    }
  }
  if (!site.startsWith('/public/')) return ''
  return site.slice('/public/'.length)
}

export function isEstatePublicRasterImage(path) {
  const site = estatePublicSitePath(path) || normalizeStoredPath(path)
  if (!site || LOCAL_PREVIEW_RE.test(site)) return false
  if (!RASTER_EXT.test(site)) return false
  if (/^https?:\/\//i.test(site)) {
    return (
      /aliyuncs\.com|oss-cn-|oss-accelerate/i.test(site)
      || ESTATE_PUBLIC_MARKERS.some((m) => site.includes(m))
    )
  }
  return ESTATE_PUBLIC_MARKERS.some((m) => site.includes(m))
}

function applyOssImageProcess(url, { format = 'webp', width = 0, quality = 72 } = {}) {
  if (!url || ALREADY_OPTIMIZED_RE.test(url)) return url
  const w = width ? Math.round(width) : 0
  const q = quality ? Math.round(quality) : 0
  if (!/aliyuncs\.com|oss-cn-|oss-accelerate/i.test(url)) return url
  const parts = []
  if (format === 'webp') parts.push('format,webp')
  if (w) parts.push(`resize,w_${w}`)
  if (q) parts.push(`quality,q_${q}`)
  if (!parts.length) return url
  const sep = url.includes('?') ? '&' : '?'
  return `${url}${sep}x-oss-process=image/${parts.join('/')}`
}

function siteFallbackUrl(path, baseUrl = '') {
  const site = estatePublicSitePath(path) || normalizeStoredPath(path)
  if (!site || LOCAL_PREVIEW_RE.test(site)) return site
  if (/^https?:\/\//i.test(site)) {
    const converted = estatePublicSitePath(site)
    if (converted.startsWith('/public/')) {
      const root = String(baseUrl || '').replace(/\/$/, '')
      const encoded = encodePublicSitePath(converted)
      return root ? `${root}${encoded}` : encoded
    }
    return site
  }
  const root = String(baseUrl || '').replace(/\/$/, '')
  const encoded = encodePublicSitePath(site)
  return root ? `${root}${encoded}` : encoded
}

export function estateImageOriginalUrl(path, baseUrl = '') {
  if (!path) return ''
  if (!isEstatePublicRasterImage(path)) return siteFallbackUrl(path, baseUrl)
  const sitePath = estatePublicSitePath(path)
  if (sitePath.startsWith('/public/')) return siteFallbackUrl(sitePath, baseUrl)
  if (/^https?:\/\//i.test(sitePath)) return stripProcessQuery(sitePath)
  return siteFallbackUrl(sitePath, baseUrl)
}

export function estateImageThumbUrl(path, width = 480, baseUrl = '') {
  if (!path) return ''
  if (!isEstatePublicRasterImage(path)) return siteFallbackUrl(path, baseUrl)
  const sitePath = estatePublicSitePath(path)
  if (sitePath.startsWith('/public/')) return siteFallbackUrl(sitePath, baseUrl)
  const original = estateImageOriginalUrl(path, baseUrl)
  const optimized = applyOssImageProcess(original, { format: 'webp', width, quality: 72 })
  return optimized || original || siteFallbackUrl(path, baseUrl)
}