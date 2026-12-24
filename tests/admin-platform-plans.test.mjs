import assert from 'node:assert/strict'
import test from 'node:test'

import { buildPlanEncyclopediaSharePayload, filterPlans, planFileEntries } from '../utils/admin-platform-plans.mjs'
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
  assert.equal(payload.title, `保利天瑞 · ${EARLY_STAGE_PRODUCT_TYPES[0]}`)
  assert.equal(payload.parts.length, 0)
  assert.equal(payload.sheets.length, 1)
  assert.equal(payload.sheets[0].kind, 'image')
  assert.match(buildEncyclopediaMpSharePath('share-1'), /encyclopedia-share/)
})