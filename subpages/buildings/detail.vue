<template>
  <view v-if="building" class="page">
    <view v-if="activeTab === '楼盘详情'" class="hero">
      <view class="hero-head">
        <text class="hero-name">{{ building.name }}</text>
        <text
          v-if="building.estateManagerName"
          class="hero-manager"
          @tap.stop="showEstateManagerPhone(building)"
        >楼盘经理：{{ building.estateManagerName }}</text>
      </view>
      <text class="hero-sub">{{ buildingHeroSubtitle(building) }}</text>
      <view class="hero-tags">
        <text class="hero-tag primary">{{ buildingListSaleStatus(building) }}</text>
        <text class="hero-tag">{{ building.propertyKind || '住宅' }}</text>
        <text v-if="building.attr" class="hero-tag">{{ building.attr }}</text>
      </view>
    </view>

    <scroll-view scroll-x class="tabs" :show-scrollbar="false" :enable-flex="true">
      <view class="tabs-row">
        <view
          v-for="tab in detailTabs"
          :key="tab"
          class="tab"
          :class="{ active: activeTab === tab }"
          @tap.stop="switchTab(tab)"
        >
          <text class="tab-text">{{ tab }}</text>
        </view>
      </view>
    </scroll-view>

    <scroll-view
      scroll-y
      class="body"
      :key="activeTab"
      :style="bodyScrollStyle"
      :show-scrollbar="false"
    >
      <view v-if="activeTab === '楼盘详情'" class="tab-panel">
        <view class="info-card">
          <view class="card-head">
            <view class="card-title"><view class="title-bar" /><text>基本信息</text></view>
            <text class="card-link">楼盘档案 ›</text>
          </view>
          <view class="info-row" v-for="row in basicRows" :key="row.label">
            <text class="info-label">{{ row.label }}</text>
            <text class="info-value">{{ row.value }}</text>
          </view>
        </view>

        <view v-if="showDongtaiCard" class="info-card dongtai-card">
          <view class="card-head">
            <view class="card-title"><view class="title-bar" /><text>开盘 / 交房时间</text></view>
            <text class="card-link" @tap="openDongtaiSchedule(dongtaiOpeningKind)">点击查看</text>
          </view>
          <view
            v-if="openingScheduleCount"
            class="info-row dongtai-row"
            @tap="openDongtaiSchedule(dongtaiOpeningKind)"
          >
            <text class="info-label">开盘时间</text>
            <text class="info-value dongtai-date">{{ estateProfile.openingTime }} ›</text>
          </view>
          <view
            v-if="deliveryScheduleCount"
            class="info-row dongtai-row"
            @tap="openDongtaiSchedule(dongtaiDeliveryKind)"
          >
            <text class="info-label">交房时间</text>
            <text class="info-value dongtai-date">{{ estateProfile.deliveryTime }} ›</text>
          </view>
        </view>

        <view class="info-card">
          <view class="card-head">
            <view class="card-title"><view class="title-bar" /><text>小区规划</text></view>
            <text class="card-link">规划指标 ›</text>
          </view>
          <view class="info-row" v-for="row in planRows" :key="row.label">
            <text class="info-label">{{ row.label }}</text>
            <text class="info-value">{{ row.value }}</text>
          </view>
        </view>

        <view class="outline-btn" @click="switchTab('户型')">查看户型与图纸 ›</view>
      </view>

      <view v-else-if="activeTab === '户型'" class="tab-panel unit-panel">
        <scroll-view scroll-x class="unit-filters" :show-scrollbar="false">
          <text
            v-for="item in unitFilters"
            :key="item.key"
            class="unit-filter"
            :class="{ active: unitFilter === item.key }"
            @click="unitFilter = item.key"
          >{{ item.key }}({{ item.count }})</text>
        </scroll-view>
        <view class="unit-summary">
          <text class="unit-summary-title">{{ building.name }} · 共 {{ units.length }} 个户型</text>
          <text class="unit-summary-hint">点击卡片查看面积 / 楼栋号</text>
        </view>
        <view
          v-for="(unit, unitIndex) in filteredUnits"
          :key="`${unit.id}-${unitIndex}`"
          class="unit-card-h"
        >
          <view class="unit-thumb">
            <image
              v-if="unitThumbSrc(unit)"
              class="unit-thumb-img"
              :src="unitThumbSrc(unit)"
              mode="aspectFill"
              @click="openUnitMaterials(unit, '平面图')"
            />
            <view v-else class="unit-plan-mock" @click="openUnitMaterials(unit, '平面图')" />
            <text class="unit-status">{{ unit.status }}</text>
            <view
              v-if="unitThumbSrc(unit)"
              class="unit-zoom-btn"
              @click.stop="previewUnitImage(unit)"
            >
              <text class="unit-zoom-label">放大</text>
            </view>
          </view>
          <view class="unit-body">
            <view class="unit-body-top">
              <text class="unit-title">{{ unitCardTitle(unit) }}</text>
              <text v-if="unitBedroomLabel(unit)" class="unit-room-pill">{{ unitBedroomLabel(unit) }}</text>
            </view>
            <view class="unit-material-grid">
              <text
                v-for="materialTab in unitMaterialTabs"
                :key="materialTab"
                class="unit-material-chip"
                :class="{ filled: unitMaterialHasContent(unit, materialTab) }"
                @click.stop="openUnitMaterials(unit, materialTab)"
              >{{ materialTab }}</text>
            </view>
          </view>
        </view>
      </view>

      <view v-else-if="activeTab === '楼盘动态'" class="tab-panel news-panel">
        <scroll-view scroll-x class="news-type-scroll" :show-scrollbar="false" :enable-flex="true">
          <view class="news-type-row">
            <text
              v-for="tag in newsTypeFilters"
              :key="tag"
              class="news-type-pill"
              :class="{ active: newsTypeFilter === tag }"
              @click="newsTypeFilter = tag"
            >{{ tag }}</text>
          </view>
        </scroll-view>
        <view v-if="!filteredNewsList.length" class="news-empty">
          {{ newsList.length && newsTypeFilter !== '全部' ? '暂无该类型动态' : '暂无动态，点击下方新增' }}
        </view>
        <view v-for="item in filteredNewsList" :key="item.id" class="news-card">
          <text v-if="buildingNewsTypeLabel(item)" class="news-type-badge">{{ buildingNewsTypeLabel(item) }}</text>
          <view class="news-meta-row">
            <text class="news-author">{{ item.author }}</text>
            <text class="news-time">{{ item.publishedAt }}</text>
          </view>
          <text v-if="newsBodyText(item)" class="news-content">{{ newsBodyText(item) }}</text>
          <view v-if="item.mediaPreviews && item.mediaPreviews.length" class="news-media-row">
            <block v-for="(src, mediaIndex) in item.mediaPreviews" :key="mediaIndex">
              <video
                v-if="isNewsVideoUrl(src)"
                class="news-cover news-media-tile"
                :src="newsMediaDisplay(src)"
                controls
                :show-center-play-btn="true"
                object-fit="cover"
              />
              <image
                v-else-if="newsMediaThumbSrc(src)"
                class="news-cover news-media-tile"
                :src="newsMediaThumbSrc(src)"
                mode="aspectFill"
                @click="previewNewsImages(item, mediaIndex)"
              />
            </block>
          </view>
          <view v-else-if="item.hasMedia" class="news-cover-mock" />
        </view>
      </view>

      <view v-else-if="activeTab === '楼盘相册'" class="tab-panel album-panel">
        <text v-if="!albumSubTabs.length" class="album-empty">暂无相册图片</text>
        <scroll-view
          v-else
          scroll-x
          class="album-subtabs-scroll"
          :show-scrollbar="false"
          :enable-flex="true"
        >
          <view class="album-subtabs">
            <view
              v-for="sub in albumSubTabs"
              :key="sub"
              class="album-subtab"
              :class="{ active: albumSubTab === sub }"
              @tap.stop="albumSubTab = sub"
            >
              <text class="album-subtab-text">{{ sub }}</text>
            </view>
          </view>
        </scroll-view>
        <view v-if="albumSubTabs.length" class="album-frame">
          <view class="album-category-grid">
            <text v-if="!activeAlbumImages.length" class="album-empty">暂无图片</text>
            <view
              v-for="(item, idx) in activeAlbumImages"
              :key="`${albumSubTab}-${idx}`"
              class="album-shot-card"
            >
              <view class="album-shot-visual">
                <image
                  v-if="albumImageSrc(item)"
                  class="album-shot-img"
                  :src="albumImageSrc(item)"
                  mode="aspectFill"
                  @click="previewAlbumImage(idx)"
                />
                <view v-else class="album-unit-plan" />
                <view
                  v-if="albumImageSrc(item)"
                  class="media-preview-btn"
                  @click.stop="previewAlbumImage(idx)"
                >
                  <text class="media-preview-label">预览</text>
                </view>
              </view>
              <text class="album-shot-title">{{ item.title || albumSubTab }}</text>
            </view>
          </view>
        </view>
      </view>

      <view v-else-if="activeTab === earlyStageProductTab" class="tab-panel plan-panel">
        <scroll-view scroll-x class="plan-type-filters" :show-scrollbar="false">
          <text
            v-for="tag in earlyProductTypeFilters"
            :key="tag"
            class="plan-type-pill"
            :class="{ active: earlyProductTypeFilter === tag }"
            @click="earlyProductTypeFilter = tag"
          >{{ tag }}</text>
        </scroll-view>
        <view v-if="!filteredEarlyPlans.length" class="plan-empty">
          {{ buildingPlans.length ? '暂无该类型前期产品' : '暂未上传前期产品' }}
        </view>
        <view v-else class="plan-grid">
          <view
            v-for="plan in filteredEarlyPlans"
            :key="plan.id"
            class="plan-photo-card"
            @click="openPlanRecord(plan)"
          >
            <view class="plan-photo-frame">
              <image
                v-if="planIsImage(plan)"
                class="plan-thumb"
                :src="planThumbSrc(plan)"
                mode="aspectFill"
              />
              <view v-else class="plan-doc-shell">
                <image class="plan-doc-icon" :src="planDocIconSrc(plan)" mode="aspectFit" />
                <text class="plan-doc-kind">{{ planDocKindLabel(plan) }}</text>
              </view>
              <view
                v-if="canDeleteEarlyStagePlan(plan)"
                class="plan-delete"
                @click.stop="confirmRemovePlan(plan)"
              >
                <text class="plan-delete-text">删除</text>
              </view>
            </view>
            <text class="plan-photo-name">{{ planFileDisplayName(plan) }}</text>
            <text class="plan-photo-meta">上传时间：{{ planUploadDateDisplay(plan) }}</text>
            <text class="plan-photo-tag">{{ earlyProductTypeLabel(plan) }}</text>
          </view>
        </view>
      </view>

      <view v-else-if="activeTab === listingDynamicsTab" class="tab-panel sweep-panel">
        <view v-if="sweepViewMode === 'records' && sweepList.length" class="sweep-search">
          <input
            class="sweep-search-input"
            v-model="sweepKeyword"
            placeholder="关键词：门牌/填写人等"
            confirm-type="search"
          />
        </view>
        <view v-if="sweepViewMode === 'blocks'" class="sweep-blocks-wrap">
          <view
            v-if="sweepBlocks.length"
            class="sweep-records-link"
            @click="sweepViewMode = 'records'"
          >房源动态记录 ›</view>
          <view class="sweep-block-card">
            <view v-if="!sweepBlocks.length" class="sweep-empty">暂无楼栋，请点击下方新增楼栋</view>
            <view
              v-for="(block, index) in sweepBlocks"
              :key="block.id"
              class="sweep-block-row"
              :class="{ last: index === sweepBlocks.length - 1 }"
              @click="openSweepGrid(block)"
            >
              <view class="sweep-block-main">
                <text class="sweep-block-title">{{ formatSweepBlockListTitle(block) }}</text>
                <text v-if="formatSweepBlockMetaLine(block)" class="sweep-block-meta">
                  {{ formatSweepBlockMetaLine(block) }}
                </text>
                <text v-if="formatSweepBlockRemarkLine(block)" class="sweep-block-remark">
                  {{ formatSweepBlockRemarkLine(block) }}
                </text>
              </view>
              <text class="sweep-block-chevron">›</text>
            </view>
          </view>
        </view>
        <template v-else-if="sweepViewMode === 'records'">
        <view class="sweep-records-back" @click="sweepViewMode = 'blocks'">← 返回楼栋列表</view>
        <view v-if="!sweepList.length" class="sweep-empty">暂无房源动态记录</view>
        <view v-else-if="!filteredSweepList.length" class="sweep-empty">未找到匹配的房源动态</view>
        <scroll-view
          v-else
          scroll-x
          class="sweep-table-scroll"
          :show-scrollbar="false"
        >
          <view class="sweep-table">
            <view class="sweep-tr sweep-tr-head">
              <text class="sweep-th col-door">门牌号</text>
              <view class="sweep-th-group">
                <text class="sweep-th-group-title">选择的装修方式</text>
                <view class="sweep-th-sub-row">
                  <text
                    v-for="col in sweepTableDecorColumns"
                    :key="col"
                    class="sweep-th col-decor"
                  >{{ col }}</text>
                </view>
              </view>
            </view>
            <view
              v-for="item in filteredSweepList"
              :key="item.id"
              class="sweep-tr sweep-tr-tap"
              @click="openSweepEdit(item)"
            >
              <text class="sweep-td col-door">{{ sweepDoorDisplay(item.doorNo) }}</text>
              <text
                v-for="col in sweepTableDecorColumns"
                :key="`${item.id}-${col}`"
                class="sweep-td col-decor"
              >{{ sweepDecorCell(item, col) }}</text>
            </view>
          </view>
        </scroll-view>
        </template>
      </view>

      <view v-else-if="activeTab === '航拍'" class="tab-panel aerial-panel">
        <view v-if="aerialLoading" class="aerial-empty">加载中…</view>
        <view v-else-if="!aerialVideos.length" class="aerial-empty">暂无航拍视频</view>
        <view v-for="row in aerialVideos" :key="row.id" class="aerial-row">
          <view class="aerial-thumb-wrap" @click="playAerialVideo(row)">
            <video
              v-if="aerialVideoUrl(row)"
              class="aerial-thumb"
              :src="aerialVideoUrl(row)"
              :show-center-play-btn="false"
              :controls="false"
              object-fit="cover"
              muted
            />
            <view class="aerial-thumb-play">▶</view>
            <text v-if="row.durationSeconds" class="aerial-thumb-duration">{{
              formatAerialDuration(row.durationSeconds)
            }}</text>
          </view>
          <view class="aerial-main">
            <text class="aerial-title">{{ row.title || '航拍视频' }}</text>
            <text class="aerial-meta">上传时间：{{ row.uploadedAt || '—' }}</text>
            <text class="aerial-meta">{{
              aerialVideoFormatLabel(row) + (formatAerialVideoSize(row.sizeBytes) ? ' · ' + formatAerialVideoSize(row.sizeBytes) : '')
            }}</text>
            <view class="aerial-actions">
              <view class="aerial-btn primary" @click="playAerialVideo(row)">
                <text class="aerial-btn-text">查看</text>
              </view>
              <view class="aerial-btn" @click="downloadAerialVideo(row)">
                <text class="aerial-btn-text muted">下载</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </scroll-view>
    <view
      v-if="activeTab === '楼盘动态'"
      class="news-fab"
      @click="openNewsCreate"
    >+ 新增动态</view>

    <view
      v-if="activeTab === listingDynamicsTab && sweepViewMode === 'blocks'"
      class="sweep-footer sweep-footer-single"
    >
      <view class="sweep-footer-btn primary full" @click="openSweepBlockCreate">新增楼栋</view>
    </view>

    <view v-if="activeTab === earlyStageProductTab" class="plan-bottom-bar">
      <view class="plan-add-btn full" @click="openPlanCreate">+ 新增前期产品</view>
    </view>

    <view v-if="aerialPlayerOpen" class="aerial-player-mask" @click="closeAerialPlayer">
      <video
        v-if="aerialPlayerSrc"
        class="aerial-player"
        :src="aerialPlayerSrc"
        controls
        autoplay
        object-fit="contain"
        @click.stop
      />
      <text class="aerial-player-close" @click.stop="closeAerialPlayer">关闭</text>
    </view>

  </view>
  <view v-else class="empty">未找到该楼盘</view>
