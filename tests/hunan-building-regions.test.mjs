import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve, dirname } from 'node:path'
import {
  BUILDING_REGION_OPTIONS,
  HUNAN_PREFECTURE_CITIES,
  filterBuildings
} from '../utils/admin-platform-buildings.mjs'
import { buildingDistrictFilterOptions, hunanDistrictsForCity } from '../utils/hunan-region-tree.mjs'
import { BUILDING_SEED } from '../utils/admin-platform-seed.mjs'
import { normalizeBuildingRow } from '../utils/admin-platform-store.mjs'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

test('building region options list Hunan prefecture-level cities', () => {
  assert.equal(HUNAN_PREFECTURE_CITIES.length, 14)
  assert.equal(BUILDING_REGION_OPTIONS[0], '')
  assert.equal(BUILDING_REGION_OPTIONS[1], '长沙市')
  assert.ok(HUNAN_PREFECTURE_CITIES.includes('株洲市'))
  assert.ok(HUNAN_PREFECTURE_CITIES.includes('湘西土家族苗族自治州'))
})

test('filterBuildings matches city when region is a Hunan prefecture city', () => {
  const rows = BUILDING_SEED.map(normalizeBuildingRow)
  const changsha = filterBuildings(rows, { region: '长沙市' })
  assert.ok(changsha.length >= 1)
  assert.ok(changsha.every((row) => row.city === '长沙市'))
})

test('buildings page maps region selection to city query param', () => {
  const page = readFileSync(resolve(repoRoot, 'pages/buildings/buildings.vue'), 'utf8')
  assert.match(page, /query\.city = this\.region/)
  assert.match(page, /query\.district = this\.district/)
  assert.match(page, /pickRegion[\s\S]*resetAndLoad/)
})

test('Changsha district filter options match backend REGION_TREE', () => {
  const districts = hunanDistrictsForCity('长沙市')
  assert.ok(districts.includes('芙蓉区'))
  assert.ok(districts.includes('岳麓区'))
  assert.ok(districts.includes('浏阳市'))
  assert.equal(buildingDistrictFilterOptions('长沙市')[1], '芙蓉区')
})