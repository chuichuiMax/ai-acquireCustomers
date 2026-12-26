import assert from 'node:assert/strict'
import test from 'node:test'

import {
  estateImageOriginalUrl,
  estateImageThumbUrl,
  setEstateOssPublicBaseUrl
} from '../utils/estate-public-image.mjs'

test('estate OSS thumb vs original', () => {
  setEstateOssPublicBaseUrl('https://bucket.oss-cn-hangzhou.aliyuncs.com')
  const path = '/public/images/estate-building-album/x/001.jpg'
  assert.equal(
    estateImageOriginalUrl(path, 'https://ai.hi-run.net'),
    'https://bucket.oss-cn-hangzhou.aliyuncs.com/images/estate-building-album/x/001.jpg'
  )
  assert.match(estateImageThumbUrl(path, 360, 'https://ai.hi-run.net'), /resize,w_360/)
})