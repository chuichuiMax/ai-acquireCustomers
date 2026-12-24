/** 与 PC web/src/utils/buildingPhotoAlbum.js 同源 */

export const BUILDING_PHOTO_ALBUM_SITE_PLAN_TAB = '总平图'

export const BUILDING_PHOTO_ALBUM_CATEGORY_TABS = [
  '航拍',
  '效果图',
  '实景图',
  '交通图',
  '配套图',
  '活动现场',
  '规划图',
  '样板间'
]

function albumImagePath(item) {
  return String(item?.image ?? item?.url ?? '').trim()
}

export function categoryHasAlbumImages(category) {
  const images = category?.images
  if (!Array.isArray(images) || !images.length) return false
  return images.some((item) => albumImagePath(item))
}

/**
 * @param {object|null|undefined} photoAlbum
 * @param {object} [_options] 保留参数以兼容旧调用，不再根据 masterPlan 增加 Tab
 */
export function albumTabsFromPhotoAlbum(photoAlbum, _options = {}) {
  const tabs = []
  const cats = Array.isArray(photoAlbum?.categories) ? photoAlbum.categories : []
  const byName = new Map()
  for (const c of cats) {
    const name = c?.name
    if (name) byName.set(name, c)
  }

  const pushCategoryTab = (name) => {
    if (!name || name === '总平面' || name === '户型图') return
    const cat = byName.get(name)
    if (cat && categoryHasAlbumImages(cat)) tabs.push(name)
  }

  pushCategoryTab(BUILDING_PHOTO_ALBUM_SITE_PLAN_TAB)
  for (const name of BUILDING_PHOTO_ALBUM_CATEGORY_TABS) pushCategoryTab(name)

  const standard = new Set([
    '总平面',
    BUILDING_PHOTO_ALBUM_SITE_PLAN_TAB,
    ...BUILDING_PHOTO_ALBUM_CATEGORY_TABS,
    '户型图'
  ])
  for (const c of cats) {
    const name = c?.name
    if (!name || standard.has(name)) continue
    if (categoryHasAlbumImages(c)) tabs.push(name)
  }
  return tabs
}

export function albumCategoryByName(photoAlbum, tabName) {
  if (!tabName || tabName === '总平面') return null
  const cats = photoAlbum?.categories
  const found = Array.isArray(cats) ? cats.find((c) => c?.name === tabName) : null
  if (found) return found
  return { name: tabName, images: [] }
}

export function photoAlbumFromBuilding(building) {
  const profile = building?.detailProfile ?? building?.detail_profile
  const raw =
    (profile && typeof profile === 'object' ? profile.photoAlbum ?? profile.photo_album : null) ??
    building?.photoAlbum ??
    building?.photo_album
  return raw && typeof raw === 'object' ? raw : null
}

export function masterPlanUrlFromBuilding(building) {
  return photoAlbumFromBuilding(building)?.masterPlan || ''
}