import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildUnitGallerySharePayload,
  formatUnitFolderLabel,
  unitGalleriesForBuilding,
  unitGalleryImageName,
  unitImageFileLabel,
  unitImageSpaceTag,
  unitGalleryImagesForFolder,
  unitGalleryShareImagePath,
  pickUnitGalleryUploadUrl,
  normalizeUnitGalleryStoredUrl,
  normalizeUnitGalleryLinkUrl,
  filterUnitGalleryFolders,
  unitGalleryImageDisplayUrl
} from '../utils/admin-platform-unit-galleries.mjs'

test('unitGalleriesForBuilding matches 新芙蓉之都 demo folders', () => {
  const rows = unitGalleriesForBuilding({ id: 'remote-uuid', name: '新芙蓉之都' })
  assert.equal(rows.length, 3)
  assert.equal(formatUnitFolderLabel(rows[0]), '1栋202室·236㎡')
  assert.equal(formatUnitFolderLabel(rows[1]), '1栋303室·236㎡')
})

test('unitGalleriesForBuilding hides folders that belong to another unit', () => {
  const rows = unitGalleriesForBuilding({ name: '新芙蓉之都' }, 'ln-1')
  assert.equal(rows.length, 0)
})

test('formatUnitFolderLabel normalizes dash to middle dot', () => {
  assert.equal(formatUnitFolderLabel({ name: '1栋808室-120㎡' }), '1栋808室·120㎡')
})

test('unit gallery image fields match PC row shape', () => {
  const name = unitGalleryImageName('IMG_20261011_001.jpg', '客厅')
  assert.equal(name, 'IMG_20261011_001.jpg-客厅')
  const row = { name, space: '客厅' }
  assert.equal(unitImageFileLabel(row), 'IMG_20261011_001.jpg')
  assert.equal(unitImageSpaceTag(row), '客厅')
})

test('pickUnitGalleryUploadUrl and display urls handle PC and mp payloads', () => {
  assert.equal(
    pickUnitGalleryUploadUrl({ image_url: '/public/images/u/1.jpg' }),
    '/public/images/u/1.jpg'
  )
  assert.equal(
    pickUnitGalleryUploadUrl({ asset: { file_url: '/api/mp/content/covers/x/file' } }),
    '/api/mp/content/covers/x/file'
  )
  assert.equal(normalizeUnitGalleryStoredUrl('https://x/public/a.png'), '/public/a.png')
  const display = unitGalleryImageDisplayUrl('/public/a.png')
  assert.ok(display.includes('/public/a.png'))
  assert.ok(!display.includes('access_token'))
})

test('buildUnitGallerySharePayload keeps public image paths only', () => {
  const payload = buildUnitGallerySharePayload(
    { name: '新芙蓉之都' },
    { name: '1栋202室-236㎡' },
    [
      {
        name: 'IMG-客厅',
        url: 'https://ai.hi-run.net/public/ug/a.jpg',
        materialType: '毛坯图'
      },
      { name: 'bad', url: '/static/local.png', materialType: '毛坯图' }
    ],
    '三居'
  )
  assert.equal(payload.sheets.length, 1)
  assert.equal(payload.sheets[0].url, '/public/ug/a.jpg')
  assert.match(payload.title, /新芙蓉之都/)
  assert.equal(unitGalleryShareImagePath('https://x/public/b.png'), '/public/b.png')
})

test('filterUnitGalleryFolders matches name and remark', () => {
  const rows = [
    { id: '1', name: '8栋808室-120㎡', remark: '' },
    { id: '2', name: '9栋201室-90㎡', remark: '样板间' }
  ]
  assert.equal(filterUnitGalleryFolders(rows, '808').length, 1)
  assert.equal(filterUnitGalleryFolders(rows, '样板').length, 1)
})

test('normalizeUnitGalleryLinkUrl adds https scheme', () => {
  assert.equal(normalizeUnitGalleryLinkUrl('example.com/x'), 'https://example.com/x')
})

test('demo seed images load for 新芙蓉之都 first folder', () => {
  const folders = unitGalleriesForBuilding({ name: '新芙蓉之都' })
  const images = unitGalleryImagesForFolder(folders[0].id)
  assert.equal(images.length, 2)
  assert.equal(images[0].materialType, '毛坯图')
})