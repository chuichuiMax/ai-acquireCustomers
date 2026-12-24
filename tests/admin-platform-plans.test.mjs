import assert from 'node:assert/strict'
import test from 'node:test'

import { filterPlans, planFileEntries } from '../utils/admin-platform-plans.mjs'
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