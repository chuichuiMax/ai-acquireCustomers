import test from 'node:test'
import assert from 'node:assert/strict'
import {
  BUILDING_DETAIL_DEFAULT_TAB,
  BUILDING_DETAIL_TABS,
  BUILDING_LISTING_DYNAMICS_TAB,
  EARLY_STAGE_PRODUCT_TAB,
  normalizeBuildingDetailTab
} from '../utils/building-detail-tabs.mjs'

test('listing dynamics tab is last tab and default', () => {
  assert.equal(BUILDING_LISTING_DYNAMICS_TAB, '房源动态')
  assert.equal(BUILDING_DETAIL_TABS.at(-1), '房源动态')
  assert.equal(BUILDING_DETAIL_DEFAULT_TAB, '楼盘详情')
})

test('normalizeBuildingDetailTab maps legacy 扫楼', () => {
  assert.equal(normalizeBuildingDetailTab('扫楼'), '房源动态')
  assert.equal(normalizeBuildingDetailTab('楼盘详情'), '楼盘详情')
})

test('normalizeBuildingDetailTab maps legacy product plan tab names', () => {
  assert.equal(EARLY_STAGE_PRODUCT_TAB, '前期产品')
  assert.equal(normalizeBuildingDetailTab('整体产品方案'), '前期产品')
  assert.equal(normalizeBuildingDetailTab('产品整体方案'), '前期产品')
})