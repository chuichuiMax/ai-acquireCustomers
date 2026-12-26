import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildPlanEncyclopediaSharePayload,
  enrichPlansWithPublicFiles,
  filterPlans,
  planFileEntries,
  plansForBuilding,
  savePlansForBuilding
} from '../utils/admin-platform-plans.mjs'
import {
  ADMIN_PLATFORM_STORAGE_KEYS,
  loadPlans,
  loadPlansRaw,
  savePlans
} from '../utils/admin-platform-store.mjs'
import { buildEncyclopediaMpSharePath } from '../utils/encyclopedia-share.mjs'
import { planSharePublicPath } from '../utils/plan-files.mjs'
import { EARLY_STAGE_PRODUCT_TYPES } from '../utils/early-stage-product.mjs'

test('planFileEntries returns files array and falls back to fileUrl', () => {
  assert.deepEqual(
    planFileEntries({
      fileName: 'a.pdf、b.docx',
      files: [
        { name: 'a.pdf', url: '/public/a.pdf' },
        { name: 'b.docx', url: '/public/b.docx' }
      ]
    }),
    [
      { name: 'a.pdf', url: '/public/a.pdf' },
      { name: 'b.docx', url: '/public/b.docx' }
    ]
  )
  assert.deepEqual(planFileEntries({ fileName: 'legacy.pdf', fileUrl: '/public/legacy.pdf' }), [
    { name: 'legacy.pdf', url: '/public/legacy.pdf' }
  ])
})

test('plansForBuilding matches buildingId or trimmed estate name', () => {
  savePlans([
    { id: 1, estate: ' 保利天瑞 ', buildingId: 'b-1', fileName: 'a.pdf' },
    { id: 2, estate: '其它盘', buildingId: 'b-2', fileName: 'b.pdf' }
  ])
  const byId = plansForBuilding({ id: 'b-1', name: '保利天瑞' })
  assert.deepEqual(byId.map((row) => row.id), [1])
  const byName = plansForBuilding({ id: 'uuid-other', name: '保利天瑞' })
  assert.deepEqual(byName.map((row) => row.id), [1])
  const byAlias = plansForBuilding({ id: 'uuid-other', name: '全称', alias: '保利天瑞' })
  assert.deepEqual(byAlias.map((row) => row.id), [1])
})

test('filterPlans respects product type capsule', () => {
  const rows = [
    { id: 1, fileName: 'a.pdf', productType: EARLY_STAGE_PRODUCT_TYPES[0] },
    { id: 2, fileName: 'b.pdf', productType: EARLY_STAGE_PRODUCT_TYPES[1] },
    { id: 3, fileName: 'c.pdf' }
  ]
  assert.equal(filterPlans(rows, { productTypeFilter: '全部' }).length, 3)
  assert.equal(
    filterPlans(rows, { productTypeFilter: EARLY_STAGE_PRODUCT_TYPES[1] }).map((r) => r.id),
    [2]
  )
})

test('plan share public path and encyclopedia payload', () => {
  assert.equal(
    planSharePublicPath('https://x/oss/estate-plans/abc.jpg'),
    '/public/estate-plans/abc.jpg'
  )
  const payload = buildPlanEncyclopediaSharePayload(
    {
      id: 'p1',
      fileName: '方案.jpg',
      files: [{ name: '方案.jpg', url: '/public/estate-plans/方案.jpg', kind: 'image' }],
      productType: EARLY_STAGE_PRODUCT_TYPES[0],
      uploader: '张三'
    },
    { id: 'b1', name: '保利天瑞' }
  )
  assert.equal(payload.title, '保利天瑞前期产品')
  assert.equal(payload.parts.length, 1)
  assert.equal(payload.sheets.length, 1)
  assert.equal(payload.sheets[0].kind, 'image')
  assert.match(buildEncyclopediaMpSharePath('share-1'), /encyclopedia-share/)
  const multi = buildPlanEncyclopediaSharePayload(
    [
      {
        id: 'p1',
        files: [{ url: '/public/estate-plans/a.jpg', kind: 'image' }],
        productType: EARLY_STAGE_PRODUCT_TYPES[0]
      },
      {
        id: 'p2',
        files: [{ url: '/public/estate-plans/b.jpg', kind: 'image' }],
        productType: EARLY_STAGE_PRODUCT_TYPES[1]
      }
    ],
    { name: '保利天瑞' }
  )
  assert.equal(multi.sheets.length, 2)
  assert.equal(multi.title, '保利天瑞前期产品')
  assert.equal(multi.parts[0].items[0].title, '前期产品')
})

test('enrichPlansWithPublicFiles restores fileUrl from stored plan by id', () => {
  savePlans([
    {
      id: 99,
      estate: '保利天瑞',
      fileUrl: '/public/estate-plans/server.jpg',
      files: [{ url: '/public/estate-plans/server.jpg', kind: 'image', name: 'a.jpg' }],
      uploadedAt: '2026.12.20 10:00:00'
    }
  ])
  const enriched = enrichPlansWithPublicFiles([
    {
      id: 99,
      estate: '保利天瑞',
      remark: '客户画像',
      productType: '客户画像描摹',
      uploadedAt: '2026.12.24 18:00:00'
    }
  ])
  const payload = buildPlanEncyclopediaSharePayload(enriched, { name: '保利天瑞' })
  assert.equal(payload.sheets.length, 1)
  assert.match(payload.sheets[0].url, /estate-plans/)
})

test('plan share maps office docs to link sheets for encyclopedia API', () => {
  const payload = buildPlanEncyclopediaSharePayload(
    {
      files: [{ url: '/public/estate-plans/x.docx', kind: 'word', name: '竞品.docx' }],
      productType: EARLY_STAGE_PRODUCT_TYPES[2]
    },
    { name: '保利天瑞' }
  )
  assert.equal(payload.sheets[0].kind, 'link')
})

test('savePlansForBuilding keeps other estates when tombstones hide local building rows', () => {
  const store = {}
  globalThis.uni = {
    getStorageSync: (key) => store[key] ?? '',
    setStorageSync: (key, value) => {
      store[key] = value
    }
  }
  savePlans([
    { id: 10, estate: 'A盘', buildingId: 'a', fileName: 'old.ppt' },
    { id: 20, estate: 'B盘', buildingId: 'b', fileName: 'keep.ppt' }
  ])
  store[ADMIN_PLATFORM_STORAGE_KEYS.deletedRowIds] = JSON.stringify({ plans: [10] })
  assert.equal(plansForBuilding({ id: 'a', name: 'A盘' }).length, 0)
  savePlansForBuilding('a', 'A盘', [
    { id: 11, estate: 'A盘', buildingId: 'a', fileName: 'new.ppt', state: '上传成功' }
  ])
  assert.deepEqual(
    loadPlansRaw()
      .map((row) => row.id)
      .sort((a, b) => a - b),
    [11, 20]
  )
  assert.deepEqual(
    loadPlans()
      .map((row) => row.id)
      .sort((a, b) => a - b),
    [11, 20]
  )
  delete globalThis.uni
})