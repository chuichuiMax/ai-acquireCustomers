/** 楼盘动态文案 / 发布人格式，与 PC BuildingDetailView 对齐 */

import { thumbUrl } from './request.js'
import { estateImageOriginalUrl, estateImageThumbUrl } from './estate-public-image.mjs'
import {
  normalizeUnitGalleryStoredUrl,
  pickUnitGalleryUploadUrl
} from './admin-platform-unit-galleries.mjs'

export { coverFilePathFromUpload, uploadCoverFilePath } from './mp-upload-cover.mjs'

export const MAX_NEWS_IMAGE_BYTES = 20 * 1024 * 1024
export const MAX_NEWS_VIDEO_BYTES = 80 * 1024 * 1024
const VIDEO_EXT = new Set(['mp4', 'mov', 'm4v', 'webm', '3gp'])
const MAX_INLINE_DATA_URL_CHARS = 600_000

const LOCAL_PREVIEW_RE = /^(wxfile:|file:|blob:|http:\/\/tmp\/|https:\/\/tmp\/)/i

export function newsAuthorInitial(author = '') {
  const part = String(author || '')
    .split(/[·\s]/)
    .map((s) => s.trim())
    .filter(Boolean)[0]
  return part ? part.slice(0, 1) : '鸿'
}

export function formatNewsPublishedAt(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function composeNewsAuthor(building = {}, employee = {}) {
  const name = String(employee.name || employee.login_account || '张三').trim() || '张三'
  const store =
    String(building.company || employee.store_name || employee.dept_name || '长沙芙蓉店').trim() ||
    '长沙芙蓉店'
  return `${name}·${store}·家装顾问`
}

export function composePublisherPreview(building = {}, employee = {}) {
  const name = String(employee.name || employee.login_account || '张三').trim() || '张三'
  const store =
    String(building.company || employee.store_name || employee.dept_name || '长沙芙蓉店').trim() ||
    '长沙芙蓉店'
  return `${name}（${store}）`
}

function fileExt(path) {
  const clean = String(path || '').split('?')[0]
  const name = clean.split('/').pop() || ''
  const parts = name.split('.')
  return parts.length > 1 ? parts.pop().toLowerCase() : ''
}

/** 持久化到本地 bundle / 服务端 URL，拒绝 base64 避免撑爆 storage */
export function isPersistableNewsMediaUrl(src) {
  if (!src || typeof src !== 'string') return false
  const s = src.trim()
  if (!s || s.startsWith('wxfile://') || s.startsWith('blob:')) return false
  if (s.startsWith('data:')) return false
  if (/^https?:\/\//i.test(s)) return true
  return s.startsWith('/')
}

/** 列表展示用缩略图；过大 data URL 跳过以防渲染崩溃 */
export function newsMediaThumbSrc(path) {
  if (!path || typeof path !== 'string') return ''
  const src = path.trim()
  if (!src) return ''
  if (src.startsWith('data:')) {
    return src.length > MAX_INLINE_DATA_URL_CHARS ? '' : src
  }
  if (LOCAL_PREVIEW_RE.test(src)) return src
  if (src.includes('estate-building-news') || src.startsWith('/public/')) {
    return buildingNewsImageDisplayUrl(src)
  }
  if (src.startsWith('/api/mp/content/covers/')) return thumbUrl(src, 720)
  return thumbUrl(src, 720)
}

export function sanitizeNewsMediaPreviews(previews) {
  return (Array.isArray(previews) ? previews : [])
    .map((src) => (typeof src === 'string' ? src.trim() : ''))
    .filter((src) => {
      if (!src) return false
      if (src.startsWith('data:') && src.length > MAX_INLINE_DATA_URL_CHARS) return false
      return true
    })
}

export function readImageAsDataUrl(filePath) {
  return new Promise((resolve, reject) => {
    if (!filePath) {
      reject(new Error('empty path'))
      return
    }
    if (String(filePath).startsWith('data:')) {
      resolve(filePath)
      return
    }
    try {
      const fsm = uni.getFileSystemManager()
      fsm.readFile({
        filePath,
        encoding: 'base64',
        success: (res) => {
          const lower = String(filePath).toLowerCase()
          const mime = lower.includes('.png') ? 'image/png' : 'image/jpeg'
          resolve(`data:${mime};base64,${res.data}`)
        },
        fail: reject
      })
    } catch (err) {
      reject(err)
    }
  })
}

export function isNewsVideoPath(filePath) {
  const ext = fileExt(filePath)
  return Boolean(ext && VIDEO_EXT.has(ext))
}

export function isPersistedNewsVideoUrl(url) {
  const s = String(url || '').trim()
  if (!s) return false
  if (s.includes('/videos/estate-building-news')) return true
  return isNewsVideoPath(s)
}

export function assertNewsUploadableImage(filePath) {
  const ext = fileExt(filePath)
  if (ext && !['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'heic', 'heif'].includes(ext)) {
    return Promise.reject(new Error('仅支持照片（PNG/JPG 等）'))
  }
  return new Promise((resolve, reject) => {
    if (typeof uni.getFileInfo !== 'function') {
      resolve()
      return
    }
    uni.getFileInfo({
      filePath,
      success: (info) => {
        if (info && info.size > MAX_NEWS_IMAGE_BYTES) {
          reject(new Error('单张图片不能超过 20 MB'))
          return
        }
        resolve()
      },
      fail: () => resolve()
    })
  })
}

export function compressImagePath(filePath) {
  return new Promise((resolve) => {
    if (typeof uni.compressImage !== 'function') {
      resolve(filePath)
      return
    }
    uni.compressImage({
      src: filePath,
      quality: 72,
      compressedWidth: 1920,
      success: (res) => resolve((res && res.tempFilePath) || filePath),
      fail: () => resolve(filePath)
    })
  })
}

export function assertNewsUploadableVideo(filePath) {
  const ext = fileExt(filePath)
  if (ext && !VIDEO_EXT.has(ext)) {
    return Promise.reject(new Error('视频仅支持 MP4/MOV 等常见格式'))
  }
  return new Promise((resolve, reject) => {
    if (typeof uni.getFileInfo !== 'function') {
      resolve()
      return
    }
    uni.getFileInfo({
      filePath,
      success: (info) => {
        if (info && info.size > MAX_NEWS_VIDEO_BYTES) {
          reject(new Error('单个视频不能超过 80 MB'))
          return
        }
        resolve()
      },
      fail: () => resolve()
    })
  })
}

/** 选图后：校验 + 压缩再展示，降低大图 / HEIC 闪退概率 */
export async function prepareNewsPickPreview(filePath) {
  await assertNewsUploadableImage(filePath)
  return compressImagePath(filePath)
}

/** 选图/视频：按类型校验；图片压缩预览，视频用原路径 */
export async function prepareNewsMediaPick(filePath, fileType = 'image') {
  const isVideo = fileType === 'video' || isNewsVideoPath(filePath)
  if (isVideo) {
    await assertNewsUploadableVideo(filePath)
    return filePath
  }
  return prepareNewsPickPreview(filePath)
}

/** 解析 OSS 公有路径（/public/images/estate-building-news/...） */
export function buildingNewsMediaUrlFromUpload(payload) {
  const path = normalizeUnitGalleryStoredUrl(pickUnitGalleryUploadUrl(payload))
  return path && path.startsWith('/public/') ? path : ''
}

export function buildingNewsImageDisplayUrl(url, baseUrl = '') {
  const raw = String(url || '').trim()
  if (!raw) return ''
  if (raw.startsWith('data:') || raw.startsWith('wxfile://') || raw.startsWith('/static/')) return raw
  return estateImageThumbUrl(raw, 360, baseUrl)
}

export function buildingNewsImageOriginalUrl(url, baseUrl = '') {
  const raw = String(url || '').trim()
  if (!raw) return ''
  if (raw.startsWith('data:') || raw.startsWith('wxfile://') || raw.startsWith('/static/')) return raw
  return estateImageOriginalUrl(raw, baseUrl)
}