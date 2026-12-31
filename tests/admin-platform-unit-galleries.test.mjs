import assert from 'node:assert/strict'
import test from 'node:test'

import {
  buildUnitGallerySharePayload,
  unitGalleryItemIsShareable,
  unitGalleryShareSelectionDiagnostics,
  unitGalleryShareEmptyToast,
  unitGalleryUploadAllowedMediaKinds,
  unitGalleryUploadFieldHint,
  UNIT_GALLERY_IMAGE_MAX_BYTES,
  UNIT_GALLERY_VIDEO_MAX_BYTES,
  unitGalleryUploadFileWithinSizeLimit,
  unitGalleryUploadTooLargeMessage,
  mediaKindFromChooseMediaFile,
  buildUnitGalleryShareTitle,
  formatUnitFolderLabel,
  formatUnitGalleryAddressLine,
  UNIT_GALLERY_FOLDER_TABS,
  UNIT_GALLERY_SCHEMES,
  normalizeUnitGalleryScheme,
  unitGalleryFolderId,
  unitGallerySchemeOf,
  unitGallerySchemeGroups,
  unitGallerySchemesWithTabItems,
  UNIT_GALLERY_SCHEME_ALL,
  nextUnitGallerySpaceFileNames,
  renumberUnitGalleryImageNames,
  parseUnitGallerySpaceSequence,
  unitGalleryMaterialNeedsSpace,
  unitGalleriesForBuilding,
  unitGalleryImageName,
  unitImageFileLabel,
  unitImageSpaceTag,
  unitGalleryImagesForFolder,
  mergeUnitGalleryImagesFromServer,
  unitGalleryShareImagePath,
  pickUnitGalleryUploadUrl,
  unitGalleryUploadStoredUrl,
  normalizeUnitGalleryStoredUrl,
  normalizeUnitGalleryLinkUrl,
  filterUnitGalleryFolders,
  unitGalleryImageDisplayUrl,
  isUnitGalleryVideoItem,
  isUnitGalleryPdfItem,
  isUnitGalleryDocumentItem,
  normalizeUnitGalleryMediaType,
  unitGalleryMediaTypeFromUpload,
  unitGalleryDocumentIconSrc,
  officeKindFromFileName,
  isUnitGalleryCadItem
} from '../utils/admin-platform-unit-galleries.mjs'
import { saveUnitGalleryImages } from '../utils/admin-platform-store.mjs'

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

test('nextUnitGallerySpaceFileNames increments per space and material type', () => {
  assert.equal(parseUnitGallerySpaceSequence('客厅2', '客厅'), 2)
  assert.equal(parseUnitGallerySpaceSequence('IMG-客厅', '客厅'), 0)
  const existing = [
    { materialType: '毛坯图', space: '客厅', name: '客厅1' },
    { materialType: '毛坯图', space: '客厅', name: '客厅2' },
    { materialType: '毛坯图', space: '主卧', name: '主卧1' },
    { materialType: '效果图', space: '客厅', name: '客厅1' }
  ]
  const names = nextUnitGallerySpaceFileNames({
    space: '客厅',
    materialType: '毛坯图',
    existingRows: existing,
    count: 2
  })
  assert.deepEqual(names, ['客厅3', '客厅4'])
  const perScheme = nextUnitGallerySpaceFileNames({
    space: '客厅',
    materialType: '毛坯图',
    existingRows: existing,
    count: 1,
    scheme: '方案C'
  })
  assert.deepEqual(perScheme, ['客厅1'])
  const effectNames = nextUnitGallerySpaceFileNames({
    space: '客厅',
    materialType: '效果图',
    existingRows: existing,
    count: 2
  })
  assert.deepEqual(effectNames, ['客厅2', '客厅3'])
})

test('scheme filter lists 全部 plus schemes that have items in tab', () => {
  const images = [
    { materialType: '毛坯图', scheme: '方案A', name: '客厅1' },
    { materialType: '毛坯图', scheme: '方案C', name: '客厅1' },
    { materialType: '效果图', scheme: '方案B', name: '客厅1' }
  ]
  const schemes = unitGallerySchemesWithTabItems(images, '毛坯图')
  assert.deepEqual(schemes, ['方案A', '方案C'])
  const groups = unitGallerySchemeGroups(images, '毛坯图', UNIT_GALLERY_SCHEME_ALL)
  assert.equal(groups.length, 2)
})

