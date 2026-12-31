import { buildingIdOf, isFallbackBuildingId, sameBuildingId } from './admin-platform-building-match.mjs'
import {
  loadUnitGalleries,
  loadUnitGalleryImages,
  loadUnitGalleryLinks,
  saveUnitGalleries,
  saveUnitGalleryImages,
  saveUnitGalleryLinks
} from './admin-platform-store.mjs'
import { mediaUrl } from './request.js'
import {
  estateImageOriginalUrl,
  estateImageThumbUrl,
  estatePublicSitePath,
  pathnameFromAbsoluteUrl
} from './estate-public-image.mjs'

export const UNIT_GALLERY_MATERIAL_TABS = ['毛坯图', '效果图', '平面图', '毛坯漫游', '效果漫游']

export const UNIT_GALLERY_FOLDER_TABS = [...UNIT_GALLERY_MATERIAL_TABS]

export const UNIT_GALLERY_SCHEMES = Array.from(
  { length: 10 },
  (_, index) => `方案${String.fromCharCode(65 + index)}`
)

export const DEFAULT_UNIT_GALLERY_SCHEME = UNIT_GALLERY_SCHEMES[0]

export const UNIT_GALLERY_SCHEME_ALL = '全部'

export function normalizeUnitGalleryScheme(raw) {
  const text = String(raw || '').trim()
  return UNIT_GALLERY_SCHEMES.includes(text) ? text : DEFAULT_UNIT_GALLERY_SCHEME
}

export function normalizeUnitGalleryViewScheme(raw) {
  const text = String(raw || '').trim()
  if (!text || text === UNIT_GALLERY_SCHEME_ALL) return UNIT_GALLERY_SCHEME_ALL
  return UNIT_GALLERY_SCHEMES.includes(text) ? text : UNIT_GALLERY_SCHEME_ALL
}

export function unitGallerySchemeOf(row) {
  return normalizeUnitGalleryScheme(row?.scheme)
}

export function unitGalleryImagesForTab(images, activeTab) {
  const tab = String(activeTab || '').trim()
  return (images || []).filter((item) => String(item?.materialType || '') === tab)
}

export function unitGallerySchemesWithTabItems(images, activeTab) {
  const tabRows = unitGalleryImagesForTab(images, activeTab)
  const used = new Set(tabRows.map((row) => unitGallerySchemeOf(row)))
  return UNIT_GALLERY_SCHEMES.filter((scheme) => used.has(scheme))
}

export function unitGallerySchemeGroups(images, activeTab, viewScheme = UNIT_GALLERY_SCHEME_ALL) {
  const tabRows = unitGalleryImagesForTab(images, activeTab)
  const view = normalizeUnitGalleryViewScheme(viewScheme)
  if (view !== UNIT_GALLERY_SCHEME_ALL) {
    const items = tabRows.filter((item) => unitGallerySchemeOf(item) === view)
    return items.length ? [{ scheme: view, items }] : []
  }
  return UNIT_GALLERY_SCHEMES.map((scheme) => ({
    scheme,
    items: tabRows.filter((item) => unitGallerySchemeOf(item) === scheme)
  })).filter((group) => group.items.length)
}

export function unitGalleryFolderId(buildingId, unitId) {
  return `ug-${String(buildingId)}-${String(unitId)}`
}

export function parseUnitGalleryPlanArea(unit = {}) {
  const match = String(unit.area || '').match(/[\d.]+/)
  return match ? match[0] : ''
}

/** 每个户型一个默认图库，跳过图库列表 */
export function ensureUnitGalleryFolderForPlan(building = {}, unit = {}, createdBy = 'system') {
  const buildingId = buildingIdOf(building)
  const unitId = String(unit.id ?? '').trim()
  if (!buildingId || !unitId) return null

  const existing = unitGalleriesForBuilding(building, unitId)
  if (existing.length) return existing[0]

  const area = parseUnitGalleryPlanArea(unit) || '0'
  const id = unitGalleryFolderId(buildingId, unitId)
  const row = {
    id,
    buildingId: String(buildingId),
    estate: String(building.name || '').trim(),
    unitId,
    buildingNo: '1',
    roomNo: unitId.replace(/\D/g, '').slice(-4) || '1',
    area,
    name: area !== '0' ? `图册·${area}㎡` : `图册·${unitId}`,
    remark: '',
    createdBy,
    createdAt: new Date().toISOString()
  }
  const all = loadUnitGalleries()
  all.unshift(row)
  saveUnitGalleries(all)
  return row
}

