/** 与 PC `web/src/constants/buildingNewsTypes.js` 保持一致 */

export const BUILDING_NEWS_TYPES = Object.freeze([
  '建筑进度',
  '小区绿化',
  '小区周边配套设施',
  '楼栋内配套进度'
])

export const BUILDING_NEWS_TYPE_FILTERS = Object.freeze(['全部', ...BUILDING_NEWS_TYPES])

export function buildingNewsTypeLabel(record) {
  return String(record?.newsType || '').trim()
}