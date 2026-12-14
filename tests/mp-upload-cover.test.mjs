import assert from 'node:assert/strict'
import test from 'node:test'

import { coverFilePathFromUpload } from '../utils/mp-upload-cover.mjs'

test('coverFilePathFromUpload reads asset.file_url from MP cover upload', () => {
  const path = coverFilePathFromUpload({
    asset: { id: 'a1', file_url: '/api/mp/content/covers/a1/file', original_file_name: 'x.jpg' },
    library_item_id: 'lib-1'
  })
  assert.equal(path, '/api/mp/content/covers/a1/file')
})

test('coverFilePathFromUpload falls back to asset id', () => {
  assert.equal(coverFilePathFromUpload({ asset: { id: 'abc' } }), '/api/mp/content/covers/abc/file')
})