/**
 * 与 PC `web/src/utils/adminPlatformStore.js` 联动（同城域演示 / 将来服务端同步）。
 *
 * | 数据集       | storage key                              | PC 存储        |
 * |-------------|------------------------------------------|----------------|
 * | 楼盘列表     | cs-admin-platform-buildings-v2           | localStorage   |
 * | 鸿扬百科     | cs-admin-platform-wiki-v1                | localStorage   |
 * | 产品方案     | cs-admin-platform-plans-v1               | localStorage   |
 * | 楼盘动态     | cs-admin-platform-building-news-v1       | localStorage   |
 * | 动态配图     | cs-admin-platform-building-news-media-v1 | sessionStorage*|
 * | 扫楼         | cs-admin-platform-building-sweeps-v1     | localStorage   |
 *
 * *PC 动态配图为 sessionStorage；小程序为 uni.storage，键名一致便于 bundle 同步。
 * 打包/解包见 `admin-platform-pc-bundle.mjs`。
 */
import { buildingListAreaRange, buildingListSaleStatus } from './admin-platform-buildings.mjs'
import { dedupeBuildingSweepBlocks } from './building-sweep-blocks.mjs'
import {
  BUILDING_NEWS_SEED,
  BUILDING_SEED,
  BUILDING_SWEEP_SEED,
  BUILDING_SWEEP_BLOCK_SEED,
  PRODUCT_PLAN_SEED,
  UNIT_GALLERY_IMAGE_SEED,
  UNIT_GALLERY_SEED,
  WIKI_FILE_SEED,
  WIKI_SEED
} from './admin-platform-seed.mjs'
import { buildingIdOf, isFallbackBuildingId } from './admin-platform-building-match.mjs'
import { isPersistableNewsMediaUrl, sanitizeNewsMediaPreviews } from './admin-platform-news.mjs'
export { ADMIN_PLATFORM_STORAGE_KEYS } from './admin-platform-storage-keys.mjs'
import { ADMIN_PLATFORM_STORAGE_KEYS } from './admin-platform-storage-keys.mjs'

/** PC 后台路由（测试 / 线上 web 同源路径） */
export const ADMIN_PLATFORM_PC_PATHS = Object.freeze({
  buildings: '/admin-platform/buildings',
  encyclopedia: '/admin-platform/encyclopedia',
  records: '/content/history'
})

function readJson(key, fallback) {
  try {
    const raw = uni.getStorageSync(key)
    if (!raw) return JSON.parse(JSON.stringify(fallback))
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? parsed : JSON.parse(JSON.stringify(fallback))
  } catch {
    return JSON.parse(JSON.stringify(fallback))
  }
}

function writeJson(key, value) {
  try {
    uni.setStorageSync(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

function readRecord(key, fallback) {
  try {
    const raw = uni.getStorageSync(key)
    if (!raw) return JSON.parse(JSON.stringify(fallback))
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : JSON.parse(JSON.stringify(fallback))
  } catch {
    return JSON.parse(JSON.stringify(fallback))
  }
}

function writeRecord(key, value) {
  try {
    uni.setStorageSync(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function normalizeBuildingRow(row = {}) {
  const units = row.unitCount ?? row.designUnits ?? 0
  return {
    ...row,
    designUnits: row.designUnits ?? units,
    buildingUnits: row.buildingUnits ?? units,
    completedUnits: row.completedUnits ?? units,
    developer: row.developer || '长沙润湘置业开发有限公司',
    propertyCompany: row.propertyCompany || '暂无资料',
    pricePerSqm: row.pricePerSqm || '8500',
    province: row.province || '湖南省',
    city: row.city || '长沙市',
    district: row.district || '—',
    propertyKind: row.propertyKind || '住宅',
    saleStatus: buildingListSaleStatus(row),
    areaRange: buildingListAreaRange(row),
    layout: row.layout || ''
  }
}

export function loadBuildings() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.buildings, BUILDING_SEED).map(normalizeBuildingRow)
}

/** 仅读上次 API 同步结果，不回退演示种子（与 PC 楼盘库对齐） */
export function loadBuildingsCached() {
  try {
    const raw = uni.getStorageSync(ADMIN_PLATFORM_STORAGE_KEYS.buildings)
    if (!raw) return []
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveBuildings(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.buildings, rows)
}

export function loadWiki() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.wiki, WIKI_SEED)
}

export function loadWikiFiles() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.wikiFiles, WIKI_FILE_SEED)
}

/** 仅读上次 API 同步结果，不回退演示种子（鸿扬百科与 PC 对齐用） */
export function loadWikiFilesCached() {
  try {
    const raw = uni.getStorageSync(ADMIN_PLATFORM_STORAGE_KEYS.wikiFiles)
    if (!raw) return []
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function saveWikiFiles(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.wikiFiles, rows)
}

export function loadWikiFavorites() {
  try {
    const raw = uni.getStorageSync(ADMIN_PLATFORM_STORAGE_KEYS.wikiFavorites)
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return Array.isArray(parsed) ? new Set(parsed) : new Set()
  } catch {
    return new Set()
  }
}

export function loadBuildingNews() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.buildingNews, BUILDING_NEWS_SEED)
}

export function saveBuildingNews(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.buildingNews, rows)
}

export function loadBuildingNewsMedia() {
  return readRecord(ADMIN_PLATFORM_STORAGE_KEYS.buildingNewsMedia, {})
}

