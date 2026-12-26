import { rowMatchesBuilding, sameBuildingId } from './admin-platform-building-match.mjs'
import {
  loadPlans,
  loadPlansRaw,
  rememberDeletedRow,
  savePlans
} from './admin-platform-store.mjs'
import { earlyProductTypeLabel } from './early-stage-product.mjs'
import { planKindFromFileName, planSharePublicPath } from './plan-files.mjs'

export { planSharePublicPath } from './plan-files.mjs'

export function planDemoFileName(building = {}) {
  const name = String(building.name || '楼盘').trim()
  return `长沙${name}2栋303.PPT`
}

export function plansForBuilding(building = {}) {
  return loadPlans().filter((row) => rowMatchesBuilding(row, building))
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

export function planHasShareableFiles(plan = {}) {
  return planFileEntries(plan).some((file) => {
    const url = planSharePublicPath(file?.url || plan.fileUrl || '')
    return url.startsWith('/public/')
  })
}

/** 分享前：从本地库按 id 补回丢失的 fileUrl / files（bundle 合并时常保留较新但无 URL 的行） */
export function enrichPlansWithPublicFiles(plans = []) {
  const byId = new Map(loadPlans().map((row) => [String(row.id), row]))
  return (Array.isArray(plans) ? plans : []).map((plan) => {
    const stored = byId.get(String(plan.id))
    if (!stored) return plan
    const merged = { ...stored, ...plan }
    if (planHasShareableFiles(plan)) return merged
    if (planHasShareableFiles(stored)) {
      return {
        ...merged,
        fileName: merged.fileName || stored.fileName,
        fileUrl: stored.fileUrl || merged.fileUrl,
        files: stored.files || merged.files
      }
    }
    return merged
  })
}

function planSheetKindFromMedia(mediaKind, url) {
  const name = String(url || '').split('/').pop() || ''
  const byUrl = planKindFromFileName(name)
  if (byUrl === 'image' || byUrl === 'pdf') return byUrl
  if (byUrl === 'word' || byUrl === 'excel' || byUrl === 'ppt' || byUrl === 'cad') return 'link'
  const kind = String(mediaKind || '').trim().toLowerCase()
  if (kind === 'image' || kind === 'video' || kind === 'pdf') return kind
  if (/\.(docx?|xlsx?|pptx?|dwg|dxf)$/i.test(String(url || ''))) return 'link'
  return 'image'
}

function planSharePartsFromPicked(plans = [], building = {}) {
  const rows = Array.isArray(plans) ? plans.filter(Boolean) : []
  if (!rows.length) return []
  const estate = String(building.name || rows[0]?.estate || '').trim()
  const types = new Set(rows.map((row) => earlyProductTypeLabel(row)).filter((t) => t && t !== '—'))
  const productType =
    types.size === 1 ? [...types][0] : types.size > 1 ? '前期产品' : earlyProductTypeLabel(rows[0])
  const fileLines = rows.map((plan) => `文件：${planFileDisplayName(plan)}`).join('\n')
  return [
    {
      title: '前期产品',
      items: [
        {
          title: productType || '前期产品',
          content: `楼盘：${estate || '—'}\n${fileLines}`
        }
      ]
    }
  ]
}

/** 勾选一条或多条前期产品 → 百科 createShare */
export function buildPlanEncyclopediaSharePayload(planOrPlans = {}, building = {}) {
  const picked = Array.isArray(planOrPlans) ? planOrPlans.filter(Boolean) : [planOrPlans].filter(Boolean)
  const plans = enrichPlansWithPublicFiles(picked)
  const sheets = []
  const seen = new Set()
  for (const plan of plans) {
    const displayName = planFileDisplayName(plan)
    for (const file of planFileEntries(plan)) {
      const url = planSharePublicPath(file.url || plan.fileUrl || '')
      const mediaKind = String(file.kind || '').trim().toLowerCase() || planMediaKind(plan)
      if (!url || !url.startsWith('/public/') || seen.has(url)) continue
      seen.add(url)
      sheets.push({
        title: displayName,
        url,
        kind: planSheetKindFromMedia(mediaKind, url)
      })
    }
  }
  return {
    title: planShareLinkTitle(plans[0] || {}, building),
    parts: planSharePartsFromPicked(plans, building),
    sheets
  }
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

export function removeEarlyStagePlanForBuilding(buildingId, estateName, planId) {
  const id = String(planId ?? '')
  if (!id) return false
  const building = { id: buildingId, name: estateName }
  const next = plansForBuilding(building).filter((row) => String(row.id) !== id)
  rememberDeletedRow('plans', id)
  return savePlansForBuilding(buildingId, estateName, next)
}

export function savePlansForBuilding(buildingId, estateName, rows) {
  const id = String(buildingId ?? '')
  const name = String(estateName || '').trim()
  // 必须用未过滤墓碑的原始列表保留其它楼盘方案；仅用 loadPlans() 时墓碑较多会导致 others 为空并整表覆盖。
  const others = loadPlansRaw().filter((row) => {
    const sameBuilding = Boolean(id) && sameBuildingId(row.buildingId, id)
    const sameEstate = Boolean(name) && String(row.estate || '').trim() === name
    return !sameBuilding && !sameEstate
  })
  return savePlans([...(rows || []), ...others])
}