import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  displayMaterialFolderName,
  withStandardMaterialFolders
} from '../utils/mine-materials-display.mjs'

const uploadsPage = readFileSync(new URL('../subpages/mine/uploads.vue', import.meta.url), 'utf8')
const folderPage = readFileSync(new URL('../subpages/mine/folder.vue', import.meta.url), 'utf8')

function pageMethods(source, mpContentApi, uni = {}) {
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/^import[\s\S]*?from ['"][^'"]+['"]\s*$/gm, '')
    .replace('export default', 'return')
  return new Function(
    'TabBar', 'internalPageMixin', 'mpContentApi', 'formatUploadTime', 'uni',
    'mediaUrl', 'galleryCoverPath', 'displayMaterialFolderName', 'withStandardMaterialFolders',
    'MY_MATERIALS_ROUGH_NOTICE', 'errorMessage', 'galleryThumbUrl', script
  )(
    {}, {}, mpContentApi, () => '', uni,
    (path) => (path ? `media:${path}` : ''),
    (gallery) => gallery?.cover_thumbnail_file_url || gallery?.cover_file_url || '',
    displayMaterialFolderName,
    withStandardMaterialFolders,
    '',
    (error) => error?.message || '',
    () => ''
  ).methods
}

test('uploads page shows rough-folder notice and three-column folder grid', () => {
  assert.match(uploadsPage, /MY_MATERIALS_ROUGH_NOTICE/)
  assert.match(uploadsPage, /grid-template-columns:\s*repeat\(3/)
})

test('folder summaries retain cover addresses and empty folders stay coverless', async () => {
  const methods = pageMethods(uploadsPage, {
    myMaterialFolders: async () => ({
      folders: [
        { id: 'rough', name: '毛坯房图库', count: 2, cover_thumbnail_file_url: '/rough-thumb.jpg', cover_file_url: '/rough.jpg' },
        { id: 'generated', name: 'AI生图图库', count: 1, cover_thumbnail_file_url: null, cover_file_url: '/generated.jpg' },
        { id: 'uploads', name: '我的上传', count: 0, cover_thumbnail_file_url: null, cover_file_url: null },
        { id: 'works', name: '我的作品', count: 0, cover_thumbnail_file_url: null, cover_file_url: null }
      ]
    })
  })
  const vm = { loadingFolders: false, loadError: '', galleries: [] }
  await methods.loadGalleries.call(vm)
  assert.equal(vm.galleries[0].cover_thumbnail_file_url, '/rough-thumb.jpg')
  assert.equal(methods.folderCoverUrl.call(vm, vm.galleries[0]), 'media:/rough-thumb.jpg')
  assert.equal(methods.folderCoverUrl.call(vm, vm.galleries[1]), 'media:/generated.jpg')
  assert.equal(methods.folderCoverUrl.call(vm, vm.galleries[2]), '')
})

test('upload and delete reload the first page of the selected folder', async () => {
  const reloads = []
  let finish
  const completed = () => new Promise((resolve) => { finish = resolve })
  const uni = {
    chooseImage: ({ success }) => success({ tempFilePaths: ['new.png'] }),
    showModal: ({ success }) => success({ confirm: true }),
    showToast: () => finish(),
    setNavigationBarTitle: () => {}
  }
  const methods = pageMethods(folderPage, {
    myMaterialFolders: async () => ({ folders: [{ id: 'uploads', gallery_id: 'actual-uploads', can_upload: true, name: '我的上传' }] }),
    myMaterialItems: async () => ({ items: [], total: 0 }),
    uploadCover: async () => {},
    deleteGalleryItem: async () => {}
  }, uni)
  const vm = {
    folderId: 'uploads',
    galleryMeta: { id: 'uploads', gallery_id: 'actual-uploads', can_upload: true },
    uploading: false,
    selectedIds: ['old-item'],
    items: [{ id: 'old-item', can_manage: true }],
    canSelectItem: item => item.can_manage,
    cancelEdit() { this.selectedIds = [] },
    itemError: '',
    loadItems: async (reset) => reloads.push(reset),
    ensureInternalAccess: async () => true
  }

  let done = completed()
  methods.chooseImages.call(vm)
  await done
  done = completed()
  methods.removeSelected.call(vm)
  await done

  assert.deepEqual(reloads, [true, true])
})

test('folder page defaults to upload and edit, then switches to delete and cancel', () => {
  assert.match(folderPage, /v-if="!editing"[\s\S]*上传/)
  assert.match(folderPage, /v-if="!editing"[\s\S]*编辑/)
  assert.match(folderPage, /v-else[\s\S]*删除/)
  assert.match(folderPage, /v-else[\s\S]*取消/)
})

test('material folder uploads use mp content cover (same as PC material import)', () => {
  const mpApi = readFileSync(new URL('../apis/mp.js', import.meta.url), 'utf8')
  assert.match(mpApi, /uploadCover:[\s\S]*?\/api\/mp\/content\/uploads\/cover/)
  assert.match(folderPage, /uploadCover/)
})

test('generated folder uses works-style download and edit-only footer', () => {
  assert.match(folderPage, /isGeneratedGallery/)
  assert.match(folderPage, /saveImageUrlToPhotosAlbum/)
  assert.match(folderPage, /canUpload && !isGeneratedGallery/)
  assert.match(folderPage, /生成时间/)
})

test('enterprise folder retains date filters, upload status and explicit upload scope after page split', async () => {
  const listCalls = []
  const uploads = []
  let uploadTask
  const methods = pageMethods(folderPage, {
    galleryItems: async (...args) => {
      listCalls.push(args)
      return { items: [{ id: 'photo' }], total: 1, pending_upload_count: 2, upload_failures: [{ id: 'failed' }] }
    },
    uploadCover: async (...args) => uploads.push(args)
  }, {
    chooseImage: ({ success }) => { uploadTask = success({ tempFilePaths: ['room.png'] }) },
    showToast: () => {}
  })
  const vm = {
    scope: 'enterprise', categoryId: 'shared-rough', galleryMeta: { can_upload: true },
    dateFrom: '2026-10-01', dateTo: '2026-10-16', page: 1,
    loading: false, uploading: false, itemError: '', pageVisible: false,
    stopUploadWatch: () => {}, loadItems: async () => {}
  }
  await methods.loadItems.call(vm, true)
  assert.deepEqual(listCalls, [['shared-rough', 'enterprise', {
    page: 1, page_size: 30, date_from: '2026-10-01', date_to: '2026-10-16'
  }]])
  assert.equal(vm.pendingUploadCount, 2)
  assert.equal(vm.uploadFailures.length, 1)
  methods.chooseImages.call(vm)
  await uploadTask
  assert.deepEqual(uploads, [['room.png', 'shared-rough', 'rough', 'enterprise']])
})

test('enterprise folder previews originals outside edit mode', () => {
  let preview
  const methods = pageMethods(folderPage, {}, { previewImage: (options) => { preview = options } })
  const item = { id: 'photo', file_url: '/original.png' }
  methods.toggleItem.call({ scope: 'enterprise', editing: false, items: [item], itemFileUrl: (row) => row.file_url }, item)
  assert.deepEqual(preview, { current: '/original.png', urls: ['/original.png'] })
})