test('renumberUnitGalleryImageNames resets sequence per scheme', () => {
  const rows = [
    { id: '1', folderId: 'f1', scheme: '方案A', materialType: '毛坯图', space: '客厅', name: '客厅4' },
    { id: '2', folderId: 'f1', scheme: '方案C', materialType: '毛坯图', space: '客厅', name: '客厅5' }
  ]
  const next = renumberUnitGalleryImageNames(rows)
  assert.equal(next.find((r) => r.id === '1').name, '客厅1')
  assert.equal(next.find((r) => r.id === '2').name, '客厅1')
})

test('floor plan uploads use 平面1 prefix without space', () => {
  const existing = [
    { materialType: '平面图', name: '平面1' },
    { materialType: '平面图', name: '平面2' },
    { materialType: '毛坯图', space: '客厅', name: '客厅1' }
  ]
  const names = nextUnitGallerySpaceFileNames({
    space: '',
    materialType: '平面图',
    existingRows: existing,
    count: 1
  })
  assert.deepEqual(names, ['平面3'])
})

test('unit gallery schemes A–J with legacy default', () => {
  assert.equal(UNIT_GALLERY_SCHEMES.length, 10)
  assert.equal(UNIT_GALLERY_SCHEMES[0], '方案A')
  assert.equal(normalizeUnitGalleryScheme('方案J'), '方案J')
  assert.equal(unitGallerySchemeOf({}), '方案A')
  assert.equal(unitGalleryFolderId('b1', 'u9'), 'ug-b1-u9')
})

test('unitGalleryMaterialNeedsSpace only for rough and effect photos', () => {
  assert.equal(unitGalleryMaterialNeedsSpace('毛坯图'), true)
  assert.equal(unitGalleryMaterialNeedsSpace('效果图'), true)
  assert.equal(unitGalleryMaterialNeedsSpace('平面图'), false)
  assert.equal(unitGalleryMaterialNeedsSpace('毛坯漫游'), false)
  assert.equal(UNIT_GALLERY_FOLDER_TABS.includes('链接'), false)
  assert.equal(UNIT_GALLERY_FOLDER_TABS.includes('毛坯漫游'), true)
})

test('formatUnitGalleryAddressLine matches list subtitle', () => {
  const building = { city: '长沙市', name: '新芙蓉之都' }
  const folder = { buildingNo: '1', roomNo: '202', area: '236' }
  assert.equal(formatUnitGalleryAddressLine(building, folder), '长沙·新芙蓉之都1栋202室·236㎡')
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
    pickUnitGalleryUploadUrl({
      success: true,
      data: { image_url: 'https://ai.hi-run.net/public/images/estate-unit-gallery/u1.jpg' }
    }),
    'https://ai.hi-run.net/public/images/estate-unit-gallery/u1.jpg'
  )
  assert.equal(
    pickUnitGalleryUploadUrl({ public_path: '/public/videos/estate-unit-gallery/v1.mp4' }),
    '/public/videos/estate-unit-gallery/v1.mp4'
  )
  assert.equal(
    unitGalleryUploadStoredUrl({
      image_url: 'https://ai.hi-run.net/public/images/estate-unit-gallery/u1.jpg',
      mediaType: 'image'
    }),
    '/public/images/estate-unit-gallery/u1.jpg'
  )
  assert.equal(
    unitGalleryUploadStoredUrl({
      success: true,
      url: 'https://ai.hi-run.net/public/images/estate-unit-gallery/030a8f7c-4a0f-4087-9103-abcd.jpg',
      mediaType: 'image'
    }),
    '/public/images/estate-unit-gallery/030a8f7c-4a0f-4087-9103-abcd.jpg'
  )
  assert.equal(
    pickUnitGalleryUploadUrl({ asset: { file_url: '/api/mp/content/covers/x/file' } }),
    '/api/mp/content/covers/x/file'
  )
  assert.equal(normalizeUnitGalleryStoredUrl('https://x/public/a.png'), '/public/a.png')
  const display = unitGalleryImageDisplayUrl('/public/a.png')
  assert.ok(display.includes('/public/a.png'))
  assert.ok(!display.includes('access_token'))
  const thumbDisplay = unitGalleryImageDisplayUrl({
    url: '/public/images/estate-unit-gallery/a.png',
    thumbnail_file_url: '/api/mp/admin-platform/unit-gallery-images/ugi-1/thumbnail'
  })
  assert.ok(thumbDisplay.includes('/api/mp/admin-platform/unit-gallery-images/ugi-1/thumbnail'))
  assert.ok(!thumbDisplay.includes('/public/images/estate-unit-gallery/a.png'))
})

