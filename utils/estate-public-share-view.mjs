import {
  designerExperienceText,
  designerStyleTags,
  pmQualificationImageUrls
} from './estate-construction.mjs'

function mapRemoteImages(rows = [], publicMediaUrl) {
  return rows
    .map((item, index) => {
      const previewPath = item?.thumb || item?.image || item?.url || item?.path || ''
      const displayPath = item?.webp_url || item?.display_url || previewPath
      const displayUrl = publicMediaUrl(displayPath)
      const previewUrl = publicMediaUrl(previewPath || displayPath)
      if (!displayUrl && !previewUrl) return null
      return {
        id: item?.id || `img-${index}`,
        name: item?.title || item?.name || '',
        displayUrl: displayUrl || previewUrl,
        previewUrl: previewUrl || displayUrl
      }
    })
    .filter(Boolean)
}

export function buildDesignerShareTitle(profile = {}, params = {}) {
  const name = String(profile.title || params.name || '').trim()
  const store = String(profile.store_name || params.store || '').trim()
  const tags = designerStyleTags(profile.fengge || '')
  const style = tags[0] || ''
  const experience = designerExperienceText(profile)
  const parts = [name, store || style, experience && !store ? experience : '']
    .map((part) => String(part || '').trim())
    .filter(Boolean)
  if (parts.length >= 2 && style && !parts.includes(style)) {
    return `${parts[0]} - ${style}${store ? ` · ${store}` : ''}`
  }
  return parts.join(' - ') || name || '设计师分享'
}

export function buildPmShareTitle(displayName = '') {
  const name = String(displayName || '').trim()
  return name ? `${name} · 家装施工交付工程师证书` : '项目经理资质'
}

/** 分享页与微信卡片用：优先 /public/ 与绝对地址 */
export function resolvePmShareImageUrl(path = '', publicMediaUrl) {
  const raw = String(path || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) return raw
  return publicMediaUrl(raw)
}

export function designerPublicShareView(profile = {}, context = {}, publicMediaUrl) {
  const name = String(profile.title || context.name || '').trim()
  const store = String(profile.store_name || context.store || '').trim()
  const style = designerStyleTags(profile.fengge || '').join('、')
  const experience = designerExperienceText(profile)
  const caseImages = mapRemoteImages(profile.cases || [], publicMediaUrl)
  const coverUrl = publicMediaUrl(profile.thumb || caseImages[0]?.displayUrl || '')
  const title = buildDesignerShareTitle(profile, context)
  const caseInfo = {
    title,
    building: store,
    area: experience,
    style,
    sharerName: String(context.sharerName || '').trim(),
    sharerPhone: String(context.sharerPhone || '').trim()
  }
  if (!caseInfo.building && name) {
    caseInfo.building = name
    caseInfo.style = style || profile.level_name || ''
  }
  return {
    caseInfo,
    coverUrl,
    coverPreviewUrl: coverUrl,
    shareCardCoverUrl: coverUrl,
    images: caseImages,
    imageSectionTitle: caseImages.length ? '精选案例' : ''
  }
}

export function pmPublicShareView(imagePaths = [], context = {}, publicMediaUrl) {
  const urls = pmQualificationImageUrls(imagePaths)
    .map((path) => resolvePmShareImageUrl(path, publicMediaUrl))
    .filter(Boolean)
  const galleryImages = urls.map((url, index) => ({
    id: `cert-${index}`,
    name: '',
    displayUrl: url,
    previewUrl: url
  }))
  const coverUrl = urls[0] || ''
  const title = buildPmShareTitle(context.title || context.displayName)
  const personName = String(context.title || context.displayName || '').trim()
  const caseInfo = {
    title,
    building: personName,
    area: '',
    style: '家装施工交付工程师证书',
    sharerName: String(context.sharerName || '').trim(),
    sharerPhone: String(context.sharerPhone || '').trim()
  }
  return {
    caseInfo,
    coverUrl,
    coverPreviewUrl: coverUrl,
    shareCardCoverUrl: coverUrl,
    images: galleryImages.slice(1),
    imageSectionTitle: galleryImages.length > 1 ? '证书照片' : '',
    fieldLabels: {
      building: '项目经理',
      area: '面积',
      contact: '联系人',
      style: '证书类型'
    },
    imageLoadingText: '正在加载证书图片…',
    imageErrorText: '证书图片加载失败'
  }
}