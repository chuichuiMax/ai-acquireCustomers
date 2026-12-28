<template>
  <view
    v-if="internalAccessGranted"
    class="page"
    :class="{ 'page-type-selection': !typeStepDone && isDecorTab }"
  >
    <view class="entries">
      <view
        v-for="item in entries"
        :key="item.value"
        class="entry"
        :class="{ active: activeEntry === item.value }"
        @click="switchEntry(item.value)"
      >
        <text>{{ item.label }}</text>
      </view>
    </view>

    <view v-if="isVideoTab" class="video-mode-wrap">
      <view class="video-mode-bar">
        <view
          class="video-mode"
          :class="{ active: videoMode === 'production' }"
          @click="switchVideoMode('production')"
        >
          <text class="video-mode-text">自由创作</text>
        </view>
        <view
          class="video-mode"
          :class="{ active: videoMode === 'talking' }"
          @click="switchVideoMode('talking')"
        >
          <text class="video-mode-text">口播视频</text>
        </view>
      </view>
      <video-production-form
        v-if="videoMode === 'production'"
        ref="videoForm"
        :reuse-draft="videoReuseDraft"
        :initial-cases="sharedCaseImages"
        @reuse-applied="videoReuseDraft = null"
      />
      <talking-video-form v-else ref="videoForm" :initial-cases="sharedCaseImages" />
    </view>

    <view v-else-if="!typeStepDone" class="block type-step">
      <text class="type-label"><text class="req">*</text>内容类型</text>
      <view v-if="schemaLoading && !schemaLoaded" class="type-loading">
        <text>内容类型加载中…</text>
      </view>
      <view
        v-else
        class="type-grid"
        :class="{
          'type-grid-single': contentTypes.length === 1,
          'type-grid-home': isDecorTab
        }"
      >
        <view
          v-for="item in contentTypes"
          :key="item.id"
          class="type-card"
          :class="{ active: contentTypeCode === item.type_code }"
          @click="selectContentType(item.type_code)"
        >
          <view class="type-icon-wrap">
            <image v-if="typeCardIcon(item)" class="type-icon-image" :src="typeCardIcon(item)" mode="aspectFit" />
            <text v-else class="type-icon-text">⌂</text>
          </view>
          <text class="type-name">{{ item.name }}</text>
          <text class="type-desc">{{ contentTypeDesc(item.name) }}</text>
        </view>
      </view>
    </view>

    <template v-else-if="isDecorTab">
      <view class="selected-type-bar" @click="backToTypeStep">
        <text class="selected-type-text">内容类型：{{ selectedContentTypeName }}</text>
        <text class="selected-type-change">更换</text>
      </view>

      <view class="block vars-block">
        <text class="block-title">业务变量</text>
        <view v-if="serviceEntry === '装修家居'" class="field-group">
          <view class="field">
            <text class="label"><text class="req">*</text><text class="label-text">外框面积</text></text>
            <view class="field-control">
              <input
                :value="formValues['外框面积']"
                placeholder="请输入外框面积，如 120"
                placeholder-class="input-placeholder"
                placeholder-style="color:#b8b0aa;font-size:13px;font-weight:400;"
                @input="onFrameAreaInput"
                @blur="onFrameAreaBlur"
              />
            </view>
          </view>
          <view v-if="quoteSummary.length" class="quote-summary">
            <text v-for="item in quoteSummary" :key="item.name" class="quote-chip">{{ item.name }}:{{ item.value || '—' }}</text>
          </view>
        </view>
        <view v-for="item in formVariables" :key="item.id || item.key || item.name" class="field">
          <text class="label"><text class="req" :class="{ hidden: !isRequired(item) }">*</text><text class="label-text">{{ fieldLabel(item) }}</text></text>
          <view class="field-control">
            <picker
              v-if="isSelectField(item)"
              :range="fieldOptions(item)"
              @click="onSelectFieldTap(item)"
              @change="onSelectField(item, $event)"
            >
              <view class="picker">
                <text class="picker-text" :class="{ placeholder: !formValues[fieldName(item)] }">{{ formValues[fieldName(item)] || item.placeholder || `请选择${fieldLabel(item)}` }}</text>
                <text class="picker-arrow">▾</text>
              </view>
            </picker>
            <input
              v-else
              v-model="formValues[fieldName(item)]"
              :placeholder="item.placeholder || `请输入${fieldLabel(item)}`"
              placeholder-class="input-placeholder"
              placeholder-style="color:#b8b0aa;font-size:13px;font-weight:400;"
            />
          </view>
        </view>
        <view v-if="serviceEntry === '装修家居'" class="field">
          <text class="label"><text class="req">*</text><text class="label-text">设计风格</text></text>
          <view class="field-control">
            <picker :range="schema.design_styles" @change="onStyle">
              <view class="picker">
                <text class="picker-text" :class="{ placeholder: !formValues['设计风格'] }">{{ formValues['设计风格'] || '请选择设计风格' }}</text>
                <text class="picker-arrow">▾</text>
              </view>
            </picker>
          </view>
        </view>
        <view v-if="hasRegionField" class="field">
          <text class="label"><text class="req" :class="{ hidden: !regionRequired }">*</text><text class="label-text">所在区域</text></text>
          <view class="field-control">
            <view class="picker" @click="openRegion">
              <text class="picker-text" :class="{ placeholder: !formValues['所在区域'] }">{{ formValues['所在区域'] || '请选择所在区域' }}</text>
              <text class="picker-arrow">▾</text>
            </view>
          </view>
        </view>
      </view>

      <view v-if="serviceEntry === '装修家居'" class="block">
        <text class="block-title">选择图库图片 *</text>
        <view class="gallery-grid">
          <view
            v-for="item in rootGalleries"
            :key="item.id"
            class="gallery-card gallery-card-scoped"
            :class="{ active: selectedGalleryRootId === item.id }"
            @click="openGallery(item.id)"
          >
            <text class="gallery-name">{{ item.name }}</text>
            <text class="gallery-count">{{ item.count }}张图片素材</text>
            <text v-if="selectedGalleryRootId === item.id" class="gallery-badge">已选择</text>
            <text class="gallery-scope-badge" :class="{ 'is-enterprise': item.visibility === 'enterprise' }">
              {{ item.visibility === 'enterprise' ? '企业' : '个人' }}
            </text>
          </view>
        </view>
        <view class="cover-actions">
          <view class="cover-action" @click="chooseCover">上传图片</view>
        </view>
        <view class="cover-mode-head">
          <text class="block-title">封面方式</text>
          <view class="cover-mode-tabs">
            <text
              class="cover-mode-tab"
              :class="{ active: coverMode === 'builtin' }"
              @click="setCoverMode('builtin')"
            >内置封面</text>
            <text
              class="cover-mode-tab"
              :class="{ active: coverMode === 'ai' }"
              @click="setCoverMode('ai')"
            >AI 封面</text>
          </view>
        </view>
        <view class="cover-template-block">
          <text class="block-title cover-template-title">选择封面模板 *</text>
          <text v-if="aiCoverPromptCatalogLoading" class="tpl-empty">模板加载中…</text>
          <scroll-view v-else class="templates" scroll-x enable-flex>
            <view
              v-for="item in aiCoverPromptCatalog"
              :key="item.variant"
              class="tpl"
              :class="{
                active: selectedCoverPromptVariant === item.variant,
                disabled: item.selectable === false
              }"
              @click="selectAiCoverPrompt(item)"
            >
              <view class="tpl-preview">
                <image
                  v-if="aiCoverPromptPreviewUrl(item)"
                  class="tpl-image"
                  :src="aiCoverPromptPreviewUrl(item)"
                  mode="aspectFill"
                  lazy-load
                />
              </view>
              <text class="tpl-title">{{ item.title || item.label || '封面模板' }}</text>
              <text v-if="item.description" class="tpl-meta">{{ item.description }}</text>
            </view>
          </scroll-view>
          <text v-if="!aiCoverPromptCatalogLoading && !aiCoverPromptCatalog.length" class="tpl-empty">
            {{ coverPromptCatalogEmptyText }}
          </text>
        </view>
        <view v-if="coverPhotoSrc" class="xhs-preview">
          <text class="block-title">小红书封面预览</text>
          <view class="xhs-pair xhs-pair-single">
            <view class="xhs-card">
              <view class="xhs-preview-frame">
                <image
                  class="xhs-preview-image"
                  :src="previewPhotoSrc"
                  mode="aspectFill"
                  @error="handleCoverPreviewImageError"
                />
              </view>
              <text class="xhs-card-label">封面原图</text>
            </view>
          </view>
          <text v-if="previewError" class="xhs-preview-error">{{ previewError }}</text>
          <view v-if="imageItemId || coverAssetId" class="xhs-preview-toolbar">
            <text class="selected-cover-link" @click="coverGalleryId ? openGallery(coverGalleryId) : chooseCover">更换</text>
            <text class="selected-cover-link" @click="clearCover">清除</text>
          </view>
        </view>
      </view>

      <button class="submit" :loading="submitting" @click="compile">
        生成内容
      </button>
    </template>

    <tab-bar current="generate" />

    <view v-if="regionOpen" class="region-page">
      <view class="region-crumbs">
        <view class="region-nav">
          <text class="crumb" @click="backToCities">湖南省</text>
          <text
            v-if="regionLevel === 'district' && regionCity"
            class="crumb"
            @click="pickCityOnly"
          >{{ regionCity }}</text>
          <text class="crumb current">请选择</text>
        </view>
        <text class="region-close" @click="closeRegion">关闭</text>
      </view>
      <scroll-view class="region-list" scroll-y>
        <view v-if="regionLevel === 'district'" class="region-row" @click="pickCityOnly">
          <text class="region-letter"></text>
          <text class="region-name">{{ regionCity }}</text>
        </view>
        <view v-for="group in regionGroups" :key="group.letter" class="region-group">
          <view
            v-for="(name, idx) in group.items"
            :key="name"
            class="region-row"
            @click="pickRegion(name)"
          >
            <text class="region-letter">{{ idx === 0 ? group.letter : '' }}</text>
            <text class="region-name">{{ name }}</text>
          </view>
        </view>
      </scroll-view>
    </view>

    <view v-if="galleryOpen" class="gallery-page">
      <view class="region-crumbs">
        <view class="region-nav">
          <text class="crumb" @click="backGallery">图库</text>
          <text v-if="activeGallery" class="crumb current">{{ activeGallery.name }}</text>
        </view>
        <text class="region-close" @click="closeGallery">关闭</text>
      </view>
      <case-gallery-picker-workspace
        v-if="caseGalleryFolderPickActive"
        :building-query="galleryBuildingQuery"
        :style-filter="galleryStyleFilter"
        :folders="visibleGalleryChildren"
        :active-id="coverGalleryId"
        @update:buildingQuery="galleryBuildingQuery = $event"
        @update:styleFilter="onGalleryStyleFilter"
        @select="openGallery($event.id)"
      />
      <scroll-view
        v-else
        class="gallery-body"
        scroll-y
        :lower-threshold="80"
        @scrolltolower="loadMoreGalleryItems"
      >
        <view class="gallery-body-inner">
          <view v-if="galleryParent" class="gallery-back" @click="openGallery(galleryParent.id)">
            返回 {{ galleryParent.name }}
          </view>
          <view v-if="visibleGalleryChildren.length" class="gallery-grid inner">
            <view
              v-for="item in visibleGalleryChildren"
              :key="item.id"
              class="gallery-card"
              :class="{ active: coverGalleryId === item.id }"
              @click="openGallery(item.id)"
            >
              <text class="gallery-name">{{ item.name }}</text>
              <text class="gallery-count">{{ item.count }}张图片素材</text>
            </view>
          </view>
          <view class="photo-grid">
            <view
              v-for="item in visibleGalleryItems"
              :key="item.id"
              class="photo-item"
              :class="{ active: imageItemId === item.id && !isGalleryImageUsed(item), used: isGalleryImageUsed(item) }"
              @click="selectGalleryItem(item)"
            >
              <image :src="galleryThumbUrl(item)" mode="aspectFill" lazy-load />
              <text v-if="isGalleryImageUsed(item)" class="used-badge">已使用</text>
            </view>
          </view>
          <text v-if="galleryLoading && !galleryItems.length" class="empty">正在加载图片…</text>
          <text v-else-if="galleryLoadingMore" class="empty">正在加载更多…</text>
          <text v-else-if="!galleryLoading && !visibleGalleryItems.length && !visibleGalleryChildren.length" class="empty">
            该图库暂无图片，可返回后点上传图片
          </text>
        </view>
      </scroll-view>
    </view>
  </view>
