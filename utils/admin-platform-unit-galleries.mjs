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

export function buildUnitGalleryH5ShareLink(building = {}, folder = {}, imageIds = [], baseUrl = 'https://ai.hi-run.net') {
  const root = String(baseUrl || '').replace(/\/$/, '')
  const bid = building.id != null ? String(building.id) : ''
  const fid = folder.id != null ? String(folder.id) : ''
  const ids = (Array.isArray(imageIds) ? imageIds : []).map((id) => encodeURIComponent(id)).join(',')
  return `${root}/h5/demo/building-unit-gallery?buildingId=${encodeURIComponent(bid)}&folderId=${encodeURIComponent(fid)}&imageIds=${ids}`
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