<template>
  <view v-if="internalAccessGranted" class="page">
    <view class="search-bar">
      <input
        v-model="keyword"
        class="search-input"
        placeholder="搜索楼盘 / 地址 / 区域"
        confirm-type="search"
        @confirm="resetAndLoad"
      />
    </view>
    <scroll-view scroll-x class="filters" :show-scrollbar="false" :enable-flex="true">
      <view class="filters-row">
        <view class="filter-pill" @tap.stop="openRegionSheet">{{ regionLabel }} ▾</view>
        <view
          class="filter-pill"
          :class="{ 'filter-pill--muted': !region }"
          @tap.stop="openDistrictSheet"
        >{{ districtLabel }} ▾</view>
        <picker mode="selector" :range="typeLabels" @change="onTypeChange">
          <view class="filter-pill filter-pill--pick">{{ typeLabel }} ▾</view>
        </picker>
        <picker mode="selector" :range="attrLabels" @change="onAttrChange">
          <view class="filter-pill filter-pill--pick">{{ attrLabel }} ▾</view>
        </picker>
      </view>
    </scroll-view>
    <view class="list-meta">
      <text>{{ regionSummary }} · 共 {{ total || items.length }} 个楼盘</text>
    </view>

    <scroll-view
      scroll-y
      class="list-scroll"
      :show-scrollbar="false"
      :lower-threshold="100"
      @scrolltolower="loadMore"
    >
      <view v-if="loading && !items.length" class="empty">正在加载楼盘…</view>
      <view v-else-if="loadError && !items.length" class="empty error">
        <text>{{ loadError }}</text>
        <text class="retry" @click="resetAndLoad">重试</text>
      </view>
      <view v-else-if="!items.length" class="empty">没有匹配的楼盘</view>
      <view v-for="item in items" :key="item.id" class="building-card" @click="openDetail(item)">
        <view class="card-top">
          <view class="thumb">
            <image
              class="thumb-img"
              :class="{ 'thumb-img--plan': buildingListThumbSrc(item) }"
              :src="buildingListThumbSrc(item) || '/static/hirun-logo.png'"
              mode="aspectFill"
            />
            <text class="sale-badge">{{ buildingListSaleStatus(item) }}</text>
          </view>
          <view class="top-main">
            <view class="title-row">
              <text class="name">{{ item.name }}</text>
            </view>
            <text
              v-if="item.estateManagerName"
              class="manager-pill manager-pill--below"
              @click.stop="showEstateManagerPhone(item)"
            >楼盘经理：{{ item.estateManagerName }}</text>
            <text v-if="buildingSpecLine(item)" class="loc">{{ buildingSpecLine(item) }}</text>
            <text v-if="buildingDistrictAddressLine(item)" class="addr">
              📍 {{ buildingDistrictAddressLine(item) }}
            </text>
            <text v-if="buildingListDeliveryTimeLine(item)" class="delivery">
              {{ buildingListDeliveryTimeLine(item) }}
            </text>
          </view>
        </view>

        <view class="tag-row">
          <text class="tag tag-city">{{ item.city || '长沙' }}</text>
          <text v-for="(tag, index) in secondaryTags(item)" :key="index" class="tag">{{ tag }}</text>
        </view>

        <view class="price-row">
          <text class="price">
            ¥{{ item.pricePerSqm }}<text class="price-suffix">元/平</text>
          </text>
          <view class="detail-btn" @click.stop="openDetail(item)">查看详情 ›</view>
        </view>

        <view class="divider" />

        <view class="phase-block">
          <text class="phase-title">项目阶段分布</text>
          <view class="phase-track">
            <view class="seg design" :style="{ flex: phaseFlex(item).design }" />
            <view class="seg building" :style="{ flex: phaseFlex(item).building }" />
            <view class="seg done" :style="{ flex: phaseFlex(item).done }" />
          </view>
          <view class="phase-foot">
            <view class="legend-group">
              <text class="legend legend-total">总户数 {{ estateHouseholdLegend(item) }}</text>
              <text class="legend"><text class="dot design" />设计 {{ phaseUnitDisplay(item.designUnits) }}</text>
              <text class="legend"><text class="dot building" />在建 {{ phaseUnitDisplay(item.buildingUnits) }}</text>
              <text class="legend"><text class="dot done" />竣工 {{ phaseUnitDisplay(item.completedUnits) }}</text>
            </view>
            <text class="phase-link" @click.stop="openConstructionInfo(item)">施工信息 ›</text>
          </view>
        </view>
      </view>

      <view v-if="items.length" class="list-foot">
        <text v-if="loadingMore">加载下一页…</text>
        <text v-else-if="!hasMore">没有更多了（共 {{ total }} 条）</text>
        <text v-else class="list-foot-more">上拉加载更多</text>
      </view>
    </scroll-view>

    <view v-if="regionOpen" class="region-mask" @click="closeRegionSheet">
      <view class="region-sheet" @click.stop>
        <text class="region-sheet-title">所属区域</text>
        <text class="region-sheet-hint">
          湖南 {{ hunanCityCount }} 个地级行政区 · 上下滚动选择
        </text>
        <scroll-view scroll-y class="region-sheet-list" :show-scrollbar="false">
          <view
            v-for="(name, index) in regionChoices"
            :key="index"
            class="region-sheet-row"
            :class="{ active: region === name }"
            @click="pickRegion(name)"
          >
            <text class="region-sheet-name">{{ name || '全部' }}</text>
            <text v-if="region === name" class="region-sheet-check">✓</text>
          </view>
        </scroll-view>
        <view class="region-sheet-cancel" @click="closeRegionSheet">取消</view>
      </view>
    </view>

    <view v-if="districtOpen" class="region-mask" @click="closeDistrictSheet">
      <view class="region-sheet" @click.stop>
        <text class="region-sheet-title">所属区县</text>
        <text class="region-sheet-hint">{{ districtSheetHint }}</text>
        <scroll-view scroll-y class="region-sheet-list" :show-scrollbar="false">
          <view
            v-for="(name, index) in districtChoices"
            :key="index"
            class="region-sheet-row"
            :class="{ active: district === name }"
            @click="pickDistrict(name)"
          >
            <text class="region-sheet-name">{{ name || '全部区县' }}</text>
            <text v-if="district === name" class="region-sheet-check">✓</text>
          </view>
        </scroll-view>
        <view class="region-sheet-cancel" @click="closeDistrictSheet">取消</view>
      </view>
    </view>

    <tab-bar current="buildings" />
  </view>
