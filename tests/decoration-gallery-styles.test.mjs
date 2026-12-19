import assert from 'node:assert/strict'
import test from 'node:test'

import { DECORATION_GALLERY_STYLES } from '../utils/decoration-gallery-styles.mjs'

test('decoration gallery styles include case gallery staples', () => {
  assert.ok(DECORATION_GALLERY_STYLES.includes('雅致现代'))
  assert.ok(DECORATION_GALLERY_STYLES.includes('复合写意'))
  assert.equal(new Set(DECORATION_GALLERY_STYLES).size, DECORATION_GALLERY_STYLES.length)
})