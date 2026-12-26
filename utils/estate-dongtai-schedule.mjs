export const DONGTAI_KIND_OPENING = 'opening'
export const DONGTAI_KIND_DELIVERY = 'delivery'

const KIND_META = {
  [DONGTAI_KIND_OPENING]: {
    title: '开盘时间',
    timeKey: '开盘时间',
    buildingsKey: '开盘楼栋',
    detailKey: '开盘详情'
  },
  [DONGTAI_KIND_DELIVERY]: {
    title: '交房时间',
    timeKey: '交房时间',
    buildingsKey: '交房楼栋',
    detailKey: '交房详情'
  }
}

export function dongtaiKindMeta(kind) {
  return KIND_META[kind] || KIND_META[DONGTAI_KIND_OPENING]
}

export function scheduleRowsFromProfile(extra = {}, kind) {
  const profile = extra && typeof extra === 'object' ? extra : {}
  const key = kind === DONGTAI_KIND_DELIVERY ? 'deliverySchedule' : 'openingSchedule'
  const rows = profile[key]
  return Array.isArray(rows) ? rows : []
}

export function hasDongtaiScheduleCard(extra = {}) {
  return (
    scheduleRowsFromProfile(extra, DONGTAI_KIND_OPENING).length > 0 ||
    scheduleRowsFromProfile(extra, DONGTAI_KIND_DELIVERY).length > 0
  )
}

export function dongtaiHeadline(extra = {}, kind) {
  const profile = extra && typeof extra === 'object' ? extra : {}
  const schedule = scheduleRowsFromProfile(profile, kind)
  const fromDate = schedule[0] && String(schedule[0].date || '').trim()
  const key = kind === DONGTAI_KIND_DELIVERY ? 'deliveryTime' : 'openingTime'
  const fromField = String(profile[key] || '').trim()
  return fromDate || fromField || '暂无资料'
}