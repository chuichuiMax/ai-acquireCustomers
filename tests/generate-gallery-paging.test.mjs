import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import {
  filterCaseGalleryChildren,
  filterCaseGalleryItems,
  findCaseGalleryRoot,
  isCaseGalleryChild,
  isEnterpriseCaseGallery
} from '../utils/case-gallery.mjs'
import { galleryStyle } from '../utils/materials-logic.mjs'
import { isGalleryItemUsed } from '../utils/gallery-items.mjs'

const source = readFileSync(new URL('../pages/generate/generate.vue', import.meta.url), 'utf8')
const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/^import[\s\S]*?from ['"][^'"]+['"]\r?\n/gm, '')
  .replace('export default', 'return')

function loadPage(galleryItems) {
  return new Function(
    'TabBar',
    'VideoProductionForm',
    'TalkingVideoForm',
    'CaseGalleryPickerWorkspace',
    'filterCaseGalleryChildren',
    'filterCaseGalleryItems',
    'findCaseGalleryRoot',
    'isCaseGalleryChild',
    'isEnterpriseCaseGallery',
    'galleryStyle',
    'mpContentApi',
    'mpMeApi',
    'downloadMediaToTempFile',
    'errorMessage',
    'galleryThumbUrl',
    'mediaUrl',
    'thumbUrl',
    'internalPageMixin',
    'consumeVideoReuseDraft',
    'contentTypeIcon',
    'isGalleryItemUsed',
    'saveActiveGeneration',
    'formatContentRequestJson',
    'buildDirectProductionSelection',
    'mapNrlxToCtCode',
    'AI_COVER_SMART_RANDOM_VARIANT',
    'filterCoverPromptsForMode',
    'findAiCoverPromptOption',
    'isAiCoverSmartRandomVariant',
    'builtinCoverEmptyText',
    'preserveOverlayAlpha',
    script
  )(
    {},
    {},
    {},
    {},
    filterCaseGalleryChildren,
    filterCaseGalleryItems,
    findCaseGalleryRoot,
    isCaseGalleryChild,
    isEnterpriseCaseGallery,
    galleryStyle,
    { galleryItems },
    {},
    async () => '',
    (error) => String((error && error.message) || error || ''),
    (item) => item,
    (url) => url,
    (url) => url,
    {},
    () => null,
    () => '',
    isGalleryItemUsed,
    () => {},
    () => '',
    () => ({}),
    () => '',
    'smart',
    (prompts) => prompts,
    () => null,
    () => false,
    () => '',
    () => ''
  )
}

function bindComputed(vm, page, names) {
  for (const name of names) {
    Object.defineProperty(vm, name, {
      configurable: true,
      get() {
        return page.computed[name].call(vm)
      }
    })
  }
  return vm
}

function viewModel(page, galleries) {
  return bindComputed(
    {
      ...page.data(),
      ...page.methods,
      galleries
    },
    page,
    [
      'activeGallery',
      'galleryParent',
      'galleryChildren',
      'activeCaseGalleryRoot',
      'caseGalleryBrowseActive',
      'caseGalleryFolderPickActive',
      'visibleGalleryItems'
    ]
  )
}

function pageItems(galleryId, page, count, total) {
  return {
    items: Array.from({ length: count }, (_, index) => ({ id: `${galleryId}-${page}-${index}` })),
    total
  }
}

test('generate gallery pages items and stops loading after the picker closes', () => {
  assert.match(source, /@scrolltolower="loadMoreGalleryItems"/)
  assert.match(source, /page_size: 30/)
  assert.match(source, /正在加载图片…/)
  assert.match(source, /onHide\(\) \{\s*this\.cancelGalleryLoad\(\)/)
  assert.match(source, /onUnload\(\) \{\s*this\.cancelGalleryLoad\(\)/)
  assert.doesNotMatch(source, /loadAllGalleryItems/)
})

test('opening a gallery loads only the first page and scrolling appends the next page', async () => {
  const calls = []
  const page = loadPage(async (galleryId, scope, params) => {
    calls.push({ galleryId, scope, params })
    return pageItems(galleryId, params.page, 30, 70)
  })
  const vm = viewModel(page, [{ id: 'rough', name: '毛坯房图库', visibility: 'enterprise' }])

  await page.methods.openGallery.call(vm, 'rough')
  assert.deepEqual(calls, [{ galleryId: 'rough', scope: '', params: { page: 1, page_size: 30 } }])
  assert.equal(vm.galleryItems.length, 30)
  assert.equal(vm.galleryHasMore, true)

  await page.methods.loadMoreGalleryItems.call(vm)
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[1].params, { page: 2, page_size: 30 })
  assert.equal(vm.galleryItems.length, 60)
})

test('closing the gallery discards an in-flight page and stops further requests', async () => {
  const calls = []
  let release
  const pending = new Promise((resolve) => {
    release = resolve
  })
  const page = loadPage(async (galleryId, scope, params) => {
    calls.push({ galleryId, params })
    await pending
    return pageItems(galleryId, params.page, 30, 11130)
  })
  const vm = viewModel(page, [{ id: 'rough', name: '毛坯房图库', visibility: 'enterprise' }])

  const opening = page.methods.openGallery.call(vm, 'rough')
  await Promise.resolve()
  assert.equal(calls.length, 1)
  page.methods.closeGallery.call(vm)
  release()
  await opening

  assert.equal(vm.galleryOpen, false)
  assert.deepEqual(vm.galleryItems, [])
  await page.methods.loadMoreGalleryItems.call(vm)
  assert.equal(calls.length, 1)
})

test('reopening the same gallery while it is loading does not start another full walk', async () => {
  const calls = []
  let release
  const pending = new Promise((resolve) => {
    release = resolve
  })
  const page = loadPage(async (galleryId, scope, params) => {
    calls.push(params.page)
    await pending
    return pageItems(galleryId, params.page, 30, 60)
  })
  const vm = viewModel(page, [{ id: 'rough', name: '毛坯房图库', visibility: 'enterprise' }])

  const first = page.methods.openGallery.call(vm, 'rough')
  await Promise.resolve()
  const second = page.methods.openGallery.call(vm, 'rough')
  release()
  await Promise.all([first, second])

  assert.deepEqual(calls, [1])
  assert.equal(vm.galleryItems.length, 30)
})

test('case gallery root only shows folders and does not request gallery items', async () => {
  const calls = []
  const page = loadPage(async (galleryId, scope, params) => {
    calls.push({ galleryId, params })
    return pageItems(galleryId, params.page, 1, 1)
  })
  const vm = viewModel(page, [
    { id: 'case', name: '案例图库', visibility: 'enterprise' },
    { id: 'child', name: '案例甲', parent_id: 'case', visibility: 'enterprise' }
  ])

  await page.methods.openGallery.call(vm, 'case')
  assert.equal(vm.caseGalleryFolderPickActive, true)
  assert.deepEqual(calls, [])
  assert.deepEqual(vm.galleryItems, [])
})
