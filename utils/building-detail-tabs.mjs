import { EARLY_STAGE_PRODUCT_TAB } from './early-stage-product.mjs'

export { EARLY_STAGE_PRODUCT_TAB }

/** 楼盘详情 Tab（与 PC `BuildingDetailView` 对齐；原「扫楼」已改名为房源动态） */
export const BUILDING_LISTING_DYNAMICS_TAB = '房源动态'

export const BUILDING_DETAIL_TABS = [
  '楼盘详情',
  '户型',
  '楼盘动态',
  '楼盘相册',
  EARLY_STAGE_PRODUCT_TAB,
  BUILDING_LISTING_DYNAMICS_TAB,
  '航拍'
]

export const BUILDING_DETAIL_DEFAULT_TAB = '楼盘详情'

/** 兼容旧 deep link `tab=扫楼` */
export function normalizeBuildingDetailTab(tab) {
  const value = tab != null ? String(tab).trim() : ''
  if (value === '扫楼') return BUILDING_LISTING_DYNAMICS_TAB
  if (value === '整体产品方案' || value === '产品整体方案') return EARLY_STAGE_PRODUCT_TAB
  return value
}