import assert from 'node:assert/strict'
import test from 'node:test'

import {
  estateImageOriginalUrl,
  estateImageThumbUrl,
  estatePublicSitePath,
  setEstateOssPublicBaseUrl
} from '../utils/estate-public-image.mjs'

test('OSS estate-plans URL maps to site /public/ path', () => {
  const oss =
    'https://hongyang01.oss-cn-beijing.aliyuncs.com/estate-plans/7a1dd38e0f8e4870951e087727abd00c.jpg'
  assert.equal(
    estatePublicSitePath(oss),
    '/public/estate-plans/7a1dd38e0f8e4870951e087727abd00c.jpg'
  )
})

test('estate images use api base + /public/, not OSS直链', () => {
  setEstateOssPublicBaseUrl('https://hongyang01.oss-cn-beijing.aliyuncs.com')
  const oss =
    'https://hongyang01.oss-cn-beijing.aliyuncs.com/estate-plans/abc.jpg'
  assert.equal(
    estateImageOriginalUrl(oss, 'https://ai.hi-run.net'),
    'https://ai.hi-run.net/public/estate-plans/abc.jpg'
  )
  assert.equal(
    estateImageThumbUrl(oss, 360, 'https://ai.hi-run.net'),
    'https://ai.hi-run.net/public/estate-plans/abc.jpg'
  )
  const album = '/public/images/estate-building-album/x/001.jpg'
  assert.equal(
    estateImageOriginalUrl(album, 'https://ai.hi-run.net'),
    'https://ai.hi-run.net/public/images/estate-building-album/x/001.jpg'
  )
})