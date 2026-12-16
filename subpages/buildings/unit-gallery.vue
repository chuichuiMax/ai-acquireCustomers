<template>
  <view class="page">
    <view class="panel">
      <view v-if="folders.length" class="folder-grid">
        <view
          v-for="folder in folders"
          :key="folder.id"
          class="folder-card"
          @click="openFolder(folder)"
        >
          <view class="folder-icon" />
          <text class="folder-name">{{ folderLabel(folder) }}</text>
        </view>
      </view>
      <view v-else class="empty">
        <text class="empty-text">还没有户型图库</text>
        <text class="empty-hint">请在 PC 楼盘管理创建图库，保存后会同步到小程序</text>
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
  formatUnitFolderLabel,
  unitGalleriesForBuilding
} from '../../utils/admin-platform-unit-galleries.mjs'

export default {
  data() {
    return {
      building: null,
      folders: [],
      unitLabel: '',
      unitId: '',
      _buildingId: ''
    }
  },
  async onLoad(options) {
    this._buildingId = options && options.id != null ? String(options.id) : ''
    this.unitLabel = options && options.unitLabel ? decodeURIComponent(String(options.unitLabel)) : ''
    this.unitId = options && options.unitId ? decodeURIComponent(String(options.unitId)) : ''
    await syncAdminPlatformBundle(
      () => mpAdminPlatformApi.getBundle(),
      (bundle) => mpAdminPlatformApi.putBundle(bundle)
    )
    await this.loadBuilding()
    this.refreshFolders()
    this.syncTitle()
  },
  async onShow() {
    await syncAdminPlatformBundle(
      () => mpAdminPlatformApi.getBundle(),
      (bundle) => mpAdminPlatformApi.putBundle(bundle)
    )
    this.refreshFolders()
  },
  methods: {
    folderLabel(folder) {
      return formatUnitFolderLabel(folder)
    },
    syncTitle() {
      const b = this.building || {}
      const city = String(b.city || '长沙').replace(/市$/, '') || '长沙'
      const name = b.name || '楼盘'
      const label = this.unitLabel || '户型'
      uni.setNavigationBarTitle({ title: `${city}·${name}·${label}` })
    },
    refreshFolders() {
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
  padding: 28px 20px 40px;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.06);
}
.folder-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-start;
  gap: 32px 12px;
}
.folder-card {
  width: 30%;
  min-width: 88px;
  max-width: 120px;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.folder-icon {
  position: relative;
  width: 72px;
  height: 56px;
  border-radius: 0 10px 10px 10px;
  background: #f5b942;
  margin-bottom: 10px;
}
.folder-icon::before {
  content: '';
  position: absolute;
  top: -10px;
  left: 0;
  width: 34px;
  height: 12px;
  border-radius: 6px 6px 0 0;
  background: #f5b942;
}
.folder-name {
  font-size: 11px;
  color: #333;
  text-align: center;
  line-height: 1.45;
  word-break: break-all;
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