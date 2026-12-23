<template>
  <view class="page">
    <view class="panel">
      <view class="search-wrap">
        <text class="search-icon">⌕</text>
        <input
          class="search"
          type="text"
          :value="keyword"
          placeholder="输入搜索关键词"
          placeholder-class="search-placeholder"
          placeholder-style="color: #9a9a9a; font-size: 16px;"
          confirm-type="search"
          @input="onKeyword"
        />
      </view>
      <view v-if="filteredFolders.length" class="folder-list">
        <view
          v-for="(folder, index) in filteredFolders"
          :key="folder.id"
          class="folder-row"
          :class="{ 'folder-row--last': index === filteredFolders.length - 1 }"
          @click="openFolder(folder)"
        >
          <view class="folder-row-main">
            <text class="folder-title">{{ folderTitle(folder) }}</text>
            <text class="folder-sub">{{ folderSubtitle(folder) }}</text>
          </view>
          <text class="folder-chevron" aria-hidden="true">›</text>
        </view>
      </view>
      <view v-else class="empty">
        <text class="empty-text">{{ keyword.trim() ? '没有匹配的户型图库' : '还没有户型图库' }}</text>
        <text v-if="!keyword.trim()" class="empty-hint">PC 楼盘管理创建图库后会同步到此；也可下拉刷新</text>
      </view>
    </view>
  </view>
</template>