</template>

<script>
import TabBar from '../../components/tab-bar.vue'
import { internalPageMixin } from '../../utils/internal-access'
import {
  BUILDING_ATTR_OPTIONS,
  BUILDING_REGION_OPTIONS,
  HUNAN_PREFECTURE_CITIES,
  BUILDING_TYPE_OPTIONS,
  buildingDistrictAddressLine,
  buildingListDeliveryTimeLine,
  buildingListMasterPlanThumb,
  buildingPhaseTotal,
  buildingSecondaryTags,
  buildingListSaleStatus,
  buildingSpecLine
} from '../../utils/admin-platform-buildings.mjs'
import { buildingDistrictFilterOptions } from '../../utils/hunan-region-tree.mjs'
import { saveBuildings } from '../../utils/admin-platform-store.mjs'
import { mpEstateBuildingApi } from '../../apis/mp'
import { errorMessage } from '../../utils/request'
import {
  ESTATE_BUILDING_PAGE_SIZE,
  fetchEstateBuildingPage,
  mergeEstateBuildings
} from '../../utils/estate-buildings.mjs'
import { showEstateManagerPhone } from '../../utils/estate-manager-contact.mjs'
import {
  estateHouseholdLegendDisplay,
  maskEstatePhaseUnitCount
} from '../../utils/estate-construction.mjs'
import { BASE_URL } from '../../config'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'

