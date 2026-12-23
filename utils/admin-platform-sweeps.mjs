import { rowMatchesBuilding } from './admin-platform-building-match.mjs'
import { SWEEP_DEFAULT_SITUATION } from './admin-platform-seed.mjs'
import { findSweepForGridCell } from './building-sweep-grid.mjs'
import { loadBuildingSweeps, saveBuildingSweeps } from './admin-platform-store.mjs'

/** 与 PC `adminPlatformStore.sweepsForBuilding` 一致 */
export function sweepsForBuilding(building = {}) {
  return loadBuildingSweeps().filter((row) => rowMatchesBuilding(row, building))
}
export function nextSweepId(rows) {
  return (Array.isArray(rows) ? rows : []).reduce((max, row) => Math.max(max, Number(row.id) || 0), 0) + 1
}

export function formatSweepFilledAt(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function situationForDecor(decorStatus) {
  return SWEEP_DEFAULT_SITUATION[decorStatus] || ''
}

const SWEEP_SEARCH_KEYS = [
  'customerName',
  'doorNo',
  'layout',
  'estate',
  'filler',
  'situation',
  'decorStatus',
  'competitor',
  'area',
  'filledAt'
]

export function filterSweepRows(rows, { keyword } = {}) {
  const list = Array.isArray(rows) ? [...rows] : []
  const q = String(keyword || '').trim().toLowerCase()
  if (!q) return list
  return list.filter((row) =>
    SWEEP_SEARCH_KEYS.some((key) => String(row[key] ?? '').toLowerCase().includes(q))
  )
}

export function saveSweepsForBuilding(building, rows) {
  const name = String(building.name || '').trim()
  const all = loadBuildingSweeps()
  const others = all.filter((row) => !rowMatchesBuilding(row, building))
  return saveBuildingSweeps([...(Array.isArray(rows) ? rows : []), ...others])
}
export function appendBuildingSweep(building, entry) {
  const current = sweepsForBuilding(building)
  const id = nextSweepId(loadBuildingSweeps())
  const row = {
    id,
    buildingId: building.id,
    estate: building.name,
    layout: entry.layout,
    doorNo: entry.doorNo,
    customerName: entry.customerName,
    area: entry.area,
    decorStatus: entry.decorStatus,
    situation: entry.situation,
    competitor: entry.competitor,
    filler: entry.filler,
    filledAt: entry.filledAt || formatSweepFilledAt(),
    blockId: entry.blockId,
    floor: entry.floor,
    slot: entry.slot
  }
  const next = [row, ...current]
  const saved = saveSweepsForBuilding(building, next)
  return { row, saved }
}

export function upsertBuildingSweep(building, entry, { sweepId, blockId, floor, slot } = {}) {
  const grid = blockId != null && floor != null && slot != null ? { blockId, floor, slot } : {}
  const payload = { ...entry, ...grid }
  if (sweepId) return updateBuildingSweep(building, sweepId, payload)
  const existing = grid.blockId
    ? findSweepForGridCell(sweepsForBuilding(building), grid.blockId, grid.floor, grid.slot)
    : null
  if (existing) return updateBuildingSweep(building, existing.id, payload)
  return appendBuildingSweep(building, payload)
}

export function updateBuildingSweep(building, sweepId, patch) {
  const current = sweepsForBuilding(building)
  const key = String(sweepId)
  const idx = current.findIndex((row) => String(row.id) === key)
  if (idx < 0) return { row: null, saved: false }
  const prev = current[idx]
  const row = {
    ...prev,
    ...patch,
    id: prev.id,
    buildingId: building.id,
    estate: building.name,
    filler: prev.filler
  }
  const next = [...current]
  next[idx] = row
  const saved = saveSweepsForBuilding(building, next)
  return { row, saved }
}

export const SWEEP_CARD_FIELDS = [
  { key: 'estate', label: '楼盘名称' },
  { key: 'customerName', label: '姓名' },
  { key: 'layout', label: '户型' },
  { key: 'doorNo', label: '门牌号' },
  { key: 'area', label: '面积㎡' },
  { key: 'decorStatus', label: '装修状态' },
  { key: 'situation', label: '现状' },
  { key: 'filler', label: '填写人' },
  { key: 'filledAt', label: '填写时间' }
]

/** 列表视图「选择的装修方式」分栏，与 PC/原型表头一致 */
export const SWEEP_TABLE_DECOR_COLUMNS = ['DS', '竞品公司', '其他', 'V', '鸿扬']

function sweepTableMark(row = {}) {
  const decor = String(row.decorStatus || '')
  const situation = String(row.situation || '').trim()
  if (decor.includes('鸿扬') || situation === '鸿扬') {
    return { col: '鸿扬', text: '鸿扬' }
  }
  if (situation === 'V') return { col: 'V', text: 'V' }
  if (situation === 'DS') return { col: 'DS', text: 'DS' }
  if (situation === '自装') return { col: '其他', text: '自装' }
  if (decor.includes('跟进')) return { col: '竞品公司', text: '跟进中' }
  if (decor.includes('X')) {
    if (situation && situation !== '竞品名称') {
      return { col: situation.length <= 3 ? 'DS' : '竞品公司', text: situation }
    }
    return { col: 'DS', text: 'X' }
  }
  if (situation === '未装修') return { col: '其他', text: '自装' }
  if (situation) return { col: '其他', text: situation }
  return { col: '', text: '' }
}

export function sweepTableDecorCell(row, column) {
  const mark = sweepTableMark(row)
  return mark.col === column ? mark.text : ''
}