import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildingNewsImageDisplayUrl,
  buildingNewsMediaUrlFromUpload,
  isPersistedNewsVideoUrl
} from '../utils/admin-platform-news.mjs'

test('buildingNewsMediaUrlFromUpload keeps public OSS path', () => {
  assert.equal(
    buildingNewsMediaUrlFromUpload({
      url: '/public/images/estate-building-news/abc.jpg'
    }),
    '/public/images/estate-building-news/abc.jpg'
  )
  assert.equal(buildingNewsMediaUrlFromUpload({ image_url: '/api/mp/x' }), '')
})

test('buildingNewsImageDisplayUrl resolves public prefix', () => {
  const url = buildingNewsImageDisplayUrl('/public/images/estate-building-news/x.jpg')
  assert.ok(url.includes('/public/images/estate-building-news/x.jpg'))
})

test('isPersistedNewsVideoUrl detects public video path', () => {
  assert.equal(isPersistedNewsVideoUrl('/public/videos/estate-building-news/x.mp4'), true)
  assert.equal(isPersistedNewsVideoUrl('/public/images/estate-building-news/x.jpg'), false)
})