</template>

<script>
import TabBar from '../../components/tab-bar.vue'
import VideoProductionForm from '../../components/video-production-form.vue'
import TalkingVideoForm from '../../components/talking-video-form.vue'
import CaseGalleryPickerWorkspace from '../../components/case-gallery-picker-workspace.vue'
import {
  filterCaseGalleryChildren,
  filterCaseGalleryItems,
  findCaseGalleryRoot,
  isCaseGalleryChild,
  isEnterpriseCaseGallery
} from '../../utils/case-gallery.mjs'
import { galleryStyle } from '../../utils/materials-logic.mjs'
import { mpContentApi, mpMeApi } from '../../apis/mp'
import { downloadMediaToTempFile, errorMessage, galleryThumbUrl, mediaUrl, thumbUrl } from '../../utils/request'
import { internalPageMixin } from '../../utils/internal-access'
import { consumeVideoReuseDraft } from '../../utils/mp-video-form.mjs'
import { contentTypeIcon } from '../../utils/generate-content-type-icons'
import { isGalleryItemUsed } from '../../utils/gallery-items.mjs'
import { saveActiveGeneration } from '../../utils/active-generation.mjs'
import { formatContentRequestJson } from '../../utils/content-request-payload.mjs'
import { buildDirectProductionSelection, mapNrlxToCtCode } from '../../utils/mp-direct-production.mjs'
import {
  AI_COVER_SMART_RANDOM_VARIANT,
  filterCoverPromptsForMode,
  findAiCoverPromptOption,
  isAiCoverSmartRandomVariant
} from '../../utils/ai-cover-prompt-catalog.mjs'
import { builtinCoverEmptyText } from '../../utils/builtin-cover-templates.mjs'
import { preserveOverlayAlpha } from '../../utils/cover-overlay.mjs'

const REGION_INITIAL = {
  '芙': 'F', '天': 'T', '岳': 'Y', '开': 'K', '雨': 'Y', '望': 'W', '长': 'C', '浏': 'L', '宁': 'N',
  '荷': 'H', '芦': 'L', '石': 'S', '渌': 'L', '醴': 'L', '攸': 'Y', '茶': 'C', '炎': 'Y', '云': 'Y',
  '湘': 'X', '韶': 'S', '珠': 'Z', '雁': 'Y', '蒸': 'Z', '南': 'N', '衡': 'H', '祁': 'Q', '耒': 'L',
  '常': 'C', '双': 'S', '大': 'D', '北': 'B', '邵': 'S', '新': 'X', '隆': 'L', '洞': 'D', '绥': 'S',
  '城': 'C', '武': 'W', '君': 'J', '华': 'H', '平': 'P', '汨': 'M', '临': 'L', '鼎': 'D', '安': 'A',
  '汉': 'H', '澧': 'L', '桃': 'T', '津': 'J', '永': 'Y', '慈': 'C', '桑': 'S', '资': 'Z', '赫': 'H',
  '沅': 'Y', '苏': 'S', '桂': 'G', '宜': 'Y', '嘉': 'J', '汝': 'R', '零': 'L', '冷': 'L', '东': 'D',
  '道': 'D', '江': 'J', '蓝': 'L', '鹤': 'H', '中': 'Z', '辰': 'C', '溆': 'X', '会': 'H', '麻': 'M',
  '芷': 'Z', '靖': 'J', '通': 'T', '洪': 'H', '娄': 'L', '涟': 'L', '吉': 'J', '泸': 'L', '凤': 'F',
  '花': 'H', '保': 'B', '古': 'G', '龙': 'L', '株': 'Z', '张': 'Z', '益': 'Y', '郴': 'C', '怀': 'H'
}

function regionLetter(name) {
  return REGION_INITIAL[String(name || '').charAt(0)] || '#'
}

function groupRegionNames(names) {
  const groups = {}
  for (const name of names) {
    const letter = regionLetter(name)
    if (!groups[letter]) groups[letter] = []
    groups[letter].push(name)
  }
  return Object.keys(groups)
    .sort()
    .map((letter) => ({ letter, items: groups[letter] }))
}

const FRAME_AREA_BOUNDS = [
  { value: '50-70㎡', min: 50, max: 70 },
  { value: '90-110㎡', min: 90, max: 110 },
  { value: '110-130㎡', min: 110, max: 130 },
  { value: '130-150㎡', min: 130, max: 150 },
  { value: '150-200㎡', min: 150, max: 200 },
  { value: '200-300㎡', min: 200, max: 300 },
  { value: '300㎡以上', min: 300, max: null }
]

function matchFrameAreaValue(text) {
  const raw = String(text || '').trim()
  const exact = FRAME_AREA_BOUNDS.find((item) => item.value === raw)
  if (exact) return exact.value
  const matched = raw.match(/^(\d+(?:\.\d+)?)\s*(㎡|m²|m2|平米|平)?$/i)
  if (!matched) return ''
  const number = Number(matched[1])
  if (!isFinite(number)) return ''
  const hits = FRAME_AREA_BOUNDS.filter((item) => {
    if (number < item.min) return false
    if (item.max !== null && number > item.max) return false
    return true
  })
  if (!hits.length) return ''
  hits.sort((a, b) => b.min - a.min)
  return hits[0].value
}

function matchRegionCity(value, tree) {
  const current = String(value || '').trim()
  if (!current) return ''
  const exact = tree.find((item) => item.city === current)
  if (exact) return exact.city
  const prefixed = tree
    .filter((item) => current.startsWith(item.city) && current.length > item.city.length)
    .sort((a, b) => b.city.length - a.city.length)
  return prefixed.length ? prefixed[0].city : ''
}

const MAX_PHOTOS = 3
const MAX_UPLOAD_BYTES = 20 * 1024 * 1024
const ALLOWED_UPLOAD_EXTS = ['png', 'jpg', 'jpeg', 'webp']

const REVIEW_NOTES_TYPE_CODE = 'review_notes'
const REVIEW_NOTES_TYPE = {
  id: 'review-notes',
  type_code: REVIEW_NOTES_TYPE_CODE,
  name: '好评笔记',
  variables: []
}

function createInitialSchema() {
  return {
    content_types: [],
    variables: [],
    frame_areas: [],
    design_styles: [],
    project_stages: [],
    target_audiences: [],
    resident_populations: [],
    process_types: [],
    process_names_by_type: {},
    process_catalog: [],
    regions: [],
    region_tree: [],
    cover_templates: [],
    hycanvas_templates: [],
    ai_cover_prompts_by_type_code: {},
    builtin_cover_prompts_by_type_code: {}
  }
}

const CONTENT_TYPE_DESC = {
  '工艺施工展示': '水电泥木油各阶段，AI自动生成专业话术',
  '装修报价清单': '把复杂的报价变成客户能看懂的小红书图文，信任度直接拉满',
  '装修案例分享': '上传几张完工照，AI帮你写故事感文案，从“这是我家”到“想抄”',
  '装修知识科普': '那些你重复讲了100遍的避坑知识，AI帮你整理成收藏级干货笔记',
  '人设自荐': '项目经理/设计师个人IP打造，AI帮你写出有温度的人设文案',
  '装修避坑分享': '把高频踩坑点整理成避雷笔记，帮客户少交学费',
  '装修省钱攻略': '预算怎么花更值，AI帮你写出可落地的省钱建议',
  '开工': '新房开工现场记录，结合楼盘和户型信息生成笔记',
  '好评笔记': '品牌宣传 / 流量曝光\n默认目标：塑造品牌口碑'
}

