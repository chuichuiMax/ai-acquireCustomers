import { buildingIdOf, sameBuildingId } from './admin-platform-building-match.mjs'
import { BUILDING_MASTER_PLANS, BUILDING_PROFILE_DEFAULT, BUILDING_UNIT_SEED } from './admin-platform-seed.mjs'
import { albumTabsFromPhotoAlbum, masterPlanUrlFromBuilding } from './building-photo-album.mjs'
import {
  estateImageOriginalUrl,
  estateImageThumbUrl,
  estatePublicSitePath
} from './estate-public-image.mjs'

/** 湖南省 14 个地级行政区（楼盘列表「所属区域」筛选） */
export const HUNAN_PREFECTURE_CITIES = Object.freeze([
  '长沙市',
  '株洲市',
  '湘潭市',
  '衡阳市',
  '邵阳市',
  '岳阳市',
  '常德市',
  '张家界市',
  '益阳市',
  '郴州市',
  '永州市',
  '怀化市',
  '娄底市',
  '湘西土家族苗族自治州'
])

const HUNAN_CITY_SET = new Set(HUNAN_PREFECTURE_CITIES)

export const BUILDING_REGION_OPTIONS = ['', ...HUNAN_PREFECTURE_CITIES]
export const BUILDING_ATTR_OPTIONS = ['', '重点楼盘', '普通楼盘', '现盘', '期盘']
export const BUILDING_TYPE_OPTIONS = ['', '毛坯', '精装']

export function filterBuildings(list, { keyword = '', region = '', district = '', attr = '', type = '' } = {}) {
  const q = String(keyword || '').trim().toLowerCase()
  const dist = String(district || '').trim()
  return (Array.isArray(list) ? list : []).filter((row) => {
    if (dist) {
      if (String(row.district || '') !== dist) return false
      if (region && HUNAN_CITY_SET.has(region) && String(row.city || '') !== region) return false
    } else if (region) {
      if (HUNAN_CITY_SET.has(region)) {
        if (String(row.city || '') !== region) return false
      } else if (row.district !== region) return false
    }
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

export function buildingListSaleStatus(row = {}) {
  if (row.enabled === false) return '停售'
  const extra = buildingDetailProfileExtra(row)
  const fromProfile = String(extra.saleStatus || extra.sale_status || '').trim()
  if (fromProfile) return fromProfile
  const direct = String(row.saleStatus || '').trim()
  if (direct) return direct
  return '在售'
}

function parseFloorPlanAreaSqm(plan = {}) {
  const m = String(plan.area || '').match(/([\d.]+)\s*㎡/u)
  return m ? Number(m[1]) : NaN
}

/** 列表卡片建面文案；无 areaRange 时按户型面积区间推算 */
export function buildingListAreaRange(row = {}) {
  const direct = String(row.areaRange || '').trim()
  if (direct) return direct
  const plans = Array.isArray(row.floorPlans) ? row.floorPlans : []
  const nums = plans.map(parseFloorPlanAreaSqm).filter((n) => Number.isFinite(n) && n > 0)
  if (!nums.length) return ''
  const min = Math.min(...nums)
  const max = Math.max(...nums)
  const fmt = (n) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100))
  if (min === max) return `建面${fmt(min)}㎡`
  return `建面${fmt(min)}-${fmt(max)}㎡`
}

/** 列表卡片：仅展示建面，不含居室 */
export function buildingSpecLine(row = {}) {
  return buildingListAreaRange(row)
}

/** 列表卡片：区县紧贴地址，如「开福区福元路和开福大道交汇处」 */
export function buildingDistrictAddressLine(row = {}) {
  const district = String(row.district || '').trim()
  let addr = String(row.address || '').trim()
  if (!district && !addr) return ''
  if (!addr) return district
  if (!district) return addr
  if (addr.startsWith(district)) return addr
  const districtBare = district.replace(/(区|县|市)$/u, '')
  if (districtBare && addr.startsWith(districtBare)) return addr
  return `${district}${addr}`
}

/** 详情页顶栏副标题，与楼盘详情原型一致 */
export function buildingHeroSubtitle(row = {}) {
  const district = String(row.district || '').replace(/区$/, '') || row.district || ''
  const parts = [district, row.areaRange, row.layout].filter(Boolean)
  return parts.join(' · ')
}

export function buildingTagList(row = {}) {
  const tags = [row.city || '长沙']
  const deliveryLine = buildingListDeliveryTimeLine(row)
  const handover = String(row.handover || '').trim()
  if (handover && (!deliveryLine || !deliveryLine.includes(handover))) tags.push(handover)
  if (row.type) tags.push(row.type)
  if (row.attr) tags.push(row.attr)
  return tags
}

export function buildingSecondaryTags(row = {}) {
  return buildingTagList(row).slice(1)
}

function buildingDetailProfileExtra(row = {}) {
  const raw = row.detailProfile ?? row.detail_profile
  return raw && typeof raw === 'object' ? raw : {}
}

function rawBuildingDeliveryTime(row = {}) {
  const extra = buildingDetailProfileExtra(row)
  const fromProfile = String(extra.deliveryTime || '').trim()
  if (fromProfile) return fromProfile
  const plan =
    extra.managerBusinessPlan2026 && typeof extra.managerBusinessPlan2026 === 'object'
      ? extra.managerBusinessPlan2026
      : {}
  const fromPlan = String(plan.deliveryTime || '').trim()
  if (fromPlan) return fromPlan
  return String(row.handover || '').trim()
}

/** 列表交房文案：去掉楼栋号等前缀，只保留从首个 20XX年 起的内容 */
function trimDeliveryTimeFromYear(raw) {
  const s = String(raw || '').trim()
  if (!s) return ''
  const yearCn = s.search(/20\d{2}年/u)
  if (yearCn >= 0) return s.slice(yearCn).trim()
  const yearNum = s.search(/20\d{2}/u)
  if (yearNum >= 0) return s.slice(yearNum).trim()
  return s
}

function stripListDeliverySuffixNoise(text) {
  return String(text || '')
    .trim()
    .replace(/开盘\s*$/u, '')
    .trim()
}

function formatDeliveryTimeForList(raw) {
  const s = trimDeliveryTimeFromYear(raw)
  if (!s) return ''
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/)
  if (iso) {
    return stripListDeliverySuffixNoise(
      `${iso[1]}年${Number(iso[2])}月${Number(iso[3])}日`
    )
  }
  const compact = s.match(/^(\d{4})(\d{2})(\d{2})\b/)
  if (compact) {
    return stripListDeliverySuffixNoise(
      `${compact[1]}年${Number(compact[2])}月${Number(compact[3])}日`
    )
  }
  return stripListDeliverySuffixNoise(s)
}