test('mediaKindFromChooseMediaFile detects iOS chooseMedia rows', () => {
  assert.equal(mediaKindFromChooseMediaFile({ fileType: 'video', tempFilePath: 'wxfile://tmp' }), 'video')
  assert.equal(
    mediaKindFromChooseMediaFile({ fileType: 'image', duration: 12, tempFilePath: 'wxfile://tmp' }),
    'video'
  )
  assert.equal(
    mediaKindFromChooseMediaFile({ tempFilePath: 'wxfile://tmp/abc.mov' }),
    'video'
  )
  assert.equal(mediaKindFromChooseMediaFile({ tempFilePath: 'wxfile://tmp/abc.jpg' }), 'image')
})

test('unit gallery upload rules by material tab', () => {
  assert.deepEqual([...unitGalleryUploadAllowedMediaKinds('毛坯图')], ['image', 'video'])
  assert.deepEqual([...unitGalleryUploadAllowedMediaKinds('效果图')], ['image', 'video'])
  assert.deepEqual([...unitGalleryUploadAllowedMediaKinds('平面图')], ['image', 'video', 'pdf', 'cad'])
  assert.equal(unitGalleryUploadFieldHint('平面图'), '图片 / 视频 / CAD / PDF')
  assert.equal(UNIT_GALLERY_IMAGE_MAX_BYTES, 20 * 1024 * 1024)
  assert.equal(UNIT_GALLERY_VIDEO_MAX_BYTES, 200 * 1024 * 1024)
  assert.equal(
    unitGalleryUploadTooLargeMessage('video'),
    '视频大小不能超过 200MB'
  )
  assert.equal(
    unitGalleryUploadFileWithinSizeLimit({ kind: 'video', size: UNIT_GALLERY_VIDEO_MAX_BYTES }),
    true
  )
  assert.equal(
    unitGalleryUploadFileWithinSizeLimit({ kind: 'video', size: UNIT_GALLERY_VIDEO_MAX_BYTES + 1 }),
    false
  )
  assert.equal(unitGalleryItemIsShareable({ materialType: '平面图', mediaType: 'pdf' }), false)
  assert.equal(unitGalleryItemIsShareable({ materialType: '毛坯图', mediaType: 'video' }), true)
  assert.equal(unitGalleryItemIsShareable({ materialType: '毛坯漫游', mediaType: 'link' }), false)
})

test('unitGalleryShareImagePath keeps site public paths without URL constructor', () => {
  const OriginalURL = globalThis.URL
  globalThis.URL = undefined
  try {
    assert.equal(
      unitGalleryShareImagePath(
        'https://ai.hi-run.net/public/images/estate-unit-gallery/客厅.jpg?x-oss-process=image/resize,w_480'
      ),
      '/public/images/estate-unit-gallery/客厅.jpg'
    )
    assert.equal(
      unitGalleryShareImagePath(
        'https://hongyang02.oss-cn-hangzhou.aliyuncs.com/images/estate-unit-gallery/a.png'
      ),
      '/public/images/estate-unit-gallery/a.png'
    )
    const payload = buildUnitGallerySharePayload(
      { name: '保利天瑞' },
      { area: '133' },
      [
        {
          name: '客厅1',
          materialType: '效果图',
          mediaType: 'image',
          url: 'https://ai.hi-run.net/public/images/estate-unit-gallery/a48eab87.jpg'
        }
      ]
    )
    assert.equal(payload.sheets.length, 1)
    assert.equal(payload.sheets[0].url, '/public/images/estate-unit-gallery/a48eab87.jpg')
    assert.equal(payload.title, '保利天瑞133㎡装修案例效果图')
  } finally {
    globalThis.URL = OriginalURL
  }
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
  assert.equal(payload.sheets[0].kind, 'image')
  assert.equal(payload.title, '新芙蓉之都236㎡装修案例毛坯图')
  assert.equal(unitGalleryShareImagePath('https://x/public/b.png'), '/public/b.png')
  assert.equal(
    unitGalleryShareImagePath(
      'http://172.16.103.15:9000/images/tiechuideUId/e01f947f-0a85-4f09-b5bf-43da094d0da6.jpg'
    ),
    '/public/images/tiechuideUId/e01f947f-0a85-4f09-b5bf-43da094d0da6.jpg'
  )

  const withPdf = buildUnitGallerySharePayload(
    { name: '盘' },
    { area: '120' },
    [
      {
        name: '平面1',
        url: '/public/ug/plan.pdf',
        materialType: '平面图',
        mediaType: 'pdf'
      },
      {
        name: '客厅1',
        url: '/public/ug/v.mp4',
        materialType: '毛坯图',
        mediaType: 'video'
      }
    ]
  )
  assert.equal(withPdf.sheets.length, 1)
  assert.equal(withPdf.sheets[0].kind, 'video')
})

