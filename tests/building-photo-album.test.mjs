import assert from 'node:assert/strict'
import test from 'node:test'

import {
  BUILDING_PHOTO_ALBUM_CATEGORY_TABS,
  albumCategoryByName,
  albumTabsFromPhotoAlbum,
  categoryHasAlbumImages,
  masterPlanUrlFromBuilding
} from '../utils/building-photo-album.mjs'
import { buildingListMasterPlanThumb } from '../utils/admin-platform-buildings.mjs'

test('categoryHasAlbumImages requires a non-empty image path', () => {
  assert.equal(categoryHasAlbumImages({ images: [] }), false)
  assert.equal(categoryHasAlbumImages({ images: [{ title: '无图' }] }), false)
  assert.equal(categoryHasAlbumImages({ images: [{ image: '/x.png' }] }), true)
})

test('albumTabsFromPhotoAlbum hides empty standard tabs', () => {
  assert.deepEqual(albumTabsFromPhotoAlbum(null), [])
  const tabs = albumTabsFromPhotoAlbum({
    masterPlan: '/public/estate/mp.png',
    categories: [
      { name: '效果图', images: [{ image: '/a.jpg' }] },
      { name: '航拍', images: [] },
      { name: '证照', images: [{ image: '/b.jpg' }] }
    ]
  })
  assert.deepEqual(tabs, ['效果图', '证照'])
  assert.ok(!tabs.includes('总平面'))
  for (const name of BUILDING_PHOTO_ALBUM_CATEGORY_TABS) {
    if (name !== '效果图') assert.ok(!tabs.includes(name), name)
  }
  assert.ok(!tabs.includes('户型图'))
})

test('albumCategoryByName returns empty stub for standard tab without data', () => {
  const cat = albumCategoryByName(null, '效果图')
  assert.equal(cat.name, '效果图')
  assert.deepEqual(cat.images, [])
})

test('buildingListMasterPlanThumb uses album masterPlan only when present', () => {
  const base = 'https://api.example.com'
  assert.equal(buildingListMasterPlanThumb({ name: '无图' }, base), '')
  assert.equal(
    masterPlanUrlFromBuilding({
      detailProfile: { photoAlbum: { masterPlan: '/public/estate/x.png' } }
    }),
    '/public/estate/x.png'
  )
  assert.equal(
    buildingListMasterPlanThumb(
      { detailProfile: { photoAlbum: { masterPlan: '/public/estate/x.png' } } },
      base
    ),
    `${base}/public/estate/x.png`
  )
})