export function folderHasMaterialTypeInSummary(materialByFolder, folderId, materialType) {
  const fid = String(folderId || '')
  const tab = String(materialType || '').trim()
  if (!fid || !tab) return false
  const map = materialByFolder && typeof materialByFolder === 'object' ? materialByFolder : null
  if (!map) return false
  const types = map[fid]
  return Array.isArray(types) && types.includes(tab)
}

export function folderHasMaterialType(folderId, materialType) {
  const fid = String(folderId || '')
  const tab = String(materialType || '').trim()
  if (!fid || !tab) return false
  if (unitGalleryImagesForFolder(fid).some((row) => String(row.materialType || '') === tab)) {
    return true
  }
  return unitGalleryLinksForFolder(fid).some((row) => String(row.materialType || '') === tab)
}

export function unitGalleryFolderIdForUnit(building, unit) {
  const unitId = unit && unit.id != null ? String(unit.id) : ''
  if (!building || !unitId) return ''
  const folders = unitGalleriesForBuilding(building, unitId)
  if (folders[0] && folders[0].id != null) return String(folders[0].id)
  const buildingId = buildingIdOf(building)
  if (!buildingId) return ''
  return unitGalleryFolderId(buildingId, unitId)
}

export function unitMaterialHasContentForUnit(building, materialByFolder, unit, materialType) {
  if (!building || !unit) return false
  const folderId = unitGalleryFolderIdForUnit(building, unit)
  if (!folderId) return false
  if (folderHasMaterialTypeInSummary(materialByFolder, folderId, materialType)) return true
  return folderHasMaterialType(folderId, materialType)
}

export function unitGalleryMaterialNeedsSpace(materialType) {
  const tab = String(materialType || '').trim()
  return tab === '毛坯图' || tab === '效果图'
}

export function unitGalleryIsRoamingMaterial(materialType) {
  const tab = String(materialType || '').trim()
  return tab === '毛坯漫游' || tab === '效果漫游'
}

/** 与 PC `web/src/constants/unitGalleryUploadRules.js` 同源 */
export function unitGalleryUploadAllowedMediaKinds(materialType) {
  const tab = String(materialType || '').trim()
  if (unitGalleryIsRoamingMaterial(tab)) return new Set()
  if (tab === '毛坯图' || tab === '效果图') return new Set(['image', 'video'])
  if (tab === '平面图') return new Set(['image', 'video', 'pdf', 'cad'])
  return new Set()
}

export function unitGalleryUploadFieldHint(materialType) {
  const tab = String(materialType || '').trim()
  if (tab === '毛坯图' || tab === '效果图') return '图片 / 视频'
  if (tab === '平面图') return '图片 / 视频 / CAD / PDF'
  return ''
}

/** 与 PC `web/src/constants/unitGalleryUploadRules.js` 同源 */
export const UNIT_GALLERY_IMAGE_MAX_BYTES = 20 * 1024 * 1024
export const UNIT_GALLERY_VIDEO_MAX_BYTES = 200 * 1024 * 1024
export const UNIT_GALLERY_DOC_MAX_BYTES = 500 * 1024 * 1024

export function unitGalleryUploadSizeHint(materialType) {
  const tab = String(materialType || '').trim()
  if (tab === '毛坯图' || tab === '效果图' || tab === '平面图') {
    return '图片≤20MB、视频≤200MB'
  }
  return ''
}

export function mediaKindFromUploadPicker(fileOrSlot) {
  const explicit = String(fileOrSlot?.kind || '').toLowerCase()
  if (explicit) return explicit
  if (fileOrSlot?.fileType === 'video') return 'video'
  const name = String(fileOrSlot?.name || fileOrSlot?.path || fileOrSlot?.tempFilePath || '')
  if (UNIT_GALLERY_VIDEO_EXT.test(name)) return 'video'
  return officeKindFromFileName(name) || 'image'
}

/** wx.chooseMedia 返回值在 iOS 上 path 常无扩展名，需结合 fileType / duration 判断 */
export function mediaKindFromChooseMediaFile(file) {
  if (!file || typeof file !== 'object') return 'image'
  if (file.fileType === 'video') return 'video'
  const duration = Number(file.duration)
  if (Number.isFinite(duration) && duration > 0) return 'video'
  const path = file.tempFilePath || file.path || ''
  return mediaKindFromUploadPicker({
    fileType: file.fileType,
    path,
    tempFilePath: path,
    name: file.name,
    size: file.size
  })
}

