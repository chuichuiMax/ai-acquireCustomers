<template>
  <view class="page">
    <view class="head">
      <text class="head-title">{{ pageTitle }}</text>
      <text class="head-meta">共 {{ rows.length }} 条</text>
    </view>
    <scroll-view scroll-y class="list" :show-scrollbar="false">
      <view v-if="!rows.length" class="empty">暂无资料</view>
      <view v-for="(row, idx) in rows" :key="idx" class="block">
        <view class="timeline">
          <view class="dot" />
          <text class="date">{{ row.date || '—' }}</text>
        </view>
        <view class="card">
          <view v-if="row[meta.timeKey]" class="line">
            <text class="label">{{ meta.timeKey }}</text>
            <text class="value">{{ row[meta.timeKey] }}</text>
          </view>
          <view v-if="row[meta.buildingsKey]" class="line">
            <text class="label">{{ meta.buildingsKey }}</text>
            <text class="value">{{ row[meta.buildingsKey] }}</text>
          </view>
          <view v-if="row[meta.detailKey]" class="line">
            <text class="label">{{ meta.detailKey }}</text>
            <text class="value">{{ row[meta.detailKey] }}</text>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script>
import { mpEstateBuildingApi } from '../../apis/mp'
import { findEstateBuilding, normalizeEstateBuildingRow } from '../../utils/estate-buildings.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'
import {
  DONGTAI_KIND_DELIVERY,
  DONGTAI_KIND_OPENING,
  dongtaiKindMeta,
  scheduleRowsFromProfile
} from '../../utils/estate-dongtai-schedule.mjs'

export default {
  data() {
    return {
      kind: DONGTAI_KIND_OPENING,
      building: null,
      rows: []
    }
  },
  computed: {
    meta() {
      return dongtaiKindMeta(this.kind)
    },
    pageTitle() {
      return this.meta.title
    }
  },
  async onLoad(options) {
    const kind = String(options?.kind || DONGTAI_KIND_OPENING)
    this.kind =
      kind === DONGTAI_KIND_DELIVERY ? DONGTAI_KIND_DELIVERY : DONGTAI_KIND_OPENING
    uni.setNavigationBarTitle({ title: this.pageTitle })
    const id = options?.id != null ? String(options.id) : ''
    await this.loadBuilding(id)
  },
  methods: {
    async loadBuilding(id) {
      if (!id) return
      let row = findEstateBuilding(await loadBuildingsCached(), id)
      if (!row) {
        try {
          const res = await mpEstateBuildingApi.get(id)
          row = normalizeEstateBuildingRow(res?.building || res)
        } catch {
          row = null
        }
      }
      this.building = row
      const extra = row?.detailProfile && typeof row.detailProfile === 'object' ? row.detailProfile : {}
      this.rows = scheduleRowsFromProfile(extra, this.kind)
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f5f6f8;
  padding: 24rpx 28rpx 40rpx;
  box-sizing: border-box;
}
.head {
  margin-bottom: 24rpx;
}
.head-title {
  display: block;
  font-size: 34rpx;
  font-weight: 600;
  color: #1a1a1a;
}
.head-meta {
  display: block;
  margin-top: 8rpx;
  font-size: 26rpx;
  color: #888;
}
.list {
  height: calc(100vh - 120rpx);
}
.block {
  margin-bottom: 32rpx;
}
.timeline {
  display: flex;
  align-items: center;
  gap: 16rpx;
  margin-bottom: 12rpx;
}
.dot {
  width: 16rpx;
  height: 16rpx;
  border-radius: 50%;
  background: #e34d59;
}
.date {
  font-size: 30rpx;
  font-weight: 600;
  color: #e34d59;
}
.card {
  margin-left: 32rpx;
  padding: 24rpx;
  background: #fff;
  border-radius: 16rpx;
  box-shadow: 0 4rpx 16rpx rgba(0, 0, 0, 0.04);
}
.line {
  display: flex;
  gap: 16rpx;
  margin-bottom: 16rpx;
  font-size: 28rpx;
  line-height: 1.5;
}
.line:last-child {
  margin-bottom: 0;
}
.label {
  flex: 0 0 160rpx;
  color: #888;
}
.value {
  flex: 1;
  color: #333;
}
.empty {
  padding: 80rpx 0;
  text-align: center;
  color: #999;
  font-size: 28rpx;
}
</style>