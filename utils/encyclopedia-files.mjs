import { WIKI_FILE_SEED } from './admin-platform-seed.mjs'
import { loadWikiFilesCached, saveWikiFiles } from './admin-platform-store.mjs'

export const ENCYCLOPEDIA_TYPE_FILTERS = ['全部', 'Word', 'PDF', '图库']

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
  if (/^https?:\/\//i.test(raw)) return raw
  return typeof mediaUrl === 'function' ? mediaUrl(raw) : ''
}

/** 与 PC `galleryImageList` 一致 */
export function wikiGalleryImages(file) {
  const images = file && file.outline && file.outline.images
  return Array.isArray(images) ? images.filter((row) => row && typeof row === 'object') : []
}

/** 可勾选分享的图片页：图库图片或 outline.sheets */
export function wikiShareSheetTabs(file) {
  const row = file && typeof file === 'object' ? file : {}
  if (row.type === 'gallery') {
    return wikiGalleryImages(row)
      .map((image) => ({
        title: String(image.name || '').trim() || '图片',
        url: String(image.url || '').trim()
      }))
      .filter((sheet) => sheet.url && sheet.url !== 'pending')
  }
  const sheets = row.outline && row.outline.sheets
  if (!Array.isArray(sheets) || !sheets.length) return []
  return sheets.map((sheet) => ({
    title: String(sheet.title || '').trim() || '未命名',
    url: String(sheet.url || '').trim()
  }))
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