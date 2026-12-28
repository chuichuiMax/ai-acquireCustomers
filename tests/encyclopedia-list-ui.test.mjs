import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

test('encyclopedia index uses list cards not folder grid', () => {
  const page = readFileSync(new URL('../subpages/mine/encyclopedia.vue', import.meta.url), 'utf8')
  assert.match(page, /encyclopedia-file-list/)
  assert.doesNotMatch(page, /case-gallery-folder-grid/)
})

test('encyclopedia file list row shows title and chevron', () => {
  const list = readFileSync(new URL('../components/encyclopedia-file-list.vue', import.meta.url), 'utf8')
  assert.match(list, /file-title/)
  assert.match(list, /file-chevron/)
  assert.match(list, /row\.name/)
})