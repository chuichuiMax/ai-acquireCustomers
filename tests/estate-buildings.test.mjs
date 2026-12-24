import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

import { BUILDING_SEED } from '../utils/admin-platform-seed.mjs'
import { buildingSpecLine } from '../utils/admin-platform-buildings.mjs'
import {
  ESTATE_BUILDING_PAGE_SIZE,
  findEstateBuilding,
  looksLikeBuildingSeed,
  mergeEstateBuildings,
  normalizeEstateBuildingRow
} from '../utils/estate-buildings.mjs'

test('normalizeEstateBuildingRow maps API sale status', () => {
  const row = normalizeEstateBuildingRow({
    id: 'uuid-1',
    name: '望发望江',
    enabled: false,
    pricePerSqm: '5800',
    designUnits: 3
  })
  assert.equal(row.saleStatus, '停售')
  assert.equal(row.pricePerSqm, '5800')
})

test('normalizeEstateBuildingRow reads detailProfile saleStatus', () => {
  const row = normalizeEstateBuildingRow({
    id: 'uuid-2',
    name: '中建 · 和悦宸光',
    detailProfile: { saleStatus: '售完' },
    areaRange: '建面130-150㎡',
    layout: '3,4居'
  })
  assert.equal(row.saleStatus, '售完')
  assert.equal(buildingSpecLine(row), '建面130-150㎡')
})

test('findEstateBuilding matches string ids', () => {
  const rows = [{ id: 'uuid-1', name: 'A' }, { id: 2, name: 'B' }]
  assert.equal(findEstateBuilding(rows, 'uuid-1')?.name, 'A')
  assert.equal(findEstateBuilding(rows, 2)?.name, 'B')
})

test('looksLikeBuildingSeed detects demo rows only', () => {
  assert.equal(looksLikeBuildingSeed(BUILDING_SEED), true)
  assert.equal(looksLikeBuildingSeed([{ id: 'x', name: 'PC 新建楼盘' }]), false)
})

test('mergeEstateBuildings dedupes by id', () => {
  const merged = mergeEstateBuildings(
    [{ id: '1', name: 'A' }],
    [{ id: '1', name: 'A2' }, { id: '2', name: 'B' }]
  )
  assert.equal(merged.length, 2)
  assert.equal(merged.find((row) => row.id === '1').name, 'A2')
})

test('default page size is 10', () => {
  assert.equal(ESTATE_BUILDING_PAGE_SIZE, 10)
})

test('mpEstateBuildingApi uses /api/mp/estate-buildings', () => {
  const src = fs.readFileSync(new URL('../apis/mp.js', import.meta.url), 'utf8')
  assert.match(src, /\/api\/mp\/estate-buildings/)
  assert.doesNotMatch(src, /\/api\/estate-buildings/)
})

test('mpEstateBuildingApi uploadPlanFile proxies plan-files upload', () => {
  const src = fs.readFileSync(new URL('../apis/mp.js', import.meta.url), 'utf8')
  assert.match(src, /uploadPlanFile[\s\S]*?\/api\/mp\/estate-buildings\/plan-files\/upload/)
})