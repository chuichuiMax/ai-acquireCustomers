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

export function planRecordsFromUploads(uploaded, context) {
  const {
    startId,
    estate,
    buildingId = '',
    province = '湖南省',
    city = '长沙市',
    district = '—',
    productType = '',
    remark = '',
    uploader,
    uploadedAt
  } = context
  const type = String(productType || '').trim()
  const note = String(remark || '').trim()
  return uploaded.map((file, index) => ({
    id: startId + index,
    estate,
    buildingId,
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
    uploadedAt
  }))
}