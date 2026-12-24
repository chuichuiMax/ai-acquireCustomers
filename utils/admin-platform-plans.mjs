import { sameBuildingId } from './admin-platform-building-match.mjs'
import { loadPlans, savePlans } from './admin-platform-store.mjs'
import { earlyProductTypeLabel } from './early-stage-product.mjs'
import { planKindFromFileName, planSharePublicPath } from './plan-files.mjs'

export { planSharePublicPath } from './plan-files.mjs'

export function planDemoFileName(building = {}) {
  const name = String(building.name || '楼盘').trim()
  return `长沙${name}2栋303.PPT`
}

export function plansForBuilding(building = {}) {
  const all = loadPlans()
  const estate = String(building.name || '').trim()
  const id = building.id
  const byEstate = all.filter((row) => row.estate === estate)
  if (byEstate.length) return byEstate
  return all.filter((row) => sameBuildingId(row.buildingId, id))
}

export function pickPrimaryPlan(plans) {
  const list = Array.isArray(plans) ? plans : []
  return list.find((row) => row.state === '上传成功') || list[0] || null
}

/** 单条方案下的可打开文件（兼容仅 fileUrl 的旧数据） */
export function planFileEntries(plan = {}) {
  const listed = Array.isArray(plan.files) ? plan.files.filter((item) => item && item.url) : []
  if (!listed.length && plan.fileUrl) {
    listed.push({ name: plan.fileName || '方案文件', url: plan.fileUrl })
  }
  return listed
}

export function planFileExt(fileName = '') {
  const match = String(fileName).match(/\.([a-zA-Z0-9]+)$/)
  return match ? match[1].toUpperCase() : 'PPT'
}

/** 与图册一致：image | pdf | word | excel | ppt | cad */
export function planMediaKind(plan = {}) {
  const file = planFileEntries(plan)[0]
  const fromKind = String(file?.kind || '').trim().toLowerCase()
  if (fromKind && fromKind !== 'ppt') return fromKind
  return planKindFromFileName(file?.name || plan.fileName)
}

export function planIsImage(plan = {}) {
  return planMediaKind(plan) === 'image'
}

export function planFileDisplayName(plan = {}) {
  const remark = String(plan.remark || '').trim()
  if (remark) return remark.length > 24 ? `${remark.slice(0, 24)}…` : remark
  let name = String(plan.fileName || '').trim()
  if (!name || /^tmp_[\da-f]+/i.test(name)) {
    const type = earlyProductTypeLabel(plan)
    return type && type !== '—' ? type : '前期产品'
  }
  return name.replace(/\.[^.]+$/i, '') || '前期产品'
}

export function planUploadDateDisplay(plan = {}) {
  const raw = String(plan.uploadedAt || '').trim()
  if (!raw) return '—'
  const m = raw.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/)
  if (m) {
    const mm = String(m[2]).padStart(2, '0')
    const dd = String(m[3]).padStart(2, '0')
    return `${m[1]}.${mm}.${dd}`
  }
  return raw.split(/\s/)[0] || raw
}

export function planShareMetaLine(plan = {}) {
  const who = plan.uploader || '张三'
  const at = String(plan.uploadedAt || '').trim() || '—'
  return `上传人：${who} · ${at}`
}

/** 微信/H5 分享卡片标题：楼盘名称 + 前期产品 */
export function planShareLinkTitle(plan = {}, building = {}) {
  const estate = String(building.name || plan.estate || '').trim()
  return estate ? `${estate}前期产品` : '前期产品'
}

function planSheetKindFromMedia(mediaKind, url) {
  if (mediaKind === 'image' || mediaKind === 'video' || mediaKind === 'pdf') return mediaKind
  if (/\.(docx?|xlsx?|pptx?|dwg|dxf)$/i.test(String(url || ''))) return 'link'
  return 'image'
}

/** 勾选前期产品 → 百科 createShare（访客用 getShare 打开，与案例分享同链路） */
export function buildPlanEncyclopediaSharePayload(plan = {}, building = {}) {
  const estate = String(building.name || plan.estate || '').trim()
  const productType = earlyProductTypeLabel(plan)
  const displayName = planFileDisplayName(plan)
  const file = planFileEntries(plan)[0]
  const url = planSharePublicPath(file?.url || plan.fileUrl || '')
  const mediaKind = planMediaKind(plan)
  const sheets = []
  if (url && url.startsWith('/public/')) {
    sheets.push({
      title: displayName,
      url,
      kind: planSheetKindFromMedia(mediaKind, url)
    })
  }
  const title = estate && productType ? `${estate} · ${productType}` : planShareLinkTitle(plan, building)
  return { title, parts: [], sheets }
}

/** @deprecated 请使用百科分享链接（createShare + buildEncyclopediaH5Link） */
export function buildPlanShareLink(plan, buildingId, baseUrl = 'https://ai.hi-run.net') {
  const root = String(baseUrl || '').replace(/\/$/, '')
  const id = plan && plan.id != null ? plan.id : ''
  const bid = buildingId != null ? buildingId : ''
  return `${root}/h5/admin-platform/building-plan?planId=${encodeURIComponent(id)}&buildingId=${encodeURIComponent(bid)}`
}

export function buildPlanH5DemoLink(plan, building = {}, baseUrl = 'https://ai.hi-run.net') {
  const root = String(baseUrl || '').replace(/\/$/, '')
  const name = encodeURIComponent(building.name || plan.estate || '')
  const file = encodeURIComponent(plan.fileName || '')
  return `${root}/h5/demo/building-plan?estate=${name}&file=${file}`
}

export function filterPlans(rows, { productTypeFilter = '全部' } = {}) {
  const list = Array.isArray(rows) ? rows : []
  const filter = String(productTypeFilter || '').trim()
  if (!filter || filter === '全部') return list
  return list.filter((row) => earlyProductTypeLabel(row) === filter)
}

export function savePlansForBuilding(buildingId, estateName, rows) {
  const id = String(buildingId ?? '')
  const name = String(estateName || '').trim()
  const others = loadPlans().filter((row) => {
    const sameBuilding = Boolean(id) && sameBuildingId(row.buildingId, id)
    const sameEstate = Boolean(name) && String(row.estate || '').trim() === name
    return !sameBuilding && !sameEstate
  })
  return savePlans([...(rows || []), ...others])
}