test('buildUnitGalleryShareTitle uses single tab or 参考 for cross-tab picks', () => {
  const building = { name: '保利天瑞' }
  const folder = { name: '图册·251.0㎡', area: '251' }
  assert.equal(
    buildUnitGalleryShareTitle(building, folder, [{ materialType: '效果图' }]),
    '保利天瑞251㎡装修案例效果图'
  )
  assert.equal(
    buildUnitGalleryShareTitle(building, folder, [
      { materialType: '效果图' },
      { materialType: '平面图' }
    ]),
    '保利天瑞251㎡装修案例参考'
  )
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

test('unit gallery video detection uses mediaType and storage path', () => {
  assert.equal(
    normalizeUnitGalleryMediaType({
      url: '/public/videos/estate-unit-gallery/f/vid'
    }),
    'video'
  )
  assert.equal(
    normalizeUnitGalleryMediaType({
      media_type: 'video',
      url: '/public/images/estate-unit-gallery/x.jpg'
    }),
    'video'
  )
  assert.ok(
    isUnitGalleryVideoItem({
      url: '/public/videos/estate-unit-gallery/358fb5c77cb81149ea34d1045c1ca331'
    })
  )
  assert.equal(
    isUnitGalleryVideoItem({
      url: '/public/images/estate-unit-gallery/a.jpg'
    }),
    false
  )
})

test('unit gallery pdf detection and public path', () => {
  assert.ok(
    isUnitGalleryPdfItem({
      mediaType: 'pdf',
      url: '/public/files/estate-unit-gallery/x.pdf'
    })
  )
  assert.equal(
    normalizeUnitGalleryMediaType({
      url: '/public/files/estate-unit-gallery/report.pdf'
    }),
    'pdf'
  )
  assert.equal(
    unitGalleryShareImagePath('files/estate-unit-gallery/a.pdf'),
    '/public/files/estate-unit-gallery/a.pdf'
  )
  assert.equal(
    unitGalleryMediaTypeFromUpload({ mediaType: 'pdf', url: '/public/files/estate-unit-gallery/a.pdf' }),
    'pdf'
  )
  assert.equal(
    normalizeUnitGalleryMediaType({ url: '/public/files/estate-unit-gallery/a.docx' }),
    'word'
  )
  assert.equal(
    normalizeUnitGalleryMediaType({ mediaType: 'excel', url: '/public/files/estate-unit-gallery/a.xlsx' }),
    'excel'
  )
  assert.equal(
    normalizeUnitGalleryMediaType({ mediaType: 'ppt', url: '/public/files/estate-unit-gallery/a.pptx' }),
    'ppt'
  )
  assert.ok(isUnitGalleryDocumentItem({ mediaType: 'ppt' }))
  assert.equal(unitGalleryDocumentIconSrc('word'), '/static/file-type-icons/word.svg')
})

test('unit gallery cad files for floor plans', () => {
  assert.equal(officeKindFromFileName('平面.dwg'), 'cad')
  assert.equal(
    normalizeUnitGalleryMediaType({ url: '/public/files/estate-unit-gallery/plan.dxf' }),
    'cad'
  )
  assert.ok(isUnitGalleryCadItem({ mediaType: 'cad', url: '/public/files/estate-unit-gallery/a.dwg' }))
  assert.equal(unitGalleryDocumentIconSrc('cad'), '/static/file-type-icons/cad.svg')
})

test('mergeUnitGalleryImagesFromServer keeps local-only uploads until bundle sync', () => {
  const folderId = 'merge-test-folder'
  saveUnitGalleryImages([
    {
      id: 'local-ppt',
      folderId,
      materialType: '毛坯图',
      url: '/public/files/estate-unit-gallery/local.pptx',
      mediaType: 'ppt',
      uploadedAt: '2026.12.18 12:00:00'
    }
  ])
  mergeUnitGalleryImagesFromServer(folderId, [
    {
      id: 'remote-pdf',
      folderId,
      materialType: '毛坯图',
      url: '/public/files/estate-unit-gallery/remote.pdf',
      mediaType: 'pdf',
      uploadedAt: '2026.12.17 12:00:00'
    }
  ])
  const rows = unitGalleryImagesForFolder(folderId)
  assert.equal(rows.length, 2)
  assert.ok(rows.some((row) => row.id === 'local-ppt'))
})

test('demo seed images load for 新芙蓉之都 first folder', () => {
  const folders = unitGalleriesForBuilding({ name: '新芙蓉之都' })
  const images = unitGalleryImagesForFolder(folders[0].id)
  assert.equal(images.length, 2)
  assert.equal(images[0].materialType, '毛坯图')
})
