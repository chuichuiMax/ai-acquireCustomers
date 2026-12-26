import assert from 'node:assert/strict'
import test from 'node:test'

import {
  designerCaseToShareView,
  resolveDesignerCaseItem,
  storeDesignerShareCases
} from '../utils/designer-case-view.mjs'

test('designerCaseToShareView maps building layout area style and pics', () => {
  const view = designerCaseToShareView({
    title: '建发缦云',
    loupan: '建发缦云',
    huxing: '四居室',
    ztmianji: '141',
    fengge: '北欧之光',
    thumb: 'https://cdn/x-cover.jpg',
    pics: [
      { url: 'https://cdn/x-cover.jpg' },
      { url: 'https://cdn/x-2.jpg' }
    ]
  })
  assert.equal(view.caseInfo.building, '建发缦云')
  assert.equal(view.caseInfo.layout, '四居室')
  assert.equal(view.caseInfo.area, '141')
  assert.equal(view.caseInfo.style, '北欧之光')
  assert.equal(view.coverUrl, 'https://cdn/x-cover.jpg')
  assert.equal(view.images.length, 1)
  assert.equal(view.images[0].displayUrl, 'https://cdn/x-2.jpg')
})

test('resolveDesignerCaseItem merges cached pics for share list row', () => {
  const full = {
    id: 9,
    loupan: '建发缦云',
    huxing: '四居室',
    ztmianji: '141',
    thumb: 'https://cdn/cover.jpg',
    pics: [{ url: 'https://cdn/cover.jpg' }, { url: 'https://cdn/2.jpg' }]
  }
  storeDesignerShareCases([full])
  const merged = resolveDesignerCaseItem({ id: 9, thumb: 'https://cdn/cover.jpg' }, 0)
  assert.equal(merged.huxing, '四居室')
  assert.equal(merged.pics.length, 2)
})