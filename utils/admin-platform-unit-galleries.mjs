import { buildingIdOf, isFallbackBuildingId, sameBuildingId } from './admin-platform-building-match.mjs'
import {
  loadUnitGalleries,
  loadUnitGalleryImages,
  loadUnitGalleryLinks,
  saveUnitGalleries,
  saveUnitGalleryImages,
  saveUnitGalleryLinks
} from './admin-platform-store.mjs'
import { mediaUrl, publicMediaUrl } from './request.js'

export const UNIT_GALLERY_MATERIAL_TABS = ['毛坯图', '效果图', '平面图']

export const UNIT_GALLERY_FOLDER_TABS = [...UNIT_GALLERY_MATERIAL_TABS, '链接']

/** 与 PC `BuildingUnitFolderView` 空间选项一致 */
export const UNIT_GALLERY_SPACES = [
  '客厅',
  '餐厅',
  '客餐厅',
  '厨房',
  '主卧',
  '次卧/儿童房',
  '书房',
  '主卫',
  '公卫',
  '阳台',
  '玄关',
  '衣帽间',
  '茶室',
  '影音室',
  '酒窖',
  '健身房',
  '长辈房',
  '客房'
]

const UNIT_GALLERY_VIDEO_EXT = /\.(mp4|mov|webm|m4v)(\?|#|$)/i

export function isUnitGalleryVideoItem(item) {
  if (item?.mediaType === 'video') return true
  if (item?.mediaType === 'image') return false
  return UNIT_GALLERY_VIDEO_EXT.test(String(item?.url || ''))
}

/** PC `displayName(fileName, room)` */
export function unitGalleryImageName(fileName, space) {
  const base = String(fileName || '图片').replace(/\.[^.]+$/, '') || '图片'
  const room = String(space || '').trim()
  return room ? `${base}-${room}` : base
}

export function unitImageFileLabel(item = {}) {
  const name = String(item.name || '').trim()
  const dash = name.lastIndexOf('-')
  if (dash > 0) return name.slice(0, dash)
  return name || '图片'
}

export function unitImageSpaceTag(item = {}) {
  const space = String(item.space || '').trim()
  if (space) return space
  const name = String(item.name || '')
  const dash = name.lastIndexOf('-')
  return dash > 0 ? name.slice(dash + 1) : ''
}

export function formatUnitGalleryAddressLine(building = {}, folder = {}) {
  const city = String(building.city || '长沙市').replace(/市$/, '') || '长沙'
  const estate = String(building.name || '').trim()
  const room = formatUnitFolderLabel(folder)
  if (!estate) return `${city}·${room}`
  return `${city}·${estate}${room}`
}

export function todayUnitGalleryDate(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`
}

export function nextUnitGalleryImageId(rows) {
  return (Array.isArray(rows) ? rows : []).reduce((max, row) => {
    const n = Number(String(row.id || '').replace(/\D/g, ''))
    return Number.isFinite(n) ? Math.max(max, n) : max
  }, 0) + 1
}

export function appendUnitGalleryImages(entries) {
  const list = Array.isArray(entries) ? entries : []
  if (!list.length) return false
  const all = [...list, ...loadUnitGalleryImages()]
  return saveUnitGalleryImages(all)
}

export function buildUnitGalleryH5ShareLink(building = {}, folder = {}, imageIds = [], baseUrl = 'https://ai.hi-run.net') {
  const root = String(baseUrl || '').replace(/\/$/, '')
  const bid = building.id != null ? String(building.id) : ''
  const fid = folder.id != null ? String(folder.id) : ''
  const ids = (Array.isArray(imageIds) ? imageIds : []).map((id) => encodeURIComponent(id)).join(',')
  return `${root}/h5/demo/building-unit-gallery?buildingId=${encodeURIComponent(bid)}&folderId=${encodeURIComponent(fid)}&imageIds=${ids}`
}

/** 与 PC `BuildingUnitFolderView.shareImagePath` 一致：百科分享只接受 `/public/` 路径 */
export function unitGalleryShareImagePath(url) {
  let raw = String(url || '').split('?')[0].split('#')[0].trim()
  if (!raw) return raw
  if (raw.startsWith('/public/http')) {
    return unitGalleryShareImagePath(raw.slice('/public/'.length))
  }
  if (raw.startsWith('/public/')) return raw
  try {
    if (/^https?:\/\//i.test(raw)) {
      const { pathname } = new URL(raw)
      if (pathname.startsWith('/public/')) return pathname
      for (const marker of ['/images/estate-unit-gallery/', '/videos/estate-unit-gallery/']) {
        const idx = pathname.indexOf(marker)
        if (idx >= 0) return `/public${pathname.slice(idx)}`
      }
    }
  } catch {
    return raw
  }
  if (/^(images|videos)\/estate-unit-gallery\//.test(raw)) return `/public/${raw}`
  if (raw.startsWith('public/')) return `/${raw}`
  return raw
}

/** 小程序 `<image>` / 预览用：公有路径直链，私有封面 URL 带 access_token */
export function unitGalleryImageDisplayUrl(url) {
  const raw = String(url || '').trim()
  if (!raw) return ''
  if (raw.startsWith('data:') || raw.startsWith('wxfile://') || raw.startsWith('/static/')) return raw
  const publicPath = unitGalleryShareImagePath(raw)
  if (publicPath.startsWith('/public/')) return publicMediaUrl(publicPath)
  return mediaUrl(raw)
}

/** 户型图库上传：与 PC `userApi.uploadImage` 返回字段一致，并兼容旧版 uploadCover */
export function pickUnitGalleryUploadUrl(payload) {
  let body = payload
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body)
    } catch {
      return ''
    }
  }
  if (!body || typeof body !== 'object') return ''
  const asset = body.asset || (body.data && body.data.asset)
  return String(
    body.image_url ||
      body.url ||
      body.path ||
      (asset && (asset.image_url || asset.public_url || asset.file_url)) ||
      (body.data && (body.data.image_url || body.data.url)) ||
      ''
  ).trim()
}

export function unitGalleryMediaTypeFromUpload(payload) {
  const body = payload && typeof payload === 'object' ? payload : {}
  if (body.mediaType === 'video') return 'video'
  if (body.mediaType === 'image') return 'image'
  return UNIT_GALLERY_VIDEO_EXT.test(pickUnitGalleryUploadUrl(body)) ? 'video' : 'image'
}

/** 保存到图库记录时优先保留可分享的 `/public/` 相对路径 */
export function normalizeUnitGalleryStoredUrl(url) {
  const publicPath = unitGalleryShareImagePath(url)
  if (publicPath.startsWith('/public/')) return publicPath
  return String(url || '').trim()
}

export function normalizeUnitGalleryLinkUrl(url) {
  const raw = String(url || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw
  return `https://${raw.replace(/^\/+/, '')}`
}

export function filterUnitGalleryFolders(folders, keyword) {
  const rows = Array.isArray(folders) ? folders : []
  const q = String(keyword || '').trim().toLowerCase()
  if (!q) return rows
  return rows.filter((row) => [row.name, row.remark].join(' ').toLowerCase().includes(q))
}

/** 勾选户型图 → `mpEncyclopediaApi.createShare` 请求体（与 PC `shareSelected` 一致） */
export function buildUnitGallerySharePayload(building = {}, folder = {}, picked = [], unitLabel = '') {
  const images = Array.isArray(picked) ? picked : []
  const sheets = images
    .map((item) => ({
      title: String(item.name || unitImageFileLabel(item) || '图片').trim() || '图片',
      url: unitGalleryShareImagePath(item.url)
    }))
    .filter((sheet) => sheet.url && sheet.url.startsWith('/public/'))
  const tab = String(images[0]?.materialType || '').trim()
  const folderLabel = String(folder.name || formatUnitFolderLabel(folder) || '').trim()
  const title = [
    String(building.name || '').trim(),
    folderLabel,
    tab,
    String(unitLabel || '').trim()
  ]
    .filter(Boolean)
    .join('-')
  return {
    title: title || '户型图库',
    parts: [],
    sheets
  }
}

/** 展示名与 UI 稿一致：「1栋202室·236㎡」 */
export function formatUnitFolderLabel(folder = {}) {
  const name = String(folder.name || '').trim()
  if (name) return name.replace(/-/g, '·')
  const buildingNo = String(folder.buildingNo || '').trim()
  const roomNo = String(folder.roomNo || '').trim()
  const area = String(folder.area || '').trim().replace(/㎡$/, '')
  if (buildingNo && roomNo && area) return `${buildingNo}栋${roomNo}室·${area}㎡`
  return '户型图库'
}

/** 与 PC `adminPlatformStore.unitGalleriesForBuilding` + 楼盘名回退。传入 unitId 时只返回该户型的文件夹。 */
export function unitGalleriesForBuilding(building = {}, unitId = '') {
  const all = loadUnitGalleries()
  const id = buildingIdOf(building)
  const estate = String(building.name || '').trim()
  const matched = all.filter((row) => {
    if (id != null && id !== '' && sameBuildingId(row.buildingId, id)) return true
    if (estate && String(row.estate || '').trim() === estate) return true
    return false
  })
  const rows = matched.length
    ? matched.filter((row) => !isFallbackBuildingId(row.buildingId) || row.estate === estate)
    : !estate
      ? []
      : all
          .filter((row) => isFallbackBuildingId(row.buildingId) && String(row.estate || '').trim() === estate)
          .map((row) => ({ ...row, buildingId: id }))
  const unit = String(unitId || '').trim()
  if (!unit) return rows
  return rows.filter((row) => String(row.unitId || '') === unit)
}

export function unitGalleryImagesForFolder(folderId) {
  const id = String(folderId ?? '')
  if (!id) return []
  return loadUnitGalleryImages()
    .filter((row) => String(row.folderId) === id)
    .map((row) => ({
      ...row,
      url: normalizeUnitGalleryStoredUrl(row.url)
    }))
}

/** 将服务端该文件夹图片合并进本地 unitGalleryImages（与案例库拉服务端列表类似） */
export function mergeUnitGalleryImagesFromServer(folderId, serverRows) {
  const fid = String(folderId ?? '').trim()
  if (!fid) return []
  const remote = (Array.isArray(serverRows) ? serverRows : []).map((row) => ({
    ...row,
    url: normalizeUnitGalleryStoredUrl(row.url)
  }))
  const others = loadUnitGalleryImages().filter((row) => String(row.folderId) !== fid)
  saveUnitGalleryImages([...remote, ...others])
  return remote
}

export function mergeUnitGalleriesFromServer(buildingId, unitId, serverRows) {
  const bid = String(buildingId ?? '').trim()
  if (!bid) return []
  const uid = String(unitId ?? '').trim()
  const remote = Array.isArray(serverRows) ? serverRows : []
  const all = loadUnitGalleries()
  const others = all.filter((row) => {
    if (String(row.buildingId) !== bid) return true
    if (!uid) return false
    return String(row.unitId || '') !== uid
  })
  saveUnitGalleries([...remote, ...others])
  return remote
}

export function mergeUnitGalleryLinksFromServer(folderId, serverRows) {
  const fid = String(folderId ?? '').trim()
  if (!fid) return []
  const remote = (Array.isArray(serverRows) ? serverRows : []).map((row) => ({
    ...row,
    url: normalizeUnitGalleryLinkUrl(row.url)
  }))
  const others = loadUnitGalleryLinks().filter((row) => String(row.folderId) !== fid)
  saveUnitGalleryLinks([...remote, ...others])
  return remote
}

export function unitGalleryLinksForFolder(folderId) {
  const id = String(folderId ?? '')
  if (!id) return []
  return loadUnitGalleryLinks()
    .filter((row) => String(row.folderId) === id)
    .map((row) => ({
      ...row,
      url: normalizeUnitGalleryLinkUrl(row.url)
    }))
}

export function findUnitGalleryFolder(folderId) {
  const id = String(folderId ?? '')
  return loadUnitGalleries().find((row) => String(row.id) === id) || null
}

export {
  loadUnitGalleries,
  loadUnitGalleryImages,
  loadUnitGalleryLinks,
  saveUnitGalleries,
  saveUnitGalleryImages,
  saveUnitGalleryLinks
}