/** 楼盘列表卡片一行：`（交房时间：2020年1月1日）`，无资料时返回空字符串 */
export function buildingListDeliveryTimeLine(row = {}) {
  const value = formatDeliveryTimeForList(rawBuildingDeliveryTime(row))
  if (!value || value === '暂无资料') return ''
  return `（交房时间：${value}）`
}

function detailProfileText(extra, key, fallback = '暂无资料') {
  const value = extra && typeof extra === 'object' ? String(extra[key] || '').trim() : ''
  return value || fallback
}

/** 与 PC `BuildingDetailView` · `profile` 计算字段同源（含房天下同步的 detailProfile） */
export function buildingProfile(row = {}) {
  const extra = row.detailProfile && typeof row.detailProfile === 'object' ? row.detailProfile : {}
  const address = `${row.province || ''}${row.city || ''}${row.district || ''} ${row.address || ''}`.trim()
  const propertyCategory =
    row.propertyKind === '商业' ? '商业' : BUILDING_PROFILE_DEFAULT.propertyCategory
  return {
    ...BUILDING_PROFILE_DEFAULT,
    propertyCategory,
    developer: row.developer || BUILDING_PROFILE_DEFAULT.developer,
    propertyCompany: row.propertyCompany || BUILDING_PROFILE_DEFAULT.propertyCompany,
    address: address || '—',
    landArea: detailProfileText(extra, 'landArea', BUILDING_PROFILE_DEFAULT.landArea),
    floorArea: detailProfileText(extra, 'floorArea', BUILDING_PROFILE_DEFAULT.floorArea),
    households: detailProfileText(extra, 'households', BUILDING_PROFILE_DEFAULT.households),
    plotRatio: detailProfileText(extra, 'plotRatio', BUILDING_PROFILE_DEFAULT.plotRatio),
    buildingCount: detailProfileText(extra, 'buildingCount', BUILDING_PROFILE_DEFAULT.buildingCount),
    propertyFee: detailProfileText(extra, 'propertyFee', BUILDING_PROFILE_DEFAULT.propertyFee),
    floorStatus: detailProfileText(extra, 'floorStatus', BUILDING_PROFILE_DEFAULT.floorStatus),
    openingTime: detailProfileText(extra, 'openingTime'),
    deliveryTime: detailProfileText(extra, 'deliveryTime'),
    openingSchedule: Array.isArray(extra.openingSchedule) ? extra.openingSchedule : [],
    deliverySchedule: Array.isArray(extra.deliverySchedule) ? extra.deliverySchedule : []
  }
}