export default {
  components: { CaseGalleryPickerWorkspace, TabBar, VideoProductionForm, TalkingVideoForm },
  mixins: [internalPageMixin],
  data() {
    return {
      activeEntry: '装修家居',
      videoMode: 'production',
      videoReuseDraft: null,
      sharedCaseImages: [],
      serviceEntry: '装修家居',
      typeStepDone: false,
      entries: [
        { value: '装修家居', label: '装修家居' },
        { value: '视频生产', label: '视频生产' }
      ],
      schema: createInitialSchema(),
      regionOpen: false,
      regionLevel: 'city',
      regionCity: '',
      contentTypeCode: '',
      formValues: {},
      frameAreaBand: '',
      coverLocal: '',
      coverRemoteUrl: '',
      coverAssetId: '',
      coverTemplateId: '',
      coverMode: 'ai',
      imageItemId: '',
      coverName: '',
      coverCategory: '',
      coverGalleryId: '',
      galleries: [],
      galleryOpen: false,
      galleryId: '',
      galleryStyleFilter: '全部',
      galleryBuildingQuery: '',
      galleryItems: [],
      galleryLoading: false,
      galleryLoadingMore: false,
      galleryPage: 0,
      galleryHasMore: false,
      galleryLoadSeq: 0,
      photos: [],
      maxPhotos: MAX_PHOTOS,
      uploadCategoryId: 'uncategorized',
      submitting: false,
      schemaLoaded: false,
      schemaLoading: false,
      resumeAfterPicker: false,
      previewPhotoLocal: '',
      previewError: '',
      homeTypeCardSize: null,
      directProduction: null,
      directProductionLoading: false,
      pendingDraftReset: false,
      aiCoverPromptVariant: AI_COVER_SMART_RANDOM_VARIANT,
      aiCoverPromptCatalog: [],
      aiCoverPromptCatalogLoading: false,
      _aiCoverCatalogRequestId: 0
    }
  },
  computed: {
    coverPromptCatalogEmptyText() {
      if (this.coverMode !== 'builtin') {
        return '暂无 AI 封面模板，请稍后再试'
      }
      const selected = (this.schema.content_types || []).find(
        (item) => item.type_code === this.contentTypeCode
      )
      return builtinCoverEmptyText(this.aiCoverPromptCatalog, (selected && selected.name) || '')
    },
    isDecorTab() {
      return this.activeEntry === '装修家居'
    },
    isVideoTab() {
      return this.activeEntry === '视频生产'
    },
    isHomeDecor() {
      return String(this.serviceEntry || '').includes('装修')
    },
    isReviewNotes() {
      return String(this.serviceEntry || '').includes('好评')
    },
    contentTypes() {
      if (!this.isDecorTab) return []
      const types = Array.isArray(this.schema.content_types) ? [...this.schema.content_types] : []
      if (!types.some((item) => item && item.type_code === REVIEW_NOTES_TYPE_CODE)) {
        types.push(REVIEW_NOTES_TYPE)
      }
      return types
    },
    variables() {
      let list = []
      if (this.serviceEntry === '装修家居') {
        const selected = (this.schema.content_types || []).find(
          (item) => item.type_code === this.contentTypeCode
        )
        list = (selected && selected.variables) || []
      } else {
        list = this.schema.variables || []
      }
      return this.prioritizeFormFields(list)
    },
    quoteVariables() {
      return this.variables.filter((item) => this.isQuoteField(this.fieldName(item)))
    },
    quoteSummary() {
      return this.quoteVariables.map((item) => ({
        name: this.fieldLabel(item),
        value: String(this.formValues[this.fieldName(item)] || '').trim()
      }))
    },
    formVariables() {
      return this.variables.filter((item) => {
        const name = this.fieldName(item)
        const label = this.fieldLabel(item)
        if (this.isQuoteField(name)) return false
        if (name === '所在区域') return false
        if (this.isHomeDecor && ['外框面积', '设计风格'].includes(name)) return false
        if (this.isUploadCategoryField(item)) return false
        if (this.isReviewNotes && /照片|图片|封面|上传/.test(`${name}${label}`)) return false
        return true
      })
    },
    hasRegionField() {
      return this.variables.some((item) => this.fieldName(item) === '所在区域')
    },
    regionRequired() {
      const item = this.variables.find((entry) => this.fieldName(entry) === '所在区域')
      return item ? this.isRequired(item) : false
    },
    regionGroups() {
      const tree = this.schema.region_tree || []
      if (this.regionLevel === 'district') {
        const city = tree.find((item) => item.city === this.regionCity)
        return groupRegionNames((city && city.districts) || [])
      }
      return groupRegionNames(tree.map((item) => item.city))
    },
    rootGalleries() {
      return (this.galleries || []).filter((item) => !item.parent_id)
    },
    activeGallery() {
      return (this.galleries || []).find((item) => item.id === this.galleryId) || null
    },
    galleryParent() {
      const current = this.activeGallery
      if (!current || !current.parent_id) return null
      return (this.galleries || []).find((item) => item.id === current.parent_id) || null
    },
    galleryChildren() {
      return (this.galleries || []).filter((item) => item.parent_id === this.galleryId)
    },
    activeCaseGalleryRoot() {
      return findCaseGalleryRoot(this.activeGallery, this.galleries)
    },
    caseGalleryBrowseActive() {
      return Boolean(this.galleryOpen && this.activeCaseGalleryRoot)
    },
    caseGalleryFolderPickActive() {
      const active = this.activeGallery
      return Boolean(this.caseGalleryBrowseActive && active && isEnterpriseCaseGallery(active))
    },
    visibleGalleryChildren() {
      const children = this.galleryChildren
      const active = this.activeGallery
      if (active && isEnterpriseCaseGallery(active)) {
        return filterCaseGalleryChildren(
          children,
          this.galleryStyleFilter,
          this.galleryBuildingQuery
        )
      }
      if (!this.caseGalleryBrowseActive || this.galleryStyleFilter === '全部') return children
      return filterCaseGalleryChildren(children, this.galleryStyleFilter, '')
    },
    visibleGalleryItems() {
      if (!this.caseGalleryBrowseActive || this.galleryStyleFilter === '全部') return this.galleryItems
      return filterCaseGalleryItems(this.galleryItems, this.galleryStyleFilter)
    },
    selectedGalleryRootId() {
      let current = (this.galleries || []).find((item) => item.id === this.coverGalleryId)
      while (current && current.parent_id) {
        current = (this.galleries || []).find((item) => item.id === current.parent_id)
      }
      return current ? current.id : ''
    },
    uploadCategoryOptions() {
      const roots = this.rootGalleries || []
      if (roots.length) return roots
      return [{ id: 'uncategorized', name: '未分类' }]
    },
    uploadCategoryLabels() {
      return this.uploadCategoryOptions.map((item) =>
        item.description ? `${item.name} — ${item.description}` : item.name
      )
    },
    uploadCategoryLabel() {
      const selected = this.uploadCategoryOptions.find((item) => item.id === this.uploadCategoryId)
      if (!selected) return ''
      return selected.description ? `${selected.name} — ${selected.description}` : selected.name
    },
    selectedContentTypeName() {
      const selected = this.contentTypes.find((item) => item.type_code === this.contentTypeCode)
      return (selected && selected.name) || (this.contentTypeCode ? '' : '未选择')
    },
    selectedCoverPromptVariant() {
      return this.coverMode === 'builtin' ? this.coverTemplateId : this.aiCoverPromptVariant
    },
    aiCoverPromptCatalogQuery() {
      const selected = this.contentTypes.find((item) => item.type_code === this.contentTypeCode)
      return {
        content_type_code: mapNrlxToCtCode(this.contentTypeCode, selected && selected.name),
        content_type_name: (selected && selected.name) || '',
        cover_mode: this.coverMode === 'builtin' ? 'builtin' : 'ai'
      }
    },
    selectedAiCoverPromptOption() {
      return findAiCoverPromptOption(this.selectedCoverPromptVariant, this.aiCoverPromptCatalog)
    },
    coverPhotoSrc() {
      return this.coverLocal || this.coverRemoteUrl || ''
    },
    previewPhotoSrc() {
      return this.previewPhotoLocal || this.coverPhotoSrc
    }
  },
  async onLoad() {
    if (!(await this.ensureInternalAccess())) return
    this.loadSchema()
  },
  onHide() {
    this.cancelGalleryLoad()
  },
  onUnload() {
    this.cancelGalleryLoad()
  },
  async onShow() {
    if (!(await this.ensureInternalAccess())) return
    const reuseDraft = consumeVideoReuseDraft()
    if (reuseDraft) {
      this.videoReuseDraft = reuseDraft
      this.activeEntry = '视频生产'
      this.videoMode = 'production'
    }
    // 从系统相册选图返回会触发 onShow；此时不应重拉 schema，否则会把步骤打回内容类型选择。
    if (this.resumeAfterPicker) {
      this.resumeAfterPicker = false
      return
    }
    if (this.pendingDraftReset) {
      this.pendingDraftReset = false
      this.resetProductionFormState()
      return
    }
    if (!this.schemaLoaded && !this.schemaLoading) this.loadSchema()
    this.resumeGalleryLoad()
  },
  watch: {
    contentTypeCode() {
      if (this.serviceEntry !== '装修家居') return
      const next = { ...this.formValues }
      for (const item of this.variables) {
        const name = this.fieldName(item)
        if (name && next[name] === undefined) next[name] = ''
      }
      this.formValues = next
      // AI 封面目录由 selectContentType / setCoverMode 显式加载，避免切换类型时重复请求。
    },
    coverPhotoSrc() {
      this.previewPhotoLocal = ''
      this.previewError = ''
    },
    coverMode() {
      this.previewError = ''
      this.previewPhotoLocal = ''
    }
  },
  methods: {
    mediaUrl,
    thumbUrl,
    galleryThumbUrl,
    switchVideoMode(next) {
      if (next === this.videoMode) return
      const form = this.$refs.videoForm
      if (form && typeof form.getCaseImages === 'function') {
        this.sharedCaseImages = form.getCaseImages()
      }
      this.videoMode = next
    },
    async setCoverMode(mode) {
      if (mode !== 'builtin' && mode !== 'ai') return
      if (this.coverMode === mode) return
      this.coverMode = mode
      this.coverTemplateId = ''
      this.aiCoverPromptVariant = mode === 'ai' ? AI_COVER_SMART_RANDOM_VARIANT : ''
      this.aiCoverPromptCatalog = []
      await this.loadAiCoverPromptCatalog()
    },
    selectAiCoverPrompt(item) {
      if (!item || item.selectable === false) {
        uni.showToast({ title: '当前内容类型不可选该模板', icon: 'none' })
        return
      }
      if (this.coverMode === 'builtin') {
        this.coverTemplateId = item.variant
        return
      }
      this.aiCoverPromptVariant = item.variant
    },
    aiCoverPromptPreviewUrl(item) {
      if (!item || !item.preview_url) return ''
      const query = this.aiCoverPromptCatalogQuery
      const params = []
      if (query.content_type_code) {
        params.push(`content_type_code=${encodeURIComponent(query.content_type_code)}`)
      }
      if (query.content_type_name) {
        params.push(`content_type_name=${encodeURIComponent(query.content_type_name)}`)
      }
      const path = String(item.preview_url)
      const joined = params.length ? `${path}${path.includes('?') ? '&' : '?'}${params.join('&')}` : path
      return preserveOverlayAlpha(mediaUrl(joined))
    },
    preloadedAiCoverPromptsFor(typeCode) {
      const code = String(typeCode || '').trim()
      if (!code) return []
      const mode = this.coverMode === 'builtin' ? 'builtin' : 'ai'
      const map =
        mode === 'builtin'
          ? (this.schema && this.schema.builtin_cover_prompts_by_type_code) || {}
          : (this.schema && this.schema.ai_cover_prompts_by_type_code) || {}
      const direct = map[code]
      const selected = this.contentTypes.find((item) => item.type_code === code)
      const ctCode = mapNrlxToCtCode(code, selected && selected.name)
      const mapped = Array.isArray(direct) && direct.length ? direct : ctCode ? map[ctCode] : null
      return filterCoverPromptsForMode(Array.isArray(mapped) ? mapped : [], mode)
    },
    applyAiCoverPromptCatalog(prompts) {
      const mode = this.coverMode === 'builtin' ? 'builtin' : 'ai'
      const list = filterCoverPromptsForMode(prompts, mode)
      this.aiCoverPromptCatalog = list
      if (mode === 'builtin') {
        if (this.coverTemplateId && !list.some((row) => row.variant === this.coverTemplateId)) {
          this.coverTemplateId = ''
        }
        if (!this.coverTemplateId && list.length) {
          this.coverTemplateId = list[0].variant
        }
        return
      }
      if (
        this.aiCoverPromptVariant &&
        !isAiCoverSmartRandomVariant(this.aiCoverPromptVariant) &&
        !list.some((row) => row.variant === this.aiCoverPromptVariant)
      ) {
        this.aiCoverPromptVariant = AI_COVER_SMART_RANDOM_VARIANT
      }
      if (!this.aiCoverPromptVariant && list.length) {
        this.aiCoverPromptVariant = list[0].variant
      }
    },
    async loadAiCoverPromptCatalog() {
      if (this.serviceEntry !== '装修家居' || !this.contentTypeCode) return
      const typeCode = this.contentTypeCode
      const query = this.aiCoverPromptCatalogQuery
      const mode = query.cover_mode
      const requestId = this._aiCoverCatalogRequestId + 1
      this._aiCoverCatalogRequestId = requestId
      const preloaded = this.preloadedAiCoverPromptsFor(typeCode)
      // 先用 form-schema 预加载结果占位，避免切换内容类型时短暂空白或停留在旧模板。
      if (preloaded.length) this.applyAiCoverPromptCatalog(preloaded)
      this.aiCoverPromptCatalogLoading = true
      try {
        const data = await mpContentApi.listAiCoverPrompts(query)
        if (
          requestId !== this._aiCoverCatalogRequestId ||
          this.contentTypeCode !== typeCode ||
          this.coverMode !== mode
        ) {
          return
        }
        const prompts = (data && data.prompts) || []
        this.applyAiCoverPromptCatalog(prompts)
        const schemaKey =
          mode === 'builtin' ? 'builtin_cover_prompts_by_type_code' : 'ai_cover_prompts_by_type_code'
        const byType = { ...((this.schema && this.schema[schemaKey]) || {}) }
        byType[typeCode] = prompts
        const ctCode = query.content_type_code
        if (ctCode && ctCode !== typeCode) byType[ctCode] = prompts
        this.schema = { ...this.schema, [schemaKey]: byType }
      } catch (error) {
        if (
          requestId !== this._aiCoverCatalogRequestId ||
          this.contentTypeCode !== typeCode ||
          this.coverMode !== mode
        ) {
          return
        }
        // 列表接口失败时保留预加载/已有模板，避免误显示「暂无封面模板」。
        if (!this.aiCoverPromptCatalog.length && preloaded.length) {
          this.applyAiCoverPromptCatalog(preloaded)
        }
      } finally {
        if (requestId === this._aiCoverCatalogRequestId) {
          this.aiCoverPromptCatalogLoading = false
        }
      }
    },
    handleCoverPreviewImageError() {
      if (!this.previewPhotoLocal) this.previewError = '封面原图加载失败，请检查网络后重试'
    },
    shortTypeName(name) {
      return String(name || '')
        .replace(/^装修/, '')
        .replace(/分享$/, '')
    },
    contentTypeDesc(name) {
      return CONTENT_TYPE_DESC[name] || '按所选内容类型生成专业小红书文案'
    },
    typeCardIcon(item) {
      return contentTypeIcon(item)
    },
    buildEmptyFormValues() {
      const next = {}
      for (const item of this.variables) {
        const name = this.fieldName(item)
        if (name) next[name] = ''
      }
      return next
    },
    resetProductionFormState() {
      this.formValues = this.buildEmptyFormValues()
      this.frameAreaBand = ''
      this.photos = []
      this.uploadCategoryId = 'uncategorized'
      this.coverTemplateId = ''
      this.coverMode = 'ai'
      this.clearCover()
      this.closeGallery()
      this.closeRegion()
      this.previewPhotoLocal = ''
      this.previewError = ''
      this.aiCoverPromptVariant = AI_COVER_SMART_RANDOM_VARIANT
      this.aiCoverPromptCatalog = []
    },
    async selectContentType(typeCode) {
      if (!typeCode) {
        uni.showToast({ title: '请选择内容类型', icon: 'none' })
        return
      }
      if (this._typeSelectTimer) {
        clearTimeout(this._typeSelectTimer)
        this._typeSelectTimer = null
      }
      const shouldClearDraft = Boolean(this.contentTypeCode || this.typeStepDone)
      // 先清草稿再写入新类型，避免 watcher 预加载后被 reset 清空。
      if (shouldClearDraft) {
        this.resetProductionFormState()
      }
      this.contentTypeCode = typeCode
      this.directProduction = null

      if (typeCode === REVIEW_NOTES_TYPE_CODE) {
        this.serviceEntry = '好评笔记'
        const ok = await this.loadSchema()
        if (!ok) {
          this.serviceEntry = '装修家居'
          this.contentTypeCode = ''
          return
        }
        this._typeSelectTimer = setTimeout(() => {
          if (this.schemaLoaded && this.contentTypeCode === REVIEW_NOTES_TYPE_CODE) {
            this.typeStepDone = true
          } else {
            this.contentTypeCode = ''
            this.serviceEntry = '装修家居'
            uni.showToast({ title: '内容类型加载失败，请稍后重试', icon: 'none' })
          }
          this._typeSelectTimer = null
        }, 220)
        return
      }

      this.serviceEntry = '装修家居'
      let directReady = true
      if (this.isHomeDecor) {
        directReady = await this.prepareDirectProduction(typeCode)
        if (!directReady) {
          this.contentTypeCode = ''
          return
        }
      }
      if (this.isHomeDecor) {
        this.loadAiCoverPromptCatalog()
      }
      // 先高亮卡片，再进入业务变量步骤
      this._typeSelectTimer = setTimeout(() => {
        if (
          this.schemaLoaded &&
          this.contentTypes.some((item) => item.type_code === this.contentTypeCode) &&
          (!this.isHomeDecor || this.directProduction)
        ) {
          this.typeStepDone = true
        } else {
          this.contentTypeCode = ''
          this.directProduction = null
          uni.showToast({ title: '内容类型加载失败，请稍后重试', icon: 'none' })
        }
        this._typeSelectTimer = null
      }, 220)
    },
    async prepareDirectProduction(typeCode) {
      const selected = this.contentTypes.find((item) => item.type_code === typeCode)
      if (!selected) return false
      this.directProductionLoading = true
      try {
        const ctCode = mapNrlxToCtCode(typeCode, selected.name)
        if (!ctCode) {
          uni.showToast({ title: '内容类型无法用于生产', icon: 'none' })
          return false
        }
        const data = await mpContentApi.viralAssets({ content_type_code: ctCode })
        const selection = buildDirectProductionSelection({
          typeCode,
          typeName: selected.name,
          viralItems: (data && data.items) || []
        })
        if (!selection) {
          uni.showToast({ title: '暂无可用爆款原文，请稍后再试', icon: 'none' })
          return false
        }
        this.directProduction = selection
        return true
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
        return false
      } finally {
        this.directProductionLoading = false
      }
    },
    backToTypeStep() {
      if (this._typeSelectTimer) {
        clearTimeout(this._typeSelectTimer)
        this._typeSelectTimer = null
      }
      this.resetProductionFormState()
      this.typeStepDone = false
      this.directProduction = null
      this.contentTypeCode = ''
      if (this.serviceEntry !== '装修家居') {
        this.serviceEntry = '装修家居'
        this.loadSchema()
      }
    },
    isQuoteField(name) {
      return ['基础', '木制品', '主材'].includes(name)
    },
    prioritizeFormFields(fields) {
      const priority = ['外框面积', '基础', '木制品', '主材']
      const rank = {}
      for (let index = 0; index < priority.length; index += 1) {
        rank[priority[index]] = index
      }
      const fallback = priority.length
      return (fields || [])
        .map((field, index) => ({ field, index }))
        .sort((a, b) => {
          const aName = this.fieldName(a.field)
          const bName = this.fieldName(b.field)
          const aRank = Object.prototype.hasOwnProperty.call(rank, aName) ? rank[aName] : fallback
          const bRank = Object.prototype.hasOwnProperty.call(rank, bName) ? rank[bName] : fallback
          return aRank - bRank || a.index - b.index
        })
        .map((item) => item.field)
    },
    fieldName(item) {
      return String((item && (item.key || item.name)) || '').trim()
    },
    fieldLabel(item) {
      return String((item && (item.label || item.name || item.key)) || '').trim()
    },
    isUploadCategoryField(item) {
      const text = `${this.fieldName(item)}${this.fieldLabel(item)}`
      return /上传分类|upload_category|uploadCategory/i.test(text)
    },
    isRequired(item) {
      if (!item || item.required === undefined || item.required === null) return true
      return Boolean(item.required)
    },
    isSelectField(item) {
      if (!item) return false
      if (item.type === 'select' || (Array.isArray(item.options) && item.options.length > 0)) return true
      const name = this.fieldName(item)
      if (name === '目标人群' && (this.schema.target_audiences || []).length > 0) return true
      if (name === '居住人口' && (this.schema.resident_populations || []).length > 0) return true
      if (name === '工艺类型' && (this.schema.process_types || []).length > 0) return true
      if (
        name === '工艺名称' &&
        (Array.isArray(this.schema.process_catalog) ||
          Object.keys(this.schema.process_names_by_type || {}).length > 0)
      )
        return true
      if (name === '项目阶段' && (this.schema.project_stages || []).length > 0) return true
      return false
    },
    fieldOptions(item) {
      const name = this.fieldName(item)
      if (name === '目标人群' && (this.schema.target_audiences || []).length) {
        return this.schema.target_audiences
      }
      if (name === '居住人口' && (this.schema.resident_populations || []).length) {
        return this.schema.resident_populations
      }
      if (name === '工艺类型' && (this.schema.process_types || []).length) {
        return this.visibleProcessTypes()
      }
      if (name === '工艺名称') {
        return this.allowedProcessNames(
          this.formValues['工艺类型'],
          this.formValues['项目阶段']
        )
      }
      if (name === '项目阶段' && (this.schema.project_stages || []).length) {
        return this.schema.project_stages
      }
      return (item && item.options) || []
    },
    hasProcessTypeVariable() {
      return this.variables.some((item) => this.fieldName(item) === '工艺类型')
    },
    hasProjectStageVariable() {
      return this.variables.some((item) => this.fieldName(item) === '项目阶段')
    },
    visibleProcessTypes() {
      const types = this.schema.process_types || []
      if (!this.hasProjectStageVariable()) return types
      const selectedStage = String(this.formValues['项目阶段'] || '').trim()
      if (!selectedStage) return types
      return types.filter((typeName) => this.allowedProcessNames(typeName, selectedStage).length > 0)
    },
    allowedProcessNames(processType, projectStage) {
      const selectedType = String(processType || '').trim()
      const selectedStage = String(projectStage || '').trim()
      if (!selectedType) return []
      const catalog = this.schema.process_catalog || []
      if (catalog.length) {
        return catalog
          .filter((item) => {
            if (String(item.name || '').trim() !== selectedType) return false
            const stages = item.project_stages || []
            if (!stages.length) return false
            if (!this.hasProjectStageVariable()) return true
            return Boolean(selectedStage) && stages.includes(selectedStage)
          })
          .map((item) => item.detail)
          .filter(Boolean)
      }
      if (this.hasProjectStageVariable() && !selectedStage) return []
      return (this.schema.process_names_by_type && this.schema.process_names_by_type[selectedType]) || []
    },
    processNameGuardHint() {
      if (this.hasProjectStageVariable()) {
        return '请先选择项目阶段和工艺类型，若没有对应配置，请联系管理员配置'
      }
      return '请先选择工艺类型，若没有工艺类型变量，请联系管理员配置'
    },
    processNameSelectionBlocked() {
      const selectedType = String(this.formValues['工艺类型'] || '').trim()
      const selectedStage = String(this.formValues['项目阶段'] || '').trim()
      if (!this.hasProcessTypeVariable() || !selectedType) return true
      return this.hasProjectStageVariable() && !selectedStage
    },
    onSelectFieldTap(item) {
      if (this.fieldName(item) !== '工艺名称') return
      if (this.processNameSelectionBlocked()) {
        uni.showToast({
          title: this.processNameGuardHint(),
          icon: 'none',
          duration: 3000
        })
      }
    },
    onSelectField(item, event) {
      const name = this.fieldName(item)
      if (name === '工艺名称' && this.processNameSelectionBlocked()) {
        uni.showToast({
          title: this.processNameGuardHint(),
          icon: 'none',
          duration: 3000
        })
        return
      }
      const options = this.fieldOptions(item)
      const value = options[event.detail.value]
      if (!name || value === undefined) return
      const next = { ...this.formValues, [name]: value }
      if (name === '工艺类型' || name === '项目阶段') {
        if (name === '项目阶段') {
          const currentType = String(next['工艺类型'] || '').trim()
          const visibleTypes = this.hasProjectStageVariable()
            ? (this.schema.process_types || []).filter(
                (typeName) => this.allowedProcessNames(typeName, value).length > 0
              )
            : this.schema.process_types || []
          if (currentType && !visibleTypes.includes(currentType)) next['工艺类型'] = ''
        }
        const allowed = this.allowedProcessNames(next['工艺类型'], next['项目阶段'])
        if (next['工艺名称'] && !allowed.includes(next['工艺名称'])) next['工艺名称'] = ''
      }
      this.formValues = next
    },
    async switchEntry(value) {
      if (value === this.activeEntry) return
      if (this._typeSelectTimer) {
        clearTimeout(this._typeSelectTimer)
        this._typeSelectTimer = null
      }
      this.activeEntry = value
      this.typeStepDone = false
      this.directProduction = null
      this.contentTypeCode = ''
      this.pendingDraftReset = false
      this.resetProductionFormState()
      this.schema = createInitialSchema()
      this.schemaLoaded = false
      if (value === '视频生产') {
        this.serviceEntry = '装修家居'
        return
      }
      this.serviceEntry = '装修家居'
      this.loadSchema()
    },
    captureHomeTypeCardSize() {
      return new Promise((resolve) => {
        if (typeof uni.createSelectorQuery !== 'function') {
          resolve()
          return
        }
        uni.createSelectorQuery()
          .in(this)
          .select('.type-grid-home .type-card')
          .boundingClientRect((rect) => {
            if (rect && rect.width > 0 && rect.height > 0) {
              this.homeTypeCardSize = { width: rect.width, height: rect.height }
            }
            resolve()
          })
          .exec()
      })
    },
    async loadSchema() {
      if (this.schemaLoading) return false
      this.schemaLoading = true
      try {
        const serviceEntry = this.serviceEntry
        const data = await mpContentApi.formSchema(serviceEntry, { includeHycanvasTemplates: false })
        if (this.serviceEntry !== serviceEntry) return false
        this.schema = data
        this.schemaLoaded = true
        const next = { ...this.formValues }
        for (const item of this.variables) {
          const name = this.fieldName(item)
          if (name && next[name] === undefined) next[name] = ''
        }
        this.formValues = next
        this.loadGalleries()
        this.ensureUploadCategory()
        return true
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
        return false
      } finally {
        this.schemaLoading = false
      }
    },
    matchFrameArea(text) {
      const band = matchFrameAreaValue(text)
      if (!band) return null
      const areas = this.schema.frame_areas || []
      return areas.find((item) => item.value === band || item.label === band) || { value: band, quote_choices: {} }
    },
    fillFrameAreaQuotes(item) {
      const quotes = {}
      const quoteKeys = this.quoteVariables.map((entry) => this.fieldName(entry)).filter(Boolean)
      for (const key of quoteKeys) {
        const choices = (item.quote_choices && item.quote_choices[key]) || []
        if (!choices.length) continue
        quotes[key] = choices[Math.floor(Math.random() * choices.length)]
      }
      return quotes
    },
    clearFrameAreaQuotes() {
      const quotes = {}
      const quoteKeys = this.quoteVariables.map((entry) => this.fieldName(entry)).filter(Boolean)
      for (const key of quoteKeys) quotes[key] = ''
      return quotes
    },
    syncFrameAreaQuotes(value, warn) {
      const item = this.matchFrameArea(value)
      if (!item) {
        const quotes = this.frameAreaBand ? this.clearFrameAreaQuotes() : {}
        this.frameAreaBand = ''
        this.formValues = { ...this.formValues, 外框面积: value, ...quotes }
        if (warn && String(value || '').trim()) {
          uni.showToast({ title: '外框面积不在报价范围内', icon: 'none' })
        }
        return
      }
      if (item.value === this.frameAreaBand) {
        this.formValues = { ...this.formValues, 外框面积: value }
        return
      }
      const quotesAlreadyFilled = this.quoteVariables.some((entry) =>
        String(this.formValues[this.fieldName(entry)] || '').trim()
      )
      if (!this.frameAreaBand && quotesAlreadyFilled) {
        this.frameAreaBand = item.value
        this.formValues = { ...this.formValues, 外框面积: value }
        return
      }
      this.frameAreaBand = item.value
      this.formValues = { ...this.formValues, 外框面积: value, ...this.fillFrameAreaQuotes(item) }
    },
    onFrameAreaInput(event) {
      this.syncFrameAreaQuotes(event.detail.value, false)
    },
    onFrameAreaBlur(event) {
      this.syncFrameAreaQuotes(event.detail.value, true)
    },
    onQuoteInput(name, event) {
      this.formValues = { ...this.formValues, [name]: event.detail.value }
    },
    onStyle(event) {
      this.formValues = { ...this.formValues, 设计风格: this.schema.design_styles[event.detail.value] }
    },
    openRegion() {
      const tree = this.schema.region_tree || []
      const cityName = matchRegionCity(this.formValues['所在区域'], tree)
      this.regionOpen = true
      if (cityName) {
        this.regionCity = cityName
        this.regionLevel = 'district'
      } else {
        this.regionCity = ''
        this.regionLevel = 'city'
      }
    },
    async loadGalleries() {
      try {
        const data = await mpContentApi.galleries()
        this.galleries = data.galleries || []
        this.ensureUploadCategory()
      } catch (error) {
        this.galleries = []
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      }
    },
    ensureUploadCategory() {
      const options = this.uploadCategoryOptions
      if (!options.some((item) => item.id === this.uploadCategoryId)) {
        this.uploadCategoryId = (options[0] && options[0].id) || 'uncategorized'
      }
    },
    fileExt(path) {
      const clean = String(path || '').split('?')[0]
      const name = clean.split('/').pop() || ''
      const parts = name.split('.')
      return parts.length > 1 ? parts.pop().toLowerCase() : ''
    },
    async assertUploadableImage(filePath) {
      const ext = this.fileExt(filePath)
      // 微信临时路径常无扩展名；HEIC 可能带 .heic 或伪装成其它后缀，交给 compressImage 转 JPEG
      if (ext && !ALLOWED_UPLOAD_EXTS.includes(ext) && !['heic', 'heif', 'gif', 'bmp'].includes(ext)) {
        throw new Error('仅支持 PNG、JPG、WebP 图片（相册请选照片）')
      }
      try {
        const info = await new Promise((resolve, reject) => {
          uni.getFileInfo({
            filePath,
            success: resolve,
            fail: reject
          })
        })
        if ((info && info.size) > MAX_UPLOAD_BYTES) {
          throw new Error('单张图片不能超过 20 MB')
        }
      } catch (error) {
        if (error && error.message) throw error
      }
    },
    prepareUploadImage(filePath) {
      return new Promise((resolve) => {
        // 微信相册常见 HEIC，原图直传会被后端拒绝；压缩后多为 JPEG
        if (typeof uni.compressImage !== 'function') {
          resolve(filePath)
          return
        }
        uni.compressImage({
          src: filePath,
          quality: 80,
          success: (res) => resolve((res && res.tempFilePath) || filePath),
          fail: () => resolve(filePath)
        })
      })
    },
    clearCover() {
      this.coverLocal = ''
      this.coverRemoteUrl = ''
      this.coverAssetId = ''
      this.imageItemId = ''
      this.coverName = ''
      this.coverCategory = ''
      this.coverGalleryId = ''
    },
    closeGallery() {
      this.cancelGalleryLoad()
      this.resetGalleryItems()
      this.galleryOpen = false
      this.galleryStyleFilter = '全部'
      this.galleryBuildingQuery = ''
    },
    cancelGalleryLoad() {
      this.galleryLoadSeq += 1
      this.galleryLoading = false
      this.galleryLoadingMore = false
    },
    resetGalleryItems() {
      this.galleryItems = []
      this.galleryPage = 0
      this.galleryHasMore = false
    },
    resumeGalleryLoad() {
      if (!this.galleryOpen || !this.galleryId || this.caseGalleryFolderPickActive) return
      if (this.galleryLoading || this.galleryLoadingMore || this.galleryItems.length) return
      this.loadGalleryItems(true)
    },
    onGalleryStyleFilter(style) {
      this.galleryStyleFilter = style || '全部'
      const active = this.activeGallery
      if (!active || !this.activeCaseGalleryRoot || style === '全部') return
      if (isCaseGalleryChild(active, this.galleries) && galleryStyle(active) !== style) {
        this.openGallery(this.activeCaseGalleryRoot.id)
      }
    },
    isGalleryImageUsed(item) {
      return isGalleryItemUsed(item)
    },
    backGallery() {
      if (this.galleryParent) {
        this.openGallery(this.galleryParent.id)
        return
      }
      this.closeGallery()
    },
    async openGallery(galleryId) {
      if (
        galleryId === this.galleryId &&
        this.galleryOpen &&
        (this.galleryLoading || this.galleryLoadingMore)
      ) {
        return
      }
      this.cancelGalleryLoad()
      this.galleryId = galleryId
      this.galleryOpen = true
      this.resetGalleryItems()
      if (this.caseGalleryFolderPickActive) return
      await this.loadGalleryItems(true)
    },
    async loadGalleryItems(reset = false) {
      if (!this.galleryId || this.caseGalleryFolderPickActive) return
      if (!reset && (!this.galleryHasMore || this.galleryLoading || this.galleryLoadingMore)) return
      const loadSeq = this.galleryLoadSeq
      const galleryId = this.galleryId
      const page = reset ? 1 : this.galleryPage + 1
      if (reset) this.galleryLoading = true
      else this.galleryLoadingMore = true
      try {
        const data = await mpContentApi.galleryItems(galleryId, '', {
          page,
          page_size: 30
        })
        if (loadSeq !== this.galleryLoadSeq || galleryId !== this.galleryId) return
        const incoming = Array.isArray(data.items) ? data.items : []
        this.galleryItems = reset
          ? incoming
          : this.galleryItems.concat(incoming.filter((item) => !this.galleryItems.some((row) => row.id === item.id)))
        this.galleryPage = page
        const total = Number(data.total)
        this.galleryHasMore = Number.isFinite(total) ? this.galleryItems.length < total : incoming.length >= 30
      } catch (error) {
        if (loadSeq !== this.galleryLoadSeq || galleryId !== this.galleryId) return
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        if (loadSeq === this.galleryLoadSeq) {
          this.galleryLoading = false
          this.galleryLoadingMore = false
        }
      }
    },
    loadMoreGalleryItems() {
      this.loadGalleryItems(false)
    },
    selectGalleryItem(item) {
      if (this.isGalleryImageUsed(item)) {
        uni.showToast({ title: '该图片已被其他内容使用', icon: 'none' })
        return
      }
      this.imageItemId = item.id
      this.coverAssetId = item.asset_id
      this.coverName = item.name || item.file_name || ''
      this.coverCategory = item.category_name || (this.activeGallery && this.activeGallery.name) || ''
      this.coverGalleryId = this.galleryId
      this.coverRemoteUrl = this.mediaUrl(item.file_url || item.thumbnail_file_url)
      this.coverLocal = ''
      this.closeGallery()
    },
    closeRegion() {
      this.regionOpen = false
      this.regionLevel = 'city'
      this.regionCity = ''
    },
    backToCities() {
      this.regionCity = ''
      this.regionLevel = 'city'
    },
    pickCityOnly() {
      if (!this.regionCity) return
      this.formValues = { ...this.formValues, 所在区域: this.regionCity }
      this.closeRegion()
    },
    pickRegion(name) {
      if (this.regionLevel === 'city') {
        this.regionCity = name
        this.regionLevel = 'district'
        return
      }
      this.formValues = { ...this.formValues, 所在区域: `${this.regionCity}${name}` }
      this.closeRegion()
    },
    chooseCover() {
      this.ensureUploadCategory()
      this.resumeAfterPicker = true
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        success: async (res) => {
          const filePath = res.tempFilePaths[0]
          this.coverLocal = filePath
          this.coverRemoteUrl = ''
          try {
            await this.assertUploadableImage(filePath)
            const uploadPath = await this.prepareUploadImage(filePath)
            const uploaded = await mpContentApi.uploadCover(uploadPath, this.uploadCategoryId)
            this.coverAssetId = uploaded.asset.id
            this.imageItemId = uploaded.library_item_id || ''
            this.coverName = (uploaded.asset && uploaded.asset.original_file_name) || '上传图片'
            this.coverCategory = uploaded.category_name || this.uploadCategoryLabel || '未分类'
            this.coverGalleryId = uploaded.category || this.uploadCategoryId
            await this.loadGalleries()
          } catch (error) {
            this.clearCover()
            uni.showToast({ title: error.message || errorMessage(error), icon: 'none' })
          }
        },
        fail: () => {
          this.resumeAfterPicker = false
        }
      })
    },
    choosePhotos() {
      this.ensureUploadCategory()
      const remain = this.maxPhotos - this.photos.length
      if (remain <= 0) {
        uni.showToast({ title: `最多上传${this.maxPhotos}张图片`, icon: 'none' })
        return
      }
      this.resumeAfterPicker = true
      uni.chooseImage({
        count: remain,
        sizeType: ['compressed'],
        success: async (res) => {
          for (const filePath of res.tempFilePaths || []) {
            if (this.photos.length >= this.maxPhotos) {
              uni.showToast({ title: `最多上传${this.maxPhotos}张图片`, icon: 'none' })
              break
            }
            try {
              await this.assertUploadableImage(filePath)
              const uploadPath = await this.prepareUploadImage(filePath)
              const uploaded = await mpContentApi.uploadCover(uploadPath, this.uploadCategoryId)
              this.photos = [
                ...this.photos,
                {
                  local: filePath,
                  assetId: uploaded.asset.id,
                  libraryItemId: uploaded.library_item_id || ''
                }
              ]
            } catch (error) {
              uni.showToast({ title: error.message || errorMessage(error), icon: 'none' })
              break
            }
          }
          await this.loadGalleries()
        },
        fail: () => {
          this.resumeAfterPicker = false
        }
      })
    },
    removePhoto(index) {
      this.photos = this.photos.filter((_, itemIndex) => itemIndex !== index)
    },
    async compile() {
      if (this.isHomeDecor && !this.contentTypeCode) {
        uni.showToast({ title: '请选择内容类型', icon: 'none' })
        return
      }
      for (const item of this.formVariables) {
        if (!this.isRequired(item)) continue
        const name = this.fieldName(item)
        if (!String(this.formValues[name] || '').trim()) {
          uni.showToast({ title: `请填写${this.fieldLabel(item)}`, icon: 'none' })
          return
        }
      }
      if (this.hasRegionField && this.regionRequired && !String(this.formValues['所在区域'] || '').trim()) {
        uni.showToast({ title: '请选择所在区域', icon: 'none' })
        return
      }
      if (this.isHomeDecor) {
        if (!String(this.formValues['外框面积'] || '').trim()) {
          uni.showToast({ title: '请填写外框面积', icon: 'none' })
          return
        }
        if (!this.matchFrameArea(this.formValues['外框面积'])) {
          uni.showToast({ title: '外框面积不在报价范围内', icon: 'none' })
          return
        }
        if (!this.formValues['设计风格']) {
          uni.showToast({ title: '请选择设计风格', icon: 'none' })
          return
        }
        for (const item of this.quoteVariables) {
          if (!this.isRequired(item)) continue
          const name = this.fieldName(item)
          if (!String(this.formValues[name] || '').trim()) {
            uni.showToast({ title: `请填写${this.fieldLabel(item)}`, icon: 'none' })
            return
          }
        }
        if (!this.imageItemId && !this.coverAssetId) {
          uni.showToast({ title: '请选择图库图片或上传封面图', icon: 'none' })
          return
        }
        if (this.coverMode === 'builtin' && !this.coverTemplateId) {
          uni.showToast({ title: '请选择一个内置封面模板', icon: 'none' })
          return
        }
        if (this.coverMode === 'ai' && !this.aiCoverPromptVariant) {
          uni.showToast({ title: '请选择 AI 封面模板', icon: 'none' })
          return
        }
      }
      const formValues = { ...this.formValues }
      delete formValues.cover_asset_ids
      delete formValues.cover_asset_id
      delete formValues.image_item_id
      this.ensureUploadCategory()
      for (const item of this.variables) {
        if (!this.isUploadCategoryField(item)) continue
        const name = this.fieldName(item)
        if (name) formValues[name] = '未分类'
      }
      this.submitting = true
      try {
        const payload = {
          service_entry: this.serviceEntry,
          form_values: formValues
        }
        if (this.isHomeDecor) {
          if (
            !this.directProduction ||
            (this.directProduction.ctCode !== 'CT08' && !this.directProduction.viralAssetId)
          ) {
            uni.showToast({ title: '创作配置未就绪，请重新选择内容类型', icon: 'none' })
            return
          }
          const selectedType = this.contentTypes.find((item) => item.type_code === this.contentTypeCode)
          const profile = await mpMeApi.get()
          payload.user_request = formatContentRequestJson({
            employee: profile && profile.employee,
            user: profile || {},
            contentType: selectedType,
            businessVariables: formValues
          })
          payload.generation_prompt = this.directProduction.generationPrompt
          payload.creative_style = this.directProduction.creativeStyle || undefined
          payload.viral_asset_id = this.directProduction.viralAssetId
          const coverAssetIds = this.coverAssetId ? [this.coverAssetId] : []
          payload.content_type_code = this.contentTypeCode
          payload.cover_asset_id = coverAssetIds[0]
          payload.cover_asset_ids = coverAssetIds
          payload.image_item_id = this.imageItemId || undefined
          payload.cover_mode = this.coverMode === 'ai' ? 'ai' : 'builtin'
          payload.hycanvas_template_id = null
          if (payload.cover_mode === 'builtin') {
            payload.ai_cover_prompt_random = false
            payload.ai_cover_prompt_variant = this.coverTemplateId
            const slotIndex = Number(this.selectedAiCoverPromptOption && this.selectedAiCoverPromptOption.slot_index)
            if (slotIndex >= 1) payload.featured_cover_template_index = slotIndex
          } else {
            const random = isAiCoverSmartRandomVariant(this.aiCoverPromptVariant)
            payload.ai_cover_prompt_random = random
            if (!random) {
              payload.ai_cover_prompt_variant = this.aiCoverPromptVariant
              const slotIndex = Number(this.selectedAiCoverPromptOption && this.selectedAiCoverPromptOption.slot_index)
              if (slotIndex >= 1) payload.featured_cover_template_index = slotIndex
            }
          }
          formValues.cover_asset_ids = coverAssetIds
        }
        const data = await mpContentApi.compileBrief(payload)
        saveActiveGeneration(data.task_id, this.serviceEntry)
        this.pendingDraftReset = true
        this.closeGallery()
        uni.navigateTo({
          url: `/subpages/generate/locked?task_id=${data.task_id}&service_entry=${encodeURIComponent(this.serviceEntry)}`
        })
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        this.submitting = false
      }
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 16px 16px 110px;
}
.page-type-selection {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  height: 100vh;
  min-height: 0;
  overflow-y: auto;
}
.page-type-selection .entries {
  flex-shrink: 0;
}
.page-type-selection .type-step {
  box-sizing: border-box;
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  margin-bottom: 0;
}
.entries {
  display: flex;
  gap: 8px;
  margin-bottom: 14px;
}
.entry {
  flex: 1;
  height: 40px;
  border-radius: 20px;
  background: #fff;
  color: #8a817c;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 600;
}
.entry.active {
  background: #BE2D22;
  color: #fff;
}
.video-mode-wrap {
  min-height: 0;
}
.video-mode-bar {
  display: flex;
  align-items: center;
  gap: 18px;
  margin: 0 0 12px;
  padding: 0 2px;
}
.video-mode {
  position: relative;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #a39a94;
}
.video-mode-text {
  font-size: 13px;
  font-weight: 500;
  line-height: 18px;
}
.video-mode.active {
  color: #6f6661;
}
.video-mode.active .video-mode-text {
  color: #6f6661;
  font-weight: 600;
}
.video-mode.active::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 16px;
  height: 2px;
  border-radius: 1px;
  background: #be2d22;
  transform: translateX(-50%);
}
.type-step {
  padding-bottom: 18px;
}
.type-label {
  display: block;
  margin-bottom: 12px;
  color: #2b2422;
  font-size: 15px;
  font-weight: 600;
}
.type-label .req {
  color: #d64545;
  margin-right: 2px;
}
.type-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
}
.type-loading {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 160px;
  color: #9a918c;
  font-size: 14px;
}
.type-grid-home {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-rows: repeat(3, minmax(0, 1fr));
  gap: 10px 12px;
  min-height: 0;
}
.type-grid-single {
  justify-content: flex-start;
}
.type-grid-single .type-card {
  width: 48%;
}
.type-card {
  position: relative;
  width: 48%;
  box-sizing: border-box;
  margin-bottom: 10px;
  padding: 14px 10px 12px;
  border-radius: 12px;
  border: 1px solid #e5e0dc;
  background: #fff;
  text-align: center;
}
.type-grid-home .type-card,
.type-grid-review .type-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: auto;
  min-height: 0;
  margin-bottom: 0;
  padding: 10px;
}
.type-card.active {
  border-color: #BE2D22;
}
.type-icon-wrap {
  width: 36px;
  height: 36px;
  margin: 0 auto 8px;
  border-radius: 10px;
  background: #E8E8E8;
  display: flex;
  align-items: center;
  justify-content: center;
}
.type-card.active .type-icon-wrap {
  background: #BE2D22;
}
.type-icon-image {
  width: 26px;
  height: 26px;
}
.type-icon-text {
  color: #9a918c;
  font-size: 22px;
  line-height: 1;
}
.type-name {
  display: block;
  color: #6f6763;
  font-size: 14px;
  font-weight: 700;
  line-height: 20px;
  white-space: normal;
  word-break: break-all;
}
.type-desc {
  display: block;
  margin-top: 6px;
  color: #9a918c;
  font-size: 11px;
  line-height: 16px;
  white-space: pre-line;
  word-break: break-all;
}
.selected-type-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #fff;
}
.selected-type-text {
  color: #2b2422;
  font-size: 13px;
  font-weight: 600;
}
.selected-type-change {
  color: #BE2D22;
  font-size: 12px;
}
.block {
  background: #fff;
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 12px;
}
.block-title {
  display: block;
  margin-bottom: 10px;
  font-weight: 600;
  color: #2b2422;
}
.vars-block .block-title {
  margin-bottom: 14px;
  font-size: 18px;
  font-weight: 400;
}
.vars-block .label {
  display: flex;
  align-items: center;
  width: 108px;
  flex-shrink: 0;
  margin-right: 10px;
  font-size: 16px;
  font-weight: 400;
  line-height: 44px;
}
.vars-block .label .req,
.vars-block .field .req {
  width: 14px;
  margin-right: 4px;
  flex-shrink: 0;
  font-size: 16px;
  font-weight: 400;
  text-align: left;
}
.vars-block .label .req.hidden {
  visibility: hidden;
}
.vars-block .label-text {
  flex: 1;
  min-width: 0;
}
.vars-block input,
.vars-block .picker {
  height: 44px;
  font-size: 16px;
  font-weight: 400;
}
.vars-block .picker-text,
.vars-block .picker-arrow {
  font-size: 16px;
  font-weight: 400;
  line-height: 44px;
}
.vars-block .picker-text.placeholder,
.vars-block .input-placeholder {
  color: #b8b0aa;
  font-size: 13px;
  font-weight: 400;
}
.vars-block .quote-summary {
  margin: 10px 0 0 132px;
}
.vars-block .quote-chip {
  font-size: 15px;
  font-weight: 400;
  line-height: 22px;
}
.hint {
  display: block;
  margin: -4px 0 12px;
  color: #8a817c;
  font-size: 12px;
  line-height: 18px;
}
.gallery-grid {
  display: flex;
  flex-direction: row;
  flex-wrap: wrap;
  justify-content: space-between;
  margin-bottom: 8px;
}
.gallery-grid.inner {
  margin-bottom: 12px;
}
.gallery-card {
  width: 48%;
  box-sizing: border-box;
  flex-shrink: 0;
  margin-bottom: 8px;
  padding: 12px;
  border-radius: 12px;
  background: #f7f4f2;
  border: 2px solid transparent;
  position: relative;
}
.gallery-card.active {
  border-color: #BE2D22;
}
.gallery-card-scoped {
  padding-bottom: 34px;
}
.gallery-scope-badge {
  position: absolute;
  right: 10px;
  bottom: 8px;
  padding: 0 6px;
  border: 1px solid #ead2cf;
  border-radius: 5px;
  background: #fff;
  color: #a95047;
  font-size: 10px;
  line-height: 18px;
}
.gallery-scope-badge.is-enterprise {
  background: #f5e5e2;
}
.gallery-name {
  display: block;
  color: #2b2422;
  font-weight: 600;
}
.gallery-count {
  display: block;
  margin-top: 4px;
  color: #8a817c;
  font-size: 12px;
}
.gallery-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  font-size: 10px;
  color: #BE2D22;
}
.cover-actions {
  display: flex;
  margin-bottom: 12px;
}
.cover-action {
  height: 36px;
  padding: 0 14px;
  border-radius: 18px;
  background: #BE2D22;
  color: #fff;
  line-height: 36px;
  font-size: 13px;
}
.xhs-preview {
  margin-top: 14px;
}
.xhs-pair {
  display: flex;
  gap: 10px;
}
.xhs-card {
  flex: 1;
  min-width: 0;
}
.xhs-preview-frame {
  position: relative;
  width: 100%;
  padding-top: 133.33%;
  overflow: hidden;
  border-radius: 12px;
  background: #fff;
}
.xhs-preview-image {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.xhs-card-label {
  display: block;
  margin-top: 8px;
  color: #2b2422;
  font-size: 13px;
  text-align: center;
}
.xhs-card-sub {
  display: block;
  margin-top: 2px;
  color: #8a817c;
  font-size: 12px;
  text-align: center;
}
.xhs-preview-error {
  display: block;
  margin-top: 8px;
  color: #BE2D22;
  font-size: 12px;
  text-align: center;
}
.xhs-preview-toolbar {
  display: flex;
  justify-content: flex-end;
  gap: 16px;
  margin-top: 10px;
}
.selected-cover-link {
  margin-left: 8px;
  color: #BE2D22;
  font-size: 13px;
  flex-shrink: 0;
}
.gallery-page {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  height: 100%;
  background: #fff;
  z-index: 20;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.case-gallery-picker-workspace {
  flex: 1;
  min-height: 0;
}
.gallery-body {
  flex: 1;
  height: 0;
  min-height: 0;
}
.gallery-body-inner {
  padding: 12px 16px 24px;
}
.gallery-back {
  margin-bottom: 12px;
  color: #BE2D22;
}
.empty {
  display: block;
  padding: 24px 0;
  color: #8a817c;
  text-align: center;
}
.photo-item.active {
  outline: 2px solid #BE2D22;
}
.photo-item.used {
  outline: none;
}
.photo-item.used image {
  opacity: 0.45;
}
.used-badge {
  position: absolute;
  top: 6px;
  right: 6px;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(190, 45, 34, 0.92);
  color: #fff;
  font-size: 10px;
  line-height: 14px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.chip {
  padding: 6px 10px;
  border-radius: 16px;
  background: #f7f4f2;
  color: #6f6763;
  font-size: 12px;
}
.chip.active {
  background: #f8ece9;
  color: #BE2D22;
}
.field-group {
  margin-bottom: 12px;
}
.field {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
}
.field-group .field {
  margin-bottom: 0;
}
.label {
  width: 76px;
  flex-shrink: 0;
  margin-right: 8px;
  margin-bottom: 0;
  color: #2b2422;
  font-size: 13px;
  line-height: 40px;
}
.label .req,
.field .req {
  color: #d64545;
  margin-right: 2px;
}
.field-control {
  flex: 1;
  min-width: 0;
}
.field-control input,
.field-control .picker {
  width: 100%;
}
input,
.quote-row .quote-input {
  height: 40px;
  padding: 0 12px;
  background: #fff;
  border: 1px solid #BE2D22;
  border-radius: 10px;
  line-height: 40px;
  box-sizing: border-box;
}
.picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  padding: 0 12px;
  background: #fff;
  border: 1px solid #BE2D22;
  border-radius: 10px;
  box-sizing: border-box;
}
.picker-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 40px;
}
.picker-arrow {
  margin-left: 8px;
  color: #8a817c;
  font-size: 12px;
  line-height: 40px;
  flex-shrink: 0;
}
.quote-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  margin: 8px 0 0 84px;
}
.quote-chip {
  color: #2b2422;
  font-size: 13px;
  line-height: 20px;
}
.cover-upload {
  height: 140px;
  border-radius: 12px;
  background: #f7f4f2;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #8a817c;
  overflow: hidden;
}
.cover-upload image {
  width: 100%;
  height: 100%;
}
.cover-upload + .block-title {
  margin-top: 12px;
}
.photo-grid {
  display: flex;
  flex-wrap: wrap;
}
.photo-item,
.photo-add {
  width: 210rpx;
  height: 210rpx;
  margin-right: 12rpx;
  margin-bottom: 12rpx;
  border-radius: 10px;
  overflow: hidden;
  background: #f7f4f2;
  position: relative;
}
.photo-item image {
  width: 100%;
  height: 100%;
}
.photo-remove {
  position: absolute;
  top: 4px;
  right: 6px;
  width: 18px;
  height: 18px;
  line-height: 16px;
  text-align: center;
  border-radius: 9px;
  background: rgba(43, 36, 34, 0.72);
  color: #fff;
  font-size: 14px;
}
.photo-add {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
}
.photo-add-text {
  color: #BE2D22;
  font-size: 12px;
  text-align: center;
  line-height: 18px;
}
.templates {
  margin-top: 10px;
  white-space: nowrap;
}
.cover-mode-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 4px;
}
.cover-mode-head .block-title {
  margin: 0;
}
.cover-mode-tabs {
  display: flex;
  flex-shrink: 0;
  border: 1px solid #e4ddd8;
  border-radius: 8px;
  overflow: hidden;
  background: #fff;
}
.cover-mode-tab {
  min-width: 72px;
  padding: 6px 10px;
  text-align: center;
  font-size: 12px;
  line-height: 18px;
  color: #6f6763;
  background: #fff;
}
.cover-mode-tab.active {
  color: #fff;
  background: #BE2D22;
}
.cover-template-block {
  margin-top: 8px;
}
.cover-template-title {
  margin-top: 14px;
}
.tpl-meta {
  display: block;
  padding: 0 2px 6px;
  font-size: 9px;
  line-height: 12px;
  color: #9a928c;
  text-align: center;
}
.tpl-empty {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  line-height: 18px;
  color: #9a928c;
}
.ai-cover-note {
  margin-top: 10px;
  padding: 12px;
  border-radius: 10px;
  background: #faf6f3;
}
.ai-cover-note-title {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: #2b2422;
  margin-bottom: 4px;
}
.ai-cover-note-text {
  display: block;
  font-size: 12px;
  line-height: 18px;
  color: #6f6763;
}
.xhs-pair-single .xhs-card {
  max-width: 48%;
}
.tpl {
  display: inline-block;
  width: 72px;
  margin-right: 8px;
  border-radius: 8px;
  overflow: hidden;
  border: 2px solid transparent;
  vertical-align: top;
}
.tpl.active {
  border-color: #BE2D22;
}
.tpl.disabled {
  opacity: 0.45;
}
.tpl-preview {
  width: 72px;
  height: 96px;
  overflow: hidden;
  background: #d9d9d9;
}
.tpl-image {
  display: block;
  width: 100%;
  height: 100%;
}
.tpl-title {
  display: block;
  padding: 4px 2px 6px;
  font-size: 10px;
  line-height: 14px;
  color: #6f6763;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.submit {
  height: 46px;
  line-height: 46px;
  border-radius: 12px;
  color: #fff;
  background: #BE2D22;
}
.region-page {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 30;
  background: #fff;
  display: flex;
  flex-direction: column;
}
.region-crumbs {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  padding: 14px 16px 0;
  border-bottom: 1px solid #f0ece9;
}
.region-nav {
  display: flex;
  align-items: flex-end;
  flex: 1;
}
.crumb {
  margin-right: 22px;
  padding-bottom: 10px;
  color: #2b2422;
  font-size: 15px;
}
.crumb.current {
  color: #e85a8c;
  border-bottom: 2px solid #e85a8c;
}
.region-close {
  padding-bottom: 10px;
  color: #8a817c;
  font-size: 13px;
}
.region-list {
  flex: 1;
  height: 0;
}
.region-row {
  display: flex;
  align-items: center;
  min-height: 48px;
  padding: 0 16px;
}
.region-letter {
  width: 28px;
  color: #c4bbb6;
  font-size: 15px;
}
.region-name {
  color: #2b2422;
  font-size: 15px;
}
</style>
