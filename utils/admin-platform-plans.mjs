import { sameBuildingId } from './admin-platform-building-match.mjs'
import { loadPlans, savePlans } from './admin-platform-store.mjs'
import { earlyProductTypeLabel } from './early-stage-product.mjs'
import { planKindFromFileName } from './plan-files.mjs'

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