export default {
  components: { TabBar },
  mixins: [internalPageMixin],
  data() {
    return {
      keyword: '',
      region: '',
      district: '',
      type: '',
      attr: '',
      items: [],
      page: 1,
      total: 0,
      hasMore: true,
      regionOpen: false,
      districtOpen: false,
      regionChoices: BUILDING_REGION_OPTIONS,
      typeOptions: BUILDING_TYPE_OPTIONS,
      attrOptions: BUILDING_ATTR_OPTIONS,
      hunanCityCount: HUNAN_PREFECTURE_CITIES.length,
      typeLabels: ['全部类型', ...BUILDING_TYPE_OPTIONS.filter(Boolean)],
      attrLabels: ['全部属性', ...BUILDING_ATTR_OPTIONS.filter(Boolean)],
      loading: false,
      loadingMore: false,
      loadError: '',
      _kwTimer: null,
      _loadSeq: 0,
      _suppressKeywordWatch: false
    }
  },
  computed: {
    regionSummary() {
      if (!this.region) return '全部区域'
      if (this.district) return `${this.region} · ${this.district}`
      return this.region
    },
    districtChoices() {
      return buildingDistrictFilterOptions(this.region)
    },
    districtSheetHint() {
      if (!this.region) return '请先选择所属区域'
      const n = Math.max(0, this.districtChoices.length - 1)
      return `${this.region} · ${n} 个区县 · 上下滚动选择`
    },
    regionLabel() {
      return this.region || '所属区域'
    },
    districtLabel() {
      return this.district || '所属区县'
    },
    typeLabel() {
      return this.type || '楼盘类型'
    },
    attrLabel() {
      return this.attr || '楼盘属性'
    }
  },
  watch: {
    keyword() {
      if (this._suppressKeywordWatch) return
      clearTimeout(this._kwTimer)
      this._kwTimer = setTimeout(() => this.resetAndLoad(), 400)
    }
  },
  async onShow() {
    if (!(await this.ensureInternalAccess())) return
    if (!this.items.length && !this.loading) {
      this._suppressKeywordWatch = true
      try {
        await this.resetAndLoad()
      } finally {
        this._suppressKeywordWatch = false
      }
    }
  },
  onHide() {
    this._loadSeq += 1
    this.loading = false
    this.loadingMore = false
    clearTimeout(this._kwTimer)
  },
  onUnload() {
    clearTimeout(this._kwTimer)
  },
  methods: {
    showEstateManagerPhone,
    listQuery() {
      const query = {}
      const kw = String(this.keyword || '').trim()
      if (kw) query.keyword = kw
      if (this.region) query.city = this.region
      if (this.district) query.district = this.district
      if (this.type) query.type = this.type
      if (this.attr) query.attr = this.attr
      return query
    },
    async resetAndLoad() {
      const seq = ++this._loadSeq
      this.page = 1
      this.hasMore = true
      this.loadError = ''
      this.loading = true
      try {
        const result = await fetchEstateBuildingPage(
          (params) => mpEstateBuildingApi.list(params),
          { page: 1, pageSize: ESTATE_BUILDING_PAGE_SIZE, query: this.listQuery() }
        )
        if (seq !== this._loadSeq) return
        this.items = result.buildings
        this.total = result.total
        this.hasMore = result.hasMore
        this.page = result.hasMore ? 2 : 1
        saveBuildings(this.items)
      } catch (err) {
        if (seq !== this._loadSeq) return
        this.items = []
        this.loadError = (err && err.message) || errorMessage(err) || '加载失败'
      } finally {
        if (seq === this._loadSeq) this.loading = false
      }
    },
    async loadMore() {
      if (this.loading || this.loadingMore || !this.hasMore || this.loadError) return
      this.loadingMore = true
      try {
        const result = await fetchEstateBuildingPage(
          (params) => mpEstateBuildingApi.list(params),
          { page: this.page, pageSize: ESTATE_BUILDING_PAGE_SIZE, query: this.listQuery() }
        )
        this.items = mergeEstateBuildings(this.items, result.buildings)
        this.total = result.total
        this.hasMore = result.hasMore
        if (result.hasMore) this.page += 1
        saveBuildings(this.items)
      } catch (err) {
        uni.showToast({
          title: (err && err.message) || errorMessage(err) || '加载失败',
          icon: 'none'
        })
      } finally {
        this.loadingMore = false
      }
    },
    buildingListSaleStatus,
    buildingSpecLine,
    buildingDistrictAddressLine,
    buildingListDeliveryTimeLine,
    buildingListThumbSrc(item) {
      return buildingListMasterPlanThumb(item, BASE_URL) || ''
    },
    secondaryTags: buildingSecondaryTags,
    phaseFlex(row) {
      const { design, building, done, total } = buildingPhaseTotal(row)
      return {
        design: design || total / 3,
        building: building || total / 3,
        done: done || total / 3
      }
    },
    phaseUnitDisplay(value) {
      return maskEstatePhaseUnitCount(value)
    },
    estateHouseholdLegend(row) {
      return estateHouseholdLegendDisplay(row)
    },
    openRegionSheet() {
      this.regionOpen = true
    },
    closeRegionSheet() {
      this.regionOpen = false
    },
    pickRegion(name) {
      const next = name || ''
      if (next === this.region) {
        this.closeRegionSheet()
        return
      }
      this.region = next
      this.district = ''
      this.closeRegionSheet()
      this.resetAndLoad()
    },
    openDistrictSheet() {
      if (!this.region) {
        uni.showToast({ title: '请先选择所属区域', icon: 'none' })
        return
      }
      if (!this.districtChoices.length) {
        uni.showToast({ title: '该城市暂无区县数据', icon: 'none' })
        return
      }
      this.districtOpen = true
    },
    closeDistrictSheet() {
      this.districtOpen = false
    },
    pickDistrict(name) {
      const next = name || ''
      if (next === this.district) {
        this.closeDistrictSheet()
        return
      }
      this.district = next
      this.closeDistrictSheet()
      this.resetAndLoad()
    },
    onTypeChange(event) {
      const index = Number(event.detail.value)
      this.type = index <= 0 ? '' : this.typeOptions[index] || ''
      this.resetAndLoad()
    },
    onAttrChange(event) {
      const index = Number(event.detail.value)
      this.attr = index <= 0 ? '' : this.attrOptions[index] || ''
      this.resetAndLoad()
    },
    cacheBuildingRow(item) {
      if (!item || item.id == null) return
      try {
        uni.setStorageSync(BUILDING_ROW_CACHE_KEY, JSON.stringify(item))
      } catch {
        /* ignore */
      }
    },
    openDetail(item) {
      if (!item || item.id == null) return
      this.cacheBuildingRow(item)
      uni.navigateTo({ url: `/subpages/buildings/detail?id=${encodeURIComponent(item.id)}` })
    },
    openConstructionInfo(item) {
      if (!item || item.id == null) return
      this.cacheBuildingRow(item)
      uni.navigateTo({
        url: `/subpages/buildings/construction-info?id=${encodeURIComponent(item.id)}&phase=${encodeURIComponent('在建')}`
      })
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 12px 12px calc(90px + env(safe-area-inset-bottom));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.search-bar { margin-bottom: 10px; }
.search-input {
  background: #fff;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 14px;
}
.list-meta {
  font-size: 12px;
  color: #999;
  margin-bottom: 8px;
  padding: 0 2px;
}
.filters {
  width: 100%;
  margin-bottom: 10px;
  white-space: nowrap;
}
.filters-row {
  display: inline-flex;
  flex-direction: row;
  flex-wrap: nowrap;
  gap: 6px;
  padding: 0 2px;
}
.filter-pill {
  flex-shrink: 0;
  font-size: 12px;
  color: #555;
  background: #fff;
  border-radius: 6px;
  padding: 7px 8px;
  line-height: 1.3;
}
.filter-pill--pick {
  display: inline-block;
}
.filter-pill--muted {
  color: #aaa;
}
.list-scroll { flex: 1; max-height: calc(100vh - 160px); }
.empty { padding: 48px 0; text-align: center; color: #888; font-size: 14px; }
.empty.error { color: #be2d22; }
.retry { display: block; margin-top: 10px; font-size: 13px; color: #be2d22; }
.list-foot {
  padding: 16px 0 24px;
  text-align: center;
  font-size: 12px;
  color: #aaa;
}
.list-foot-more { color: #999; }
.building-card {
  background: #fff;
  border-radius: 12px;
  padding: 12px;
  margin-bottom: 12px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}
.card-top { display: flex; gap: 10px; align-items: flex-start; }
.thumb {
  position: relative;
  width: 88px;
  height: 88px;
  border-radius: 10px;
  overflow: hidden;
  flex-shrink: 0;
  background: #ebe6e1;
}
.thumb-img { width: 100%; height: 100%; opacity: 0.55; }
.thumb-img--plan { opacity: 1; }
.sale-badge {
  position: absolute;
  left: 6px;
  top: 6px;
  background: #e83b35;
  color: #fff;
  font-size: 10px;
  padding: 2px 6px;
  border-radius: 4px;
  line-height: 1.4;
}
.top-main { flex: 1; min-width: 0; }
.title-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.manager-pill {
  font-size: 11px;
  color: #be2d22;
  background: #fff5f4;
  border: 1px solid #f5c4c0;
  border-radius: 12px;
  padding: 2px 8px;
  line-height: 1.4;
}
.manager-pill--below {
  display: inline-block;
  margin-top: 4px;
  max-width: 100%;
}
.name {
  font-size: 17px;
  font-weight: 700;
  flex: 1;
  min-width: 0;
  color: #1a1a1a;
  line-height: 1.3;
}
.loc {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #888;
  line-height: 1.45;
}
.addr {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #999;
  line-height: 1.45;
}
.delivery {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #888;
  line-height: 1.45;
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 10px;
}
.tag {
  font-size: 11px;
  color: #666;
  background: #f3f3f3;
  padding: 3px 8px;
  border-radius: 12px;
  line-height: 1.4;
}
.tag-city {
  color: #be2d22;
  background: #fff;
  border: 1px solid #e8c4c0;
}
.price-row {
  margin-top: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.price {
  font-size: 22px;
  font-weight: 700;
  color: #e83b35;
  line-height: 1.2;
}
.price-suffix {
  font-size: 13px;
  font-weight: 500;
  color: #e83b35;
}
.detail-btn {
  flex-shrink: 0;
  padding: 8px 14px;
  border-radius: 18px;
  font-size: 13px;
  color: #fff;
  background: linear-gradient(135deg, #d04a3f, #be2d22);
  line-height: 1.2;
}
.divider {
  margin: 12px 0 10px;
  border-top: 1px dashed #e5e0db;
}
.phase-title {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 8px;
}
.phase-track {
  display: flex;
  height: 8px;
  border-radius: 4px;
  overflow: hidden;
}
.seg { min-width: 12px; }
.seg.design { background: #e83b35; }
.seg.building { background: #f5a623; }
.seg.done { background: #52b14f; }
.phase-foot {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.legend-group { display: flex; flex-wrap: wrap; gap: 10px; flex: 1; }
.legend {
  font-size: 12px;
  color: #666;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}
.dot.design { background: #e83b35; }
.dot.building { background: #f5a623; }
.dot.done { background: #52b14f; }
.phase-link {
  flex-shrink: 0;
  font-size: 12px;
  color: #be2d22;
}
.region-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.35);
  z-index: 40;
  display: flex;
  align-items: flex-end;
}
.region-sheet {
  width: 100%;
  max-height: 72vh;
  background: #fff;
  border-radius: 16px 16px 0 0;
  padding: 16px 16px calc(12px + env(safe-area-inset-bottom));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.region-sheet-title {
  font-size: 17px;
  font-weight: 600;
  color: #222;
  text-align: center;
}
.region-sheet-hint {
  margin-top: 8px;
  font-size: 12px;
  color: #999;
  text-align: center;
}
.region-sheet-list {
  margin-top: 12px;
  flex: 1;
  max-height: 50vh;
}
.region-sheet-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 8px;
  border-bottom: 1px solid #f2f2f2;
}
.region-sheet-name {
  font-size: 16px;
  color: #333;
}
.region-sheet-row.active .region-sheet-name {
  color: #be2d22;
  font-weight: 600;
}
.region-sheet-check {
  font-size: 16px;
  color: #be2d22;
}
.region-sheet-cancel {
  margin-top: 12px;
  text-align: center;
  font-size: 16px;
  color: #666;
  padding: 12px 0 4px;
}
</style>