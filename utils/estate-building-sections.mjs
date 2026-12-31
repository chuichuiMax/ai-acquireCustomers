import {
  BUILDING_LISTING_DYNAMICS_TAB,
  EARLY_STAGE_PRODUCT_TAB
} from './building-detail-tabs.mjs'
import { normalizeEstateBuildingRow } from './estate-buildings.mjs'
import {
  loadBuildingNews,
  loadBuildingNewsMedia,
  loadBuildingSweepBlocks,
  loadBuildingSweeps,
  loadPlans,
  saveBuildingNews,
  saveBuildingNewsMedia,
  saveBuildingSweepBlocks,
  saveBuildingSweeps,
  savePlans
} from './admin-platform-store.mjs'
import { rowMatchesBuilding } from './admin-platform-building-match.mjs'

export const ESTATE_BUILDING_SECTION_DETAIL = 'detail'
export const ESTATE_BUILDING_SECTION_FLOOR_PLANS = 'floor-plans'
export const ESTATE_BUILDING_SECTION_BUILDING_NEWS = 'building-news'
export const ESTATE_BUILDING_SECTION_PHOTO_ALBUM = 'photo-album'
export const ESTATE_BUILDING_SECTION_EARLY_STAGE_PLANS = 'early-stage-plans'
export const ESTATE_BUILDING_SECTION_LISTING_DYNAMICS = 'listing-dynamics'

/** 页签 → 分节 slug（与后端 `estate_building_section_service` 一致） */
export function estateBuildingSectionSlugForTab(tab) {
  const value = String(tab || '').trim()
  const map = {
    楼盘详情: ESTATE_BUILDING_SECTION_DETAIL,
    户型: ESTATE_BUILDING_SECTION_FLOOR_PLANS,
    楼盘动态: ESTATE_BUILDING_SECTION_BUILDING_NEWS,
    楼盘相册: ESTATE_BUILDING_SECTION_PHOTO_ALBUM,
    [EARLY_STAGE_PRODUCT_TAB]: ESTATE_BUILDING_SECTION_EARLY_STAGE_PLANS,
    [BUILDING_LISTING_DYNAMICS_TAB]: ESTATE_BUILDING_SECTION_LISTING_DYNAMICS
  }
  return map[value] || ''
}

function mergeRowsForBuilding(building, rows, loadFn, saveFn) {
  const list = Array.isArray(rows) ? rows : []
  const rest = loadFn().filter((row) => !rowMatchesBuilding(row, building))
  saveFn([...rest, ...list])
}

function mergeNewsMediaForBuilding(newsRows, mediaMap) {
  const ids = new Set(
    (Array.isArray(newsRows) ? newsRows : [])
      .map((row) => (row && row.id != null ? String(row.id) : ''))
      .filter(Boolean)
  )
  if (!ids.size) return
  const current = loadBuildingNewsMedia()
  const next = { ...current }
  const incoming = mediaMap && typeof mediaMap === 'object' ? mediaMap : {}
  for (const [key, value] of Object.entries(incoming)) {
    if (ids.has(String(key))) next[key] = value
  }
  saveBuildingNewsMedia(next)
}

export function mergeEstateBuildingSection(building, section, payload = {}) {
  const base = building && typeof building === 'object' ? { ...building } : {}
  if (section === ESTATE_BUILDING_SECTION_DETAIL) {
    return normalizeEstateBuildingRow(payload.building || base)
  }
  if (section === ESTATE_BUILDING_SECTION_FLOOR_PLANS) {
    return {
      ...base,
      floorPlans: Array.isArray(payload.floorPlans) ? payload.floorPlans : []
    }
  }
  if (section === ESTATE_BUILDING_SECTION_PHOTO_ALBUM) {
    const profile = { ...(base.detailProfile && typeof base.detailProfile === 'object' ? base.detailProfile : {}) }
    if (payload.photoAlbum && typeof payload.photoAlbum === 'object') {
      profile.photoAlbum = payload.photoAlbum
    }
    return { ...base, detailProfile: profile }
  }
  return base
}

/** 将 bundle 分节写入本地 store，供 `newsForBuilding` / `plansForBuilding` 等沿用现有逻辑 */
export function persistEstateBuildingBundleSection(building, section, payload = {}) {
  if (!building) return
  if (section === ESTATE_BUILDING_SECTION_BUILDING_NEWS) {
    const newsRows = Array.isArray(payload.buildingNews) ? payload.buildingNews : []
    mergeRowsForBuilding(building, newsRows, loadBuildingNews, saveBuildingNews)
    mergeNewsMediaForBuilding(newsRows, payload.buildingNewsMedia)
    return
  }
  if (section === ESTATE_BUILDING_SECTION_EARLY_STAGE_PLANS) {
    mergeRowsForBuilding(building, payload.plans, loadPlans, savePlans)
    return
  }
  if (section === ESTATE_BUILDING_SECTION_LISTING_DYNAMICS) {
    mergeRowsForBuilding(building, payload.buildingSweeps, loadBuildingSweeps, saveBuildingSweeps)
    const blocks = Array.isArray(payload.buildingSweepBlocks) ? payload.buildingSweepBlocks : []
    const rest = loadBuildingSweepBlocks().filter((row) => !rowMatchesBuilding(row, building))
    saveBuildingSweepBlocks([...rest, ...blocks])
  }
}

export function unitGalleryMaterialByFolderFromSection(payload = {}) {
  const raw = payload && payload.unitGalleryMaterialByFolder
  return raw && typeof raw === 'object' ? raw : {}
}

export async function fetchEstateBuildingSection(getSectionApi, buildingId, section) {
  if (typeof getSectionApi !== 'function') {
    throw new Error('楼盘分节接口不可用')
  }
  const slug = String(section || '').trim()
  if (!slug) throw new Error('未知页签')
  return getSectionApi(buildingId, slug)
}