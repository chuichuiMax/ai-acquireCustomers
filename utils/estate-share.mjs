import { BASE_URL } from '../config'
import { publicMediaUrl } from './request.js'
import { appendAdvisorShareQuery } from './estate-share-advisor.mjs'
import { buildDesignerShareTitle, buildPmShareTitle } from './estate-public-share-view.mjs'
import { DEFAULT_CASE_SHARE_COVER } from './materials-logic.mjs'

export function normalizeEstateShareBase(baseUrl) {
  const root = String(baseUrl || '').replace(/\/$/, '')
  return root || String(BASE_URL || '').replace(/\/$/, '')
}

/** 对外分享的 H5 设计师页（与 PC `estateShareLinks.buildDesignerShareUrl` 一致） */
export function buildDesignerH5Link(params = {}, baseUrl = BASE_URL) {
  const name = String(params.name || '').trim()
  if (!name) return ''
  const query = new URLSearchParams({ name })
  const store = String(params.store || '').trim()
  if (store) query.set('store', store)
  let path = `/share/designer?${query}`
  path = appendShareContactQuery(path, params)
  return `${normalizeEstateShareBase(baseUrl)}${path}`
}

/** 对外分享的 H5 项目经理资质页 */
export function buildPmQualificationH5Link(params = {}, baseUrl = BASE_URL) {
  const employeeId = String(params.employeeId || '').trim()
  if (!employeeId) return ''
  const query = new URLSearchParams({ employeeId })
  const title = String(params.title || '').trim()
  if (title) query.set('title', title)
  let path = `/share/pm-qualification?${query}`
  path = appendShareContactQuery(path, params)
  return `${normalizeEstateShareBase(baseUrl)}${path}`
}

/** 员工端小程序内查看（勿用于对外分享） */
export function buildDesignerMpSharePath(params = {}) {
  const name = encodeURIComponent(String(params.name || '').trim())
  const store = encodeURIComponent(String(params.store || '').trim())
  return `/subpages/buildings/designer-profile?name=${name}&store=${store}`
}

export function buildPmQualificationMpSharePath(params = {}) {
  const employeeId = encodeURIComponent(String(params.employeeId || '').trim())
  const title = encodeURIComponent(String(params.title || '').trim())
  return `/subpages/buildings/pm-qualification?employeeId=${employeeId}&title=${title}`
}

function decodeQueryValue(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

function appendShareContactQuery(path, params = {}) {
  let next = appendAdvisorShareQuery(path, params)
  const shareToken = String(params.shareToken || params.share_token || '').trim()
  if (shareToken) next += `&shareToken=${encodeURIComponent(shareToken)}`
  return next
}

export function appendEstatePublicShareToken(path, shareToken) {
  const token = String(shareToken || '').trim()
  if (!token) return path
  return `${path}${path.includes('?') ? '&' : '?'}shareToken=${encodeURIComponent(token)}`
}

/** 微信好友卡片路径：对外访客页（与案例 shared-case 同形态，非员工内页） */
export function buildDesignerMpPublicSharePath(params = {}) {
  const name = encodeURIComponent(String(params.name || '').trim())
  const rawStore = String(params.store || '').trim()
  let path = `/subpages/buildings/estate-public-share?kind=designer&name=${name}`
  if (rawStore) path += `&store=${encodeURIComponent(rawStore)}`
  return appendShareContactQuery(path, params)
}

export function buildPmQualificationMpPublicSharePath(params = {}) {
  const employeeId = encodeURIComponent(String(params.employeeId || '').trim())
  const title = encodeURIComponent(String(params.title || '').trim())
  const path = `/subpages/buildings/estate-public-share?kind=pm&employeeId=${employeeId}&title=${title}`
  return appendShareContactQuery(path, params)
}

export function estateWechatShareImageUrl(path) {
  const url = publicMediaUrl(String(path || '').trim())
  if (!url) return ''
  if (/^https:\/\//i.test(url)) return url
  if (/^http:\/\//i.test(url)) return url.replace(/^http:/i, 'https:')
  return ''
}

export function resolveEstateH5ShareUrl(options = {}) {
  const kind = String(options.kind || '').trim()
  if (kind === 'pm') {
    return buildPmQualificationH5Link({
      employeeId: decodeQueryValue(options.employeeId),
      title: decodeQueryValue(options.title)
    })
  }
  return buildDesignerH5Link({
    name: decodeQueryValue(options.name),
    store: decodeQueryValue(options.store)
  })
}

export function buildDesignerWechatSharePayload(params = {}, profile = {}, extras = {}) {
  const title = buildDesignerShareTitle(profile || {}, params)
  const path = buildDesignerMpPublicSharePath(params)
  const imageUrl =
    estateWechatShareImageUrl(extras.shareCardCoverUrl || (profile && profile.thumb)) ||
    DEFAULT_CASE_SHARE_COVER
  return { title, path, imageUrl }
}

export function buildPmWechatSharePayload(params = {}, pageTitle = '', extras = {}) {
  const title = String(pageTitle || buildPmShareTitle(params.title) || '项目经理资质').trim()
  const path = buildPmQualificationMpPublicSharePath(params)
  const imageUrl =
    estateWechatShareImageUrl(extras.shareCardCoverUrl || extras.coverUrl) || DEFAULT_CASE_SHARE_COVER
  return { title, path, imageUrl }
}