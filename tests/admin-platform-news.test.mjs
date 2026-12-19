import assert from 'node:assert/strict'
import test from 'node:test'

import {
  isPersistableNewsMediaUrl,
  newsMediaThumbSrc,
  sanitizeNewsMediaPreviews
} from '../utils/admin-platform-news.mjs'

test('isPersistableNewsMediaUrl rejects temp and base64', () => {
  assert.equal(isPersistableNewsMediaUrl('wxfile://tmp/a.jpg'), false)
  assert.equal(isPersistableNewsMediaUrl('data:image/jpeg;base64,abc'), false)
  assert.equal(isPersistableNewsMediaUrl('/api/mp/content/covers/1/file'), true)
  assert.equal(isPersistableNewsMediaUrl('https://ai.hi-run.net/x.jpg'), true)
})

test('sanitizeNewsMediaPreviews drops oversized data URLs', () => {
  const huge = `data:image/jpeg;base64,${'a'.repeat(700_000)}`
  const out = sanitizeNewsMediaPreviews(['/api/x', huge, '  '])
  assert.deepEqual(out, ['/api/x'])
})

test('newsMediaThumbSrc keeps small data URLs and resolves API paths', () => {
  const small = 'data:image/jpeg;base64,abc'
  assert.equal(newsMediaThumbSrc(small), small)
  assert.equal(newsMediaThumbSrc('wxfile://tmp/x'), 'wxfile://tmp/x')
  const api = newsMediaThumbSrc('/api/mp/content/covers/9/file')
  assert.match(api, /\/api\/mp\/content\/covers\/9\/file/)
})