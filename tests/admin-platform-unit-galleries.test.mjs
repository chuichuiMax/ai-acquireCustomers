import assert from 'node:assert/strict'
import test from 'node:test'

import {
  formatUnitFolderLabel,
  unitGalleriesForBuilding,
  unitGalleryImageName,
  unitImageFileLabel,
  unitImageSpaceTag,
  unitGalleryImagesForFolder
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

test('demo seed images load for 新芙蓉之都 first folder', () => {
  const folders = unitGalleriesForBuilding({ name: '新芙蓉之都' })
  const images = unitGalleryImagesForFolder(folders[0].id)
  assert.equal(images.length, 2)
  assert.equal(images[0].materialType, '毛坯图')
})