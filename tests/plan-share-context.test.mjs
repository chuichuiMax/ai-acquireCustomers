import assert from 'node:assert/strict'
import test from 'node:test'

import {
  isPlanMaterialSharePayload,
  isUnitGalleryMaterialSharePayload,
  parsePlanShareContextFromParts
} from '../utils/plan-share-context.mjs'

test('parsePlanShareContextFromParts reads estate and product type', () => {
  const ctx = parsePlanShareContextFromParts([
    {
      title: '前期产品',
      items: [{ title: '竞品分析', content: '楼盘：保利天瑞\n文件：竞品分析' }]
    }
  ])
  assert.equal(ctx.building, '保利天瑞')
  assert.equal(ctx.productType, '竞品分析')
})

test('isPlanMaterialSharePayload detects parts or estate-plans sheets', () => {
  assert.equal(isPlanMaterialSharePayload([], [{ url: '/public/estate-plans/a.jpg' }]), true)
  assert.equal(
    isPlanMaterialSharePayload([{ title: '前期产品', items: [{ title: 'x', content: '' }] }], []),
    true
  )
  assert.equal(isPlanMaterialSharePayload([], []), false)
})

test('isUnitGalleryMaterialSharePayload detects gallery paths or title', () => {
  assert.equal(
    isUnitGalleryMaterialSharePayload([], [{ url: '/public/images/estate-unit-gallery/a.jpg' }], ''),
    true
  )
  assert.equal(isUnitGalleryMaterialSharePayload([], [], '保利天瑞251㎡装修案例效果图'), true)
})