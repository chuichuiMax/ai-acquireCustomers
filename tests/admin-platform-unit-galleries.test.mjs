import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildUnitGallerySharePayload,
  buildUnitGallerySheetGroups,
  formatUnitFolderLabel,
  unitGalleriesForBuilding,
  unitGalleryImageName,
  unitGalleryShareImagePath,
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

test('unitGalleryShareImagePath keeps public and mp cover urls', () => {
  assert.equal(unitGalleryShareImagePath('/public/images/u1/a.jpg'), '/public/images/u1/a.jpg')
  assert.equal(
    unitGalleryShareImagePath('http://test/public/images/u1/a.png'),
    '/public/images/u1/a.png'
  )
  assert.match(
    unitGalleryShareImagePath('/api/mp/content/covers/11111111-1111-4111-8111-111111111111/file'),
    /^\/api\/mp/
  )
  assert.equal(unitGalleryShareImagePath('/static/demo.png'), '')
})

test('buildUnitGallerySharePayload matches PC share shape', () => {
  const building = { name: '美信府台', id: 'b1' }
  const folder = { id: 'f1', name: '1栋1室-43㎡', area: '43' }
  const picked = [
    {
      id: 'i1',
      materialType: '效果图',
      name: '客厅效果图',
      url: '/public/images/u1/living.jpg'
    }
  ]
  const payload = buildUnitGallerySharePayload(building, folder, picked, '三房')
  assert.equal(payload.hide_brand, true)
  assert.equal(payload.unit_gallery.building_name, '美信府台')
  assert.equal(payload.sheets.length, 1)
  assert.equal(payload.sheet_groups.length, 1)
  assert.equal(payload.sheet_groups[0].label, '效果图')
  const groups = buildUnitGallerySheetGroups(picked)
  assert.deepEqual(groups, payload.sheet_groups)
})