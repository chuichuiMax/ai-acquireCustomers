/**
 * 与 PC `web/src/utils/adminPlatformStore.js` 联动：
 * - 相同 storage key（见 ADMIN_PLATFORM_STORAGE_KEYS）
 * - 相同种子 `admin-platform-seed.mjs` ↔ `adminPlatformSeed.js`
 * - PC 使用 localStorage + sessionStorage(动态配图)；小程序使用 uni.storage
 *
 * 同一员工在 PC 浏览器与手机小程序上的数据，需通过服务端下发 bundle 或同一 H5 域才能跨端同步；
 * 本模块负责按「数据集名称」打包/解包，与 PC 约定一致。
 */
import { ADMIN_PLATFORM_STORAGE_KEYS } from './admin-platform-storage-keys.mjs'

export const ADMIN_PLATFORM_DATASET_NAMES = Object.freeze([
  'buildings',
  'wiki',
  'wikiFavorites',
  'wikiFiles',
  'plans',
  'buildingNews',
  'buildingNewsMedia',
  'buildingSweeps',
  'unitGalleries',
  'unitGalleryImages',
  'deletedRowIds',
  'platformSettings'
])

const LIST_DATASETS = ['buildingNews', 'buildingSweeps', 'unitGalleries', 'unitGalleryImages']

function readStored(key) {
  try {
    const raw = uni.getStorageSync(key)
    if (raw == null || raw === '') return null
    if (typeof raw === 'string') {
      try {
        return JSON.parse(raw)
      } catch {
        return raw
      }
    }
    return raw
  } catch {
    return null
  }
}

function writeStored(key, value) {
  try {
    uni.setStorageSync(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** 导出当前小程序侧全部管理平台数据（键名为数据集名，与 PC 侧语义一致） */
export function exportAdminPlatformBundle() {
  const bundle = {}
  for (const name of ADMIN_PLATFORM_DATASET_NAMES) {
    const key = ADMIN_PLATFORM_STORAGE_KEYS[name]
    if (!key) continue
    const data = readStored(key)
    if (data != null) bundle[name] = data
  }
  return bundle
}

/** 写入 PC/服务端下发的 bundle，覆盖本地对应数据集 */
export function importAdminPlatformBundle(bundle) {
  if (!bundle || typeof bundle !== 'object') return false
  let wrote = false
  for (const name of ADMIN_PLATFORM_DATASET_NAMES) {
    if (!Object.prototype.hasOwnProperty.call(bundle, name)) continue
    const key = ADMIN_PLATFORM_STORAGE_KEYS[name]
    if (!key) continue
    const value = bundle[name]
    if (value == null) continue
    if (writeStored(key, value)) wrote = true
  }
  return wrote
}

function savedBundle(bundle) {
  if (!bundle || typeof bundle !== 'object') return {}
  const saved = {}
  for (const name of ADMIN_PLATFORM_DATASET_NAMES) {
    if (Object.prototype.hasOwnProperty.call(bundle, name)) saved[name] = bundle[name]
  }
  return saved
}

function rowKey(row) {
  if (!row || typeof row !== 'object') return ''
  if (row.id == null || row.id === '') return JSON.stringify(row)
  return String(row.id)
}

function doorKey(row) {
  return `${row.buildingId}::${String(row.doorNo || '').trim()}`
}

function dropBlankIdDuplicates(rows) {
  const real = new Set(
    rows.filter((row) => row && row.id != null && row.id !== '' && String(row.doorNo || '').trim()).map(doorKey)
  )
  return rows.filter((row) => {
    if (!row || (row.id != null && row.id !== '')) return true
    const door = String(row.doorNo || '').trim()
    return !door || !real.has(doorKey(row))
  })
}

function mergeLists(local, remote) {
  const merged = []
  const seen = new Set()
  for (const row of [...(local || []), ...(remote || [])]) {
    const key = rowKey(row)
    if (!key || seen.has(key)) continue
    seen.add(key)
    merged.push(row)
  }
  return dropBlankIdDuplicates(merged)
}

function unionIds(left, right) {
  const seen = new Set()
  const merged = []
  for (const raw of [...(left || []), ...(right || [])]) {
    const key = raw == null ? '' : String(raw).trim()
    if (!key || seen.has(key)) continue
    seen.add(key)
    merged.push(key)
  }
  return merged
}

function mergeBundles(local, remote) {
  const merged = { ...remote }
  for (const name of ADMIN_PLATFORM_DATASET_NAMES) {
    if (name === 'deletedRowIds') continue
    const left = local?.[name]
    const right = remote?.[name]
    if (name === 'platformSettings') {
      merged[name] = {
        ...(right && typeof right === 'object' ? right : {}),
        ...(left && typeof left === 'object' ? left : {})
      }
      continue
    }
    if (LIST_DATASETS.includes(name)) {
      if (left == null && right == null) continue
      merged[name] = mergeLists(Array.isArray(left) ? left : [], Array.isArray(right) ? right : [])
    } else if (right == null && left != null) {
      merged[name] = left
    }
  }
  const leftIds = local?.deletedRowIds && typeof local.deletedRowIds === 'object' ? local.deletedRowIds : {}
  const rightIds = remote?.deletedRowIds && typeof remote.deletedRowIds === 'object' ? remote.deletedRowIds : {}
  const tombstones = {}
  for (const name of new Set([...Object.keys(leftIds), ...Object.keys(rightIds)])) {
    const ids = unionIds(leftIds[name], rightIds[name])
    if (ids.length) tombstones[name] = ids
  }
  if (Object.keys(tombstones).length) merged.deletedRowIds = tombstones
  for (const name of LIST_DATASETS) {
    const blocked = new Set(tombstones[name] || [])
    if (!blocked.size || !Array.isArray(merged[name])) continue
    merged[name] = merged[name].filter((row) => row && !blocked.has(String(row.id)))
  }
  return merged
}

/** 拉取服务端数据，与本地新增合并后再写回，避免小程序和 PC 各看各的。 */
export async function syncAdminPlatformBundle(fetchBundle, pushBundle) {
  if (typeof fetchBundle !== 'function') return false
  try {
    const data = await fetchBundle()
    const remote = savedBundle(data && data.bundle != null ? data.bundle : data)
    const local = exportAdminPlatformBundle()
    const merged = mergeBundles(local, remote)
    const wrote = importAdminPlatformBundle(merged)
    if (typeof pushBundle === 'function' && JSON.stringify(merged) !== JSON.stringify(remote)) {
      try {
        await pushBundle(merged)
      } catch {
        /* 下次打开页面再推 */
      }
    }
    return wrote
  } catch {
    return false
  }
}