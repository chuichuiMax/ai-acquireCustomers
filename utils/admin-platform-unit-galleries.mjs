import { buildingIdOf, isFallbackBuildingId, sameBuildingId } from './admin-platform-building-match.mjs'
import {
  loadUnitGalleries,
  loadUnitGalleryImages,
  saveUnitGalleries,
  saveUnitGalleryImages
} from './admin-platform-store.mjs'

export const UNIT_GALLERY_MATERIAL_TABS = ['毛坯图', '效果图', '平面图']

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

/** 与 PC `BuildingUnitFolderView.shareImagePath`：分享落库需 `/public/` 或小程序封面上传地址 */
export function unitGalleryShareImagePath(url) {
  const raw = String(url || '').trim().split('?')[0].split('#')[0]
  if (raw.startsWith('/public/')) return raw
  if (/^\/api\/mp\/content\/covers\/[0-9a-f-]{36}\/file$/i.test(raw)) return raw
  try {
    if (/^https?:\/\//i.test(raw)) {
      const { pathname } = new URL(raw)
      if (pathname.startsWith('/public/')) return pathname
      if (/^\/api\/mp\/content\/covers\/[0-9a-f-]{36}\/file$/i.test(pathname)) return pathname
    }
  } catch {
    return ''
  }
  return ''
}

function unitGalleryToShareSheet(item) {
  if (!item || typeof item !== 'object') return null
  const url = unitGalleryShareImagePath(item.url)
  if (!url) return null
  const materialType = String(item.materialType || '').trim()
  return {
    title: String(item.name || '').trim() || '图片',
    url,
    material_type: materialType || undefined
  }
}

export function buildUnitGallerySheetGroups(picked) {
  const rows = Array.isArray(picked) ? picked : []
  return UNIT_GALLERY_MATERIAL_TABS.map((label) => ({
    label,
    sheets: rows
      .filter((item) => item.materialType === label)
      .map(unitGalleryToShareSheet)
      .filter(Boolean)
  })).filter((group) => group.sheets.length)
}

/** 与 PC 户型图库 `encyclopediaApi.createShare` 请求体一致 */
export function buildUnitGallerySharePayload(building = {}, folder = {}, picked = [], unitLabel = '') {
  const sheetGroups = buildUnitGallerySheetGroups(picked)
  const sheets = sheetGroups.flatMap((group) => group.sheets)
  const area = folder.area != null && String(folder.area).trim() ? `${folder.area}㎡` : ''
  const layout = String(unitLabel || folder.remark || '').trim()
  const buildingName = String(building.name || '').trim()
  const title =
    buildingName && area ? `${buildingName}建面${folder.area}㎡` : buildingName || String(folder.name || '').trim() || '户型图库'
  const heroCaption = [layout, picked[0]?.name].filter(Boolean).join(' · ')
  return {
    title,
    parts: [],
    sheets,
    sheet_groups: sheetGroups,
    unit_gallery: {
      building_name: buildingName,
      folder_name: String(folder.name || '').trim(),
      area,
      layout,
      hero_caption: heroCaption
    },
    hide_brand: true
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
  return loadUnitGalleryImages().filter((row) => String(row.folderId) === id)
}

export function findUnitGalleryFolder(folderId) {
  const id = String(folderId ?? '')
  return loadUnitGalleries().find((row) => String(row.id) === id) || null
}

export { loadUnitGalleries, loadUnitGalleryImages, saveUnitGalleries, saveUnitGalleryImages }