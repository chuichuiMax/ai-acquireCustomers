import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import {
  ESTATE_BUILDING_SECTION_FLOOR_PLANS,
  estateBuildingSectionSlugForTab,
  mergeEstateBuildingSection
} from '../utils/estate-building-sections.mjs'

test('estateBuildingSectionSlugForTab maps UI tabs', () => {
  assert.equal(estateBuildingSectionSlugForTab('户型'), ESTATE_BUILDING_SECTION_FLOOR_PLANS)
  assert.equal(estateBuildingSectionSlugForTab('楼盘动态'), 'building-news')
  assert.equal(estateBuildingSectionSlugForTab('航拍'), '')
})

test('mergeEstateBuildingSection applies floor plans only', () => {
  const merged = mergeEstateBuildingSection(
    { id: 'b1', name: '盘', floorPlans: [] },
    ESTATE_BUILDING_SECTION_FLOOR_PLANS,
    { floorPlans: [{ id: 'fp1' }] }
  )
  assert.equal(merged.floorPlans.length, 1)
})

test('mpEstateBuildingApi exposes getSection', () => {
  const src = readFileSync(resolve(import.meta.dirname, '../apis/mp.js'), 'utf8')
  assert.match(src, /getSection:\s*\(id,\s*section\)/)
  assert.match(src, /\/sections\/\$\{encodeURIComponent\(section\)\}/)
})