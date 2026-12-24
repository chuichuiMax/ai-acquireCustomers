import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildEncyclopediaH5Link,
  buildEncyclopediaMpSharePath,
  buildEncyclopediaSharePayloadKey,
  collectEncyclopediaShareParts,
  collectEncyclopediaShareSheets,
  encyclopediaDocumentCheckState,
  encyclopediaSheetKey,
  toggleEncyclopediaSheetDocumentSelection,
  encyclopediaPartCheckState,
  extractShareId,
  toggleEncyclopediaDocumentSelection,
  toggleEncyclopediaPartSelection
} from '../utils/encyclopedia-share.mjs'
import {
  encyclopediaShareCoverUrl,
  encyclopediaShareGalleryImages,
  encyclopediaSharerToAdvisor,
  normalizeEncyclopediaSharePayload
} from '../utils/encyclopedia-share-view.mjs'

test('collectEncyclopediaShareParts keeps only checked chapters', () => {
  const parts = [
    {
      title: '第一部分',
      items: [
        { title: 'A', content: 'a' },
        { title: 'B', content: 'b' }
      ]
    }
  ]
  const shared = collectEncyclopediaShareParts(parts, ['0-1'], (part) => part.items || [])
  assert.equal(shared.length, 1)
  assert.equal(shared[0].items.length, 1)
  assert.equal(shared[0].items[0].title, 'B')
})

test('part and document select all toggles', () => {
  const parts = [
    { title: '第1部分', items: [{ title: 'A' }, { title: 'B' }] },
    { title: '第2部分', items: [{ title: 'C' }] }
  ]
  const partItems = (part) => part.items || []
  assert.equal(encyclopediaPartCheckState(0, parts[0], [], partItems), 'none')
  let selected = toggleEncyclopediaPartSelection(0, parts[0], [], partItems)
  assert.deepEqual(selected, ['0-0', '0-1'])
  assert.equal(encyclopediaPartCheckState(0, parts[0], selected, partItems), 'all')
  selected = toggleEncyclopediaPartSelection(0, parts[0], selected, partItems)
  assert.deepEqual(selected, [])
  selected = toggleEncyclopediaDocumentSelection(parts, [], partItems)
  assert.deepEqual(selected, ['0-0', '0-1', '1-0'])
  assert.equal(encyclopediaDocumentCheckState(parts, selected, partItems), 'all')
})

test('collectEncyclopediaShareSheets keeps only checked gallery images', () => {
  const tabs = [
    { title: '图1', url: '/public/encyclopedia/a/images/1.png' },
    { title: '图2', url: '/public/encyclopedia/a/images/2.png' }
  ]
  const key = encyclopediaSheetKey(tabs[1], 1)
  const sheets = collectEncyclopediaShareSheets(tabs, [key])
  assert.equal(sheets.length, 1)
  assert.equal(sheets[0].title, '图2')
  assert.equal(sheets[0].url, '/public/encyclopedia/a/images/2.png')
  assert.deepEqual(toggleEncyclopediaSheetDocumentSelection(tabs, []), [
    tabs[0].url,
    tabs[1].url
  ])
})

test('share payload key changes when selected sheets differ', () => {
  const a = buildEncyclopediaSharePayloadKey('设计师介绍', [], [{ title: 'P1', url: '/public/a.png' }])
  const b = buildEncyclopediaSharePayloadKey('设计师介绍', [], [{ title: 'P2', url: '/public/b.png' }])
  assert.notEqual(a, b)
})

test('normalizeEncyclopediaSharePayload reads sheets from outline fallback', () => {
  const payload = normalizeEncyclopediaSharePayload({
    id: 's1',
    title: '111',
    parts: [],
    sheets: [],
    outline: {
      sheets: [{ title: '图1', url: '/public/encyclopedia/a.png' }],
      sharer: { name: '徐', phone: '181' }
    }
  })
  assert.equal(payload.sheets.length, 1)
  assert.equal(payload.sharer.name, '徐')
})

test('encyclopedia share gallery uses public image urls', () => {
  const cover = encyclopediaShareCoverUrl(
    [{ title: '图1', url: '/public/encyclopedia/a.png' }],
    (path) => `https://ai.hi-run.net${path}`
  )
  assert.match(cover, '/public/encyclopedia/a.png')
  const mixed = encyclopediaShareGalleryImages(
    [
      { title: '视频', url: '/public/videos/estate-unit-gallery/a.mp4', kind: 'video' },
      { title: '客厅', url: '/public/images/estate-unit-gallery/a/客厅1.webp', kind: 'image' }
    ],
    (path) => `https://ai.hi-run.net${path}`
  )
  assert.equal(mixed.length, 1)
  assert.match(mixed[0].displayUrl, '客厅1')
  const advisor = encyclopediaSharerToAdvisor({
    name: '张三',
    role: '家装顾问',
    branch: '长沙芙蓉店',
    phone: '13510874227'
  })
  assert.equal(advisor.branch, '长沙芙蓉店')
})

test('build encyclopedia share links', () => {
  assert.equal(
    buildEncyclopediaH5Link('http://124.232.148.28:8080', 'abc'),
    'http://124.232.148.28:8080/share/encyclopedia/abc'
  )
  assert.match(buildEncyclopediaMpSharePath('abc'), /shareId=abc/)
  assert.equal(extractShareId({ share: { id: 'x1' } }), 'x1')
})