function normalizeMediaAssetPath(path) {
  const raw = String(path || '').trim()
  if (!raw) return ''
  if (raw.startsWith('/public/')) return raw.split('?')[0]
  const site = estatePublicSitePath(raw)
  if (site.startsWith('/public/')) return site
  if (!/^https?:\/\//i.test(raw)) return raw
  try {
    const { pathname } = new URL(raw)
    if (pathname.startsWith('/public/')) return pathname
  } catch {
    return raw
  }
  return raw
}

function roomCountLabel(rooms) {
  const n = Number(rooms) || 0
  if (n >= 4) return '四居'
  if (n === 3) return '三居'
  if (n === 2) return '二居'
  if (n === 1) return '一居'
  return '户型'
}

export const UNIT_MEDIA_TAGS_DEFAULT = ['平面图', '毛坯', '效果', '平面']

function floorPlanRowHasContent(plan = {}) {
  if (!plan || typeof plan !== 'object') return false
  const title = String(plan.title || plan.layout || '').trim()
  if (title && title !== '户型') return true
  if (String(plan.area || '').trim()) return true
  if (Number(plan.rooms) > 0) return true
  if (String(plan.image || plan.imageUrl || '').trim()) return true
  return false
}

/** 与 PC `BuildingDetailView` · `building.floorPlans` 字段一致 */
export function normalizeFloorPlanUnit(plan = {}, buildingId = '') {
  const rooms = Number(plan.rooms) || 0
  let label = String(plan.label || '').trim()
  if (!label || label === '户型') label = roomCountLabel(rooms)
  const title = String(plan.title || plan.layout || '户型').trim() || '户型'
  return {
    status: plan.status || '在售',
    mediaTags: Array.isArray(plan.mediaTags) && plan.mediaTags.length ? plan.mediaTags : UNIT_MEDIA_TAGS_DEFAULT,
    ...plan,
    buildingId: plan.buildingId ?? buildingId,
    rooms,
    label,
    title,
    layout: String(plan.layout || title).trim() || title,
    area: String(plan.area || '').trim(),
    image: String(plan.image || plan.imageUrl || '').trim()
  }
}

/**
 * 与 PC 一致：优先 API `floorPlans`，否则回退本地 seed。
 * 可传入楼盘对象（含 floorPlans）或 buildingId。
 */
export function unitsForBuilding(buildingOrId) {
  const building =
    buildingOrId && typeof buildingOrId === 'object' && !Array.isArray(buildingOrId) ? buildingOrId : null
  const id = String(buildingIdOf(buildingOrId) ?? '')
  const plans = building?.floorPlans
  if (Array.isArray(plans) && plans.length) {
    return plans
      .filter((plan) => floorPlanRowHasContent(plan))
      .map((plan) => normalizeFloorPlanUnit(plan, id))
  }
  const custom = BUILDING_UNIT_SEED.filter((unit) => sameBuildingId(unit.buildingId, id))
  if (custom.length) return custom
  return BUILDING_UNIT_SEED.filter((unit) => sameBuildingId(unit.buildingId, 0)).map((unit) => ({
    ...unit,
    buildingId: id
  }))
}

/** PC `assetUrl`：将 `/public/...` 拼到 API 根域名 */
export function resolveAdminPublicAsset(path, baseUrl = '') {
  const p = normalizeMediaAssetPath(path)
  if (!p) return ''
  if (/^https?:\/\//i.test(p)) return p
  const root = String(baseUrl || '').replace(/\/$/, '')
  if (p.startsWith('/public/')) return root ? `${root}${p}` : p
  if (p.startsWith('/') && root) return `${root}${p}`
  return p
}

/** 楼盘相册 · 总平面演示图（与 PC 占位一致，可换楼盘级配置） */
export const BUILDING_ALBUM_MASTER_PLAN_DEFAULT = '/subpages/buildings/static/master-plan-demo.png'

/** @deprecated 请用 albumTabsFromPhotoAlbum(photoAlbum) */
export const BUILDING_ALBUM_SUB_TABS = albumTabsFromPhotoAlbum(null)

/** 楼盘相册总平面资源路径（无图时为空，不含演示占位图） */
export function buildingMasterPlanAssetPath(row = {}) {
  const fromAlbum = String(masterPlanUrlFromBuilding(row) || '').trim()
  const id = String(row.id ?? '')
  const fromSeed = String(BUILDING_MASTER_PLANS[id] || '').trim()
  return String(fromAlbum || row.albumMasterPlan || row.masterPlanUrl || fromSeed || '').trim()
}

export function buildingMasterPlanSrc(row = {}, baseUrl = '') {
  const custom = buildingMasterPlanAssetPath(row)
  const resolved = custom ? resolveAdminPublicAsset(custom, baseUrl) : ''
  return resolved || BUILDING_ALBUM_MASTER_PLAN_DEFAULT
}

/** 列表卡片缩略图：仅当有真实总平面 URL 时返回，否则空字符串（沿用默认 logo） */
export function buildingListMasterPlanThumb(row = {}, baseUrl = '') {
  const custom = buildingMasterPlanAssetPath(row)
  if (!custom || custom === BUILDING_ALBUM_MASTER_PLAN_DEFAULT) return ''
  return estateImageThumbUrl(custom, 360, baseUrl)
}

export function unitImageSrc(unit = {}, baseUrl = '') {
  return estateImageThumbUrl(unit.image, 480, baseUrl)
}

export function unitImagePreviewSrc(unit = {}, baseUrl = '') {
  return estateImageOriginalUrl(unit.image, baseUrl)
}

const GENERIC_UNIT_CARD_TITLES = new Set(['户型', '户型图'])

export const UNIT_BEDROOM_LABELS = ['一居', '二居', '三居', '四居', '五居', '六居']

/** 列表右侧居室标签：仅匹配到几居时展示，「户型」等泛化 label 不展示 */
export function unitBedroomLabel(unit = {}) {
  const label = String(unit.label || '').trim()
  return UNIT_BEDROOM_LABELS.includes(label) ? label : ''
}

/** 户型列表卡片主标题，如「建面30㎡户型」 */
export function unitCardTitle(unit = {}) {
  const areaRaw = String(unit.area || '').trim()
  const match = areaRaw.match(/([\d.]+)/)
  if (match) {
    const n = parseFloat(match[1])
    if (Number.isFinite(n) && n > 0) {
      const flat = Number.isInteger(n) ? String(n) : String(n).replace(/\.0+$/, '')
      return `建面${flat}㎡户型`
    }
  }
  const layout = String(unit.layout || '').trim()
  if (layout && !GENERIC_UNIT_CARD_TITLES.has(layout)) return layout
  const title = String(unit.title || '').trim()
  if (title && !GENERIC_UNIT_CARD_TITLES.has(title)) return title
  return '户型'
}

export function unitFilterCounts(units) {
  const counts = { 一居: 0, 二居: 0, 三居: 0, 四居: 0 }
  for (const unit of units) counts[unit.label] = (counts[unit.label] || 0) + 1
  return [
    { key: '全部', count: units.length },
    ...Object.entries(counts).map(([key, count]) => ({ key, count }))
  ]
}

export function buildingPhaseTotal(row = {}) {
  const design = Number(row.designUnits) || 0
  const building = Number(row.buildingUnits) || 0
  const done = Number(row.completedUnits) || 0
  const total = design + building + done
  return { design, building, done, total: total || 1 }
}