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
import { dedupeBuildingSweepBlocks } from './building-sweep-blocks.mjs'
import { planHasShareableFiles } from './admin-platform-plans.mjs'

export const ADMIN_PLATFORM_DATASET_NAMES = Object.freeze([
  'buildings',
  'wiki',
  'wikiFavorites',
  'wikiFiles',
  'plans',
  'buildingNews',
  'buildingNewsMedia',
  'buildingSweeps',
  'buildingSweepBlocks',
  'unitGalleries',
  'unitGalleryImages',
  'unitGalleryLinks',
  'deletedRowIds',
  'platformSettings'
])

const LIST_DATASETS = [
  'plans',
  'buildingNews',
  'buildingSweeps',
  'buildingSweepBlocks',
  'unitGalleries',
  'unitGalleryImages',
  'unitGalleryLinks'
]

const BUNDLE_ETAG_STORAGE_KEY = 'cs-admin-platform-bundle-etag-v1'
const DEFAULT_BUNDLE_SCOPE = 'light'

let pendingSync = null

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

/** 前期产品 id 在全局可能重复（多端自增）；合并时按楼盘维度区分，避免覆盖别盘方案。 */
function planRowKey(row) {
  if (!row || typeof row !== 'object') return ''
  const id = row.id
  if (id == null || id === '') return JSON.stringify(row)
  const idText = String(id)
  if (!/^\d+$/.test(idText)) return idText
  const bid = String(row.buildingId ?? '').trim()
  const estate = String(row.estate || '').trim()
  return `${idText}::${bid}::${estate}`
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

const REVISION_KEYS = ['filledAt', 'uploadedAt', 'publishedAt', 'updatedAt', 'createdAt']

function parseLooseDateTime(value) {
  const s = String(value ?? '').trim()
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

function rowRevision(row) {
  if (!row || typeof row !== 'object') return 0
  let max = 0
  for (const key of REVISION_KEYS) {
    max = Math.max(max, parseLooseDateTime(row[key]))
  }
  return max
}

function pickNewerRow(left, right) {
  const a = rowRevision(left)
  const b = rowRevision(right)
  if (a !== b) return a > b ? left : right
  return right ?? left
}

function mergePlanRow(left, right) {
  const primary = pickNewerRow(left, right)
  const secondary = primary === left ? right : left
  const fileSource = planHasShareableFiles(primary)
    ? primary
    : planHasShareableFiles(secondary)
      ? secondary
      : null
  return {
    ...primary,
    files: (fileSource || primary).files || secondary.files,
    fileUrl: (fileSource || primary).fileUrl || secondary.fileUrl,
    fileName: primary.fileName || secondary.fileName
  }
}

function mergeLists(local, remote) {
  const byKey = new Map()
  for (const row of [...(local || []), ...(remote || [])]) {
    const key = rowKey(row)
    if (!key) continue
    const existing = byKey.get(key)
    byKey.set(key, existing ? pickNewerRow(existing, row) : row)
  }
  const merged = []
  const seen = new Set()
  for (const row of [...(remote || []), ...(local || [])]) {
    const key = rowKey(row)
    if (!key || seen.has(key)) continue
    seen.add(key)
    merged.push(byKey.get(key))
  }
  return dropBlankIdDuplicates(merged)
}

function mergePlanLists(local, remote) {
  const byKey = new Map()
  for (const row of [...(local || []), ...(remote || [])]) {
    const key = planRowKey(row)
    if (!key) continue
    const existing = byKey.get(key)
    byKey.set(key, existing ? mergePlanRow(existing, row) : row)
  }
  const merged = []
  const seen = new Set()
  for (const row of [...(remote || []), ...(local || [])]) {
    const key = planRowKey(row)
    if (!key || seen.has(key)) continue
    seen.add(key)
    merged.push(byKey.get(key))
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

function readBundleEtag() {
  return readStored(BUNDLE_ETAG_STORAGE_KEY) || ''
}

function writeBundleEtag(etag) {
  const value = etag == null ? '' : String(etag).trim()
  if (!value) return
  writeStored(BUNDLE_ETAG_STORAGE_KEY, value)
}

function bundleSubset(bundle, keys) {
  if (!bundle || typeof bundle !== 'object') return {}
  const out = {}
  for (const name of keys) {
    if (Object.prototype.hasOwnProperty.call(bundle, name)) out[name] = bundle[name]
  }
  return out
}

export function mergeBundles(local, remote) {
  const merged = { ...remote }
  for (const name of ADMIN_PLATFORM_DATASET_NAMES) {
    if (name === 'deletedRowIds') continue
    const left = local?.[name]
    const right = remote?.[name]
    if (LIST_DATASETS.includes(name)) {
      if (left == null && right == null) continue
      let list =
        name === 'plans'
          ? mergePlanLists(Array.isArray(left) ? left : [], Array.isArray(right) ? right : [])
          : mergeLists(Array.isArray(left) ? left : [], Array.isArray(right) ? right : [])
      if (name === 'buildingSweepBlocks') list = dedupeBuildingSweepBlocks(list)
      merged[name] = list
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

/** 仅上传当前本地 bundle，不再拉服务端覆盖（上传前期产品后立即推云端用）。 */
export async function pushAdminPlatformBundle(pushBundle) {
  if (typeof pushBundle !== 'function') return false
  try {
    await pushBundle(exportAdminPlatformBundle())
    return true
  } catch {
    return false
  }
}

async function syncAdminPlatformBundleOnce(fetchBundle, pushBundle) {
  if (typeof fetchBundle !== 'function') return false
  try {
    const data = await fetchBundle({
      scope: DEFAULT_BUNDLE_SCOPE,
      etag: readBundleEtag()
    })
    if (data && data.notModified) return true
    if (data && data.etag) writeBundleEtag(data.etag)
    const remote = savedBundle(data && data.bundle != null ? data.bundle : data)
    const remoteKeys = Object.keys(remote)
    const local = exportAdminPlatformBundle()
    const merged = mergeBundles(local, remote)
    const wrote = importAdminPlatformBundle(merged)
    if (typeof pushBundle === 'function') {
      const remoteComparable = bundleSubset(remote, remoteKeys)
      const mergedComparable = bundleSubset(merged, remoteKeys)
      if (JSON.stringify(mergedComparable) !== JSON.stringify(remoteComparable)) {
        try {
          await pushBundle(merged)
        } catch {
          /* 下次打开页面再推 */
        }
      }
    }
    return wrote
  } catch {
    return false
  }
}

/** 拉取服务端数据，与本地新增合并后再写回，避免小程序和 PC 各看各的。 */
export async function syncAdminPlatformBundle(fetchBundle, pushBundle) {
  if (pendingSync) return pendingSync
  pendingSync = syncAdminPlatformBundleOnce(fetchBundle, pushBundle).finally(() => {
    pendingSync = null
  })
  return pendingSync
}