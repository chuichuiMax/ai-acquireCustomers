export const ESTATE_PROJECT_PHASES = ['设计', '在建', '竣工']

export function estatePhaseCounts(building = {}) {
  return {
    设计: Number(building.designUnits) || 0,
    在建: Number(building.buildingUnits) || 0,
    竣工: Number(building.completedUnits) || 0
  }
}

/** 楼盘总户数展示（与后端 estateHouseholdsDisplay 同源） */
export function estateHouseholdDisplayPart(building = {}) {
  const fromApi = String(building.estateHouseholdsDisplay || '').trim()
  if (fromApi) return fromApi
  const profile = building.detailProfile || building.detail_profile || {}
  const text = String(profile.households || '').trim()
  return text || '—'
}

export function businessHouseholdTotal(building = {}) {
  const c = estatePhaseCounts(building)
  return (c.设计 || 0) + (c.在建 || 0) + (c.竣工 || 0)
}

/** 列表阶段户数展示：大于 0 用 ** 掩码，0 原样展示 */
export function maskEstatePhaseUnitCount(value) {
  const n = Number(value) || 0
  if (n <= 0) return '0'
  return '**'
}

/** 楼盘列表「总户数」图例：明文展示（与施工信息副标题同源，不做 ** 掩码） */
export function estateHouseholdLegendDisplay(building = {}) {
  const text = estateHouseholdDisplayPart(building)
  return text || '—'
}

/** 施工信息页副标题，如 (楼盘总户数350/业务总户数16) */
export function estateHouseholdSummaryText(building = {}) {
  const estate = estateHouseholdDisplayPart(building)
  const business = businessHouseholdTotal(building)
  return `(楼盘总户数${estate}/业务总户数${business})`
}

export function maskEstatePhone(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '')
  if (digits.length < 8) return digits || '—'
  if (digits.length === 11) return `${digits.slice(0, 3)}****${digits.slice(7)}`
  return `${digits.slice(0, 3)}****${digits.slice(-4)}`
}

export function formatEstateStaffSubtitle(person = {}) {
  const name = String(person.name || '').trim()
  const store = String(person.store || '').trim()
  if (name && store) return `${name}·${store}`
  return name || store || '—'
}

export function designerStyleTags(fengge = '') {
  return String(fengge || '')
    .split(/[,，、/\s|]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function designerExperienceText(profile = {}) {
  if (profile.experience_years != null && profile.experience_years !== '') {
    return `${profile.experience_years}年经验`
  }
  const cynx = String(profile.cynx || '').trim()
  if (cynx) return cynx.includes('年') ? cynx : `${cynx}年起`
  return ''
}

export function designerCaseCount(profile = {}) {
  const cases = profile.cases
  return Array.isArray(cases) ? cases.length : 0
}

export function pmQualificationImageUrls(images = []) {
  return (Array.isArray(images) ? images : [])
    .map((url) => String(url || '').trim())
    .filter(Boolean)
}