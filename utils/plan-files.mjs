/** 前期产品上传（与 PC `web/src/utils/planFiles.js` 对齐） */

export const MAX_PLAN_UPLOAD_FILES = 20

const PLAN_FILE_KINDS = {
  doc: 'word',
  docx: 'word',
  xls: 'excel',
  xlsx: 'excel',
  pdf: 'pdf',
  dwg: 'cad',
  dxf: 'cad',
  jpg: 'image',
  jpeg: 'image',
  png: 'image',
  webp: 'image',
  gif: 'image',
  ppt: 'ppt',
  pptx: 'ppt'
}

export function planKindFromFileName(name = '') {
  const match = String(name).match(/\.([a-zA-Z0-9]+)$/)
  const ext = match ? match[1].toLowerCase() : ''
  return PLAN_FILE_KINDS[ext] || 'ppt'
}

/** 与 OSS 返回的 estate-plans 路径对齐，便于百科分享与小程序展示 */
export function planSharePublicPath(url) {
  let raw = String(url || '').split('?')[0].split('#')[0].trim()
  if (!raw) return raw
  if (raw.startsWith('/public/http')) {
    return planSharePublicPath(raw.slice('/public/'.length))
  }
  if (raw.startsWith('/public/')) return raw
  try {
    if (/^https?:\/\//i.test(raw)) {
      const { pathname } = new URL(raw)
      if (pathname.startsWith('/public/')) return pathname
      const marker = '/estate-plans/'
      const idx = pathname.indexOf(marker)
      if (idx >= 0) return `/public${pathname.slice(idx)}`
    }
  } catch {
    return raw
  }
  if (/^estate-plans\//.test(raw)) return `/public/${raw}`
  if (raw.startsWith('public/')) return `/${raw}`
  return raw
}

export function newPlanRowId(index = 0) {
  return `mp${Date.now()}${index}${Math.random().toString(36).slice(2, 8)}`
}

export function planRecordsFromUploads(uploaded, context) {
  const {
    startId,
    rowIdFactory,
    estate,
    buildingId = '',
    province = '湖南省',
    city = '长沙市',
    district = '—',
    productType = '',
    remark = '',
    uploader,
    uploaderUid = '',
    uploaderEmployeeId = '',
    uploadedAt
  } = context
  const type = String(productType || '').trim()
  const note = String(remark || '').trim()
  const estateName = String(estate || '').trim()
  const normalizedBuildingId =
    buildingId != null && buildingId !== '' ? String(buildingId) : ''
  return uploaded.map((file, index) => ({
    id:
      typeof rowIdFactory === 'function'
        ? rowIdFactory(index)
        : startId + index,
    estate: estateName,
    buildingId: normalizedBuildingId,
    province,
    city,
    district,
    layout: '—',
    productType: type,
    remark: note,
    fileName: file.name,
    files: [{ name: file.name, url: file.url, kind: file.kind }],
    fileUrl: file.url,
    fileKinds: [file.kind],
    state: '上传成功',
    uploader,
    uploaderUid: String(uploaderUid || '').trim(),
    uploaderEmployeeId: String(uploaderEmployeeId || '').trim(),
    uploadedAt
  }))
}