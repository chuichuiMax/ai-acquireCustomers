import { BUILDING_SEED } from './admin-platform-seed.mjs'
import { loadBuildingsCached, normalizeBuildingRow, saveBuildings } from './admin-platform-store.mjs'

export const ESTATE_BUILDING_PAGE_SIZE = 10
export const ESTATE_BUILDING_REQUEST_TIMEOUT_MS = 15000

function withRequestTimeout(promise, ms = ESTATE_BUILDING_REQUEST_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(Object.assign(new Error('楼盘列表请求超时，请检查网络后重试'), { statusCode: 0 }))
    }, ms)
    promise.then(
      (value) => {
        clearTimeout(timer)
        resolve(value)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}

function stripPaginationParams(query = {}) {
  const next = { ...query }
  delete next.page
  delete next.page_size
  return next
}

function clientPaginateResponse(data, page, pageSize) {
  const all = Array.isArray(data?.buildings) ? data.buildings.map(normalizeEstateBuildingRow) : []
  const total = typeof data?.total === 'number' ? data.total : all.length
  const start = (page - 1) * pageSize
  const buildings = all.slice(start, start + pageSize)
  return {
    buildings,
    total,
    page,
    pageSize,
    hasMore: start + buildings.length < total
  }
}

export function normalizeEstateBuildingRow(row = {}) {
  return normalizeBuildingRow({
    propertyKind: row.propertyKind || '住宅',
    saleStatus: row.saleStatus || (row.enabled === false ? '停售' : '在售'),
    handover: row.handover || '',
    areaRange: row.areaRange || '',
    layout: row.layout || '',
    ...row
  })
}

export function looksLikeBuildingSeed(files) {
  if (!Array.isArray(files) || files.length !== BUILDING_SEED.length) return false
  return files.every((row, index) => {
    const seed = BUILDING_SEED[index]
    return seed && String(row?.name || '') === seed.name && String(row?.id) === String(seed.id)
  })
}

export function mergeEstateBuildings(existing, incoming) {
  const map = new Map()
  ;(Array.isArray(existing) ? existing : []).forEach((row) => map.set(String(row.id), row))
  ;(Array.isArray(incoming) ? incoming : []).forEach((row) => map.set(String(row.id), row))
  return [...map.values()]
}

function estateFetchError(error) {
  const status = error && (error.statusCode || error.status)
  if (status === 404) {
    return Object.assign(new Error('楼盘接口未就绪，请更新服务端后再试'), { statusCode: 404 })
  }
  if (status === 401) {
    return Object.assign(new Error('请重新登录后再查看楼盘'), { statusCode: 401 })
  }
  if (status === 0) {
    return Object.assign(new Error((error && error.message) || '楼盘列表请求超时，请重试'), { statusCode: 0 })
  }
  const detail = error && error.data && error.data.detail
  if (detail && detail.error && detail.error.message) {
    return Object.assign(new Error(detail.error.message), { statusCode: status })
  }
  if (typeof detail === 'string' && detail.trim()) {
    return Object.assign(new Error(detail), { statusCode: status })
  }
  return Object.assign(new Error(status ? `加载失败（${status}）` : '加载楼盘失败'), { statusCode: status })
}

function parseBuildingPageResponse(data, page, pageSize) {
  const buildings = Array.isArray(data?.buildings) ? data.buildings.map(normalizeEstateBuildingRow) : []
  const total = typeof data?.total === 'number' ? data.total : buildings.length
  const hasMore =
    typeof data?.has_more === 'boolean' ? data.has_more : page * pageSize < total
  return { buildings, total, page, pageSize, hasMore }
}

/** 分页拉取（每页默认 10 条） */
export async function fetchEstateBuildingPage(listBuildingsApi, { page = 1, pageSize = ESTATE_BUILDING_PAGE_SIZE, query = {} } = {}) {
  if (typeof listBuildingsApi !== 'function') {
    throw new Error('楼盘接口不可用')
  }
  const currentPage = Math.max(1, Number(page) || 1)
  const size = Math.max(1, Number(pageSize) || ESTATE_BUILDING_PAGE_SIZE)
  const pagedQuery = { ...stripPaginationParams(query), page: currentPage, page_size: size }

  async function requestPaged() {
    const data = await withRequestTimeout(listBuildingsApi(pagedQuery))
    return parseBuildingPageResponse(data, currentPage, size)
  }

  async function requestFullAndSlice() {
    const data = await withRequestTimeout(listBuildingsApi(stripPaginationParams(query)))
    return clientPaginateResponse(data, currentPage, size)
  }

  try {
    return await requestPaged()
  } catch (error) {
    const status = error && (error.statusCode || error.status)
    const canFallback = status === 404 || status === 405 || status === 0
    if (canFallback) {
      try {
        return await requestFullAndSlice()
      } catch {
        /* try cache / rethrow below */
      }
    }
    if (currentPage === 1) {
      const cached = loadBuildingsCached().map(normalizeEstateBuildingRow)
      if (cached.length && !looksLikeBuildingSeed(cached)) {
        return clientPaginateResponse({ buildings: cached, total: cached.length }, 1, size)
      }
    }
    throw estateFetchError(error)
  }
}

/** 兼容：一次拉全量（无 page 参数时后端返回全部） */
export async function fetchEstateBuildings(listBuildingsApi, query = {}) {
  if (typeof listBuildingsApi !== 'function') {
    throw new Error('楼盘接口不可用')
  }
  try {
    const data = await listBuildingsApi(query)
    const buildings = Array.isArray(data?.buildings) ? data.buildings.map(normalizeEstateBuildingRow) : []
    saveBuildings(buildings)
    return buildings
  } catch (error) {
    const cached = loadBuildingsCached().map(normalizeEstateBuildingRow)
    if (cached.length && !looksLikeBuildingSeed(cached)) return cached
    throw estateFetchError(error)
  }
}

export async function fetchEstateBuildingById(getBuildingApi, id) {
  if (typeof getBuildingApi !== 'function') {
    const cached = findEstateBuilding(loadBuildingsCached().map(normalizeEstateBuildingRow), id)
    if (cached) return cached
    throw new Error('楼盘接口不可用')
  }
  try {
    const data = await getBuildingApi(id)
    const row = normalizeEstateBuildingRow(data?.building || data)
    if (row && row.id != null) {
      saveBuildings(mergeEstateBuildings(loadBuildingsCached(), [row]))
    }
    return row
  } catch (error) {
    const cached = findEstateBuilding(loadBuildingsCached().map(normalizeEstateBuildingRow), id)
    if (cached) return cached
    throw estateFetchError(error)
  }
}

export function findEstateBuilding(buildings, id) {
  if (id == null || id === '') return null
  const key = String(id)
  return (Array.isArray(buildings) ? buildings : []).find((row) => String(row.id) === key) || null
}