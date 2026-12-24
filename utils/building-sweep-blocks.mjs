import { rowMatchesBuilding } from './admin-platform-building-match.mjs'
import { formatSweepBlockTime, parseSweepPositiveInt } from './building-sweep-grid.mjs'
import { loadBuildingSweepBlocks, saveBuildingSweepBlocks } from './admin-platform-store.mjs'

export function normalizeSweepBlockRow(row = {}) {
  if (!row || typeof row !== 'object') return {}
  return {
    ...row,
    buildingNo: String(row.buildingNo ?? row.building_no ?? '').trim(),
    unitNo: String(row.unitNo ?? row.unit_no ?? '').trim()
  }
}

export function blocksForBuilding(building) {
  return loadBuildingSweepBlocks()
    .filter((row) => rowMatchesBuilding(row, building))
    .map(normalizeSweepBlockRow)
}

export function findSweepBlockById(building, blockId) {
  const key = String(blockId)
  const row = blocksForBuilding(building).find((item) => String(item.id) === key) || null
  return row ? normalizeSweepBlockRow(row) : null
}

export function nextSweepBlockId(rows) {
  const list = Array.isArray(rows) ? rows : []
  let max = 0
  for (const row of list) {
    const n = Number.parseInt(String(row.id ?? '').replace(/\D/g, ''), 10)
    if (Number.isFinite(n)) max = Math.max(max, n)
  }
  return `bsb-${max + 1}`
}

/** 楼栋号 + 单元号比对键（1 / 1栋、2 / 2单元 视为相同） */
export function sweepBlockPairKey(buildingNo, unitNo) {
  const b = String(buildingNo || '')
    .trim()
    .replace(/栋$/u, '')
    .toLowerCase()
  const u = String(unitNo || '')
    .trim()
    .replace(/单元$/u, '')
    .toLowerCase()
  return `${b}\u0000${u}`
}

export function findSweepBlockDuplicate(existingBlocks, buildingNo, unitNo, { excludeId } = {}) {
  const key = sweepBlockPairKey(buildingNo, unitNo)
  const list = Array.isArray(existingBlocks) ? existingBlocks : []
  return (
    list.find((row) => {
      if (excludeId != null && String(row.id) === String(excludeId)) return false
      return sweepBlockPairKey(row.buildingNo, row.unitNo) === key
    }) || null
  )
}

