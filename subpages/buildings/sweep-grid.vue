<template>
  <view v-if="block" class="page">
    <view class="grid-card">
    <view class="legend">
      <view class="legend-item">
        <view class="dot red" />
        <text class="legend-text">红色指已装修</text>
      </view>
      <view class="legend-item">
        <view class="dot gray" />
        <text class="legend-text">灰色指未装修</text>
      </view>
    </view>
    <view v-for="floor in floors" :key="floor" class="floor-row">
      <text class="floor-label">{{ floor }}楼</text>
      <view class="floor-cells">
        <view
          v-for="slot in slots"
          :key="`${floor}-${slot}`"
          class="grid-cell"
          :class="cellClass(floor, slot)"
          @click="openCell(floor, slot)"
        >
          {{ cellLabel(floor, slot) }}
        </view>
      </view>
    </view>
    </view>
  </view>
</template>

<script>
import { mpAdminPlatformApi, mpEstateBuildingApi } from '../../apis/mp'
import { syncAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'
import { fetchEstateBuildingById, findEstateBuilding, normalizeEstateBuildingRow } from '../../utils/estate-buildings.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'
import { findSweepBlockById, formatSweepBlockListTitle } from '../../utils/building-sweep-blocks.mjs'
import {
  buildFloorIndices,
  buildSlotIndices,
  findSweepForGridCell,
  gridCellDisplayDoor,
  sweepGridCellIsRed
} from '../../utils/building-sweep-grid.mjs'
import { sweepsForBuilding } from '../../utils/admin-platform-sweeps.mjs'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'

export default {
  data() {
    return {
      building: null,
      block: null,
      sweepList: [],
      buildingId: '',
      blockId: ''
    }
  },
  computed: {
    floors() {
      return [...buildFloorIndices(this.block || {})].reverse()
    },
    slots() {
      return buildSlotIndices(this.block || {})
    }
  },
  async onLoad(options) {
    this.buildingId = options && options.id != null ? String(options.id) : ''
    this.blockId = options && options.blockId != null ? String(options.blockId) : ''
    await syncAdminPlatformBundle(
      () => mpAdminPlatformApi.getBundle(),
      (bundle) => mpAdminPlatformApi.putBundle(bundle)
    )
    await this.resolveBuilding()
    this.block = findSweepBlockById(this.building, this.blockId)
    this.refreshSweeps()
    this.syncGridNavTitle()
  },
  async onShow() {
    await syncAdminPlatformBundle(
      () => mpAdminPlatformApi.getBundle(),
      (bundle) => mpAdminPlatformApi.putBundle(bundle)
    )
    if (this.building && this.blockId) {
      this.block = findSweepBlockById(this.building, this.blockId)
    }
    this.refreshSweeps()
    this.syncGridNavTitle()
  },
  methods: {
    syncGridNavTitle() {
      if (!this.block) return
      uni.setNavigationBarTitle({ title: formatSweepBlockListTitle(this.block) })
    },
    async resolveBuilding() {
      const id = this.buildingId
      try {
        const raw = uni.getStorageSync(BUILDING_ROW_CACHE_KEY)
        const cached = typeof raw === 'string' ? JSON.parse(raw) : raw
        if (cached && String(cached.id) === String(id)) {
          this.building = normalizeEstateBuildingRow(cached)
        }
      } catch {
        /* ignore */
      }
      if (!this.building) {
        this.building = findEstateBuilding(loadBuildingsCached().map(normalizeEstateBuildingRow), id)
      }
      if (!this.building && id) {
        try {
          this.building = await fetchEstateBuildingById((buildingId) => mpEstateBuildingApi.get(buildingId), id)
        } catch {
          this.building = null
        }
      }
    },
    refreshSweeps() {
      if (!this.building) return
      this.sweepList = sweepsForBuilding(this.building)
    },
    cellSweep(floor, slot) {
      return findSweepForGridCell(this.sweepList, this.blockId, floor, slot)
    },
    cellClass(floor, slot) {
      const sweep = this.cellSweep(floor, slot)
      if (sweep && sweepGridCellIsRed(sweep?.decorStatus)) return 'cell-red'
      return 'cell-gray'
    },
    cellLabel(floor, slot) {
      return gridCellDisplayDoor(this.cellSweep(floor, slot), floor, slot)
    },
    openCell(floor, slot) {
      const sweep = this.cellSweep(floor, slot)
      const base = `/subpages/buildings/sweep-create?id=${encodeURIComponent(this.buildingId)}` +
        `&blockId=${encodeURIComponent(this.blockId)}` +
        `&floor=${encodeURIComponent(floor)}` +
        `&slot=${encodeURIComponent(slot)}`
      if (sweep) {
        uni.navigateTo({ url: `${base}&sweepId=${encodeURIComponent(sweep.id)}` })
        return
      }
      uni.navigateTo({ url: base })
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 12px 12px 32px;
  box-sizing: border-box;
}
.grid-card {
  background: #fff;
  border-radius: 12px;
  padding: 12px 12px 8px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.legend {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: 20px;
  margin-bottom: 12px;
  padding: 10px 12px;
  background: #f0f0f0;
  border-radius: 8px;
  box-sizing: border-box;
}
.legend-item {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 8px;
}
.legend-text {
  font-size: 13px;
  color: #444;
  line-height: 1.3;
}
.dot {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  flex-shrink: 0;
}
.dot.red {
  background: #b33a2e;
}
.dot.gray {
  background: #b5b5b5;
}
.floor-row {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
}
.floor-label {
  width: 40px;
  font-size: 14px;
  font-weight: 600;
  line-height: 40px;
  color: #333;
  flex-shrink: 0;
}
.floor-cells {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.grid-cell {
  min-width: 48px;
  height: 40px;
  line-height: 40px;
  text-align: center;
  border-radius: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
}
.cell-gray {
  background: #b5b5b5;
}
.cell-red {
  background: #b33a2e;
}
</style>