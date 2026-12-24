import { WIKI_FILE_SEED } from './admin-platform-seed.mjs'
import { unitGalleryShareImagePath } from './admin-platform-unit-galleries.mjs'
import { planSharePublicPath } from './plan-files.mjs'
import { loadWikiFilesCached, saveWikiFiles } from './admin-platform-store.mjs'

export const ENCYCLOPEDIA_TYPE_FILTERS = ['全部', 'Word', 'PDF', '图库']

const ENCYCLOPEDIA_VIDEO_EXT = /\.(mp4|mov|webm|m4v)(\?|#|$)/i
const ENCYCLOPEDIA_PDF_EXT = /\.pdf(\?|#|$)/i
const ENCYCLOPEDIA_WORD_EXT = /\.docx?(\?|#|$)/i
const ENCYCLOPEDIA_EXCEL_EXT = /\.xls[x]?(\?|#|$)/i
const ENCYCLOPEDIA_PPT_EXT = /\.pptx?(\?|#|$)/i
const ENCYCLOPEDIA_CAD_EXT = /\.(dwg|dxf)(\?|#|$)/i
const ENCYCLOPEDIA_VIDEO_PATH = /\/videos\/encyclopedia\//i
const ENCYCLOPEDIA_PDF_PATH = /\/pdfs\/encyclopedia\//i
const ENCYCLOPEDIA_FILES_PATH = /\/files\/encyclopedia\//i
const UNIT_GALLERY_VIDEO_PATH = /\/videos\/estate-unit-gallery\//i

export const ENCYCLOPEDIA_DOC_LABELS = {
  pdf: 'PDF',
  word: 'Word',
  excel: 'Excel',
  ppt: 'PPT',
  cad: 'CAD'
}

/** 与 PC `galleryDocumentIconUrl` 同源彩色图标 */
export const ENCYCLOPEDIA_DOC_ICON_SRC = {
  pdf: '/static/file-type-icons/pdf.svg',
  word: '/static/file-type-icons/word.svg',
  excel: '/static/file-type-icons/spreadsheet.svg',
  ppt: '/static/file-type-icons/ppt.svg',
  cad: '/static/file-type-icons/cad.svg'
}

export function isEncyclopediaDocumentKind(kind) {
  return kind === 'pdf' || kind === 'word' || kind === 'excel' || kind === 'ppt' || kind === 'cad'
}

export function encyclopediaDocumentLabel(kind) {
  return ENCYCLOPEDIA_DOC_LABELS[kind] || '文档'
}

export function encyclopediaDocumentIconSrc(kind) {
  return ENCYCLOPEDIA_DOC_ICON_SRC[kind] || ENCYCLOPEDIA_DOC_ICON_SRC.pdf
}

export function encyclopediaOpenDocumentFileType(sheet = {}) {
  const kind = encyclopediaSheetKind(sheet)
  const url = String(sheet.url || '')
  const ext = url.toLowerCase().match(/\.([a-z0-9]+)(?:\?|#|$)/)
  const tail = ext && ext[1] ? ext[1] : ''
  if (kind === 'pdf') return 'pdf'
  if (kind === 'word') return tail === 'doc' ? 'doc' : 'docx'
  if (kind === 'excel') return tail === 'xls' ? 'xls' : 'xlsx'
  if (kind === 'ppt') return tail === 'ppt' ? 'ppt' : 'pptx'
  if (kind === 'cad') return tail === 'dxf' ? 'dxf' : 'dwg'
  return 'pdf'
}

/** 与后端图库 `kind` 及 URL 扩展名一致 */
export function encyclopediaSheetKind(sheet = {}) {
  const raw = String(sheet.kind || '').trim().toLowerCase()
  if (
    raw === 'image' ||
    raw === 'video' ||
    raw === 'pdf' ||
    raw === 'word' ||
    raw === 'excel' ||
    raw === 'ppt' ||
    raw === 'cad' ||
    raw === 'link'
  ) {
    return raw
  }
  const url = String(sheet.url || '')
  if (
    ENCYCLOPEDIA_VIDEO_EXT.test(url) ||
    ENCYCLOPEDIA_VIDEO_PATH.test(url) ||
    UNIT_GALLERY_VIDEO_PATH.test(url)
  ) {
    return 'video'
  }
  if (ENCYCLOPEDIA_PDF_EXT.test(url) || ENCYCLOPEDIA_PDF_PATH.test(url)) return 'pdf'
  if (ENCYCLOPEDIA_WORD_EXT.test(url)) return 'word'
  if (ENCYCLOPEDIA_EXCEL_EXT.test(url)) return 'excel'
  if (ENCYCLOPEDIA_PPT_EXT.test(url)) return 'ppt'
  if (ENCYCLOPEDIA_CAD_EXT.test(url)) return 'cad'
  if (ENCYCLOPEDIA_FILES_PATH.test(url)) return 'pdf'
  return 'image'
}

export function normalizeWikiShareSheet(sheet = {}) {
  const url = String(sheet.url || '').trim()
  const kind = encyclopediaSheetKind({ ...sheet, url })
  const fallbackTitle =
    kind === 'video'
      ? '视频'
      : isEncyclopediaDocumentKind(kind)
        ? encyclopediaDocumentLabel(kind)
        : kind === 'link'
          ? '链接'
          : '未命名'
  const title = String(sheet.title || sheet.name || '').trim() || fallbackTitle
  return {
    title,
    url,
    kind
  }
}

export function normalizeWikiFile(row = {}) {
  const name = String(row.name || '').trim()
  let type = String(row.type || row.file_type || '').toLowerCase()
  if (type === 'gallery') type = 'gallery'
  else if (!type) {
    const ext = (name.split('.').pop() || '').toLowerCase()
    if (ext === 'pdf') type = 'pdf'
    else if (['doc', 'docx', 'word'].includes(ext)) type = 'word'
    else if (['ppt', 'pptx'].includes(ext)) type = 'ppt'
  }
  return {
    id: row.id,
    name,
    type,
    sourceName: row.sourceName || row.source_name || name,
    uploader: row.uploader || '—',
    uploadedAt: row.uploadedAt || row.uploaded_at || '',
    outline: row.outline || null
  }
}

export function filterWikiFilesByTab(list, tab = '全部') {
  const rows = (Array.isArray(list) ? list : []).map(normalizeWikiFile)
  if (tab === 'Word') {
    return rows.filter((row) => row.type === 'word' || /\.(docx?|word)$/i.test(row.name))
  }
  if (tab === 'PDF') {
    return rows.filter((row) => row.type === 'pdf' || /\.pdf$/i.test(row.name))
  }
  if (tab === '图库') {
    return rows.filter((row) => row.type === 'gallery')
  }
  return rows
}

/** 从 /public/、OSS 直链或预签名 URL 提取 encyclopedia 对象 key */
export function encyclopediaObjectKeyFromUrl(url) {
  const raw = String(url || '').trim()
  if (!raw || raw === 'pending') return ''
  const bare = raw.split('?')[0].split('#')[0]
  if (bare.startsWith('/public/')) {
    const key = bare.replace(/^\/public\//, '')
    return key.startsWith('encyclopedia/') ? key : ''
  }
  if (bare.startsWith('encyclopedia/')) return bare
  try {
    if (/^https?:\/\//i.test(bare)) {
      const { pathname } = new URL(bare)
      if (pathname.startsWith('/public/')) {
        const key = pathname.replace(/^\/public\//, '')
        return key.startsWith('encyclopedia/') ? key : ''
      }
      const objectPath = pathname.replace(/^\//, '')
      if (objectPath.startsWith('encyclopedia/')) return objectPath
    }
  } catch {
    return ''
  }
  return ''
}

/** MinIO / OSS 百科图在服务端共用 object key，小程序统一走站点 /public/ 前缀 */
export function encyclopediaPublicImagePath(url) {
  const key = encyclopediaObjectKeyFromUrl(url)
  return key ? `/public/${key}` : ''
}

/**
 * 小程序 `<image>`：百科图一律经 BASE_URL/public/（微信已配置 ai.hi-run.net），
 * 避免列表接口返回的 OSS 预签名域名未进小程序合法域名列表导致灰块。
 */
export function encyclopediaImageDisplayUrl(url, publicMediaUrl, mediaUrl) {
  const raw = String(url || '').trim()
  if (!raw || raw === 'pending') return ''
  const publicPath = encyclopediaPublicImagePath(url)
  if (publicPath.startsWith('/public/')) return publicMediaUrl(publicPath)
  const unitPublic = unitGalleryShareImagePath(url)
  if (unitPublic.startsWith('/public/') && /estate-unit-gallery/.test(unitPublic)) {
    return publicMediaUrl(unitPublic)
  }
  const planPublic = planSharePublicPath(url)
  if (planPublic.startsWith('/public/') && /estate-plans/.test(planPublic)) {
    return publicMediaUrl(planPublic)
  }
  if (/^https?:\/\//i.test(raw)) {
    const fromAbsolute = unitGalleryShareImagePath(raw)
    if (fromAbsolute.startsWith('/public/') && /estate-unit-gallery/.test(fromAbsolute)) {
      return publicMediaUrl(fromAbsolute)
    }
    const fromEncyclopedia = encyclopediaPublicImagePath(raw)
    if (fromEncyclopedia.startsWith('/public/')) return publicMediaUrl(fromEncyclopedia)
    return raw
  }
  return typeof mediaUrl === 'function' ? mediaUrl(raw) : ''
}

/** 与 PC `galleryImageList` 一致 */
export function wikiGalleryImages(file) {
  const images = file && file.outline && file.outline.images
  return Array.isArray(images) ? images.filter((row) => row && typeof row === 'object') : []
}

/** 列表文件夹封面：图库首图，或 Word/PDF 识别页首图 */
export function wikiFileCoverUrl(file) {
  const row = normalizeWikiFile(file)
  if (row.type === 'gallery') {
    const image = wikiGalleryImages(row).find(
      (item) => item && item.url && String(item.url).trim() && item.url !== 'pending'
    )
    return image ? String(image.url).trim() : ''
  }
  const sheets = row.outline && row.outline.sheets
  if (Array.isArray(sheets)) {
    const sheet = sheets.find(
      (item) => item && item.url && String(item.url).trim() && item.url !== 'pending'
    )
    if (sheet) return String(sheet.url).trim()
  }
  return ''
}

/** 可勾选分享的图片页：图库图片或 outline.sheets */
export function wikiShareSheetTabs(file) {
  const row = file && typeof file === 'object' ? file : {}
  if (row.type === 'gallery') {
    return wikiGalleryImages(row)
      .map((image) =>
        normalizeWikiShareSheet({
          title: image.name,
          name: image.name,
          url: image.url,
          kind: image.kind
        })
      )
      .filter((sheet) => sheet.url && sheet.url !== 'pending')
  }
  const sheets = row.outline && row.outline.sheets
  if (!Array.isArray(sheets) || !sheets.length) return []
  return sheets
    .map((sheet) => normalizeWikiShareSheet(sheet))
    .filter((sheet) => sheet.url && sheet.url !== 'pending')
}

export function filterWikiFilesByKeyword(list, keyword = '') {
  const q = String(keyword || '').trim().toLowerCase()
  if (!q) return list
  return list.filter((row) => String(row.name || '').toLowerCase().includes(q))
}

export function looksLikeWikiFileSeed(files) {
  if (!Array.isArray(files) || files.length !== WIKI_FILE_SEED.length) return false
  return files.every((row, index) => {
    const seed = WIKI_FILE_SEED[index]
    return seed && String(row?.name || '') === seed.name && String(row?.id) === String(seed.id)
  })
}

function encyclopediaFetchError(error) {
  const status = error && (error.statusCode || error.status)
  if (status === 404) {
    return Object.assign(new Error('百科接口未就绪，请更新服务端后再试'), { statusCode: 404 })
  }
  if (status === 401) {
    return Object.assign(new Error('请重新登录后再查看百科'), { statusCode: 401 })
  }
  const detail = error && error.data && error.data.detail
  if (detail && detail.error && detail.error.message) {
    return Object.assign(new Error(detail.error.message), { statusCode: status })
  }
  if (typeof detail === 'string' && detail.trim()) {
    return Object.assign(new Error(detail), { statusCode: status })
  }
  return Object.assign(new Error(status ? `加载失败（${status}）` : '加载百科失败'), { statusCode: status })
}

/** 与 PC `encyclopediaApi.listFiles()` 同源 PostgreSQL；不用本地演示种子顶替服务端数据 */
export async function fetchEncyclopediaFiles(listFilesApi) {
  if (typeof listFilesApi !== 'function') {
    throw new Error('百科接口不可用')
  }
  try {
    const data = await listFilesApi()
    const files = Array.isArray(data?.files) ? data.files.map(normalizeWikiFile) : []
    saveWikiFiles(files)
    return files
  } catch (error) {
    const cached = loadWikiFilesCached().map(normalizeWikiFile)
    if (cached.length && !looksLikeWikiFileSeed(cached)) return cached
    throw encyclopediaFetchError(error)
  }
}

export function wikiFileHasOutline(file) {
  const outline = file && file.outline
  return Boolean(
    outline &&
      (outline.parts?.length ||
        outline.sheets?.length ||
        wikiGalleryImages(file).some((image) => image.url && image.url !== 'pending'))
  )
}

export const ENCYCLOPEDIA_FILE_SEED_COUNT = WIKI_FILE_SEED.length