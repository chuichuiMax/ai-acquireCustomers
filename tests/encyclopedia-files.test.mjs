import assert from 'node:assert/strict'
import test from 'node:test'

import { WIKI_FILE_SEED } from '../utils/admin-platform-seed.mjs'
import {
  looksLikeWikiFileSeed,
  normalizeWikiFile,
  filterWikiFilesByTab,
  wikiGalleryImages,
  wikiShareSheetTabs,
  wikiFileHasOutline,
  wikiFileCoverUrl,
  encyclopediaSheetKind,
  normalizeWikiShareSheet,
  encyclopediaObjectKeyFromUrl,
  encyclopediaPublicImagePath,
  encyclopediaImageDisplayUrl
} from '../utils/encyclopedia-files.mjs'

test('normalizeWikiFile maps server outline fields', () => {
  const row = normalizeWikiFile({
    id: 'uuid-1',
    name: '20260617鸿扬家装基.pdf',
    type: 'pdf',
    sourceName: 'orig.pdf',
    uploader: 'tiechuideUId',
    uploadedAt: '2026-06-17 10:00:00',
    outline: { title: '基装', parts: [{ title: '第一章', items: [] }] }
  })
  assert.equal(row.id, 'uuid-1')
  assert.equal(row.type, 'pdf')
  assert.equal(row.outline.title, '基装')
})

test('looksLikeWikiFileSeed detects demo fallback only', () => {
  assert.equal(looksLikeWikiFileSeed(WIKI_FILE_SEED), true)
  assert.equal(
    looksLikeWikiFileSeed([{ id: 'real-id', name: '20260617鸿扬家装基.pdf', type: 'pdf' }]),
    false
  )
})

test('encyclopedia public images use HTTPS直链 without access_token', () => {
  assert.equal(
    encyclopediaPublicImagePath('https://ai.hi-run.net/public/encyclopedia/g1/a.png?x=1'),
    '/public/encyclopedia/g1/a.png'
  )
  assert.equal(
    encyclopediaPublicImagePath(
      'https://hongyang01.oss-cn-beijing.aliyuncs.com/encyclopedia/g1/images/a.jpg'
    ),
    '/public/encyclopedia/g1/images/a.jpg'
  )
  const signed =
    'https://hongyang01.oss-cn-beijing.aliyuncs.com/encyclopedia/g1/a.jpg?OSSAccessKeyId=x&Expires=1&Signature=y'
  assert.equal(encyclopediaObjectKeyFromUrl(signed), 'encyclopedia/g1/a.jpg')
  assert.equal(encyclopediaPublicImagePath(signed), '/public/encyclopedia/g1/a.jpg')
  assert.equal(
    encyclopediaImageDisplayUrl(signed, (path) => `https://ai.hi-run.net${path}`, () => ''),
    'https://ai.hi-run.net/public/encyclopedia/g1/a.jpg'
  )
  const url = encyclopediaImageDisplayUrl(
    '/public/encyclopedia/g1/a.png',
    (path) => `https://cdn.test${path}`,
    () => 'https://cdn.test/private?access_token=secret'
  )
  assert.equal(url, 'https://cdn.test/public/encyclopedia/g1/a.png')
  assert.equal(encyclopediaPublicImagePath('pending'), '')
  const unitPath = '/public/images/estate-unit-gallery/b1/客厅1.webp'
  assert.equal(
    encyclopediaImageDisplayUrl(unitPath, (path) => `https://ai.hi-run.net${path}`, () => ''),
    'https://ai.hi-run.net/public/images/estate-unit-gallery/b1/客厅1.webp'
  )
  const planPath = '/public/estate-plans/abc.webp'
  assert.equal(
    encyclopediaImageDisplayUrl(planPath, (path) => `https://ai.hi-run.net${path}`, () => ''),
    'https://ai.hi-run.net/public/estate-plans/abc.webp'
  )
  const ossUrl =
    'https://bucket.oss-cn-hangzhou.aliyuncs.com/images/estate-unit-gallery/b1/%E5%AE%A2%E5%8E%851.webp'
  assert.equal(
    encyclopediaImageDisplayUrl(ossUrl, (path) => `https://ai.hi-run.net${path}`, () => ''),
    'https://ai.hi-run.net/public/images/estate-unit-gallery/b1/%E5%AE%A2%E5%8E%851.webp'
  )
})

test('gallery file maps images for share tabs', () => {
  const file = normalizeWikiFile({
    id: 'g1',
    name: '测试图库',
    file_type: 'gallery',
    outline: {
      title: '测试图库',
      images: [
        { name: '封面', url: '/public/encyclopedia/g1/images/x.png' },
        { name: 'pending', url: 'pending' }
      ]
    }
  })
  assert.equal(file.type, 'gallery')
  assert.equal(wikiGalleryImages(file).length, 2)
  assert.equal(wikiShareSheetTabs(file).length, 1)
  assert.equal(wikiFileHasOutline(file), true)
  assert.equal(wikiFileCoverUrl(file), '/public/encyclopedia/g1/images/x.png')
})

test('encyclopediaSheetKind detects video pdf and gallery kind field', () => {
  assert.equal(
    encyclopediaSheetKind({ url: '/public/videos/encyclopedia/g1/a.mp4' }),
    'video'
  )
  assert.equal(encyclopediaSheetKind({ url: '/public/encyclopedia/x/doc.pdf' }), 'pdf')
  assert.equal(encyclopediaSheetKind({ kind: 'word', url: '/public/encyclopedia/g1/files/a.docx' }), 'word')
  assert.equal(encyclopediaSheetKind({ kind: 'ppt', url: '/public/encyclopedia/g1/files/slides.pptx' }), 'ppt')
  assert.equal(
    encyclopediaSheetKind({ kind: 'cad', url: '/public/encyclopedia/g1/files/plan.dwg' }),
    'cad'
  )
  assert.equal(
    normalizeWikiShareSheet({ name: 'v1', url: '/public/videos/encyclopedia/v1', kind: 'video' }).kind,
    'video'
  )
})

test('wikiFileCoverUrl uses first outline sheet for documents', () => {
  const file = normalizeWikiFile({
    id: 'w1',
    name: 'demo.word',
    type: 'word',
    outline: {
      sheets: [
        { title: 'p1', url: 'pending' },
        { title: 'p2', url: '/public/encyclopedia/w1/sheets/1.png' }
      ]
    }
  })
  assert.equal(wikiFileCoverUrl(file), '/public/encyclopedia/w1/sheets/1.png')
})

test('filterWikiFilesByTab treats real pdf like PC', () => {
  const list = [
    normalizeWikiFile({ id: 'a', name: 'demo.pdf', type: 'pdf' })
  ]
  assert.equal(filterWikiFilesByTab(list, 'PDF').length, 1)
  assert.equal(filterWikiFilesByTab(list, 'Word').length, 0)
  const mixed = [
    normalizeWikiFile({ id: 'g', name: '图库', file_type: 'gallery' }),
    normalizeWikiFile({ id: 'p', name: 'a.pdf', type: 'pdf' })
  ]
  assert.equal(filterWikiFilesByTab(mixed, '图库').length, 1)
})