</template>

<script>
import {
  buildingHeroSubtitle,
  buildingListSaleStatus,
  buildingProfile,
  resolveAdminPublicAsset,
  unitFilterCounts,
  unitImagePreviewSrc,
  unitImageSrc,
  unitBedroomLabel,
  unitCardTitle,
  unitsForBuilding
} from '../../utils/admin-platform-buildings.mjs'
import {
  DONGTAI_KIND_DELIVERY,
  DONGTAI_KIND_OPENING,
  hasDongtaiScheduleCard,
  scheduleRowsFromProfile
} from '../../utils/estate-dongtai-schedule.mjs'
import {
  albumCategoryByName,
  albumTabsFromPhotoAlbum,
  photoAlbumFromBuilding
} from '../../utils/building-photo-album.mjs'
import { BASE_URL } from '../../config'
import { estateImageOriginalUrl, estateImageThumbUrl } from '../../utils/estate-public-image.mjs'
import {
  buildingNewsImageDisplayUrl,
  buildingNewsImageOriginalUrl,
  isPersistedNewsVideoUrl,
  newsAuthorInitial,
  newsMediaThumbSrc
} from '../../utils/admin-platform-news.mjs'
import {
  buildPlanEncyclopediaSharePayload,
  filterPlans,
  planFileEntries,
  planFileDisplayName,
  planIsImage,
  planMediaKind,
  planShareMetaLine,
  planSharePublicPath,
  planUploadDateDisplay,
  plansForBuilding,
  removeEarlyStagePlanForBuilding
} from '../../utils/admin-platform-plans.mjs'
import { canDeleteEarlyStagePlan as canDeleteEarlyStagePlanByMe } from '../../utils/early-stage-plan-access.mjs'
import {
  SWEEP_CARD_FIELDS,
  SWEEP_TABLE_DECOR_COLUMNS,
  filterSweepRows,
  sweepTableDecorCell,
  sweepsForBuilding
} from '../../utils/admin-platform-sweeps.mjs'
import {
  UNIT_GALLERY_MATERIAL_TABS,
  UNIT_GALLERY_SCHEME_ALL,
  ensureUnitGalleryFolderForPlan,
  unitMaterialHasContentForUnit,
  unitGalleryDocumentIconSrc,
  unitGalleryDocumentLabel
} from '../../utils/admin-platform-unit-galleries.mjs'
import {
  blocksForBuilding,
  formatSweepBlockListTitle,
  formatSweepBlockMetaLine,
  formatSweepBlockRemarkLine
} from '../../utils/building-sweep-blocks.mjs'
import {
  attachNewsMedia,
  loadBuildingsCached,
  loadPlatformSettings,
  newsForBuilding
} from '../../utils/admin-platform-store.mjs'
import { formatDoorNo } from '../../utils/door-no-mask.js'
import {
  canPlatformPermission,
  DOOR_MASK_CONFIG_PERMISSION
} from '../../utils/platform-permissions.js'
import {
  pushAdminPlatformBundle,
  syncAdminPlatformBundle
} from '../../utils/admin-platform-pc-bundle.mjs'
import { mpAdminPlatformApi, mpEstateBuildingApi, mpEncyclopediaApi, mpMeApi } from '../../apis/mp'
import {
  buildEncyclopediaH5Link,
  buildEncyclopediaMpSharePath,
  extractShareId,
  sharerFromMe
} from '../../utils/encyclopedia-share.mjs'
import { ensureEncyclopediaMaterialBookingToken } from '../../utils/estate-person-share-token.mjs'
import { encyclopediaShareCoverUrl } from '../../utils/encyclopedia-share-view.mjs'
import { publicMediaUrl } from '../../utils/request'
import { estateWechatShareImageUrl } from '../../utils/estate-share.mjs'
import { DEFAULT_CASE_SHARE_COVER } from '../../utils/materials-logic.mjs'
import { fetchEstateBuildingById, findEstateBuilding, normalizeEstateBuildingRow } from '../../utils/estate-buildings.mjs'
import {
  ESTATE_BUILDING_SECTION_DETAIL,
  ESTATE_BUILDING_SECTION_FLOOR_PLANS,
  estateBuildingSectionSlugForTab,
  fetchEstateBuildingSection,
  mergeEstateBuildingSection,
  persistEstateBuildingBundleSection,
  unitGalleryMaterialByFolderFromSection
} from '../../utils/estate-building-sections.mjs'
import { showEstateManagerPhone } from '../../utils/estate-manager-contact.mjs'
import { enableMpWechatShareAppMessageOnly } from '../../utils/mp-wechat-share.mjs'
import { BUILDING_NEWS_TYPE_FILTERS, buildingNewsTypeLabel } from '../../utils/building-news-types.mjs'
import {
  BUILDING_DETAIL_DEFAULT_TAB,
  BUILDING_DETAIL_TABS,
  BUILDING_LISTING_DYNAMICS_TAB,
  EARLY_STAGE_PRODUCT_TAB,
  normalizeBuildingDetailTab
} from '../../utils/building-detail-tabs.mjs'
import {
  EARLY_STAGE_PRODUCT_TYPE_FILTERS,
  earlyProductTypeLabel
} from '../../utils/early-stage-product.mjs'
import {
  aerialVideoExceedsMpDownloadLimit,
  aerialVideoFormatLabel,
  formatAerialDuration,
  formatAerialVideoSize,
  saveAerialVideoToDevice
} from '../../utils/building-aerial-videos.mjs'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'

