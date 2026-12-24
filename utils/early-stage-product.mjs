/** 楼盘「前期产品」模块（与 PC `earlyStageProduct.js` 对齐，原 Tab「整体产品方案」） */

export const EARLY_STAGE_PRODUCT_TAB = '前期产品'

export const EARLY_STAGE_PRODUCT_TYPES = Object.freeze([
  '整体产品方案',
  '客户画像描摹',
  '竞品分析'
])

/** 列表筛选项（与楼盘动态胶囊一致，含「全部」） */
export const EARLY_STAGE_PRODUCT_TYPE_FILTERS = Object.freeze([
  '全部',
  ...EARLY_STAGE_PRODUCT_TYPES
])

/** 历史数据无 productType 时列表展示默认值 */
export const LEGACY_EARLY_PRODUCT_TYPE = '整体产品方案'

export function earlyProductTypeLabel(record = {}) {
  const text = String(record?.productType || '').trim()
  return text || LEGACY_EARLY_PRODUCT_TYPE
}