function sweepBlockRevision(row = {}) {
  const raw = row.createdAt || row.filledAt || row.updatedAt || ''
  const s = String(raw).trim()
  if (!s) return 0
  const m = s.match(
    /^(\d{4})[./-]?(\d{1,2})[./-]?(\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/
  )
  if (m) {
    const iso = `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}T${String(m[4] ?? '0').padStart(2, '0')}:${m[5] ?? '00'}:${m[6] ?? '00'}`
    const t = Date.parse(iso)
    return Number.isNaN(t) ? 0 : t
  }
  const t = Date.parse(s)
  return Number.isNaN(t) ? 0 : t
}

/** 同一楼盘下按楼栋号+单元号去重（bundle 合并或历史重复数据） */
export function dedupeBuildingSweepBlocks(rows) {
  const list = Array.isArray(rows) ? rows : []
  const best = new Map()
  for (const row of list) {
    if (!row || typeof row !== 'object') continue
    const scope = String(row.buildingId ?? '').trim() || String(row.estate || '').trim()
    if (!scope) continue
    const k = `${scope}\u0001${sweepBlockPairKey(row.buildingNo, row.unitNo)}`
    const prev = best.get(k)
    if (!prev || sweepBlockRevision(row) >= sweepBlockRevision(prev)) best.set(k, row)
  }
  const out = []
  const seen = new Set()
  for (const row of list) {
    if (!row || typeof row !== 'object') continue
    const scope = String(row.buildingId ?? '').trim() || String(row.estate || '').trim()
    if (!scope) {
      out.push(row)
      continue
    }
    const k = `${scope}\u0001${sweepBlockPairKey(row.buildingNo, row.unitNo)}`
    if (seen.has(k)) continue
    seen.add(k)
    out.push(best.get(k) || row)
  }
  return out
}

export function validateSweepBlockInput(payload, existingBlocks = []) {
  const buildingNo = String(payload.buildingNo || '').trim()
  const unitNo = String(payload.unitNo || '').trim()
  const floorCount = parseSweepPositiveInt(payload.floorCount, 0)
  const unitsPerFloor = parseSweepPositiveInt(payload.unitsPerFloor, 0)
  if (!buildingNo) return '请输入楼栋号'
  if (!floorCount) return '请输入有效楼层'
  if (!unitsPerFloor) return '请输入有效单层户数'
  if (findSweepBlockDuplicate(existingBlocks, buildingNo, unitNo)) {
    return `已存在相同楼栋与单元：${formatSweepBlockListTitle({ buildingNo, unitNo })}`
  }
  return ''
}

export function appendBuildingSweepBlock(building, payload, createdBy = '当前用户') {
  const existing = blocksForBuilding(building)
  const err = validateSweepBlockInput(payload, existing)
  if (err) return { error: err, saved: false }
  const all = loadBuildingSweepBlocks()
  const floorCount = parseSweepPositiveInt(payload.floorCount, 0)
  const unitsPerFloor = parseSweepPositiveInt(payload.unitsPerFloor, 0)
  const now = formatSweepBlockTime()
  const row = {
    id: nextSweepBlockId(all),
    buildingId: building.id,
    estate: building.name,
    buildingNo: String(payload.buildingNo || '').trim(),
    unitNo: String(payload.unitNo || '').trim(),
    floorCount,
    unitsPerFloor,
    floorCountDisplay: `${floorCount}楼层`,
    unitsPerFloorDisplay: String(unitsPerFloor),
    remark: String(payload.remark || '').trim().slice(0, 200),
    createdBy: String(createdBy || '').trim() || '当前用户',
    createdAt: now,
    filledAt: now
  }
  const next = [row, ...blocksForBuilding(building)]
  const others = all.filter((item) => !rowMatchesBuilding(item, building))
  const saved = saveBuildingSweepBlocks([...next, ...others])
  return { error: '', row, saved }
}

const SWEEP_BLOCK_LEGACY_DEFAULT_REMARKS = new Set([
  '5楼以下是商铺',
  '5楼以下是商业',
  '5楼以下是商铺。'
])

function displayBuildingNo(raw) {
  const s = String(raw || '').trim()
  if (!s) return ''
  if (/栋$/u.test(s)) return s
  return `${s}栋`
}

function displayUnitNo(raw) {
  const s = String(raw || '').trim()
  if (!s) return ''
  if (/单元$/u.test(s)) return s
  return `${s}单元`
}

/** 列表主标题：1栋1单元 */
export function formatSweepBlockListTitle(block = {}) {
  const building = displayBuildingNo(block.buildingNo)
  const unit = displayUnitNo(block.unitNo)
  if (building && unit) return `${building}${unit}`
  if (building) return building
  if (unit) return unit
  return '楼栋'
}

export function blockTitleLine(block) {
  return formatSweepBlockListTitle(block) || '楼栋'
}

/** 副标题：21楼层·单层4户 */
export function formatSweepBlockMetaLine(block = {}) {
  const parts = []
  let floorLabel = String(block.floorCountDisplay || '').trim()
  if (!floorLabel && block.floorCount) floorLabel = `${block.floorCount}楼层`
  else if (floorLabel.includes('层高')) {
    floorLabel = floorLabel.replace(/层高/g, '楼层')
  } else if (floorLabel.endsWith('层') && !floorLabel.endsWith('楼层')) {
    floorLabel = `${floorLabel.slice(0, -1)}楼层`
  }
  if (floorLabel) parts.push(floorLabel)
  const units = block.unitsPerFloor
  if (units) parts.push(`单层${units}户`)
  return parts.join('·')
}

export function formatSweepBlockRemarkLine(block = {}) {
  const remark = String(block.remark || '').trim()
  if (!remark || SWEEP_BLOCK_LEGACY_DEFAULT_REMARKS.has(remark)) return ''
  return `备注：${remark}`
}