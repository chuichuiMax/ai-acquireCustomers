import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildDesignerShareTitle,
  designerPublicShareView,
  pmPublicShareView,
  resolvePmShareImageUrl
} from '../utils/estate-public-share-view.mjs'

const publicMediaUrl = (path) => (path ? `https://cdn.example${path}` : '')

test('designer public share mirrors case card title pattern', () => {
  const title = buildDesignerShareTitle(
  {
    title: '朱金波',
    store_name: '苏州鸿扬-北湖店',
    fengge: '现代简约,雅致现代',
    experience_years: 12
  },
  { name: '朱金波', store: '苏州鸿扬-北湖店' }
  )
  assert.match(title, /朱金波/)
  assert.match(title, /现代简约|雅致现代|苏州鸿扬/)

  const view = designerPublicShareView(
    {
      title: '朱金波',
      store_name: '苏州鸿扬-北湖店',
      thumb: '/public/designer.jpg',
      fengge: '雅致现代',
      cases: [{ thumb: '/public/case.jpg', title: '客厅' }]
    },
    { name: '朱金波', sharerName: '徐迎港', sharerPhone: '18163761233' },
    publicMediaUrl
  )
  assert.equal(view.caseInfo.sharerPhone, '18163761233')
  assert.equal(view.images.length, 1)
  assert.match(view.coverUrl, 'designer.jpg')
})

test('pm public share uses certificate cover for share card', () => {
  const view = pmPublicShareView(
    ['/public/cert.jpg', '/public/cert-2.jpg'],
    { title: '谢康民', sharerName: '徐迎港', sharerPhone: '18163761233' },
    publicMediaUrl
  )
  assert.match(view.caseInfo.title, /谢康民/)
  assert.match(view.shareCardCoverUrl, 'cert.jpg')
  assert.equal(view.images.length, 1)
  assert.equal(view.fieldLabels.building, '项目经理')
  assert.equal(view.imageSectionTitle, '证书照片')
})

test('pm share resolves public certificate urls for wechat card', () => {
  const publicMediaUrl = (path) => `https://ai.hi-run.net${path}`
  assert.equal(
    resolvePmShareImageUrl('/public/pm/cert.jpg', publicMediaUrl),
    'https://ai.hi-run.net/public/pm/cert.jpg'
  )
  assert.equal(
    resolvePmShareImageUrl('https://file.hi-run.com/x.jpg', publicMediaUrl),
    'https://file.hi-run.com/x.jpg'
  )
})