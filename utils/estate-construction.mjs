export const ESTATE_PROJECT_PHASES = ['设计', '在建', '竣工']

export function estatePhaseCounts(building = {}) {
  return {
    设计: Number(building.designUnits) || 0,
    在建: Number(building.buildingUnits) || 0,
    竣工: Number(building.completedUnits) || 0
  }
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