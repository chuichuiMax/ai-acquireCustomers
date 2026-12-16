import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(path.join(root, 'components/gallery-material-picker.vue'), 'utf8')

test('gallery material picker supports multi select confirm and case folder workspace', () => {
  assert.match(source, /name: 'GalleryMaterialPicker'/)
  assert.match(source, /CaseGalleryPickerWorkspace/)
  assert.match(source, /maxCount/)
  assert.match(source, /initialSelected/)
  assert.match(source, /\$emit\('confirm'/)
  assert.match(source, /\$emit\('close'/)
  assert.match(source, /mpContentApi\.galleryItems/)
})

test('cover and generate pages are not rewritten to use shared picker yet', () => {
  const cover = fs.readFileSync(path.join(root, 'pages/cover/cover.vue'), 'utf8')
  const generate = fs.readFileSync(path.join(root, 'pages/generate/generate.vue'), 'utf8')
  assert.doesNotMatch(cover, /gallery-material-picker/)
  assert.doesNotMatch(generate, /gallery-material-picker/)
})