export function unitGalleryUploadSizeLimitBytes(kind) {
  const mediaKind = String(kind || '').toLowerCase()
  if (mediaKind === 'video') return UNIT_GALLERY_VIDEO_MAX_BYTES
  if (mediaKind === 'image') return UNIT_GALLERY_IMAGE_MAX_BYTES
  if (['pdf', 'word', 'excel', 'ppt', 'cad'].includes(mediaKind)) return UNIT_GALLERY_DOC_MAX_BYTES
  return 0
}

export function unitGalleryUploadTooLargeMessage(kind) {
  const mediaKind = String(kind || '').toLowerCase()
  if (mediaKind === 'video') return '视频大小不能超过 200MB'
  if (mediaKind === 'image') return '图片大小不能超过 20MB'
  if (['pdf', 'word', 'excel', 'ppt', 'cad'].includes(mediaKind)) return '文件大小不能超过 500MB'
  return '文件过大'
}

export function unitGalleryUploadFileWithinSizeLimit(fileOrSlot) {
  const kind = mediaKindFromUploadPicker(fileOrSlot)
  const limit = unitGalleryUploadSizeLimitBytes(kind)
  const size = Number(fileOrSlot?.size || 0)
  if (!limit || !size) return true
  return size <= limit
}

export function unitGalleryItemIsShareable(item) {
  if (unitGalleryIsRoamingMaterial(item?.materialType)) return false
  if (String(item?.mediaType || '').toLowerCase() === 'link') return false
  const kind = normalizeUnitGalleryMediaType(item)
  return kind === 'image' || kind === 'video'
}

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
const UNIT_GALLERY_PDF_EXT = /\.pdf(\?|#|$)/i
const UNIT_GALLERY_WORD_EXT = /\.docx?(\?|#|$)/i
const UNIT_GALLERY_EXCEL_EXT = /\.xls[x]?(\?|#|$)/i
const UNIT_GALLERY_PPT_EXT = /\.pptx?(\?|#|$)/i
const UNIT_GALLERY_CAD_EXT = /\.(dwg|dxf)(\?|#|$)/i
const UNIT_GALLERY_VIDEO_PATH = /\/videos\/estate-unit-gallery\//i
const UNIT_GALLERY_IMAGE_PATH = /\/images\/estate-unit-gallery\//i
const UNIT_GALLERY_FILE_PATH = /\/files\/estate-unit-gallery\//i

const DOC_MEDIA_KINDS = new Set(['pdf', 'word', 'excel', 'ppt', 'cad'])

export const UNIT_GALLERY_DOC_LABELS = {
  pdf: 'PDF',
  word: 'Word',
  excel: 'Excel',
  ppt: 'PPT',
  cad: 'CAD'
}

/** 与 PC `unitGalleryDocumentIconUrl` 同源彩色图标（static SVG） */
export const UNIT_GALLERY_DOC_ICON_SRC = {
  pdf: '/static/file-type-icons/pdf.svg',
  word: '/static/file-type-icons/word.svg',
  excel: '/static/file-type-icons/spreadsheet.svg',
  ppt: '/static/file-type-icons/ppt.svg',
  cad: '/static/file-type-icons/cad.svg'
}

export function unitGalleryDocumentLabel(kind) {
  return UNIT_GALLERY_DOC_LABELS[kind] || '文档'
}

export function unitGalleryDocumentIconSrc(kind) {
  return UNIT_GALLERY_DOC_ICON_SRC[kind] || UNIT_GALLERY_DOC_ICON_SRC.pdf
}

export function normalizeUnitGalleryMediaType(item = {}) {
  const raw =
    item.mediaType != null
      ? item.mediaType
      : item.media_type != null
        ? item.media_type
        : ''
  const explicit = String(raw || '').trim().toLowerCase()
  if (['image', 'video', 'pdf', 'word', 'excel', 'ppt', 'cad'].includes(explicit)) return explicit
  const url = String(item.url || '')
  if (UNIT_GALLERY_VIDEO_PATH.test(url)) return 'video'
  if (UNIT_GALLERY_IMAGE_PATH.test(url)) return 'image'
  if (UNIT_GALLERY_CAD_EXT.test(url)) return 'cad'
  if (UNIT_GALLERY_PDF_EXT.test(url)) return 'pdf'
  if (UNIT_GALLERY_WORD_EXT.test(url)) return 'word'
  if (UNIT_GALLERY_EXCEL_EXT.test(url)) return 'excel'
  if (UNIT_GALLERY_PPT_EXT.test(url)) return 'ppt'
  if (UNIT_GALLERY_FILE_PATH.test(url)) return 'pdf'
  if (UNIT_GALLERY_VIDEO_EXT.test(url)) return 'video'
  return 'image'
}

export function unitGalleryRowMediaUrl(row = {}) {
  const candidates = [row.url, row.image, row.imageUrl, row.image_url, row.fileUrl, row.file_url]
  for (const value of candidates) {
    const text = String(value || '').trim()
    if (text) return text
  }
  return ''
}

function unitGallerySharePathReady(url) {
  const path = unitGalleryShareImagePath(url)
  return Boolean(path && path.startsWith('/public/'))
}

export function normalizeUnitGalleryImageRow(row = {}) {
  const url = normalizeUnitGalleryStoredUrl(unitGalleryRowMediaUrl(row))
  return {
    ...row,
    url,
    mediaType: normalizeUnitGalleryMediaType({ ...row, url })
  }
}

export function isUnitGalleryVideoItem(item) {
  return normalizeUnitGalleryMediaType(item) === 'video'
}

export function isUnitGalleryDocumentItem(item) {
  return DOC_MEDIA_KINDS.has(normalizeUnitGalleryMediaType(item))
}

export function isUnitGalleryPdfItem(item) {
  return normalizeUnitGalleryMediaType(item) === 'pdf'
}

export function isUnitGalleryImageItem(item) {
  return normalizeUnitGalleryMediaType(item) === 'image'
}

export function parseUnitGallerySpaceSequence(name, space) {
  const label = String(name || '').trim()
  const room = String(space || '').trim()
  if (!room || !label.startsWith(room)) return 0
  const suffix = label.slice(room.length)
  const matched = /^(\d+)$/.exec(suffix)
  return matched ? Number(matched[1]) : 0
}

function unitGalleryRowsForScheme(rows, scheme) {
  const target = normalizeUnitGalleryScheme(scheme)
  return (Array.isArray(rows) ? rows : []).filter(
    (row) => row && typeof row === 'object' && normalizeUnitGalleryScheme(row.scheme) === target
  )
}

export function maxUnitGallerySpaceSequence(rows, space, materialType, scheme) {
  const room = String(space || '').trim()
  const type = String(materialType || '').trim()
  if (!room || !type) return 0
  const scoped =
    scheme != null && String(scheme).trim() ? unitGalleryRowsForScheme(rows, scheme) : rows
  let max = 0
  for (const row of Array.isArray(scoped) ? scoped : []) {
    if (String(row.materialType || '').trim() !== type) continue
    const rowSpace = String(row.space || '').trim()
    if (rowSpace && rowSpace !== room) continue
    max = Math.max(max, parseUnitGallerySpaceSequence(row.name, room))
  }
  return max
}

function unitGalleryFileNamePrefix(materialType) {
  const type = String(materialType || '').trim()
  if (type === '平面图') return '平面'
  return type || '素材'
}

function maxUnitGalleryTypeSequence(rows, materialType, scheme) {
  const type = String(materialType || '').trim()
  if (!type) return 0
  const prefix = unitGalleryFileNamePrefix(type)
  const scoped =
    scheme != null && String(scheme).trim() ? unitGalleryRowsForScheme(rows, scheme) : rows
  let max = 0
  for (const row of Array.isArray(scoped) ? scoped : []) {
    if (String(row.materialType || '').trim() !== type) continue
    const label = String(row.name || '').trim()
    for (const head of [prefix, type]) {
      const matched = new RegExp(`^${head}(\\d+)$`).exec(label)
      if (matched) max = Math.max(max, Number(matched[1]))
    }
  }
  return max
}

function parseUnitGalleryTypeSequence(name, materialType) {
  const type = String(materialType || '').trim()
  const label = String(name || '').trim()
  if (!type || !label) return 0
  const prefix = unitGalleryFileNamePrefix(type)
  for (const head of [prefix, type]) {
    const matched = new RegExp(`^${head}(\\d+)$`).exec(label)
    if (matched) return Number(matched[1])
  }
  return 0
}

/** 按文件夹 + 方案 + 类型 (+ 空间) 重新编号展示名 */
export function renumberUnitGalleryImageNames(rows) {
  if (!Array.isArray(rows)) return []
  const groupKey = (row) =>
    [
      String(row.folderId || ''),
      normalizeUnitGalleryScheme(row.scheme),
      String(row.materialType || '').trim(),
      unitGalleryMaterialNeedsSpace(row.materialType) ? String(row.space || '').trim() : ''
    ].join('\0')

  const groups = new Map()
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const key = groupKey(row)
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(row)
  }

  const byId = new Map(rows.map((row) => [String(row.id), { ...row }]))
  for (const list of groups.values()) {
    const sample = list[0]
    const type = String(sample.materialType || '').trim()
    const room = unitGalleryMaterialNeedsSpace(type) ? String(sample.space || '').trim() : ''
    const sorted = [...list].sort((a, b) => {
      const sa = room ? parseUnitGallerySpaceSequence(a.name, room) : parseUnitGalleryTypeSequence(a.name, type)
      const sb = room ? parseUnitGallerySpaceSequence(b.name, room) : parseUnitGalleryTypeSequence(b.name, type)
      if (sa !== sb) return sa - sb
      return String(a.id || '').localeCompare(String(b.id || ''))
    })
    sorted.forEach((row, index) => {
      const name = room
        ? `${room}${index + 1}`
        : `${unitGalleryFileNamePrefix(type)}${index + 1}`
      const current = byId.get(String(row.id))
      if (current) current.name = name
    })
  }
  return rows.map((row) => byId.get(String(row.id)) || row)
}

/** 毛坯/效果图：同方案内同空间「客厅1」…；平面图等无空间类型：「平面1」… */
export function nextUnitGallerySpaceFileNames({ space, materialType, existingRows, count, scheme }) {
  const total = Math.max(1, Number(count) || 1)
  const room = String(space || '').trim()
  const type = String(materialType || '').trim()
  if (!room || !unitGalleryMaterialNeedsSpace(materialType)) {
    const prefix = unitGalleryFileNamePrefix(type)
    const start = maxUnitGalleryTypeSequence(existingRows, type, scheme)
    return Array.from({ length: total }, (_, i) => `${prefix}${start + i + 1}`)
  }
  const start = maxUnitGallerySpaceSequence(existingRows, room, type, scheme)
  return Array.from({ length: total }, (_, i) => `${room}${start + i + 1}`)
}

/** PC `displayName(fileName, room)` — 旧逻辑，新上传请用 `nextUnitGallerySpaceFileNames` */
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

/** 与 PC 户型图库链接 uploadedAt / updatedAt 一致 */
export function unitGalleryLinkTimestamp(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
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

/** 与后端 `public_storage_site_path` / PC `shareImagePath` 一致 */
export function unitGalleryShareImagePath(url) {
  let raw = String(url || '').split('?')[0].split('#')[0].trim()
  if (!raw) return raw
  for (let i = 0; i < 8; i += 1) {
    const next = unitGalleryShareImagePathOnce(raw)
    if (next === raw) break
    raw = next
  }
  const site = estatePublicSitePath(raw)
  if (site && site.startsWith('/public/')) return site
  return raw
}

function unitGalleryShareImagePathOnce(raw) {
  if (raw.startsWith('/public/http://') || raw.startsWith('/public/https://')) {
    return unitGalleryShareImagePathOnce(raw.slice('/public/'.length))
  }
  if (raw.startsWith('/public/')) return raw
  // 小程序真机（尤其鸿蒙）不一定有可构造的 URL，不能靠 new URL 才能分享。
  const publicIdx = raw.indexOf('/public/')
  if (publicIdx >= 0) return raw.slice(publicIdx)
  for (const marker of [
    '/images/estate-unit-gallery/',
    '/videos/estate-unit-gallery/',
    '/files/estate-unit-gallery/'
  ]) {
    const idx = raw.indexOf(marker)
    if (idx >= 0) return `/public${raw.slice(idx)}`
  }
  if (/^(images|videos|files)\//.test(raw)) return `/public/${raw.replace(/^\/+/, '')}`
  if (/^(images|videos|files)\/estate-unit-gallery\//.test(raw)) return `/public/${raw}`
  if (raw.startsWith('public/')) return `/${raw}`
  return raw
}

function unitGalleryImageRow(input) {
  if (input && typeof input === 'object' && !Array.isArray(input)) return input
  return { url: String(input || '').trim() }
}

/** 网格用 WebP 缩略图（``thumbnail_file_url``）；预览用 {@link unitGalleryImageOriginalUrl} 原图 */
export function unitGalleryImageDisplayUrl(itemOrUrl, baseUrl = '') {
  const item = unitGalleryImageRow(itemOrUrl)
  const thumb =
    item.thumbnail_file_url ||
    item.thumbnail_url ||
    item.thumb_url ||
    ''
  if (thumb) return mediaUrl(thumb)
  const raw = String(item.url || '').trim()
  if (!raw) return ''
  if (raw.startsWith('data:') || raw.startsWith('wxfile://') || raw.startsWith('/static/')) return raw
  const publicPath = unitGalleryShareImagePath(raw)
  if (publicPath.startsWith('/public/')) return estateImageThumbUrl(publicPath, 480, baseUrl)
  return mediaUrl(raw)
}

export function unitGalleryImageOriginalUrl(url, baseUrl = '') {
  const raw = String(url || '').trim()
  if (!raw) return ''
  if (raw.startsWith('data:') || raw.startsWith('wxfile://') || raw.startsWith('/static/')) return raw
  const publicPath = unitGalleryShareImagePath(raw)
  if (publicPath.startsWith('/public/')) return estateImageOriginalUrl(publicPath, baseUrl)
  return mediaUrl(raw)
}

function pickFirstUploadUrl(...values) {
  for (const value of values) {
    const text = String(value || '').trim()
    if (text) return text
  }
  return ''
}

/** 户型图库上传：与 PC `uploadUnitGalleryMedia`、MP `unit-gallery-images/upload` 返回字段一致 */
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
  const data = body.data && typeof body.data === 'object' && !Array.isArray(body.data) ? body.data : null
  const asset = body.asset || (data && data.asset)
  return pickFirstUploadUrl(
    body.public_path,
    body.public_url,
    body.publicPath,
    body.image_url,
    body.url,
    body.path,
    data && data.public_path,
    data && data.public_url,
    data && data.image_url,
    data && data.url,
    asset && asset.public_path,
    asset && asset.public_url,
    asset && asset.image_url,
    asset && asset.file_url
  )
}

/** 上传响应 → 图库记录用 `/public/...` 相对路径（与 PC `normalizeUnitGalleryStoredUrl` 一致） */
export function unitGalleryUploadStoredUrl(payload) {
  const picked = pickUnitGalleryUploadUrl(payload)
  if (!picked) return ''
  const normalized = normalizeUnitGalleryStoredUrl(picked)
  if (normalized.startsWith('/public/')) return normalized
  const fromShare = unitGalleryShareImagePath(picked)
  if (fromShare.startsWith('/public/')) return fromShare
  const pathname = pathnameFromAbsoluteUrl(picked)
  if (pathname.startsWith('/public/')) return pathname
  return ''
}

export function unitGalleryMediaTypeFromUpload(payload) {
  const body = payload && typeof payload === 'object' ? payload : {}
  const rawType = String(body.mediaType || body.media_type || '').toLowerCase()
  if (['image', 'video', 'pdf', 'word', 'excel', 'ppt', 'cad'].includes(rawType)) return rawType
  const uploadedUrl = pickUnitGalleryUploadUrl(body)
  if (UNIT_GALLERY_CAD_EXT.test(uploadedUrl)) return 'cad'
  if (UNIT_GALLERY_PDF_EXT.test(uploadedUrl)) return 'pdf'
  if (UNIT_GALLERY_WORD_EXT.test(uploadedUrl)) return 'word'
  if (UNIT_GALLERY_EXCEL_EXT.test(uploadedUrl)) return 'excel'
  if (UNIT_GALLERY_PPT_EXT.test(uploadedUrl)) return 'ppt'
  if (UNIT_GALLERY_FILE_PATH.test(uploadedUrl)) return 'pdf'
  return UNIT_GALLERY_VIDEO_EXT.test(uploadedUrl) ? 'video' : 'image'
}

export function unitGalleryOpenDocumentFileType(item = {}) {
  const kind = normalizeUnitGalleryMediaType(item)
  const url = String(item.url || '')
  const ext = url.toLowerCase().match(/\.([a-z0-9]+)(?:\?|#|$)/)
  const tail = ext && ext[1] ? ext[1] : ''
  if (kind === 'pdf') return 'pdf'
  if (kind === 'word') return tail === 'doc' ? 'doc' : 'docx'
  if (kind === 'excel') return tail === 'xls' ? 'xls' : 'xlsx'
  if (kind === 'ppt') return tail === 'ppt' ? 'ppt' : 'pptx'
  if (kind === 'cad') return tail === 'dxf' ? 'dxf' : 'dwg'
  return 'pdf'
}

export function isUnitGalleryCadItem(item) {
  return normalizeUnitGalleryMediaType(item) === 'cad'
}

export function officeKindFromFileName(name = '') {
  const lower = String(name || '').toLowerCase()
  if (lower.endsWith('.pdf')) return 'pdf'
  if (/\.docx?$/.test(lower)) return 'word'
  if (/\.xlsx?$/.test(lower)) return 'excel'
  if (/\.pptx?$/.test(lower)) return 'ppt'
  if (/\.(dwg|dxf)$/.test(lower)) return 'cad'
  return ''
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

export function filterUnitGalleryFolders(folders, keyword, building = {}) {
  const rows = Array.isArray(folders) ? folders : []
  const q = String(keyword || '').trim().toLowerCase()
  if (!q) return rows
  return rows.filter((row) =>
    [
      row.name,
      row.remark,
      row.buildingNo,
      row.roomNo,
      row.area,
      formatUnitFolderLabel(row),
      formatUnitGalleryAddressLine(building, row)
    ]
      .join(' ')
      .toLowerCase()
      .includes(q)
  )
}

/** 分享标题建面，如 folder.area / 「图册·251.0㎡」→ `251` */
export function unitGalleryShareAreaSqm(folder = {}) {
  let n = Number.NaN
  const areaRaw = String(folder.area ?? '')
    .trim()
    .replace(/㎡/g, '')
  if (areaRaw) n = parseFloat(areaRaw)
  if (!Number.isFinite(n) || n <= 0) {
    const name = String(folder.name || '')
    const match = name.match(/([\d.]+)\s*㎡/)
    if (match) n = parseFloat(match[1])
  }
  if (!Number.isFinite(n) || n <= 0) return ''
  if (Number.isInteger(n)) return String(n)
  return String(n).replace(/\.0+$/, '')
}

/**
 * 户型图库 H5/微信分享标题：`保利天瑞251㎡装修案例效果图`；
 * 跨素材类型勾选时为 `…装修案例参考`。
 */
export function buildUnitGalleryShareTitle(building = {}, folder = {}, picked = []) {
  const estate = String(building.name || building.estate || '').trim()
  const area = unitGalleryShareAreaSqm(folder)
  const head = `${estate}${area ? `${area}㎡` : ''}装修案例`
  const images = Array.isArray(picked) ? picked : []
  const types = [
    ...new Set(
      images
        .map((item) => String(item.materialType || '').trim())
        .filter(Boolean)
    )
  ]
  const suffix = types.length === 1 ? types[0] : '参考'
  const title = `${head}${suffix}`
  return title || '装修案例参考'
}

/** 分享前诊断：为何勾选项无法进入百科分享 sheets */
export function unitGalleryShareSelectionDiagnostics(picked = []) {
  const rows = Array.isArray(picked) ? picked : []
  let unsupported = 0
  let badUrl = 0
  let shareable = 0
  for (const item of rows) {
    if (!unitGalleryItemIsShareable(item)) {
      unsupported += 1
      continue
    }
    const path = unitGalleryShareImagePath(unitGalleryRowMediaUrl(item))
    if (path && path.startsWith('/public/')) shareable += 1
    else badUrl += 1
  }
  return { total: rows.length, shareable, unsupported, badUrl }
}

export function unitGalleryShareEmptyToast(diagnostics = {}) {
  const total = Number(diagnostics.total) || 0
  const shareable = Number(diagnostics.shareable) || 0
  const unsupported = Number(diagnostics.unsupported) || 0
  const badUrl = Number(diagnostics.badUrl) || 0
  if (!total) return '请选择要分享的素材'
  if (shareable > 0) return ''
  if (unsupported === total) {
    return '所选均为漫游或平面文档，分享页仅支持图片与视频，请改选毛坯图/效果图中的素材'
  }
  if (unsupported > 0 && badUrl > 0) {
    return `已选 ${total} 项：${unsupported} 项漫游/文档不可分享，其余地址无效，请只勾选已上传的图片或视频`
  }
  if (unsupported > 0) {
    return `已选 ${total} 项，其中 ${unsupported} 项为漫游/文档不可分享；请取消勾选或另选图片/视频`
  }
  if (badUrl > 0) {
    return '所选图片/视频未写入公有图库，请在本页重新上传后再分享'
  }
  return '分享链接仅支持图片与视频，请勾选对应素材或确认已上传至公有存储'
}

/** 勾选户型图 → `mpEncyclopediaApi.createShare` 请求体（与 PC `shareSelected` 一致） */
export function buildUnitGallerySharePayload(building = {}, folder = {}, picked = [], unitLabel = '') {
  void unitLabel
  const images = Array.isArray(picked) ? picked : []
  const sheets = images
    .filter((item) => unitGalleryItemIsShareable(item))
    .map((item) => {
      const media = normalizeUnitGalleryMediaType(item)
      const kind = media === 'video' ? 'video' : 'image'
      return {
        title: String(item.name || unitImageFileLabel(item) || '图片').trim() || '图片',
        url: unitGalleryShareImagePath(unitGalleryRowMediaUrl(item)),
        kind
      }
    })
    .filter((sheet) => sheet.url && sheet.url.startsWith('/public/'))
  return {
    title: buildUnitGalleryShareTitle(building, folder, images),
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

function unitGalleryListRowKey(row) {
  if (row?.id != null && row.id !== '') return String(row.id)
  const url = normalizeUnitGalleryStoredUrl(row?.url)
  return url || ''
}

function unitGalleryRowRevision(row) {
  const updated = String(row?.updatedAt || '')
  const uploaded = String(row?.uploadedAt || '')
  return updated > uploaded ? updated : uploaded
}

function pickPreferredUnitGalleryMergeRow(existing, incoming) {
  const left = normalizeUnitGalleryImageRow(existing)
  const right = normalizeUnitGalleryImageRow(incoming)
  const leftReady = unitGallerySharePathReady(unitGalleryRowMediaUrl(left))
  const rightReady = unitGallerySharePathReady(unitGalleryRowMediaUrl(right))
  if (leftReady && !rightReady) return left
  if (rightReady && !leftReady) return right
  return unitGalleryRowRevision(right) > unitGalleryRowRevision(left) ? right : left
}

function mergeUnitGalleryFolderRows(local, remote) {
  const byKey = new Map()
  for (const row of [...(local || []), ...(remote || [])]) {
    const key = unitGalleryListRowKey(row)
    if (!key) continue
    const existing = byKey.get(key)
    if (!existing) {
      byKey.set(key, row)
      continue
    }
    byKey.set(key, pickPreferredUnitGalleryMergeRow(existing, row))
  }
  const merged = []
  const seen = new Set()
  for (const row of [...(remote || []), ...(local || [])]) {
    const key = unitGalleryListRowKey(row)
    if (!key || seen.has(key)) continue
    seen.add(key)
    merged.push(byKey.get(key))
  }
  return merged
}

export function unitGalleryImagesForFolder(folderId) {
  const id = String(folderId ?? '')
  if (!id) return []
  return loadUnitGalleryImages()
    .filter((row) => String(row.folderId) === id)
    .map((row) =>
      normalizeUnitGalleryImageRow({
        ...row,
        url: normalizeUnitGalleryStoredUrl(row.url)
      })
    )
}

/** 将服务端该文件夹图片合并进本地 unitGalleryImages（与案例库拉服务端列表类似） */
export function mergeUnitGalleryImagesFromServer(folderId, serverRows) {
  const fid = String(folderId ?? '').trim()
  if (!fid) return []
  const remote = (Array.isArray(serverRows) ? serverRows : []).map((row) =>
    normalizeUnitGalleryImageRow({
      ...row,
      url: normalizeUnitGalleryStoredUrl(row.url)
    })
  )
  const localFolder = loadUnitGalleryImages().filter((row) => String(row.folderId) === fid)
  const mergedFolder = mergeUnitGalleryFolderRows(localFolder, remote)
  const others = loadUnitGalleryImages().filter((row) => String(row.folderId) !== fid)
  saveUnitGalleryImages([...mergedFolder, ...others])
  return mergedFolder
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
  const localFolder = loadUnitGalleryLinks().filter((row) => String(row.folderId) === fid)
  const mergedFolder = mergeUnitGalleryFolderRows(localFolder, remote)
  const others = loadUnitGalleryLinks().filter((row) => String(row.folderId) !== fid)
  saveUnitGalleryLinks([...mergedFolder, ...others])
  return mergedFolder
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
