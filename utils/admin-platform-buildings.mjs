import { buildingIdOf, sameBuildingId } from './admin-platform-building-match.mjs'
import { BUILDING_MASTER_PLANS, BUILDING_PROFILE_DEFAULT, BUILDING_UNIT_SEED } from './admin-platform-seed.mjs'

export const BUILDING_REGION_OPTIONS = ['', '天心区', '岳麓区', '雨花区', '芙蓉区']
export const BUILDING_ATTR_OPTIONS = ['', '重点楼盘', '常规楼盘']
export const BUILDING_TYPE_OPTIONS = ['', '毛坯', '精装']

export function filterBuildings(list, { keyword = '', region = '', attr = '', type = '' } = {}) {
  const q = String(keyword || '').trim().toLowerCase()
  return (Array.isArray(list) ? list : []).filter((row) => {
    if (region && row.district !== region) return false
    if (attr && row.attr !== attr) return false
    if (type && row.type !== type) return false
    if (!q) return true
    const hay = [row.name, row.alias, row.address, row.district, row.city, row.code]
      .join(' ')
      .toLowerCase()
    return hay.includes(q)
  })
}

export function buildingLocationLine(row = {}) {
  const parts = [row.district, row.areaRange, row.layout].filter(Boolean)
  return parts.join(' / ')
}

/** 详情页顶栏副标题，与楼盘详情原型一致 */
export function buildingHeroSubtitle(row = {}) {
  const district = String(row.district || '').replace(/区$/, '') || row.district || ''
  const parts = [district, row.areaRange, row.layout].filter(Boolean)
  return parts.join(' · ')
}

export function buildingTagList(row = {}) {
  const tags = [row.city || '长沙']
  if (row.handover) tags.push(row.handover)
  if (row.type) tags.push(row.type)
  if (row.attr) tags.push(row.attr)
  return tags
}

export function buildingSecondaryTags(row = {}) {
  return buildingTagList(row).slice(1)
}

export function buildingProfile(row = {}) {
  const address = `${row.province || ''}${row.city || ''}${row.district || ''} ${row.address || ''}`.trim()
  const propertyCategory =
    row.propertyKind === '商业' ? '商业' : BUILDING_PROFILE_DEFAULT.propertyCategory
  return {
    ...BUILDING_PROFILE_DEFAULT,
    propertyCategory,
    developer: row.developer || BUILDING_PROFILE_DEFAULT.developer,
    propertyCompany: row.propertyCompany || BUILDING_PROFILE_DEFAULT.propertyCompany,
    address: address || '—'
  }
}

/** 与 PC `adminPlatformStore.unitsForBuilding` 一致（字符串 buildingId） */
export function unitsForBuilding(buildingOrId) {
  const id = String(buildingIdOf(buildingOrId) ?? '')
  const custom = BUILDING_UNIT_SEED.filter((unit) => sameBuildingId(unit.buildingId, id))
  if (custom.length) return custom
  return BUILDING_UNIT_SEED.filter((unit) => sameBuildingId(unit.buildingId, 0)).map((unit) => ({
    ...unit,
    buildingId: id
  }))
}

/** PC `assetUrl`：将 `/public/...` 拼到 API 根域名 */
export function resolveAdminPublicAsset(path, baseUrl = '') {
  const p = String(path || '').trim()
  if (!p) return ''
  if (/^https?:\/\//i.test(p)) return p
  const root = String(baseUrl || '').replace(/\/$/, '')
  if (p.startsWith('/public/')) return root ? `${root}${p}` : p
  if (p.startsWith('/') && root) return `${root}${p}`
  return p
}

export const UNIT_MEDIA_TAGS_DEFAULT = ['平面图', '毛坯', '效果', '平面']

/** 楼盘相册 · 总平面演示图（与 PC 占位一致，可换楼盘级配置） */
export const BUILDING_ALBUM_MASTER_PLAN_DEFAULT = '/static/buildings/master-plan-demo.png'

export const BUILDING_ALBUM_SUB_TABS = ['总平面', '户型图']

export function buildingMasterPlanSrc(row = {}, baseUrl = '') {
  const id = String(row.id ?? '')
  const fromSeed = BUILDING_MASTER_PLANS[id]
  const custom = String(row.albumMasterPlan || row.masterPlanUrl || fromSeed || '').trim()
  const resolved = custom ? resolveAdminPublicAsset(custom, baseUrl) : ''
  return resolved || BUILDING_ALBUM_MASTER_PLAN_DEFAULT
}

export function unitImageSrc(unit = {}, baseUrl = '') {
  return resolveAdminPublicAsset(unit.image, baseUrl)
}

export function unitFilterCounts(units) {
  const counts = { 一居: 0, 二居: 0, 三居: 0, 四居: 0 }
  for (const unit of units) counts[unit.label] = (counts[unit.label] || 0) + 1
  return [
    { key: '全部', count: units.length },
    ...Object.entries(counts)
      .filter(([, count]) => count > 0)
      .map(([key, count]) => ({ key, count }))
  ]
}

export function buildingPhaseTotal(row = {}) {
  const design = Number(row.designUnits) || 0
  const building = Number(row.buildingUnits) || 0
  const done = Number(row.completedUnits) || 0
  const total = design + building + done
  return { design, building, done, total: total || 1 }
}