<script>
import { mpAdminPlatformApi, mpEstateBuildingApi } from '../../apis/mp'
import {
  fetchEstateBuildingById,
  findEstateBuilding,
  normalizeEstateBuildingRow
} from '../../utils/estate-buildings.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'
import { syncAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'
import {
  UNIT_GALLERY_MATERIAL_TABS,
  filterUnitGalleryFolders,
  formatUnitFolderLabel,
  formatUnitGalleryAddressLine,
  mergeUnitGalleriesFromServer,
  unitGalleriesForBuilding,
  ensureUnitGalleryFolderForPlan
} from '../../utils/admin-platform-unit-galleries.mjs'

export default {
  data() {
    return {
      building: null,
      folders: [],
      keyword: '',
      unitLabel: '',
      unitId: '',
      _buildingId: '',
      loading: false
    }
  },
  computed: {
    filteredFolders() {
      return filterUnitGalleryFolders(this.folders, this.keyword, this.building)
    }
  },
  async onLoad(options) {
    this._buildingId = options && options.id != null ? String(options.id) : ''
    this.unitLabel = options && options.unitLabel ? decodeURIComponent(String(options.unitLabel)) : ''
    this.unitId = options && options.unitId ? decodeURIComponent(String(options.unitId)) : ''
    await this.syncAndRefresh()
    await this.loadBuilding()
    this.refreshFolders()
    if (this.unitId && this.building) {
      const unit = this.resolveFloorPlanUnit(this.unitId)
      const folder = ensureUnitGalleryFolderForPlan(this.building, unit || { id: this.unitId })
      const tabRaw = options && options.tab ? decodeURIComponent(String(options.tab)) : '平面图'
      const tab = UNIT_GALLERY_MATERIAL_TABS.includes(tabRaw) ? tabRaw : '平面图'
      if (folder) {
        uni.redirectTo({
          url:
            `/subpages/buildings/unit-folder?id=${encodeURIComponent(this.building.id)}` +
            `&folderId=${encodeURIComponent(folder.id)}` +
            `&unitId=${encodeURIComponent(this.unitId)}` +
            `&unitLabel=${encodeURIComponent(this.unitLabel || '')}` +
            `&tab=${encodeURIComponent(tab)}`
        })
        return
      }
    }
    this.syncTitle()
  },
  async onShow() {
    await this.syncAndRefresh()
    this.refreshFolders()
  },
  async onPullDownRefresh() {
    try {
      await this.syncAndRefresh()
      this.refreshFolders()
    } finally {
      uni.stopPullDownRefresh()
    }
  },
  methods: {
    resolveFloorPlanUnit(unitId) {
      const key = String(unitId || '')
      const plans = this.building && Array.isArray(this.building.floorPlans) ? this.building.floorPlans : []
      return plans.find((row) => String(row.id) === key) || null
    },
    onKeyword(event) {
      this.keyword = event.detail.value
    },
    folderTitle(folder) {
      return formatUnitFolderLabel(folder)
    },
    folderSubtitle(folder) {
      return formatUnitGalleryAddressLine(this.building || {}, folder)
    },
    syncTitle() {
      const b = this.building || {}
      const city = String(b.city || '长沙').replace(/市$/, '') || '长沙'
      const name = b.name || '楼盘'
      const label = this.unitLabel || '户型'
      uni.setNavigationBarTitle({ title: `${city}·${name}·${label}` })
    },
    async syncAndRefresh() {
      await syncAdminPlatformBundle(
        () => mpAdminPlatformApi.getBundle(),
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      await this.fetchFoldersFromServer()
    },
    async fetchFoldersFromServer() {
      const id = this._buildingId || (this.building && this.building.id)
      if (!id || this.loading) return
      this.loading = true
      try {
        const params = {}
        if (this.unitId) params.unitId = this.unitId
        const data = await mpEstateBuildingApi.listUnitGalleries(id, params)
        mergeUnitGalleriesFromServer(id, this.unitId, data?.folders || [])
      } catch {
        /* bundle 同步后仍可读本地 */
      } finally {
        this.loading = false
      }
    },
    refreshFolders() {
      if (!this.building && this._buildingId) {
        this.building = { id: this._buildingId, name: '' }
      }
      if (!this.building) {
        this.folders = []
        return
      }
      this.folders = unitGalleriesForBuilding(this.building, this.unitId)
    },
    async loadBuilding() {
      const id = this._buildingId
      if (!id) return
      let row = findEstateBuilding(loadBuildingsCached().map(normalizeEstateBuildingRow), id)
      if (!row) {
        try {
          row = await fetchEstateBuildingById((buildingId) => mpEstateBuildingApi.get(buildingId), id)
        } catch {
          row = null
        }
      }
      this.building = row ? normalizeEstateBuildingRow(row) : { id, name: '' }
    },
    openFolder(folder) {
      if (!folder || !this.building) return
      uni.navigateTo({
        url:
          `/subpages/buildings/unit-folder?id=${encodeURIComponent(this.building.id)}` +
          `&folderId=${encodeURIComponent(folder.id)}` +
          `&unitLabel=${encodeURIComponent(this.unitLabel || '')}`
      })
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #e8e4e0;
  padding: 12px 14px 24px;
  box-sizing: border-box;
}
.panel {
  min-height: calc(100vh - 36px);
  background: #fff;
  border-radius: 12px;
  padding: 20px 16px 40px;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.06);
}
.search-wrap {
  display: flex;
  align-items: center;
  gap: 10px;
  box-sizing: border-box;
  width: 100%;
  min-height: 52px;
  margin-bottom: 20px;
  padding: 12px 16px;
  background: #f5f5f5;
  border-radius: 10px;
}
.search-icon {
  flex-shrink: 0;
  color: #b0b0b0;
  font-size: 18px;
  line-height: 1;
}
.search {
  flex: 1;
  min-width: 0;
  height: 28px;
  font-size: 16px;
  line-height: 28px;
  color: #333;
  background: transparent;
}
.search-placeholder {
  color: #9a9a9a;
  font-size: 16px;
}
.folder-list {
  display: flex;
  flex-direction: column;
}
.folder-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid #ebebeb;
}
.folder-row--last {
  border-bottom: none;
}
.folder-row-main {
  flex: 1;
  min-width: 0;
}
.folder-title {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: #1a1a1a;
  line-height: 1.35;
  word-break: break-all;
}
.folder-sub {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #9a9a9a;
  line-height: 1.45;
  word-break: break-all;
}
.folder-chevron {
  flex-shrink: 0;
  font-size: 22px;
  font-weight: 300;
  color: #c8c8c8;
  line-height: 1;
}
.empty {
  padding: 48px 16px;
  text-align: center;
}
.empty-text {
  display: block;
  font-size: 15px;
  color: #666;
}
.empty-hint {
  display: block;
  margin-top: 10px;
  font-size: 12px;
  color: #999;
  line-height: 1.5;
}
</style>