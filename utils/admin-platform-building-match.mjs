/** 楼盘 id 对齐（PC localStorage / API UUID / 演示数字 id） */
export function buildingIdOf(source) {
  if (source != null && typeof source === 'object') return source.id
  return source
}

export function sameBuildingId(left, right) {
  if (left == null || right == null) return false
  return String(left) === String(right)
}

export function isFallbackBuildingId(buildingId) {
  return buildingId === 0 || buildingId === '0'
}

export function rowMatchesBuilding(row = {}, buildingOrId) {
  const building =
    buildingOrId != null && typeof buildingOrId === 'object'
      ? buildingOrId
      : { id: buildingOrId, name: '' }
  const id = buildingIdOf(building)
  const name = String(building.name || '').trim()
  const alias = String(building.alias || '').trim()
  const estate = String(row.estate || '').trim()
  if (id != null && id !== '' && sameBuildingId(row.buildingId, id)) return true
  if (name && estate === name) return true
  if (alias && estate === alias) return true
  return false
}