export function saveBuildingNewsMedia(map) {
  return writeRecord(ADMIN_PLATFORM_STORAGE_KEYS.buildingNewsMedia, map)
}

/** 与 PC `adminPlatformStore.newsForBuilding` 一致 */
export function newsForBuilding(buildingOrId) {
  const id = buildingIdOf(buildingOrId)
  const all = loadBuildingNews()
  const custom = all.filter((row) => row.buildingId === id || String(row.buildingId) === String(id))
  if (custom.length) return custom
  return all
    .filter((row) => isFallbackBuildingId(row.buildingId))
    .map((row) => ({ ...row, buildingId: id }))
}

export function attachNewsMedia(items) {
  const mediaMap = loadBuildingNewsMedia()
  return (Array.isArray(items) ? items : []).map((item) => {
    const cached = mediaMap[String(item.id)]
    const raw =
      Array.isArray(cached) && cached.length ? cached : item.mediaPreviews || []
    const mediaPreviews = sanitizeNewsMediaPreviews(raw)
    return {
      ...item,
      mediaPreviews,
      hasMedia: Boolean(mediaPreviews.length) || Boolean(item.hasMedia)
    }
  })
}

export function persistNewsMedia(entryId, previews) {
  const stable = (previews || []).filter(isPersistableNewsMediaUrl)
  if (!stable.length) return false
  const map = loadBuildingNewsMedia()
  map[String(entryId)] = stable
  return saveBuildingNewsMedia(map)
}

export function nextBuildingNewsId(rows) {
  return (Array.isArray(rows) ? rows : []).reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1
}

export function loadDeletedRowIds() {
  return readRecord(ADMIN_PLATFORM_STORAGE_KEYS.deletedRowIds, {})
}

export function saveDeletedRowIds(value) {
  return writeRecord(
    ADMIN_PLATFORM_STORAGE_KEYS.deletedRowIds,
    value && typeof value === 'object' ? value : {}
  )
}

export function rememberDeletedRow(dataset, id) {
  if (id == null || id === '') return false
  const key = String(dataset || '').trim()
  if (!key) return false
  const current = loadDeletedRowIds()
  const list = Array.isArray(current[key]) ? current[key].map(String) : []
  const rowId = String(id)
  if (list.includes(rowId)) return true
  current[key] = [...list, rowId]
  return saveDeletedRowIds(current)
}

export function loadPlansRaw() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.plans, PRODUCT_PLAN_SEED)
}

export function loadPlans() {
  const rows = loadPlansRaw()
  const blocked = new Set(
    (loadDeletedRowIds().plans || []).map((value) => String(value))
  )
  if (!blocked.size) return rows
  return rows.filter((row) => row && !blocked.has(String(row.id)))
}

export function nextPlanId() {
  const max = loadPlansRaw().reduce((acc, row) => {
    const n = Number(row && row.id)
    return Number.isFinite(n) && n > acc ? n : acc
  }, 0)
  return max + 1
}

export function savePlans(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.plans, rows)
}

export function loadBuildingSweeps() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.buildingSweeps, BUILDING_SWEEP_SEED)
}

export function saveBuildingSweeps(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.buildingSweeps, rows)
}

export function loadBuildingSweepBlocks() {
  return dedupeBuildingSweepBlocks(readJson(ADMIN_PLATFORM_STORAGE_KEYS.buildingSweepBlocks, BUILDING_SWEEP_BLOCK_SEED))
}

export function saveBuildingSweepBlocks(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.buildingSweepBlocks, dedupeBuildingSweepBlocks(rows))
}

export function loadUnitGalleries() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleries, UNIT_GALLERY_SEED)
}

export function saveUnitGalleries(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleries, rows)
}

export function loadUnitGalleryImages() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleryImages, UNIT_GALLERY_IMAGE_SEED)
}

export function saveUnitGalleryImages(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleryImages, rows)
}

export function loadUnitGalleryLinks() {
  return readJson(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleryLinks, [])
}

export function saveUnitGalleryLinks(rows) {
  return writeJson(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleryLinks, rows)
}

const DEFAULT_PLATFORM_SETTINGS = Object.freeze({ doorMaskEnabled: true })

export function loadPlatformSettings() {
  return readRecord(ADMIN_PLATFORM_STORAGE_KEYS.platformSettings, DEFAULT_PLATFORM_SETTINGS)
}

export function savePlatformSettings(patch = {}) {
  const current = loadPlatformSettings()
  return writeRecord(ADMIN_PLATFORM_STORAGE_KEYS.platformSettings, {
    ...current,
    ...(patch && typeof patch === 'object' ? patch : {})
  })
}

export function publishBuildingNews(entry, mediaPreviews) {
  const stored = loadBuildingNews()
  const id = entry.id || nextBuildingNewsId(stored)
  const newsType = String(entry.newsType || '').trim()
  const row = {
    id,
    buildingId: entry.buildingId,
    author: entry.author,
    publishedAt: entry.publishedAt,
    content: entry.content,
    state: entry.state || '已发布',
    hasMedia: Boolean((mediaPreviews && mediaPreviews.length) || entry.hasMedia)
  }
  if (newsType) row.newsType = newsType
  const persistRows = [row, ...stored.filter((item) => Number(item.buildingId) !== 0)].slice(0, 40)
  const saved = saveBuildingNews(persistRows)
  const mediaSaved = mediaPreviews && mediaPreviews.length ? persistNewsMedia(id, mediaPreviews) : false
  return { id, saved, mediaSaved, row }
}