export default {
  data() {
    return {
      building: null,
      profile: null,
      activeTab: BUILDING_DETAIL_DEFAULT_TAB,
      listingDynamicsTab: BUILDING_LISTING_DYNAMICS_TAB,
      earlyStageProductTab: EARLY_STAGE_PRODUCT_TAB,
      detailTabs: BUILDING_DETAIL_TABS,
      unitFilter: '全部',
      units: [],
      newsList: [],
      newsTypeFilter: '全部',
      albumSubTab: '',
      planShareOpen: false,
      earlyProductTypeFilter: '全部',
      selectedPlanIds: [],
      _sharePlan: null,
      sweepList: [],
      sweepBlocks: [],
      sweepKeyword: '',
      sweepViewMode: 'blocks',
      sweepCardFields: SWEEP_CARD_FIELDS,
      sweepTableDecorColumns: SWEEP_TABLE_DECOR_COLUMNS,
      doorMaskEnabled: true,
      _buildingId: '',
      unitMaterialTabs: UNIT_GALLERY_MATERIAL_TABS,
      /** 递增以驱动 bundle 本地数据的 computed 刷新（前期产品/图库等） */
      bundleViewTick: 0,
      unitGalleryMaterialByFolder: {},
      planAccessMe: null,
      aerialVideos: [],
      aerialLoading: false,
      aerialPlayerOpen: false,
      aerialPlayerSrc: '',
      /** 分节接口已加载的 slug（旧版全量接口回退时视为全部已加载） */
      sectionLoaded: {},
      buildingApiUsesSections: true
    }
  },
  computed: {
    newsTypeFilters() {
      return BUILDING_NEWS_TYPE_FILTERS
    },
    filteredNewsList() {
      const list = this.newsList || []
      const filter = this.newsTypeFilter
      if (filter === '全部') return list
      return list.filter((item) => buildingNewsTypeLabel(item) === filter)
    },
    canDoorMaskConfig() {
      return canPlatformPermission(DOOR_MASK_CONFIG_PERMISSION)
    },
    photoAlbum() {
      return photoAlbumFromBuilding(this.building)
    },
    albumSubTabs() {
      return albumTabsFromPhotoAlbum(this.photoAlbum)
    },
    activeAlbumCategory() {
      return albumCategoryByName(this.photoAlbum, this.albumSubTab)
    },
    activeAlbumImages() {
      const cat = this.activeAlbumCategory
      return cat && Array.isArray(cat.images) ? cat.images : []
    },
    buildingPlans() {
      void this.bundleViewTick
      if (!this.building) return []
      return plansForBuilding(this.building)
    },
    earlyProductTypeFilters() {
      return EARLY_STAGE_PRODUCT_TYPE_FILTERS
    },
    filteredEarlyPlans() {
      return filterPlans(this.buildingPlans, {
        productTypeFilter: this.earlyProductTypeFilter
      })
    },
    selectedPlansForShare() {
      const selected = new Set(this.selectedPlanIds.map((id) => String(id)))
      return this.buildingPlans.filter((row) => selected.has(String(row.id)))
    },
    planShareSheetTitle() {
      const picked = this.selectedPlansForShare
      if (!picked.length) return ''
      if (picked.length === 1) return planFileDisplayName(picked[0])
      const preview = planFileDisplayName(picked[0])
      return `${preview} 等 ${picked.length} 项`
    },
    planShareMeta() {
      const picked = this.selectedPlansForShare
      if (!picked.length) return '请先勾选要分享的素材'
      if (picked.length === 1) return planShareMetaLine(picked[0])
      return `已选 ${picked.length} 项 · 可在不同分类下继续勾选`
    },
    showDongtaiCard() {
      const extra = this.building?.detailProfile
      return hasDongtaiScheduleCard(extra)
    },
    openingScheduleCount() {
      return scheduleRowsFromProfile(this.building?.detailProfile, DONGTAI_KIND_OPENING).length
    },
    deliveryScheduleCount() {
      return scheduleRowsFromProfile(this.building?.detailProfile, DONGTAI_KIND_DELIVERY).length
    },
    estateProfile() {
      return this.profile || buildingProfile(this.building || {}) || {}
    },
    dongtaiOpeningKind() {
      return DONGTAI_KIND_OPENING
    },
    dongtaiDeliveryKind() {
      return DONGTAI_KIND_DELIVERY
    },
    basicRows() {
      const b = this.building || {}
      const p = this.profile || {}
      const rows = [
        { label: '楼盘名称', value: b.name || '—' },
        { label: '楼盘别名', value: b.alias || '—' },
        { label: '物业类别', value: p.propertyCategory },
        { label: '建筑类别', value: p.buildingCategory },
        { label: '产权年限', value: p.propertyYears },
        { label: '环线位置', value: p.ringRoad },
        { label: '开发商', value: p.developer },
        { label: '楼盘地址', value: p.address }
      ]
      if (!this.showDongtaiCard) {
        rows.splice(6, 0, { label: '开盘时间', value: p.openingTime }, { label: '交房时间', value: p.deliveryTime })
      }
      return rows
    },
    planRows() {
      const p = this.profile || {}
      return [
        { label: '占地面积', value: p.landArea },
        { label: '建筑面积', value: p.floorArea },
        { label: '总户数', value: p.households },
        { label: '容积率', value: p.plotRatio },
        { label: '楼栋总数', value: p.buildingCount },
        { label: '物业公司', value: p.propertyCompany },
        { label: '物业费描述', value: p.propertyFee },
        { label: '停车位', value: p.parkingSpaces },
        { label: '停车位描述', value: p.parkingNote },
        { label: '楼层状况', value: p.floorStatus }
      ]
    },
    unitFilters() {
      return unitFilterCounts(this.units)
    },
    filteredUnits() {
      if (this.unitFilter === '全部') return this.units
      return this.units.filter((unit) => unit.label === this.unitFilter)
    },
    bodyScrollStyle() {
      const hero = this.activeTab === '楼盘详情' ? 152 : 0
      const top = 44 + 46 + hero
      return { height: `calc(100vh - ${top}px)` }
    },
    filteredSweepList() {
      return filterSweepRows(this.sweepList, { keyword: this.sweepKeyword })
    }
  },
  watch: {
    buildingPlans() {
      this.prunePlanSelection()
    },
    activeTab(tab) {
      this.syncNavTitle(tab)
      if (tab === '航拍') this.loadAerialVideos()
    },
    albumSubTabs: {
      handler(tabs) {
        const list = tabs || []
        if (!list.length) return
        if (!list.includes(this.albumSubTab)) this.albumSubTab = list[0]
      },
      immediate: true
    }
  },
  async onLoad(options) {
    this._buildingId = options && options.id != null ? String(options.id) : ''
    const tabRaw = options && options.tab
    const tab = normalizeBuildingDetailTab(tabRaw ? decodeURIComponent(String(tabRaw)) : '')
    if (tab && BUILDING_DETAIL_TABS.includes(tab)) this.activeTab = tab
    await this.resolveBuilding(this._buildingId)
    if (!this.building) return
    this.syncNavTitle(this.activeTab)
    if (this.activeTab === '航拍') await this.loadAerialVideos()
  },
  async onShow() {
    enableMpWechatShareAppMessageOnly()
    await this.refreshAfterSubpageReturn()
    this.loadDoorMaskSettings()
    try {
      this.planAccessMe = await mpMeApi.get({ silentAuth: true })
    } catch {
      this.planAccessMe = null
    }
  },
  onShareAppMessage() {
    const picked =
      (this._sharePlansPicked && this._sharePlansPicked.length
        ? this._sharePlansPicked
        : this.selectedPlansForShare) || []
    const id = this.building && this.building.id
    const onPlanTab =
      this.activeTab === EARLY_STAGE_PRODUCT_TAB ||
      (this.planShareOpen && picked.length > 0)
    if (picked.length && onPlanTab && this._planShareId) {
      const payload = buildPlanEncyclopediaSharePayload(picked, this.building || {})
      const imageUrl =
        estateWechatShareImageUrl(
          encyclopediaShareCoverUrl(payload.sheets, publicMediaUrl)
        ) || DEFAULT_CASE_SHARE_COVER
      return {
        title: payload.title || '前期产品',
        path: buildEncyclopediaMpSharePath(this._planShareId, this._planBookingToken),
        imageUrl
      }
    }
    if (picked.length && onPlanTab) {
      const payload = buildPlanEncyclopediaSharePayload(picked, this.building || {})
      const imageUrl =
        estateWechatShareImageUrl(
          encyclopediaShareCoverUrl(payload.sheets, publicMediaUrl)
        ) || DEFAULT_CASE_SHARE_COVER
      const pendingPath = buildEncyclopediaMpSharePath('')
      return {
        title: payload.title || '前期产品',
        path: pendingPath,
        imageUrl,
        promise: this.ensurePlanShareCreated().then((ok) => {
          if (ok && this._planShareId) {
            return {
              title: payload.title || '前期产品',
              path: buildEncyclopediaMpSharePath(this._planShareId, this._planBookingToken),
              imageUrl
            }
          }
          uni.showToast({ title: '分享准备失败，请重试', icon: 'none' })
          return null
        })
      }
    }
    return {
      title: (this.building && this.building.name) || '楼盘详情',
      path: id != null ? `/subpages/buildings/detail?id=${id}` : '/pages/buildings/buildings'
    }
  },
  methods: {
    formatAerialDuration,
    formatAerialVideoSize,
    aerialVideoFormatLabel,
    openDongtaiSchedule(kind) {
      const id = this.building && this.building.id
      if (!id) return
      uni.navigateTo({
        url: `/subpages/buildings/dongtai-schedule?id=${encodeURIComponent(id)}&kind=${encodeURIComponent(kind)}`
      })
    },
    showEstateManagerPhone,
    buildingHeroSubtitle,
    buildingListSaleStatus,
    unitThumbSrc(unit) {
      return unitImageSrc(unit, BASE_URL)
    },
    hydrateBuildingFromCache(id) {
      try {
        const raw = uni.getStorageSync(BUILDING_ROW_CACHE_KEY)
        const cached = typeof raw === 'string' ? JSON.parse(raw) : raw
        if (cached && String(cached.id) === String(id)) {
          this.building = normalizeEstateBuildingRow(cached)
          this.profile = buildingProfile(this.building)
        }
      } catch {
        /* ignore */
      }
      if (!this.building) {
        const fromList = findEstateBuilding(loadBuildingsCached().map(normalizeEstateBuildingRow), id)
        if (fromList) {
          this.building = fromList
          this.profile = buildingProfile(fromList)
        }
      }
    },
    markAllSectionsLoaded() {
      this.sectionLoaded = {
        [ESTATE_BUILDING_SECTION_DETAIL]: true,
        'floor-plans': true,
        'building-news': true,
        'photo-album': true,
        'early-stage-plans': true,
        'listing-dynamics': true
      }
    },
    async loadBuildingFullFallback(id) {
      await syncAdminPlatformBundle(
        mpAdminPlatformApi.getBundle,
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      const fresh = await fetchEstateBuildingById((buildingId) => mpEstateBuildingApi.get(buildingId), id)
      if (fresh) this.building = fresh
      this.buildingApiUsesSections = false
      this.markAllSectionsLoaded()
      try {
        const fpData = await fetchEstateBuildingSection(
          (buildingId, slug) => mpEstateBuildingApi.getSection(buildingId, slug),
          id,
          ESTATE_BUILDING_SECTION_FLOOR_PLANS
        )
        this.unitGalleryMaterialByFolder = unitGalleryMaterialByFolderFromSection(fpData)
      } catch {
        this.unitGalleryMaterialByFolder = {}
      }
    },
    async loadBuildingSection(section) {
      if (!this._buildingId || !section || this.sectionLoaded[section]) return
      const data = await fetchEstateBuildingSection(
        (buildingId, slug) => mpEstateBuildingApi.getSection(buildingId, slug),
        this._buildingId,
        section
      )
      if (
        section === 'building-news' ||
        section === 'early-stage-plans' ||
        section === 'listing-dynamics'
      ) {
        persistEstateBuildingBundleSection(this.building, section, data)
      } else {
        this.building = mergeEstateBuildingSection(this.building, section, data)
      }
      if (section === ESTATE_BUILDING_SECTION_FLOOR_PLANS) {
        this.unitGalleryMaterialByFolder = unitGalleryMaterialByFolderFromSection(data)
      }
      this.sectionLoaded = { ...this.sectionLoaded, [section]: true }
      try {
        if (this.building) uni.setStorageSync(BUILDING_ROW_CACHE_KEY, JSON.stringify(this.building))
      } catch {
        /* ignore */
      }
    },
    async ensureTabSection(tab) {
      const section = estateBuildingSectionSlugForTab(tab)
      if (!section || section === ESTATE_BUILDING_SECTION_DETAIL) return
      if (this.sectionLoaded[section]) {
        this.refreshBundleTabData()
        return
      }
      try {
        await this.loadBuildingSection(section)
        this.profile = buildingProfile(this.building)
        this.refreshBundleTabData()
      } catch (error) {
        const status = error && (error.statusCode || error.status)
        if (status === 404 && this.buildingApiUsesSections) {
          await this.loadBuildingFullFallback(this._buildingId)
          this.profile = buildingProfile(this.building)
          this.refreshBundleTabData()
        }
      }
    },
    async resolveBuilding(id) {
      if (!id) {
        this.building = null
        return
      }
      this.sectionLoaded = {}
      this.buildingApiUsesSections = true
      this.hydrateBuildingFromCache(id)
      try {
        const data = await fetchEstateBuildingSection(
          (buildingId, slug) => mpEstateBuildingApi.getSection(buildingId, slug),
          id,
          ESTATE_BUILDING_SECTION_DETAIL
        )
        this.building = mergeEstateBuildingSection(this.building, ESTATE_BUILDING_SECTION_DETAIL, data)
        this.sectionLoaded = { [ESTATE_BUILDING_SECTION_DETAIL]: true }
      } catch (error) {
        const status = error && (error.statusCode || error.status)
        if (status === 404) {
          try {
            await this.loadBuildingFullFallback(id)
          } catch {
            if (!this.building) this.building = null
          }
        } else if (!this.building) {
          this.building = null
        }
      }
      if (!this.building) return
      this.profile = buildingProfile(this.building)
      try {
        uni.setStorageSync(BUILDING_ROW_CACHE_KEY, JSON.stringify(this.building))
      } catch {
        /* ignore */
      }
      await this.ensureTabSection(this.activeTab)
      if (!this.sectionLoaded['floor-plans']) {
        this.units = []
      } else {
        this.units = unitsForBuilding(this.building)
      }
    },
    switchTab(tab) {
      if (!BUILDING_DETAIL_TABS.includes(tab)) return
      if (this.activeTab === tab) return
      this.activeTab = tab
      this.syncNavTitle(tab)
      this.ensureTabSection(tab)
      if (tab === '航拍') this.loadAerialVideos()
    },
    syncNavTitle(tab) {
      if (!this.building) return
      let title = this.building.name
      if (tab === '户型') title = '户型'
      else if (tab === '楼盘动态') title = '楼盘动态'
      else if (tab === '楼盘相册') title = '楼盘相册'
      else if (tab === EARLY_STAGE_PRODUCT_TAB) title = EARLY_STAGE_PRODUCT_TAB
      else if (tab === BUILDING_LISTING_DYNAMICS_TAB) title = BUILDING_LISTING_DYNAMICS_TAB
      else if (tab === '航拍') title = '航拍'
      uni.setNavigationBarTitle({ title })
    },
    aerialVideoUrl(row) {
      const raw = row && row.url
      if (!raw) return ''
      return publicMediaUrl(raw)
    },
    async loadAerialVideos() {
      if (!this._buildingId) return
      this.aerialLoading = true
      try {
        const data = await mpEstateBuildingApi.listAerialVideos(this._buildingId)
        this.aerialVideos = Array.isArray(data?.videos) ? data.videos : []
      } catch {
        this.aerialVideos = []
      } finally {
        this.aerialLoading = false
      }
    },
    playAerialVideo(row) {
      const src = this.aerialVideoUrl(row)
      if (!src) {
        uni.showToast({ title: '视频地址无效', icon: 'none' })
        return
      }
      this.aerialPlayerSrc = src
      this.aerialPlayerOpen = true
    },
    closeAerialPlayer() {
      this.aerialPlayerOpen = false
      this.aerialPlayerSrc = ''
    },
    downloadAerialVideo(row) {
      const url = this.aerialVideoUrl(row)
      if (!url) {
        uni.showToast({ title: '视频地址无效', icon: 'none' })
        return
      }
      if (aerialVideoExceedsMpDownloadLimit(row)) {
        const sizeText = formatAerialVideoSize(row.sizeBytes) || '超过 200MB'
        uni.showModal({
          title: '无法直接下载',
          content: `该视频约 ${sizeText}。微信小程序单次下载上限为 200MB，请复制链接到手机浏览器下载，或在 PC 楼盘管理「航拍」中下载。`,
          confirmText: '复制链接',
          cancelText: '知道了',
          success: (res) => {
            if (!res.confirm) return
            uni.setClipboardData({
              data: url,
              success: () => uni.showToast({ title: '链接已复制', icon: 'success' })
            })
          }
        })
        return
      }
      uni.showLoading({ title: '下载中', mask: true })
      saveAerialVideoToDevice(url, row)
        .then((result) => {
          if (this._buildingId && row?.id) {
            mpEstateBuildingApi.recordAerialVideoDownload(this._buildingId, row.id).catch(() => {})
          }
          if (result.mode === 'album') {
            uni.showToast({ title: '已保存到相册', icon: 'success' })
            return
          }
          uni.showToast({ title: `已下载 ${result.fileName}`, icon: 'success' })
        })
        .catch((err) => {
          const msg = err?.message === 'exceed_mp_limit'
            ? '超过微信 200MB 下载上限'
            : '下载失败，可检查网络或改用复制链接'
          uni.showToast({ title: msg, icon: 'none' })
        })
        .finally(() => uni.hideLoading())
    },
    async refreshAfterSubpageReturn() {
      if (!this._buildingId) return
      await syncAdminPlatformBundle(
        mpAdminPlatformApi.getBundle,
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      if (this.buildingApiUsesSections) {
        const section = estateBuildingSectionSlugForTab(this.activeTab)
        if (section) {
          const next = { ...this.sectionLoaded }
          delete next[section]
          if (section !== ESTATE_BUILDING_SECTION_DETAIL) {
            delete next[ESTATE_BUILDING_SECTION_DETAIL]
          }
          this.sectionLoaded = next
          try {
            await this.loadBuildingSection(ESTATE_BUILDING_SECTION_DETAIL)
            this.profile = buildingProfile(this.building)
            await this.ensureTabSection(this.activeTab)
          } catch {
            /* ignore */
          }
        }
      } else {
        try {
          const fresh = await fetchEstateBuildingById(
            (buildingId) => mpEstateBuildingApi.get(buildingId),
            this._buildingId
          )
          if (fresh) {
            this.building = fresh
            this.profile = buildingProfile(fresh)
            try {
              uni.setStorageSync(BUILDING_ROW_CACHE_KEY, JSON.stringify(fresh))
            } catch {
              /* ignore */
            }
          }
        } catch {
          /* ignore */
        }
      }
      if (this.activeTab === '航拍') await this.loadAerialVideos()
      this.refreshBundleTabData()
    },
    refreshBundleTabData() {
      if (!this.building) return
      this.bundleViewTick += 1
      this.units = unitsForBuilding(this.building)
      this.refreshNews()
      this.refreshSweeps()
      this.prunePlanSelection()
    },
    refreshSweeps() {
      if (!this.building) return
      this.sweepList = sweepsForBuilding(this.building)
      this.sweepBlocks = blocksForBuilding(this.building)
    },
    formatSweepBlockListTitle,
    formatSweepBlockMetaLine,
    formatSweepBlockRemarkLine,
    earlyProductTypeLabel,
    loadDoorMaskSettings() {
      const settings = loadPlatformSettings()
      this.doorMaskEnabled = settings.doorMaskEnabled !== false
    },
    sweepDoorDisplay(doorNo) {
      const text = formatDoorNo(doorNo, {
        maskEnabled: this.doorMaskEnabled,
        canViewPlain: this.canDoorMaskConfig
      })
      return text || '—'
    },
    sweepFieldValue(item, field) {
      if (field && field.key === 'doorNo') return this.sweepDoorDisplay(item.doorNo)
      return (item && item[field.key]) || '—'
    },
    sweepDecorCell(row, column) {
      return sweepTableDecorCell(row, column)
    },
    toggleSweepView() {
      this.sweepViewMode = this.sweepViewMode === 'records' ? 'blocks' : 'records'
    },
    openSweepGrid(block) {
      if (!this.building || !block) return
      uni.navigateTo({
        url:
          `/subpages/buildings/sweep-grid?id=${encodeURIComponent(this.building.id)}` +
          `&blockId=${encodeURIComponent(block.id)}`
      })
    },
    openSweepBlockCreate() {
      if (!this.building) return
      uni.navigateTo({
        url: `/subpages/buildings/sweep-block-create?id=${encodeURIComponent(this.building.id)}`
      })
    },
    openSweepEdit(item) {
      if (!this.building || !item || item.id == null) return
      uni.navigateTo({
        url: `/subpages/buildings/sweep-create?id=${encodeURIComponent(this.building.id)}&sweepId=${encodeURIComponent(item.id)}`
      })
    },
    planIsImage,
    planFileDisplayName,
    planUploadDateDisplay,
    planThumbSrc(plan) {
      const file = planFileEntries(plan)[0]
      const url = planSharePublicPath(file && file.url)
      if (!url) return ''
      return planIsImage(plan) ? estateImageThumbUrl(url, 360, BASE_URL) : resolveAdminPublicAsset(url, BASE_URL)
    },
    planDocIconSrc(plan) {
      return unitGalleryDocumentIconSrc(planMediaKind(plan))
    },
    planDocKindLabel(plan) {
      return unitGalleryDocumentLabel(planMediaKind(plan))
    },
    canDeleteEarlyStagePlan(plan) {
      return canDeleteEarlyStagePlanByMe(plan, this.planAccessMe)
    },
    confirmRemovePlan(plan) {
      if (!this.building || !this.canDeleteEarlyStagePlan(plan)) {
        uni.showToast({ title: '仅管理员或上传人可删除', icon: 'none' })
        return
      }
      const label = planFileDisplayName(plan)
      uni.showModal({
        title: '删除前期产品',
        content: `确认删除「${label}」？删除后各端同步生效。`,
        confirmText: '删除',
        confirmColor: '#be2d22',
        success: async (res) => {
          if (!res.confirm) return
          await this.removePlanRecord(plan)
        }
      })
    },
    async removePlanRecord(plan) {
      if (!this.building || !plan) return
      const ok = removeEarlyStagePlanForBuilding(this.building.id, this.building.name, plan.id)
      if (!ok) {
        uni.showToast({ title: '删除失败，请重试', icon: 'none' })
        return
      }
      await pushAdminPlatformBundle((bundle) => mpAdminPlatformApi.putBundle(bundle))
      this.resetPlanShareCache()
      this.prunePlanSelection()
      this.bundleViewTick += 1
      uni.showToast({ title: '已删除', icon: 'success' })
    },
    openPlanRecord(plan) {
      const entries = planFileEntries(plan)
      const file = entries[0]
      const url = planSharePublicPath((file && file.url) || '')
      if (!url) {
        uni.showToast({ title: '这条方案没有文件', icon: 'none' })
        return
      }
      if (planIsImage(plan)) {
        const full = estateImageOriginalUrl(url, BASE_URL)
        uni.previewImage({ urls: [full], current: full })
        return
      }
      const full = resolveAdminPublicAsset(url, BASE_URL)
      uni.downloadFile({
        url: full,
        success: (res) => {
          if (res.statusCode !== 200) {
            uni.showToast({ title: '文件打开失败', icon: 'none' })
            return
          }
          uni.openDocument({ filePath: res.tempFilePath, showMenu: true })
        },
        fail: () => uni.showToast({ title: '文件打开失败', icon: 'none' })
      })
    },
    openPlanCreate() {
      if (!this.building) return
      uni.navigateTo({
        url: `/subpages/buildings/plan-create?id=${encodeURIComponent(this.building.id)}`
      })
    },
    isPlanSelected(id) {
      return this.selectedPlanIds.some((row) => String(row) === String(id))
    },
    togglePlanSelect(id) {
      const key = String(id)
      if (this.isPlanSelected(key)) {
        this.selectedPlanIds = this.selectedPlanIds.filter((row) => String(row) !== key)
      } else {
        this.selectedPlanIds = [...this.selectedPlanIds, key]
      }
      this.resetPlanShareCache()
    },
    prunePlanSelection() {
      const valid = new Set(this.buildingPlans.map((row) => String(row.id)))
      this.selectedPlanIds = this.selectedPlanIds.filter((id) => valid.has(String(id)))
    },
    openPlanShare() {
      if (!this.selectedPlansForShare.length) {
        uni.showToast({ title: '请先勾选要分享的前期产品', icon: 'none' })
        return
      }
      this._sharePlansPicked = [...this.selectedPlansForShare]
      this.planShareOpen = true
      this.ensurePlanShareCreated()
    },
    closePlanShare() {
      this.planShareOpen = false
    },
    preparePlanShare() {
      this._sharePlansPicked = [...this.selectedPlansForShare]
      this.ensurePlanShareCreated()
    },
    resetPlanShareCache() {
      this._planShareId = ''
      this._planShareLink = ''
      this._planSharePayloadKey = ''
      this._planBookingToken = ''
      this._planBookingKey = ''
    },
    planSharePayloadKey(plans) {
      const payload = buildPlanEncyclopediaSharePayload(plans, this.building || {})
      return JSON.stringify(payload)
    },
    async ensurePlanShareCreated() {
      if (!this.building) return false
      await syncAdminPlatformBundle(
        mpAdminPlatformApi.getBundle,
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      this.bundleViewTick += 1
      const picked = this.selectedPlansForShare
      if (!picked.length) return false
      const payloadKey = this.planSharePayloadKey(picked)
      if (this._planShareId && this._planShareLink && this._planSharePayloadKey === payloadKey) {
        return true
      }
      const payload = buildPlanEncyclopediaSharePayload(picked, this.building)
      if (!payload.sheets.length) {
        uni.showToast({
          title: '勾选项缺少已上传文件，请重新上传或稍后再分享',
          icon: 'none',
          duration: 2800
        })
        return false
      }
      if (!payload.parts.length && !payload.sheets.length) {
        uni.showToast({ title: '当前产品无法分享，请重新上传', icon: 'none' })
        return false
      }
      try {
        const saved = await mpEncyclopediaApi.createShare(payload)
        const shareId = extractShareId(saved)
        if (!shareId) throw new Error('分享创建失败')
        let sharer = { name: '', phone: '' }
        try {
          sharer = sharerFromMe(await mpMeApi.get({ silentAuth: true }))
        } catch {
          /* ignore */
        }
        const bookingToken = await ensureEncyclopediaMaterialBookingToken(
          this,
          {
            kind: 'early_stage_plan',
            title: payload.title,
            encyclopediaShareId: shareId,
            sharer
          },
          'plan'
        )
        if (!bookingToken) throw new Error('预约分享标识生成失败')
        this._planBookingToken = bookingToken
        const link = buildEncyclopediaH5Link(BASE_URL, shareId, bookingToken)
        if (!link) throw new Error('分享创建失败')
        this._planShareId = shareId
        this._planShareLink = link
        this._planSharePayloadKey = payloadKey
        return true
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '生成分享失败', icon: 'none' })
        return false
      }
    },
    sharePlanMoments() {
      uni.showToast({
        title: '请点击右上角菜单，分享到朋友圈',
        icon: 'none',
        duration: 2500
      })
    },
    async copyPlanLink() {
      const ok = await this.ensurePlanShareCreated()
      if (!ok || !this._planShareLink) return
      uni.setClipboardData({
        data: this._planShareLink,
        success: () => {
          uni.showToast({ title: 'H5 分享链接已复制', icon: 'success' })
          this.closePlanShare()
        }
      })
    },
    albumImageSrc(item) {
      return estateImageThumbUrl(item && item.image, 480, BASE_URL)
    },
    previewAlbumImage(startIndex = 0) {
      const urls = this.unitAlbumImageUrls()
      if (!urls.length) return
      uni.previewImage({ urls, current: urls[startIndex] || urls[0] })
    },
    refreshNews() {
      if (!this.building) return
      this.newsList = attachNewsMedia(newsForBuilding(this.building))
    },
    newsAuthorInitial,
    buildingNewsTypeLabel,
    newsMediaThumbSrc,
    isNewsVideoUrl: isPersistedNewsVideoUrl,
    newsMediaDisplay(src) {
      return buildingNewsImageDisplayUrl(src, BASE_URL)
    },
    previewNewsImages(item, startIndex = 0) {
      const list = (item && item.mediaPreviews) || []
      const urls = list
        .filter((src) => !isPersistedNewsVideoUrl(src))
        .map((src) => buildingNewsImageOriginalUrl(src, BASE_URL))
        .filter(Boolean)
      if (!urls.length) return
      const clicked = list[startIndex]
      const current = !isPersistedNewsVideoUrl(clicked)
        ? buildingNewsImageOriginalUrl(clicked, BASE_URL)
        : urls[0]
      uni.previewImage({ urls, current: current || urls[0] })
    },
    newsBodyText(item) {
      const text = String((item && item.content) || '').trim()
      if (!text || text === '这里是一线更新动态时自定义录入的文案') return ''
      return text
    },
    openNewsCreate() {
      if (!this.building) return
      try {
        uni.setStorageSync(BUILDING_ROW_CACHE_KEY, JSON.stringify(this.building))
      } catch {
        /* ignore */
      }
      uni.navigateTo({
        url: `/subpages/buildings/news-create?id=${encodeURIComponent(this.building.id)}`
      })
    },
    unitCardTitle,
    unitBedroomLabel,
    unitMaterialHasContent(unit, materialType) {
      void this.bundleViewTick
      return unitMaterialHasContentForUnit(
        this.building,
        this.unitGalleryMaterialByFolder,
        unit,
        materialType
      )
    },
    openUnitMaterials(unit, tab = '平面图') {
      if (!this.building) return
      const label = unit && unit.title ? String(unit.title) : '户型'
      const unitId = unit && unit.id != null ? String(unit.id) : ''
      if (!unitId) return
      const materialTab = this.unitMaterialTabs.includes(tab) ? tab : '平面图'
      const folder = ensureUnitGalleryFolderForPlan(this.building, unit)
      if (!folder) return
      uni.navigateTo({
        url:
          `/subpages/buildings/unit-folder?id=${encodeURIComponent(this.building.id)}` +
          `&folderId=${encodeURIComponent(folder.id)}` +
          `&unitId=${encodeURIComponent(unitId)}` +
          `&unitLabel=${encodeURIComponent(label)}` +
          `&tab=${encodeURIComponent(materialTab)}` +
          `&scheme=${encodeURIComponent(UNIT_GALLERY_SCHEME_ALL)}`
      })
    },
    previewUnitImage(unit) {
      const src = unitImagePreviewSrc(unit, BASE_URL)
      if (!src) return
      uni.previewImage({ urls: [src], current: src })
    },
    unitAlbumImageUrls() {
      return this.activeAlbumImages
        .map((item) => estateImageOriginalUrl(item && item.image, BASE_URL))
        .filter(Boolean)
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  display: flex;
  flex-direction: column;
}
.hero {
  padding: 16px 16px 18px;
  background: linear-gradient(135deg, #e04a3f 0%, #be2d22 55%, #a8241c 100%);
  color: #fff;
}
.hero-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.hero-name {
  display: block;
  flex: 1;
  min-width: 0;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.3;
}
.hero-manager {
  flex-shrink: 0;
  max-width: 48%;
  font-size: 11px;
  line-height: 1.35;
  text-align: right;
  padding: 4px 8px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.18);
  border: 1px solid rgba(255, 255, 255, 0.35);
}
.hero-sub {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  opacity: 0.92;
  line-height: 1.45;
}
.hero-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.hero-tag {
  font-size: 11px;
  padding: 4px 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.35);
}
.hero-tag.primary {
  background: rgba(255, 255, 255, 0.95);
  color: #be2d22;
  border-color: transparent;
}
.tabs {
  flex-shrink: 0;
  width: 100%;
  height: 46px;
  background: #fff;
  border-bottom: 1px solid #eee8e4;
  position: relative;
  z-index: 30;
}
.tabs-row {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  height: 46px;
  padding: 0 4px;
  white-space: nowrap;
}
.tab {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 12px;
  min-height: 46px;
  box-sizing: border-box;
}
.tab-text {
  font-size: 13px;
  color: #666;
  line-height: 1.2;
}
.tab.active {
  border-bottom: 2px solid #be2d22;
}
.tab.active .tab-text {
  color: #be2d22;
  font-weight: 600;
}
.body {
  flex: 1;
  width: 100%;
  height: 0;
  min-height: 0;
  padding: 12px;
  box-sizing: border-box;
  position: relative;
  z-index: 1;
}
.tab-panel { padding-bottom: 24px; }
.info-card {
  background: #fff;
  border-radius: 12px;
  padding: 14px 14px 6px;
  margin-bottom: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.card-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f0ebe6;
}
.card-title {
  font-size: 15px;
  font-weight: 600;
  color: #222;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.title-bar {
  display: inline-block;
  width: 3px;
  height: 14px;
  background: #be2d22;
  border-radius: 2px;
}
.card-link {
  font-size: 12px;
  color: #999;
}
.info-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid #f7f4f1;
  font-size: 13px;
  line-height: 1.5;
}
.info-row:last-child { border-bottom: none; }
.info-label { color: #999; flex-shrink: 0; }
.info-value {
  color: #333;
  text-align: right;
  flex: 1;
  min-width: 0;
}
.dongtai-row:active {
  opacity: 0.85;
}
.info-value.dongtai-date {
  color: #e34d59;
  font-weight: 600;
}
.outline-btn {
  margin-top: 4px;
  padding: 14px;
  text-align: center;
  font-size: 15px;
  font-weight: 600;
  color: #be2d22;
  background: #fff;
  border: 1px solid #e8d5d2;
  border-radius: 10px;
}
.unit-panel { padding-top: 4px; padding-bottom: 8px; }
.unit-filters {
  width: 100%;
  height: 36px;
  margin-bottom: 10px;
  white-space: nowrap;
}
.unit-filter {
  display: inline-block;
  margin-right: 8px;
  padding: 6px 12px;
  font-size: 12px;
  line-height: 20px;
  vertical-align: top;
  color: #666;
  background: #fff;
  border-radius: 16px;
  border: 1px solid #eee8e4;
}
.unit-filter.active {
  color: #be2d22;
  border: 1px solid #e8c4c0;
  background: #fff5f4;
}
.unit-summary {
  margin-bottom: 12px;
  padding: 0 2px;
}
.unit-summary-title {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}
.unit-summary-hint {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #aaa;
}
.unit-card-h {
  display: flex;
  flex-direction: row;
  align-items: stretch;
  background: #fff;
  border-radius: 10px;
  overflow: hidden;
  margin-bottom: 10px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}
.media-preview-btn {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 3;
  min-width: 32px;
  height: 22px;
  padding: 0 6px;
  border-radius: 3px;
  background: #24839a;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}
.media-preview-label {
  font-size: 11px;
  color: #fff;
  font-weight: 500;
  line-height: 1;
}
.unit-thumb {
  position: relative;
  width: 118px;
  flex-shrink: 0;
  min-height: 132px;
  background: #f5f2ef;
  border-right: 1px solid #f0ebe6;
}
.unit-status {
  position: absolute;
  left: 0;
  top: 0;
  font-size: 10px;
  color: #fff;
  background: #f59a23;
  padding: 3px 8px;
  border-radius: 0 0 6px 0;
  z-index: 1;
}
.unit-thumb-img {
  width: 100%;
  height: 100%;
  min-height: 132px;
  display: block;
}
.unit-plan-mock {
  width: 100%;
  height: 100%;
  min-height: 132px;
  background: linear-gradient(145deg, #ebe6e1 0%, #faf7f4 45%, #e8e3de 100%);
}
.unit-body {
  flex: 1;
  padding: 10px 12px 12px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.unit-body-top {
  flex: 1;
  min-width: 0;
}
.unit-material-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.unit-material-chip {
  flex: 0 0 calc(33.33% - 6px);
  box-sizing: border-box;
  padding: 4px 2px;
  border: 1px solid #e5e5e5;
  border-radius: 4px;
  font-size: 11px;
  line-height: 1.3;
  text-align: center;
  color: #888;
  background: #fafafa;
}
.unit-material-chip.filled {
  border-color: #ff4d4f;
  color: #cf1322;
  background: #fff2f0;
}
.unit-body .unit-title {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: #222;
  line-height: 1.35;
}
.unit-room-pill {
  display: inline-block;
  margin-top: 8px;
  font-size: 12px;
  color: #be2d22;
  background: #fff5f4;
  padding: 4px 10px;
  border-radius: 4px;
}
.unit-chevron {
  align-self: flex-end;
  font-size: 18px;
  line-height: 1;
  color: #ccc;
}
.unit-zoom-btn {
  position: absolute;
  right: 6px;
  bottom: 6px;
  z-index: 3;
  min-width: 32px;
  height: 22px;
  padding: 0 6px;
  border-radius: 3px;
  background: #24839a;
  display: flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
}
.unit-zoom-label {
  font-size: 11px;
  color: #fff;
  font-weight: 500;
  line-height: 1;
}
.placeholder {
  padding: 48px 16px;
  text-align: center;
  color: #888;
  font-size: 14px;
}
.empty {
  padding: 48px 16px;
  text-align: center;
  color: #888;
}
.news-panel {
  padding-bottom: 80px;
}
.news-type-scroll {
  width: 100%;
  height: 36px;
  margin-bottom: 10px;
  white-space: nowrap;
}
.news-type-row {
  display: flex;
  flex-direction: row;
  flex-wrap: nowrap;
  gap: 8px;
  padding: 0 2px;
}
.news-type-pill {
  padding: 6px 12px;
  border-radius: 16px;
  font-size: 12px;
  line-height: 20px;
  color: #666;
  background: #fff;
  border: 1px solid #eee8e4;
  flex-shrink: 0;
  box-sizing: border-box;
}
.news-type-pill.active {
  color: #be2d22;
  border: 1px solid #e8c4c0;
  background: #fff5f4;
}
.news-type-badge {
  display: inline-block;
  margin-bottom: 8px;
  padding: 3px 10px;
  border-radius: 4px;
  font-size: 11px;
  color: #fff;
  background: #be2d22;
}
.news-meta-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 8px;
}
.news-meta-row .news-author {
  flex: 1;
  min-width: 0;
}
.news-meta-row .news-time {
  flex-shrink: 0;
  margin-top: 0;
  text-align: right;
}
.news-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  padding: 0 2px;
}
.news-count {
  font-size: 13px;
  color: #333;
  font-weight: 500;
}
.news-estate {
  font-size: 12px;
  color: #bbb;
  max-width: 50%;
  text-align: right;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.news-empty {
  text-align: center;
  color: #aaa;
  font-size: 13px;
  padding: 24px 0;
}
.news-card {
  background: #fff;
  border-radius: 12px;
  padding: 14px;
  margin-bottom: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.news-card-header {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-bottom: 10px;
}
.news-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  background: #be2d22;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
  line-height: 40px;
  text-align: center;
  flex-shrink: 0;
}
.news-header-text {
  flex: 1;
  min-width: 0;
}
.news-author {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: #333;
  line-height: 1.35;
}
.news-time {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: #aaa;
}
.news-state {
  font-size: 11px;
  color: #be2d22;
  background: #fff0ef;
  padding: 2px 8px;
  border-radius: 4px;
  flex-shrink: 0;
}
.news-content {
  display: block;
  font-size: 13px;
  color: #444;
  line-height: 1.55;
  margin-bottom: 10px;
}
.news-media-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.news-cover {
  width: 100%;
  height: 160px;
  border-radius: 8px;
  background: #f0ebe6;
}
.news-media-tile {
  width: calc(50% - 4px);
  height: 120px;
}
.news-media-tile:only-child {
  width: 100%;
  height: 160px;
}
.news-cover-mock {
  width: 100%;
  height: 160px;
  border-radius: 8px;
  background: linear-gradient(145deg, #e8e2db 0%, #f5f0ea 50%, #ddd6cc 100%);
}
.news-fab {
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: calc(12px + env(safe-area-inset-bottom));
  height: 48px;
  line-height: 48px;
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  background: #be2d22;
  border-radius: 24px;
  box-shadow: 0 4px 12px rgba(190, 45, 34, 0.35);
  z-index: 20;
}
.album-panel {
  padding-top: 4px;
}
.album-subtabs-scroll {
  width: 100%;
  margin-bottom: 12px;
  white-space: nowrap;
}
.album-subtabs {
  display: inline-flex;
  flex-direction: row;
  flex-wrap: nowrap;
  align-items: center;
  gap: 20px;
  padding: 0 4px 2px;
  box-sizing: border-box;
}
.album-subtab {
  flex-shrink: 0;
  padding: 6px 0;
  border-bottom: 2px solid transparent;
}
.album-subtab-text {
  font-size: 14px;
  color: #666;
  white-space: nowrap;
  line-height: 1.35;
}
.album-subtab.active {
  border-bottom-color: #be2d22;
}
.album-subtab.active .album-subtab-text {
  color: #be2d22;
  font-weight: 600;
}
.album-frame {
  padding: 10px;
  border: 1px solid #eee8e4;
  border-radius: 10px;
  background: #fff;
}
.album-master-wrap {
  position: relative;
}
.album-master {
  width: 100%;
  display: block;
  border-radius: 6px;
  background: #f5f2ef;
}
.album-unit-visual,
.album-shot-visual {
  position: relative;
}
.album-unit-grid,
.album-category-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: space-between;
}
.album-empty {
  width: 100%;
  padding: 32px 8px;
  text-align: center;
  font-size: 13px;
  color: #999;
}
.album-shot-card {
  width: calc(50% - 6px);
  box-sizing: border-box;
}
.album-shot-img {
  width: 100%;
  height: 120px;
  border-radius: 6px;
  display: block;
  background: #f5f2ef;
}
.album-shot-title {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #555;
  text-align: center;
}
.album-unit-card {
  width: calc(50% - 6px);
  box-sizing: border-box;
}
.album-unit-img {
  width: 100%;
  height: 120px;
  border-radius: 6px;
  display: block;
}
.album-unit-plan {
  width: 100%;
  height: 120px;
  border-radius: 6px;
  background: linear-gradient(145deg, #ebe6e1 0%, #faf7f4 45%, #e8e3de 100%);
  border: 1px solid #f0ebe6;
}
.album-unit-title {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #444;
  text-align: center;
  line-height: 1.35;
}
.plan-panel {
  min-height: 50vh;
  padding-top: 8px;
  padding-bottom: 100px;
}
.plan-type-filters {
  width: 100%;
  height: 36px;
  margin-bottom: 10px;
  white-space: nowrap;
}
.plan-type-pill {
  display: inline-block;
  margin-right: 8px;
  padding: 6px 12px;
  font-size: 12px;
  line-height: 20px;
  vertical-align: top;
  color: #666;
  background: #fff;
  border-radius: 16px;
  border: 1px solid #eee8e4;
  box-sizing: border-box;
}
.plan-type-pill.active {
  color: #be2d22;
  border: 1px solid #e8c4c0;
  background: #fff5f4;
}
.plan-empty {
  text-align: center;
  color: #aaa;
  font-size: 14px;
  padding: 48px 16px;
}
.plan-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 0 2px;
}
.plan-photo-card {
  width: calc(50% - 5px);
  background: #fff;
  border-radius: 8px;
  padding-bottom: 10px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}
.plan-photo-frame {
  position: relative;
}
.plan-thumb {
  width: 100%;
  height: 110px;
  display: block;
  background: #f0ebe6;
}
.plan-doc-shell {
  width: 100%;
  height: 110px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: linear-gradient(145deg, #f0ebe6 0%, #faf8f6 50%, #ebe6e1 100%);
}
.plan-doc-icon {
  width: 48px;
  height: 48px;
}
.plan-doc-kind {
  font-size: 12px;
  color: #666;
}
.plan-delete {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 2;
  padding: 2px 8px;
  border-radius: 12px;
  background: rgba(0, 0, 0, 0.45);
}
.plan-delete-text {
  font-size: 11px;
  color: #fff;
  line-height: 18px;
}
.plan-check {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 2px solid #fff;
  background: rgba(0, 0, 0, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
}
.plan-check.on {
  background: #e83b35;
  border-color: #e83b35;
}
.plan-check-mark {
  color: #fff;
  font-size: 12px;
  line-height: 1;
}
.plan-photo-name {
  display: block;
  margin: 8px 10px 0;
  font-size: 13px;
  font-weight: 600;
  color: #222;
  line-height: 1.35;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.plan-photo-meta {
  display: block;
  margin: 4px 10px 0;
  font-size: 11px;
  color: #999;
  line-height: 1.35;
}
.plan-photo-tag {
  display: inline-block;
  margin: 8px 10px 0;
  padding: 2px 8px;
  font-size: 11px;
  color: #c45c26;
  background: #fff0e8;
  border-radius: 4px;
}
.plan-card {
  margin-top: 24px;
  padding: 28px 20px 32px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.05);
  text-align: center;
}
.plan-file-icon {
  width: 72px;
  height: 72px;
  margin: 0 auto 16px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.plan-file-icon--ppt {
  background: linear-gradient(145deg, #ff9a4d 0%, #e86b1a 100%);
}
.plan-file-icon--pdf {
  background: linear-gradient(145deg, #ff6b6b 0%, #c92a2a 100%);
}
.plan-file-icon--doc,
.plan-file-icon--word {
  background: linear-gradient(145deg, #4dabf7 0%, #1971c2 100%);
}
.plan-file-icon--xls,
.plan-file-icon--xlsx,
.plan-file-icon--excel {
  background: linear-gradient(145deg, #51cf66 0%, #2b8a3e 100%);
}
.plan-file-icon--cad,
.plan-file-icon--dwg,
.plan-file-icon--dxf {
  background: linear-gradient(145deg, #868e96 0%, #495057 100%);
}
.plan-file-letter {
  font-size: 28px;
  font-weight: 700;
  color: #fff;
}
.plan-file-name {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: #222;
  line-height: 1.4;
  word-break: break-all;
}
.plan-file-meta {
  display: block;
  margin-top: 10px;
  font-size: 13px;
  color: #888;
}
.plan-files {
  width: 100%;
  margin-top: 14px;
}
.plan-file-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-top: 1px solid #eee;
}
.plan-file-row-name {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  color: #333;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.plan-file-row-action {
  flex-shrink: 0;
  font-size: 14px;
  color: #c45c26;
}
.plan-bottom-bar {
  position: fixed;
  left: 16px;
  right: 16px;
  bottom: calc(12px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
  z-index: 20;
}
.plan-add-btn.full {
  flex: 1;
  width: 100%;
}
.plan-add-btn {
  flex: 1;
  min-width: 0;
  height: 48px;
  line-height: 48px;
  text-align: center;
  font-size: 16px;
  font-weight: 600;
  color: #fff;
  background: #be2d22;
  border-radius: 24px;
  box-shadow: 0 4px 12px rgba(190, 45, 34, 0.35);
}
.plan-share-btn {
  flex-shrink: 0;
  height: 48px;
  padding: 0 18px;
  line-height: 48px;
  font-size: 15px;
  font-weight: 600;
  color: #be2d22;
  background: #fff;
  border: 1px solid #e8c4c0;
  border-radius: 24px;
  box-sizing: border-box;
}
.plan-share-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.48);
  display: flex;
  align-items: flex-end;
}
.plan-share-sheet {
  width: 100%;
  padding: 20px 20px calc(16px + env(safe-area-inset-bottom));
  background: #fff;
  border-radius: 16px 16px 0 0;
  box-sizing: border-box;
}
.plan-share-title {
  display: block;
  font-size: 17px;
  font-weight: 600;
  color: #222;
  text-align: center;
}
.plan-share-file {
  display: block;
  margin-top: 10px;
  font-size: 13px;
  color: #999;
  text-align: center;
  line-height: 1.4;
}
.plan-share-meta {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #bbb;
  text-align: center;
}
.plan-share-channels {
  display: flex;
  justify-content: space-around;
  margin-top: 22px;
  padding: 0 8px;
}
.plan-share-channel {
  margin: 0;
  padding: 0;
  background: transparent;
  border: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #555;
  line-height: 1.3;
}
.plan-share-channel::after {
  border: none;
}
.plan-share-icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #f0edf8;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  color: #be2d22;
}
.plan-share-icon--wechat {
  background: #eef8f0;
}
.plan-share-img {
  width: 32px;
  height: 32px;
}
.plan-share-extra {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 20px;
  padding: 12px 14px;
  background: #faf8f6;
  border-radius: 10px;
  font-size: 13px;
  color: #444;
}
.plan-share-extra-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}
.plan-share-cancel {
  margin: 16px 0 0;
  background: #f3f3f3;
  color: #333;
  font-size: 16px;
  line-height: 2.6;
  border-radius: 10px;
}
.plan-share-cancel::after {
  border: none;
}
.sweep-panel {
  padding-bottom: 88px;
}
.sweep-blocks-wrap {
  padding: 0 2px;
}
.sweep-records-link,
.sweep-records-back {
  font-size: 13px;
  color: #b33a2e;
  text-align: right;
  margin-bottom: 10px;
}
.sweep-records-back {
  text-align: left;
}
.sweep-block-card {
  background: #fff;
  border-radius: 12px;
  padding: 4px 0;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.sweep-block-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid #f0ebe6;
}
.sweep-block-row.last {
  border-bottom: none;
}
.sweep-block-title {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: #222;
  line-height: 1.4;
}
.sweep-block-meta {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #888;
  line-height: 1.4;
}
.sweep-block-remark {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #999;
  line-height: 1.4;
}
.sweep-block-chevron {
  font-size: 18px;
  color: #c8c8c8;
  margin-left: 8px;
  flex-shrink: 0;
}
.sweep-footer-single .sweep-footer-btn.full {
  flex: 1;
  width: 100%;
}
.sweep-empty {
  text-align: center;
  color: #aaa;
  font-size: 14px;
  padding: 40px 16px;
}
.sweep-search {
  margin-bottom: 12px;
}
.sweep-search-input {
  width: 100%;
  height: 40px;
  padding: 0 12px;
  font-size: 14px;
  color: #333;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #ebe6e1;
  box-sizing: border-box;
}
.sweep-tr-tap:active {
  background: #faf8f6;
}
.sweep-card {
  background: #fff;
  border-radius: 12px;
  padding: 14px 14px 6px;
  margin-bottom: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.sweep-card-foot {
  display: flex;
  justify-content: flex-end;
  padding: 8px 0 6px;
}
.sweep-edit-btn {
  font-size: 14px;
  font-weight: 600;
  color: #be2d22;
}
.sweep-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid #f7f4f1;
  font-size: 13px;
  line-height: 1.45;
}
.sweep-row:last-child {
  border-bottom: none;
}
.sweep-label {
  color: #999;
  flex-shrink: 0;
}
.sweep-value {
  color: #333;
  text-align: right;
  flex: 1;
  min-width: 0;
  word-break: break-all;
}
.sweep-table-scroll {
  width: 100%;
}
.sweep-table {
  min-width: 620px;
  border: 1px solid #e0dbd6;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}
.sweep-tr {
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid #ece7e2;
}
.sweep-tr:last-child {
  border-bottom: none;
}
.sweep-tr-head {
  background: #faf8f6;
}
.sweep-th,
.sweep-td {
  font-size: 12px;
  color: #333;
  padding: 8px 6px;
  border-right: 1px solid #ece7e2;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  line-height: 1.35;
  word-break: break-all;
}
.sweep-th:last-child,
.sweep-td:last-child {
  border-right: none;
}
.sweep-th {
  font-weight: 600;
  color: #555;
}
.col-layout {
  width: 72px;
  flex-shrink: 0;
}
.col-door {
  width: 56px;
  flex-shrink: 0;
}
.col-name {
  width: 64px;
  flex-shrink: 0;
}
.col-area {
  width: 52px;
  flex-shrink: 0;
}
.col-decor {
  width: 56px;
  flex-shrink: 0;
}
.sweep-th-group {
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
}
.sweep-th-group-title {
  text-align: center;
  font-size: 12px;
  font-weight: 600;
  color: #555;
  padding: 6px 4px 4px;
  border-bottom: 1px solid #ece7e2;
}
.sweep-th-sub-row {
  display: flex;
}
.sweep-footer {
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: calc(12px + env(safe-area-inset-bottom));
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  z-index: 18;
}
.sweep-footer-btn {
  flex: 1;
  height: 44px;
  line-height: 44px;
  text-align: center;
  font-size: 15px;
  font-weight: 600;
  border-radius: 8px;
  box-sizing: border-box;
}
.sweep-footer-btn.outline {
  color: #be2d22;
  background: #fff;
  border: 1px solid #be2d22;
}
.sweep-footer-btn.primary {
  color: #fff;
  background: #be2d22;
  box-shadow: 0 4px 12px rgba(190, 45, 34, 0.28);
}
.aerial-panel {
  padding: 12px 0 24px;
}
.aerial-empty {
  text-align: center;
  color: #999;
  font-size: 14px;
  padding: 48px 16px;
}
.aerial-row {
  display: flex;
  gap: 12px;
  padding: 14px 0;
  border-bottom: 1px solid #f0ebe6;
}
.aerial-thumb-wrap {
  position: relative;
  width: 112px;
  height: 84px;
  border-radius: 8px;
  overflow: hidden;
  flex-shrink: 0;
  background: #eee;
}
.aerial-thumb {
  width: 100%;
  height: 100%;
}
.aerial-thumb-play {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 22px;
  background: rgba(0, 0, 0, 0.25);
}
.aerial-thumb-duration {
  position: absolute;
  right: 4px;
  bottom: 4px;
  padding: 1px 4px;
  font-size: 10px;
  color: #fff;
  background: rgba(0, 0, 0, 0.55);
  border-radius: 3px;
}
.aerial-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.aerial-title {
  font-size: 16px;
  font-weight: 600;
  color: #222;
}
.aerial-meta {
  font-size: 12px;
  color: #888;
}
.aerial-actions {
  margin-top: 6px;
  display: flex;
  gap: 10px;
}
.aerial-btn {
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid #ddd;
}
.aerial-btn.primary {
  border-color: #be2d22;
}
.aerial-btn-text {
  font-size: 13px;
  color: #be2d22;
}
.aerial-btn-text.muted {
  color: #666;
}
.aerial-player-mask {
  position: fixed;
  inset: 0;
  z-index: 99;
  background: rgba(0, 0, 0, 0.85);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}
.aerial-player {
  width: 100%;
  max-height: 70vh;
}
.aerial-player-close {
  margin-top: 16px;
  color: #fff;
  font-size: 15px;
  padding: 8px 20px;
}
</style>