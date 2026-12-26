/** 楼盘公开图：列表/缩略图 OSS 压缩，点击预览用 OSS 原图（与 PC `estatePublicImage.js` 同源） */

import { encodePublicSitePath, publicMediaUrl } from './request.js'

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

export function normalizeEstateMediaPath(path) {
  const raw = String(path || '').trim()
  if (!raw) return ''
  if (LOCAL_PREVIEW_RE.test(raw)) return raw
  if (raw.startsWith('/public/http://') || raw.startsWith('/public/https://')) {
    return normalizeEstateMediaPath(raw.slice('/public/'.length))
  }
  if (raw.startsWith('/public/')) return raw.split('?')[0]
  if (/^https?:\/\//i.test(raw)) {
    try {
      const { pathname } = new URL(raw)
      if (pathname.startsWith('/public/')) return pathname
      if (/aliyuncs\.com|oss-cn-|oss-accelerate/i.test(raw)) return raw.split('?')[0]
    } catch {
      return raw
    }
    return raw.split('?')[0]
  }
  const key = raw.replace(/^\/+/, '')
  if (key.startsWith('public/')) return `/${key.split('?')[0]}`
  if (key.startsWith('/')) return raw.split('?')[0]
  return `/public/${key.split('?')[0]}`
}

function estatePublicObjectKey(path) {
  const site = normalizeEstateMediaPath(path)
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
  const site = normalizeEstateMediaPath(path)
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
  const site = normalizeEstateMediaPath(path)
  if (!site || LOCAL_PREVIEW_RE.test(site)) return site
  if (/^https?:\/\//i.test(site)) return site
  const root = String(baseUrl || '').replace(/\/$/, '')
  const encoded = encodePublicSitePath(site)
  return root ? `${root}${encoded}` : encoded
}

export function estateImageOriginalUrl(path, baseUrl = '') {
  if (!path) return ''
  if (!isEstatePublicRasterImage(path)) return siteFallbackUrl(path, baseUrl)
  const key = estatePublicObjectKey(path)
  if (key && ossPublicBaseUrl) return `${ossPublicBaseUrl}/${key}`
  const site = normalizeEstateMediaPath(path)
  if (/^https?:\/\//i.test(site)) return stripProcessQuery(site)
  return siteFallbackUrl(site, baseUrl)
}

export function estateImageThumbUrl(path, width = 480, baseUrl = '') {
  if (!path) return ''
  if (!isEstatePublicRasterImage(path)) return siteFallbackUrl(path, baseUrl)
  const original = estateImageOriginalUrl(path, baseUrl)
  const optimized = applyOssImageProcess(original, { format: 'webp', width, quality: 72 })
  return optimized || siteFallbackUrl(path, baseUrl)
}