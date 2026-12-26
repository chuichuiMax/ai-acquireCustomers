const STORAGE_KEY = 'unit-gallery-share-selection-v1'

function readMap() {
  try {
    const raw = uni.getStorageSync(STORAGE_KEY)
    if (!raw) return {}
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

function writeMap(map) {
  try {
    uni.setStorageSync(STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

export function readUnitGalleryShareSelection(folderId) {
  const key = String(folderId || '').trim()
  if (!key) return []
  const map = readMap()
  const list = map[key]
  return Array.isArray(list) ? list.map(String) : []
}

export function writeUnitGalleryShareSelection(folderId, ids) {
  const key = String(folderId || '').trim()
  if (!key) return
  const map = readMap()
  const next = Array.isArray(ids) ? [...new Set(ids.map(String))] : []
  if (!next.length) delete map[key]
  else map[key] = next
  writeMap(map)
}