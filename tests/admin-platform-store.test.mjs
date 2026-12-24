import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildingListDeliveryTimeLine,
  buildingPhaseTotal,
  buildingProfile,
  filterBuildings,
  unitsForBuilding
} from '../utils/admin-platform-buildings.mjs'
import { LINGNAN_BUILDING_ID } from '../utils/admin-platform-seed.mjs'
import { BUILDING_SEED } from '../utils/admin-platform-seed.mjs'
import {
  ADMIN_PLATFORM_STORAGE_KEYS,
  newsForBuilding,
  normalizeBuildingRow,
  persistNewsMedia
} from '../utils/admin-platform-store.mjs'
import { BUILDING_NEWS_SEED, PRODUCT_PLAN_SEED, WIKI_FILE_SEED } from '../utils/admin-platform-seed.mjs'
import { ENCYCLOPEDIA_FILE_SEED_COUNT } from '../utils/encyclopedia-files.mjs'
import { plansForBuilding } from '../utils/admin-platform-plans.mjs'
import { sweepsForBuilding } from '../utils/admin-platform-sweeps.mjs'
import { ADMIN_PLATFORM_DATASET_NAMES } from '../utils/admin-platform-pc-bundle.mjs'

test('admin platform datasets cover PC adminPlatformStore keys', () => {
  for (const name of ADMIN_PLATFORM_DATASET_NAMES) {
    assert.ok(ADMIN_PLATFORM_STORAGE_KEYS[name], `missing MP key for ${name}`)
  }
})

test('admin platform storage keys match PC adminPlatformStore', () => {
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.buildings, 'cs-admin-platform-buildings-v2')
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.wiki, 'cs-admin-platform-wiki-v1')
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.buildingNews, 'cs-admin-platform-building-news-v1')
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.buildingNewsMedia, 'cs-admin-platform-building-news-media-v1')
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.plans, 'cs-admin-platform-plans-v1')
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.buildingSweeps, 'cs-admin-platform-building-sweeps-v1')
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleries, 'cs-admin-platform-unit-galleries-v1')
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleryImages, 'cs-admin-platform-unit-gallery-images-v1')
  assert.equal(ADMIN_PLATFORM_STORAGE_KEYS.unitGalleryLinks, 'cs-admin-platform-unit-gallery-links-v1')
})

test('unitsForBuilding uses PC岭南府 UUID户型 seed', () => {
  const rows = unitsForBuilding(LINGNAN_BUILDING_ID)
  assert.equal(rows.length, 6)
  assert.equal(rows[0].title, '望山II')
})

test('sweepsForBuilding has no demo seed rows', () => {
  const rows = sweepsForBuilding({ id: 2, name: '中海·寰宇未来' })
  assert.equal(rows.length, 0)
})

test('wiki files seed matches PC (6 enterprise docs)', () => {
  assert.equal(WIKI_FILE_SEED.length, 6)
  assert.equal(ENCYCLOPEDIA_FILE_SEED_COUNT, 6)
  assert.equal(WIKI_FILE_SEED[0].name, '品牌介绍.word')
})

test('plansForBuilding matches 洋湖天序 demo PPT', () => {
  const rows = plansForBuilding({ id: 4, name: '洋湖天序' })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].fileName, PRODUCT_PLAN_SEED[0].fileName)
})

test('persistNewsMedia only stores remote URLs', () => {
  globalThis.uni = {
    getStorageSync: () => '',
    setStorageSync: (_key, value) => {
      const parsed = JSON.parse(value)
      assert.equal(parsed['42'][0], '/api/mp/content/covers/1/file')
      assert.equal(parsed['42'].length, 1)
    }
  }
  const ok = persistNewsMedia(42, [
    'wxfile://tmp/a.jpg',
    'data:image/png;base64,xx',
    '/api/mp/content/covers/1/file'
  ])
  assert.equal(ok, true)
  delete globalThis.uni
})

test('newsForBuilding uses building-specific seed for 中海·寰宇未来', () => {
  const rows = newsForBuilding(2)
  const seeded = BUILDING_NEWS_SEED.filter((row) => row.buildingId === 2)
  assert.equal(rows.length, seeded.length)
  assert.match(rows[0].author, /张三/)
})

test('building filter supports keyword and region', () => {
  const rows = BUILDING_SEED.map(normalizeBuildingRow)
  const hits = filterBuildings(rows, { keyword: '望发', region: '天心区' })
  assert.equal(hits.length, 1)
  assert.equal(hits[0].name, '望发望江')
})

test('building phase total sums design building and done', () => {
  const phases = buildingPhaseTotal({ designUnits: 5, buildingUnits: 5, completedUnits: 5 })
  assert.equal(phases.total, 15)
})

test('buildingProfile reads opening and delivery from detailProfile', () => {
  const profile = buildingProfile({
    name: '能建天誉府',
    detailProfile: {
      openingTime: '2024年12月开盘',
      deliveryTime: '2026年12月交房',
      landArea: '33000㎡'
    }
  })
  assert.equal(profile.openingTime, '2024年12月开盘')
  assert.equal(profile.deliveryTime, '2026年12月交房')
  assert.equal(profile.landArea, '33000㎡')
  assert.equal(buildingProfile({}).openingTime, '暂无资料')
})

test('buildingListDeliveryTimeLine formats detailProfile and dates', () => {
  assert.equal(
    buildingListDeliveryTimeLine({
      detailProfile: { deliveryTime: '2026年12月交房' }
    }),
    '（交房时间：2026年12月交房）'
  )
  assert.equal(
    buildingListDeliveryTimeLine({ detailProfile: { deliveryTime: '2020-01-01' } }),
    '（交房时间：2020年1月1日）'
  )
  assert.equal(
    buildingListDeliveryTimeLine({
      detailProfile: { deliveryTime: '2#3#4#5#6#预计2025年年底交房' }
    }),
    '（交房时间：2025年年底交房）'
  )
  assert.equal(
    buildingListDeliveryTimeLine({
      detailProfile: { deliveryTime: '2026年8月30日开盘' }
    }),
    '（交房时间：2026年8月30日）'
  )
  assert.equal(buildingListDeliveryTimeLine({}), '')
})