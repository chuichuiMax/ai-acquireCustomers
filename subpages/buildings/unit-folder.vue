<template>
  <view v-if="!folder && !folderLoading" class="page state-page">
    <text class="state-title">未找到该户型图库文件夹</text>
    <text class="state-hint">请先在 PC 楼盘管理创建图库，或返回图库列表后重试同步</text>
    <view class="btn btn-primary retry-btn" @click="retryLoad">重新同步</view>
  </view>
  <view v-else-if="folder" class="page">
    <scroll-view class="scroll" scroll-y :show-scrollbar="false">
      <view class="hero">
        <text class="hero-line">{{ addressLine }}</text>
        <text v-if="unitLabel" class="hero-sub">{{ unitLabel }}</text>
      </view>

      <view class="tabs">
        <text
          v-for="tab in materialTabs"
          :key="tab"
          class="tab"
          :class="{ active: activeTab === tab }"
          @click="switchTab(tab)"
        >{{ tab }}</text>
      </view>

      <scroll-view scroll-x class="scheme-filter-scroll" :show-scrollbar="false" :enable-flex="true">
        <view class="scheme-filter-chips">
          <text
            v-for="scheme in schemeFilterOptions"
            :key="scheme"
            class="scheme-filter-chip"
            :class="{ active: activeScheme === scheme }"
            @click="selectViewScheme(scheme)"
          >{{ scheme }}</text>
        </view>
      </scroll-view>

      <view v-if="hiddenSelectedCount" class="share-selection-hint">
        另有 {{ hiddenSelectedCount }} 项已选（其它页签或方案），点「分享」会一并带上
      </view>

      <block v-if="schemeGroups.length">
        <view v-for="group in schemeGroups" :key="group.scheme" class="scheme-section">
          <view v-if="showSchemeGroupTitles" class="scheme-bar">
            <view class="scheme-mark" />
            <text class="scheme-title">{{ group.scheme }}</text>
          </view>
          <view class="photo-grid">
            <view v-for="item in group.items" :key="item.id" class="photo-card">
          <view class="photo-frame" @click="onPhotoFrameClick(item)">
            <view
              v-if="isRoamingItem(item)"
              class="photo-roam-shell"
              @click.stop="copyRoamLink(item)"
            >
              <text class="photo-roam-label">漫游链接</text>
            </view>
            <view
              v-else-if="isVideoItem(item)"
              class="photo-video-shell"
              @click.stop="openMediaItem(item)"
            >
              <video
                class="photo-img"
                :src="imageSrc(item)"
                muted
                :controls="false"
                :show-center-play-btn="false"
                :show-play-btn="false"
                :enable-progress-gesture="false"
                object-fit="cover"
              />
              <view class="photo-play-mask">
                <text class="photo-play-icon">▶</text>
              </view>
              <text class="media-kind-tag">视频</text>
            </view>
            <view
              v-else-if="isDocumentItem(item)"
              class="photo-doc-shell"
              @click.stop="openMediaItem(item)"
            >
              <image
                class="photo-doc-icon"
                :src="documentIconSrc(item)"
                mode="aspectFit"
              />
              <text class="photo-doc-label">{{ documentLabel(item) }}</text>
            </view>
            <image
              v-else
              class="photo-img"
              :src="imageSrc(item)"
              mode="aspectFill"
              @click.stop="openMediaItem(item)"
            />
            <view class="photo-check" :class="{ on: isSelected(item.id) }" @click.stop="toggleSelect(item.id)">
              <text v-if="isSelected(item.id)" class="check-mark">✓</text>
            </view>
          </view>
          <text class="photo-name">{{ fileLabel(item) }}</text>
          <text
            v-if="isRoamingItem(item)"
            class="photo-roam-url"
            @click.stop="copyRoamLink(item)"
          >{{ item.url }}</text>
          <text v-if="isRoamingItem(item) && item.remark" class="photo-roam-remark">{{ item.remark }}</text>
          <text class="photo-meta">上传时间：{{ item.uploadedAt || '—' }}</text>
          <text v-if="showSpaceTag(item)" class="photo-tag">{{ spaceTag(item) }}</text>
            </view>
          </view>
        </view>
      </block>
      <view v-else class="empty">
        <text>当前分类还没有素材</text>
      </view>

      <view class="scroll-pad" :style="{ height: scrollPadHeight + 'px' }" />
    </scroll-view>

    <view class="footer" :style="{ paddingBottom: safeBottom + 'px' }">
      <view class="footer-actions">
        <view class="btn btn-primary" @click="openUpload">
          + 上传
        </view>
        <view class="btn btn-outline" :class="{ disabled: sharing }" @click="openGalleryShare">
          {{ shareButtonLabel }}
        </view>
      </view>
    </view>

    <view v-if="uploadOpen" class="modal-mask" @click="closeUpload">
      <view class="modal-sheet upload-sheet" @click.stop>
        <text class="modal-title">上传图片</text>
        <view class="form-row scheme-form-row" @click="openSchemePicker('upload')">
          <text class="scheme-row-label required">请选择方案</text>
          <view class="scheme-picker-box">
            <text class="scheme-picker-box-value">{{ uploadScheme }}</text>
            <text class="scheme-picker-arrow">▾</text>
          </view>
        </view>
        <view class="form-row">
          <text class="form-label">楼盘详细地址</text>
          <text class="form-static">{{ addressLine }}</text>
        </view>
        <view class="form-row">
          <text class="form-label required">素材类型</text>
          <view class="type-radio-grid">
            <view
              v-for="t in materialTabs"
              :key="t"
              class="type-radio"
              @click="onUploadMaterialTypeChange(t)"
            >
              <view class="type-radio-dot" :class="{ on: uploadMaterialType === t }" />
              <text class="type-radio-text" :class="{ active: uploadMaterialType === t }">{{ t }}</text>
            </view>
          </view>
        </view>
        <view v-if="modalNeedsSpace" class="form-row">
          <text class="form-label required">空间</text>
          <view class="space-grid">
            <view
              v-for="sp in spaceOptions"
              :key="sp"
              class="space-radio"
              @click="uploadSpace = sp"
            >
              <view class="type-radio-dot" :class="{ on: uploadSpace === sp }" />
              <text class="type-radio-text" :class="{ active: uploadSpace === sp }">{{ sp }}</text>
            </view>
          </view>
        </view>
        <template v-if="modalIsRoaming">
          <view class="form-row">
            <text class="form-label required">上传链接</text>
            <text class="roam-field-hint">请输入全景/漫游 H5 链接</text>
            <input
              class="link-input roam-link-input"
              type="text"
              :value="roamLinkUrl"
              placeholder="https://"
              confirm-type="done"
              @input="onRoamLinkInput"
            />
          </view>
          <view class="form-row">
            <text class="form-label">备注</text>
            <textarea
              class="link-input link-remark-input"
              :value="roamRemark"
              placeholder="选填"
              :maxlength="200"
              :show-confirm-bar="false"
              @input="onRoamRemarkInput"
            />
          </view>
        </template>
        <view v-else class="form-row upload-field-block">
          <view class="upload-label-row">
            <text class="form-label required inline-label">上传</text>
            <text v-if="uploadFieldHint" class="upload-hint">{{ uploadFieldHint }}</text>
          </view>
          <view class="upload-slots">
            <view v-for="(slot, index) in uploadSlots" :key="index" class="upload-slot filled">
              <video
                v-if="slot.kind === 'video'"
                class="slot-img"
                :src="slot.preview"
                muted
                object-fit="cover"
              />
              <view v-else-if="isDocSlotKind(slot.kind)" class="slot-img slot-doc">
                <image class="slot-doc-icon" :src="documentIconForKind(slot.kind)" mode="aspectFit" />
              </view>
              <image v-else class="slot-img" :src="slot.preview" mode="aspectFill" />
            </view>
            <view
              v-if="uploadSlots.length < maxUploadFiles"
              class="upload-slot"
              @click="pickUpload"
            >
              <text class="slot-plus">+</text>
            </view>
          </view>
        </view>
        <view class="modal-footer">
          <view class="btn btn-ghost" @click="closeUpload">取消</view>
          <view class="btn btn-primary" :class="{ disabled: uploading }" @click="submitUpload">
            {{ uploading ? '上传中…' : '确定' }}
          </view>
        </view>
      </view>
    </view>

    <view v-if="schemePickerOpen" class="modal-mask" @click="closeSchemePicker">
      <view class="modal-sheet scheme-sheet" @click.stop>
        <text class="modal-title">请选择方案</text>
        <text class="scheme-sheet-hint">
          {{ schemePickerTarget === 'upload' ? `上传默认${DEFAULT_UNIT_GALLERY_SCHEME}` : '默认查看全部，仅展示有素材的方案' }}
        </text>
        <view class="scheme-list">
          <view
            v-for="scheme in schemePickerList"
            :key="scheme"
            class="scheme-option"
            @click="pickScheme(scheme)"
          >
            <text class="scheme-option-text" :class="{ active: schemePickerValue === scheme }">{{ scheme }}</text>
            <text v-if="schemePickerValue === scheme" class="scheme-option-check">✓</text>
          </view>
        </view>
        <view class="btn btn-ghost scheme-cancel" @click="closeSchemePicker">取消</view>
      </view>
    </view>

    <view v-if="galleryShareOpen" class="gallery-share-mask" @click="closeGalleryShare">
      <view class="gallery-share-sheet" @click.stop>
        <text class="gallery-share-title">分享户型图册</text>
        <text class="gallery-share-file">{{ gallerySharePreviewTitle }}</text>
        <text class="gallery-share-meta">{{ galleryShareMetaLine }}</text>
        <view class="gallery-share-channels">
          <button class="gallery-share-channel" open-type="share" @click="prepareGalleryShare">
            <view class="gallery-share-icon gallery-share-icon--wechat">
              <image src="/static/share-icons/wechat.png" mode="aspectFit" class="gallery-share-img" />
            </view>
            <text>微信好友</text>
          </button>
          <button class="gallery-share-channel" @click="shareGalleryMoments">
            <view class="gallery-share-icon gallery-share-icon--moments">☆</view>
            <text>朋友圈</text>
          </button>
          <button class="gallery-share-channel" @click="copyGalleryShareLink">
            <view class="gallery-share-icon gallery-share-icon--link">⧉</view>
            <text>复制链接</text>
          </button>
        </view>
        <button class="gallery-share-cancel" @click="closeGalleryShare">取消</button>
      </view>
    </view>

    <view v-if="videoPlayerOpen" class="video-player-mask" @click="closeVideoPlayer">
      <video
        v-if="videoPlayerSrc"
        class="video-player"
        :src="videoPlayerSrc"
        controls
        autoplay
        object-fit="contain"
        show-center-play-btn
        enable-progress-gesture
        show-fullscreen-btn
        :show-play-btn="true"
        @click.stop
      />
      <text class="video-player-close" @click.stop="closeVideoPlayer">关闭</text>
    </view>
  </view>
</template>

<script>
import { BASE_URL } from '../../config'
import { mpAdminPlatformApi, mpContentApi, mpEncyclopediaApi, mpEstateBuildingApi, mpMeApi } from '../../apis/mp'
import { compressImagePath } from '../../utils/admin-platform-news.mjs'
import {
  fetchEstateBuildingById,
  findEstateBuilding,
  normalizeEstateBuildingRow
} from '../../utils/estate-buildings.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'
import { exportAdminPlatformBundle, syncAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'
import { markCaseSystemReturn, openCaseSystemPage } from '../../utils/share-entry.mjs'
import {
  UNIT_GALLERY_FOLDER_TABS,
  UNIT_GALLERY_MATERIAL_TABS,
  UNIT_GALLERY_SCHEMES,
  DEFAULT_UNIT_GALLERY_SCHEME,
  UNIT_GALLERY_SCHEME_ALL,
  UNIT_GALLERY_SPACES,
  normalizeUnitGalleryScheme,
  normalizeUnitGalleryViewScheme,
  unitGallerySchemeGroups,
  unitGallerySchemesWithTabItems,
  ensureUnitGalleryFolderForPlan,
  unitGalleryMaterialNeedsSpace,
  appendUnitGalleryImages,
  buildUnitGallerySharePayload,
  buildUnitGalleryShareTitle,
  unitGalleryShareSelectionDiagnostics,
  unitGalleryShareEmptyToast,
  findUnitGalleryFolder,
  formatUnitFolderLabel,
  formatUnitGalleryAddressLine,
  todayUnitGalleryDate,
  unitGalleryLinkTimestamp,
  nextUnitGallerySpaceFileNames,
  unitGalleryIsRoamingMaterial,
  normalizeUnitGalleryLinkUrl,
  unitGalleryImageDisplayUrl,
  unitGalleryImageOriginalUrl,
  unitGalleryImagesForFolder,
  unitGalleryLinksForFolder,
  loadUnitGalleryLinks,
  saveUnitGalleryLinks,
  mergeUnitGalleryImagesFromServer,
  mergeUnitGalleryLinksFromServer,
  pickUnitGalleryUploadUrl,
  unitGalleryUploadStoredUrl,
  normalizeUnitGalleryStoredUrl,
  unitGalleryMediaTypeFromUpload,
  unitGalleryOpenDocumentFileType,
  isUnitGalleryVideoItem,
  isUnitGalleryDocumentItem,
  normalizeUnitGalleryMediaType,
  unitGalleryDocumentIconSrc,
  unitGalleryDocumentLabel,
  unitImageFileLabel,
  unitImageSpaceTag,
  isUnitGalleryCadItem,
  officeKindFromFileName,
  unitGalleryUploadAllowedMediaKinds,
  unitGalleryUploadFieldHint,
  unitGalleryUploadSizeHint,
  unitGalleryUploadFileWithinSizeLimit,
  unitGalleryUploadTooLargeMessage,
  mediaKindFromChooseMediaFile
} from '../../utils/admin-platform-unit-galleries.mjs'
import {
  buildEncyclopediaH5Link,
  buildEncyclopediaMpSharePath,
  extractShareId,
  sharerFromMe
} from '../../utils/encyclopedia-share.mjs'
import { ensureEncyclopediaMaterialBookingToken } from '../../utils/estate-person-share-token.mjs'
import { estateWechatShareImageUrl } from '../../utils/estate-share.mjs'
import { enableMpWechatShareAppMessageOnly } from '../../utils/mp-wechat-share.mjs'
import { DEFAULT_CASE_SHARE_COVER } from '../../utils/materials-logic.mjs'
import { encyclopediaShareCoverUrl } from '../../utils/encyclopedia-share-view.mjs'
import { publicMediaUrl } from '../../utils/request'
import { DECORATION_GALLERY_STYLES } from '../../utils/decoration-gallery-styles.mjs'
import {
  readUnitGalleryShareSelection,
  writeUnitGalleryShareSelection
} from '../../utils/unit-gallery-share-selection.mjs'

/** 微信小程序 iOS：ActionSheet 关闭后立即调相册 API 常会无响应，需延后执行 */
function runAfterActionSheet(callback) {
  if (typeof callback !== 'function') return
  let delayMs = 200
  try {
    const platform = String(uni.getSystemInfoSync().platform || '').toLowerCase()
    if (platform === 'ios') delayMs = 380
  } catch (_) {}
  setTimeout(callback, delayMs)
}

const FOOTER_ACTION_HEIGHT = 58
const MAX_UPLOAD_FILES = 9

export default {
  data() {
    return {
      building: null,
      folder: null,
      folderLoading: true,
      unitLabel: '',
      images: [],
      links: [],
      activeTab: '毛坯图',
      activeScheme: UNIT_GALLERY_SCHEME_ALL,
      uploadScheme: DEFAULT_UNIT_GALLERY_SCHEME,
      schemePickerOpen: false,
      schemePickerTarget: 'view',
      schemePickerValue: UNIT_GALLERY_SCHEME_ALL,
      DEFAULT_UNIT_GALLERY_SCHEME,
      UNIT_GALLERY_SCHEME_ALL,
      materialTabs: UNIT_GALLERY_FOLDER_TABS,
      selectedIds: [],
      uploadOpen: false,
      uploading: false,
      sharing: false,
      galleryShareOpen: false,
      uploadSpace: '客厅',
      uploadMaterialType: '毛坯图',
      uploadSlots: [],
      roamLinkUrl: '',
      roamRemark: '',
      maxUploadFiles: MAX_UPLOAD_FILES,
      spaceOptions: UNIT_GALLERY_SPACES,
      linkUploadOpen: false,
      linkEditingId: '',
      linkUrl: '',
      linkMaterialType: '毛坯图',
      linkDesignStyle: '',
      linkRemark: '',
      designStyleOptions: DECORATION_GALLERY_STYLES,
      linkSaving: false,
      uploader: '当前用户',
      safeBottom: 0,
      scrollPadHeight: FOOTER_ACTION_HEIGHT + 24,
      videoPlayerOpen: false,
      videoPlayerSrc: ''
    }
  },
  created() {
    const info = uni.getSystemInfoSync()
    const bottom = info.safeAreaInsets ? info.safeAreaInsets.bottom : 0
    this.safeBottom = bottom
    this.scrollPadHeight = FOOTER_ACTION_HEIGHT + 16 + bottom
  },
  computed: {
    addressLine() {
      return formatUnitGalleryAddressLine(this.building || {}, this.folder || {})
    },
    schemeGroups() {
      return unitGallerySchemeGroups(this.images, this.activeTab, this.activeScheme)
    },
    visibleImages() {
      return this.schemeGroups.flatMap((group) => group.items)
    },
    hiddenSelectedCount() {
      const visible = new Set(this.visibleImages.map((row) => row.id))
      return this.selectedIds.filter((id) => !visible.has(id)).length
    },
    schemeFilterOptions() {
      return [UNIT_GALLERY_SCHEME_ALL, ...unitGallerySchemesWithTabItems(this.images, this.activeTab)]
    },
    schemePickerList() {
      if (this.schemePickerTarget === 'upload') return UNIT_GALLERY_SCHEMES
      return this.schemeFilterOptions
    },
    showSchemeGroupTitles() {
      return this.activeScheme === UNIT_GALLERY_SCHEME_ALL
    },
    modalNeedsSpace() {
      return unitGalleryMaterialNeedsSpace(this.uploadMaterialType)
    },
    modalIsRoaming() {
      return unitGalleryIsRoamingMaterial(this.uploadMaterialType)
    },
    uploadFieldHint() {
      const typeHint = unitGalleryUploadFieldHint(this.uploadMaterialType)
      const sizeHint = unitGalleryUploadSizeHint(this.uploadMaterialType)
      const parts = []
      if (typeHint) parts.push(typeHint)
      if (sizeHint) parts.push(sizeHint)
      return parts.length ? `（${parts.join('；')}）` : ''
    },
    gallerySharePicked() {
      const selected = new Set(this.selectedIds)
      return this.images.filter((item) => selected.has(item.id))
    },
    gallerySharePreviewTitle() {
      return buildUnitGalleryShareTitle(this.building || {}, this.folder || {}, this.gallerySharePicked)
    },
    shareButtonLabel() {
      if (this.sharing) return '准备中…'
      const n = this.selectedIds.length
      return n ? `分享（${n}）` : '分享'
    },
    galleryShareMetaLine() {
      const picked = this.gallerySharePicked
      if (!picked.length) return '请先勾选要分享的素材'
      if (picked.length === 1) {
        const row = picked[0]
        const who = String(row.uploader || this.uploader || '—').trim() || '—'
        const at = String(row.uploadedAt || '—').trim() || '—'
        return `上传人：${who} · ${at}`
      }
      return `已选 ${picked.length} 项 · 可切换页签或方案继续勾选`
    }
  },
  watch: {
    selectedIds: {
      handler(ids) {
        const fid = this.folder && this.folder.id
        if (fid != null) writeUnitGalleryShareSelection(fid, ids)
      },
      deep: true
    }
  },
  async onLoad(options) {
    let folderId = options && options.folderId != null ? String(options.folderId) : ''
    const buildingId = options && options.id != null ? String(options.id) : ''
    const unitId = options && options.unitId ? decodeURIComponent(String(options.unitId)) : ''
    const tabRaw = options && options.tab ? decodeURIComponent(String(options.tab)) : ''
    const schemeRaw = options && options.scheme ? decodeURIComponent(String(options.scheme)) : ''
    this.unitLabel = options && options.unitLabel ? decodeURIComponent(String(options.unitLabel)) : ''
    if (UNIT_GALLERY_MATERIAL_TABS.includes(tabRaw)) this.activeTab = tabRaw
    this.activeScheme = normalizeUnitGalleryViewScheme(schemeRaw)
    try {
      await syncAdminPlatformBundle(
        mpAdminPlatformApi.getBundle,
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
    } catch {
      /* 仍可读本地缓存 */
    }
    await this.loadBuilding(buildingId)
    if (!folderId && unitId && this.building) {
      const plans = Array.isArray(this.building.floorPlans) ? this.building.floorPlans : []
      const unit = plans.find((row) => String(row.id) === unitId) || { id: unitId }
      const folder = ensureUnitGalleryFolderForPlan(this.building, unit)
      if (folder) folderId = String(folder.id)
    }
    this.folder = findUnitGalleryFolder(folderId)
    if (folderId) {
      this.selectedIds = readUnitGalleryShareSelection(folderId)
    }
    this.folderLoading = false
    try {
      const me = await mpMeApi.get()
      const emp = (me && me.employee) || {}
      this.uploader = emp.name || emp.employee_name || '当前用户'
    } catch {
      /* ignore */
    }
    await this.reloadImages()
    if (this.folder) {
      uni.setNavigationBarTitle({ title: formatUnitFolderLabel(this.folder) })
    }
  },
  async onShow() {
    enableMpWechatShareAppMessageOnly()
    markCaseSystemReturn(this)
    await syncAdminPlatformBundle(
      mpAdminPlatformApi.getBundle,
      (bundle) => mpAdminPlatformApi.putBundle(bundle)
    )
    await this.reloadImages()
  },
  onShareAppMessage() {
    const title = this._galleryShareTitle || this.gallerySharePreviewTitle || '户型图册'
    const sheets = (this._galleryShareSheets && this._galleryShareSheets.length
      ? this._galleryShareSheets
      : this.buildGallerySharePayload().sheets) || []
    const imageUrl =
      estateWechatShareImageUrl(
        encyclopediaShareCoverUrl(sheets, publicMediaUrl)
      ) || DEFAULT_CASE_SHARE_COVER
    const wechatPayload = (shareId) => ({
      title,
      path: buildEncyclopediaMpSharePath(shareId, this._galleryBookingToken),
      imageUrl
    })
    if (this._galleryShareId) return wechatPayload(this._galleryShareId)
    const pending = wechatPayload('')
    return {
      ...pending,
      promise: this.ensureGalleryShareCreated().then((ok) => {
        if (ok && this._galleryShareId) return wechatPayload(this._galleryShareId)
        uni.showToast({ title: '分享准备失败，请重试', icon: 'none' })
        return null
      })
    }
  },
  methods: {
    async retryLoad() {
      this.folderLoading = true
      const pages = getCurrentPages()
      const cur = pages[pages.length - 1]
      const options = (cur && cur.options) || {}
      const folderId = options.folderId != null ? String(options.folderId) : ''
      await syncAdminPlatformBundle(
        mpAdminPlatformApi.getBundle,
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      this.folder = findUnitGalleryFolder(folderId)
      this.folderLoading = false
      await this.reloadImages()
    },
    async loadBuilding(id) {
      if (!id) {
        this.building = { id: '', name: '' }
        return
      }
      let row = findEstateBuilding(loadBuildingsCached().map(normalizeEstateBuildingRow), id)
      if (!row) {
        try {
          row = await fetchEstateBuildingById((bid) => mpEstateBuildingApi.get(bid), id)
        } catch {
          row = null
        }
      }
      this.building = row ? normalizeEstateBuildingRow(row) : { id, name: '' }
    },
    async reloadImages() {
      if (!this.folder) return
      try {
        const data = await mpAdminPlatformApi.listUnitGalleryImages(this.folder.id)
        mergeUnitGalleryImagesFromServer(this.folder.id, data?.images || data)
      } catch {
        /* 使用本地缓存 */
      }
      this.images = unitGalleryImagesForFolder(this.folder.id)
      this.ensureActiveSchemeValid()
      const known = new Set(this.images.map((row) => row.id))
      this.selectedIds = this.selectedIds.filter((id) => known.has(id))
    },
    async reloadLinks() {
      if (!this.folder) return
      try {
        const data = await mpAdminPlatformApi.listUnitGalleryLinks(this.folder.id)
        mergeUnitGalleryLinksFromServer(this.folder.id, data?.links || data)
      } catch {
        /* 使用本地缓存 */
      }
      this.links = unitGalleryLinksForFolder(this.folder.id)
    },
    ensureActiveSchemeValid() {
      if (this.activeScheme === UNIT_GALLERY_SCHEME_ALL) return
      const schemes = unitGallerySchemesWithTabItems(this.images, this.activeTab)
      if (!schemes.includes(this.activeScheme)) {
        this.activeScheme = UNIT_GALLERY_SCHEME_ALL
      }
    },
    switchTab(tab) {
      this.activeTab = tab
      this.ensureActiveSchemeValid()
    },
    fileLabel(item) {
      return unitImageFileLabel(item)
    },
    spaceTag(item) {
      return unitImageSpaceTag(item)
    },
    showSpaceTag(item) {
      if (!unitGalleryMaterialNeedsSpace(this.activeTab)) return false
      return Boolean(this.spaceTag(item))
    },
    imageSrc(item) {
      return unitGalleryImageDisplayUrl(item && item.url, BASE_URL)
    },
    isRoamingItem(item) {
      return unitGalleryIsRoamingMaterial(item && item.materialType)
    },
    copyRoamLink(item) {
      this.copyLink(item && item.url)
    },
    isVideoItem(item) {
      return isUnitGalleryVideoItem(item)
    },
    isDocumentItem(item) {
      return isUnitGalleryDocumentItem(item)
    },
    documentIconSrc(item) {
      return unitGalleryDocumentIconSrc(normalizeUnitGalleryMediaType(item))
    },
    documentLabel(item) {
      return unitGalleryDocumentLabel(normalizeUnitGalleryMediaType(item))
    },
    isDocSlotKind(kind) {
      return kind === 'pdf' || kind === 'word' || kind === 'excel' || kind === 'ppt' || kind === 'cad'
    },
    documentIconForKind(kind) {
      return unitGalleryDocumentIconSrc(kind)
    },
    isSelected(id) {
      return this.selectedIds.includes(id)
    },
    toggleSelect(id) {
      if (this.isSelected(id)) {
        this.selectedIds = this.selectedIds.filter((row) => row !== id)
      } else {
        this.selectedIds = [...this.selectedIds, id]
      }
      this.resetGalleryShareCache()
    },
    onPhotoFrameClick(item) {
      if (isUnitGalleryVideoItem(item) || isUnitGalleryDocumentItem(item)) {
        this.openMediaItem(item)
        return
      }
      this.toggleSelect(item.id)
    },
    openVideoPlayer(item) {
      const src = this.imageSrc(item)
      if (!src) {
        uni.showToast({ title: '视频地址无效', icon: 'none' })
        return
      }
      this.videoPlayerSrc = src
      this.videoPlayerOpen = true
    },
    closeVideoPlayer() {
      this.videoPlayerOpen = false
      this.videoPlayerSrc = ''
    },
    openMediaItem(item) {
      const src = this.imageSrc(item)
      if (!src) {
        uni.showToast({ title: '文件地址无效', icon: 'none' })
        return
      }
      if (isUnitGalleryVideoItem(item)) {
        this.openVideoPlayer(item)
        return
      }
      if (isUnitGalleryCadItem(item)) {
        this.openCadFile(src, item)
        return
      }
      if (isUnitGalleryDocumentItem(item)) {
        this.openGalleryDocument(src, unitGalleryOpenDocumentFileType(item))
        return
      }
      const full = unitGalleryImageOriginalUrl(item && item.url, BASE_URL) || src
      uni.previewImage({ urls: [full], current: full })
    },
    openCadFile(url, item) {
      const name = (item && (item.name || this.fileLabel(item))) || 'CAD'
      uni.showModal({
        title: 'CAD 图纸',
        content: `${name}\n小程序无法预览 DWG/DXF，可复制链接在电脑 CAD 软件中打开。`,
        confirmText: '复制链接',
        cancelText: '取消',
        success: (res) => {
          if (res.confirm) {
            uni.setClipboardData({
              data: url,
              success: () => uni.showToast({ title: '链接已复制', icon: 'success' })
            })
          }
        }
      })
    },
    openGalleryDocument(url, fileType = 'pdf') {
      uni.showLoading({ title: '打开文档…', mask: true })
      uni.downloadFile({
        url,
        success: (res) => {
          uni.hideLoading()
          if (res.statusCode !== 200 || !res.tempFilePath) {
            uni.showToast({ title: '文档打开失败', icon: 'none' })
            return
          }
          uni.openDocument({
            filePath: res.tempFilePath,
            fileType,
            showMenu: true,
            fail: () => uni.showToast({ title: '文档打开失败', icon: 'none' })
          })
        },
        fail: () => {
          uni.hideLoading()
          uni.showToast({ title: '文档下载失败', icon: 'none' })
        }
      })
    },
    openLinkUpload() {
      this.linkEditingId = ''
      this.linkUrl = ''
      this.linkMaterialType = '毛坯图'
      this.linkDesignStyle = ''
      this.linkRemark = ''
      this.linkUploadOpen = true
    },
    openLinkEdit(row) {
      if (!row) return
      this.linkEditingId = String(row.id || '')
      this.linkUrl = row.url || ''
      this.linkMaterialType = row.materialType || '毛坯图'
      this.linkDesignStyle = row.designStyle || ''
      this.linkRemark = row.remark || ''
      this.linkUploadOpen = true
    },
    onLinkDesignStylePick(event) {
      const index = Number(event.detail.value)
      const picked = this.designStyleOptions[index]
      this.linkDesignStyle = picked || ''
    },
    closeLinkUpload() {
      if (this.linkSaving) return
      this.linkUploadOpen = false
      this.linkEditingId = ''
    },
    onLinkUrlInput(event) {
      this.linkUrl = event.detail.value
    },
    onLinkRemarkInput(event) {
      this.linkRemark = event.detail.value
    },
    copyLink(url) {
      const target = normalizeUnitGalleryLinkUrl(url)
      if (!target) return
      uni.setClipboardData({
        data: target,
        success: () =>
          uni.showToast({
            title: '链接已复制，请在浏览器打开',
            icon: 'none',
            duration: 2500
          })
      })
    },
    async submitLinkUpload() {
      if (!this.folder || !this.building) return
      const normalized = normalizeUnitGalleryLinkUrl(this.linkUrl)
      if (!normalized || !/^https?:\/\/.+/i.test(normalized)) {
        uni.showToast({ title: '请输入有效链接', icon: 'none' })
        return
      }
      this.linkSaving = true
      const editing = Boolean(this.linkEditingId)
      try {
        const body = {
          folderId: this.folder.id,
          materialType: this.linkMaterialType,
          designStyle: this.linkDesignStyle || '',
          remark: (this.linkRemark || '').trim().slice(0, 200),
          url: normalized
        }
        if (editing) {
          const editId = String(this.linkEditingId)
          const stamp = unitGalleryLinkTimestamp()
          const patched = loadUnitGalleryLinks().map((row) =>
            String(row.id) === editId ? { ...row, ...body, updatedAt: stamp } : row
          )
          saveUnitGalleryLinks(patched)
          try {
            await mpAdminPlatformApi.updateUnitGalleryLink(editId, body)
          } catch (err) {
            /* 本地已写入，仍走 bundle 同步 */
          }
        } else {
          await mpAdminPlatformApi.createUnitGalleryLink({
            ...body,
            buildingId: this.building.id
          })
        }
        await syncAdminPlatformBundle(
          mpAdminPlatformApi.getBundle,
          (bundle) => mpAdminPlatformApi.putBundle(bundle)
        )
        this.activeTab = '链接'
        if (editing) {
          this.links = unitGalleryLinksForFolder(this.folder.id)
        } else {
        }
        this.closeLinkUpload()
        uni.showToast({ title: editing ? '链接已更新' : '链接已保存', icon: 'success' })
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '保存失败', icon: 'none' })
      } finally {
        this.linkSaving = false
      }
    },
    openSchemePicker(target = 'view') {
      this.schemePickerTarget = target
      this.schemePickerValue =
        target === 'upload'
          ? normalizeUnitGalleryScheme(this.uploadScheme)
          : normalizeUnitGalleryViewScheme(this.activeScheme)
      this.schemePickerOpen = true
    },
    closeSchemePicker() {
      this.schemePickerOpen = false
    },
    selectViewScheme(scheme) {
      const next = normalizeUnitGalleryViewScheme(scheme)
      if (next === this.activeScheme) return
      this.activeScheme = next
    },
    pickScheme(scheme) {
      if (this.schemePickerTarget === 'upload') {
        this.uploadScheme = normalizeUnitGalleryScheme(scheme)
      } else {
        this.selectViewScheme(scheme)
      }
      this.schemePickerOpen = false
    },
    clearUploadForm() {
      this.uploadSlots = []
      this.uploadSpace = '客厅'
      this.uploadMaterialType = '毛坯图'
      this.uploadScheme = DEFAULT_UNIT_GALLERY_SCHEME
      this.roamLinkUrl = ''
      this.roamRemark = ''
      this.schemePickerOpen = false
    },
    openUpload() {
      this.clearUploadForm()
      this.uploadMaterialType = this.activeTab
      this.uploadScheme =
        this.activeScheme === UNIT_GALLERY_SCHEME_ALL
          ? DEFAULT_UNIT_GALLERY_SCHEME
          : this.activeScheme
      this.uploadOpen = true
    },
    closeUpload() {
      if (this.uploading) return
      this.clearUploadForm()
      this.uploadOpen = false
    },
    dismissUploadAfterSuccess() {
      this.clearUploadForm()
      this.uploadOpen = false
    },
    onRoamLinkInput(event) {
      this.roamLinkUrl = event.detail.value
    },
    onRoamRemarkInput(event) {
      this.roamRemark = event.detail.value
    },
    onUploadMaterialTypeChange(type) {
      if (this.uploadMaterialType === type) return
      this.uploadMaterialType = type
      this.uploadSlots = []
      this.roamLinkUrl = ''
      this.roamRemark = ''
    },
    pickUpload() {
      if (this.uploading) return
      const remain = this.maxUploadFiles - this.uploadSlots.length
      if (remain <= 0) return
      if (this.modalIsRoaming) return
      const type = this.uploadMaterialType
      if (type === '毛坯图' || type === '效果图') {
        this.pickImageOrVideo(remain)
        return
      }
      if (type === '平面图') {
        uni.showActionSheet({
          itemList: ['照片或视频', 'CAD 图纸（dwg/dxf）', 'PDF'],
          success: (sheet) => {
            runAfterActionSheet(() => {
              if (sheet.tapIndex === 0) this.pickImageOrVideo(remain)
              else if (sheet.tapIndex === 1) this.pickCadFiles(remain)
              else if (sheet.tapIndex === 2) this.pickPdfFiles(remain)
            })
          }
        })
        return
      }
      this.pickImageOrVideo(remain)
    },
    pickImageOrVideo(remain) {
      const appendTempFiles = (list) => {
        if (!list.length) return
        const added = []
        let skippedSize = false
        for (const file of list) {
          const path = file.tempFilePath || file.path
          const kind = mediaKindFromChooseMediaFile(file)
          const slot = {
            path,
            preview: file.thumbTempFilePath || path,
            kind,
            size: file.size
          }
          if (!unitGalleryUploadFileWithinSizeLimit(slot)) {
            skippedSize = true
            continue
          }
          added.push(slot)
        }
        if (skippedSize) {
          const hint = unitGalleryUploadSizeHint(this.uploadMaterialType)
          uni.showToast({
            title: hint ? `部分文件超过大小限制（${hint}）` : unitGalleryUploadTooLargeMessage('video'),
            icon: 'none'
          })
        }
        if (!added.length) return
        this.uploadSlots = [...this.uploadSlots, ...added].slice(0, this.maxUploadFiles)
      }
      const failChooseMedia = (err) => {
        const errMsg = String((err && err.errMsg) || '')
        if (/cancel/i.test(errMsg)) return
        this.pickVideoAlbumFallback(remain, appendTempFiles)
      }
      if (typeof uni.chooseMedia !== 'function') {
        this.pickVideoAlbumFallback(remain, appendTempFiles)
        return
      }
      openCaseSystemPage(
        'chooseMedia',
        {
          count: remain,
          mediaType: ['image', 'video'],
          sourceType: ['album', 'camera'],
          sizeType: ['original'],
          maxDuration: 60,
          success: (res) => appendTempFiles(res.tempFiles || []),
          fail: failChooseMedia
        },
        this
      )
    },
    pickVideoAlbumFallback(remain, appendTempFiles) {
      if (typeof uni.chooseVideo !== 'function') {
        this.pickImageAlbumFallback(remain, appendTempFiles)
        return
      }
      openCaseSystemPage(
        'chooseVideo',
        {
          sourceType: ['album'],
          compressed: false,
          success: (res) => {
            if (!res || !res.tempFilePath) return
            appendTempFiles([
              {
                tempFilePath: res.tempFilePath,
                thumbTempFilePath: res.thumbTempFilePath,
                fileType: 'video',
                size: res.size,
                duration: res.duration
              }
            ])
          },
          fail: (err) => {
            const errMsg = String((err && err.errMsg) || '')
            if (/cancel/i.test(errMsg)) return
            this.pickImageAlbumFallback(remain, appendTempFiles)
          }
        },
        this
      )
    },
    pickImageAlbumFallback(remain, appendTempFiles) {
      openCaseSystemPage(
        'chooseImage',
        {
          count: remain,
          sizeType: ['compressed', 'original'],
          sourceType: ['album', 'camera'],
          success: (res) => {
            const paths = res.tempFilePaths || []
            const list = paths.map((path) => ({
              tempFilePath: path,
              thumbTempFilePath: path,
              fileType: 'image'
            }))
            appendTempFiles(list)
          },
          fail: (err) => {
            const errMsg = String((err && err.errMsg) || '')
            if (/cancel/i.test(errMsg)) return
            uni.showToast({ title: '无法打开相册，请检查微信相册权限', icon: 'none' })
          }
        },
        this
      )
    },
    officeKindFromName(name = '') {
      return officeKindFromFileName(name)
    },
    pickCadFiles(remain) {
      if (typeof uni.chooseMessageFile !== 'function') {
        uni.showToast({ title: '当前环境不支持选文件', icon: 'none' })
        return
      }
      openCaseSystemPage(
        'chooseMessageFile',
        {
          count: remain,
          type: 'file',
          extension: ['dwg', 'dxf'],
          success: (res) => this.mergePickedOfficeFiles(res.tempFiles || [], { cadOnly: true })
        },
        this
      )
    },
    pickPdfFiles(remain) {
      if (typeof uni.chooseMessageFile !== 'function') {
        uni.showToast({ title: '当前环境不支持选文件', icon: 'none' })
        return
      }
      openCaseSystemPage(
        'chooseMessageFile',
        {
          count: remain,
          type: 'file',
          extension: ['pdf'],
          success: (res) => this.mergePickedOfficeFiles(res.tempFiles || [], { pdfOnly: true })
        },
        this
      )
    },
    mergePickedOfficeFiles(list, { cadOnly = false, pdfOnly = false } = {}) {
      if (!list.length) return
      const allowed = unitGalleryUploadAllowedMediaKinds(this.uploadMaterialType)
      const added = []
      for (const file of list) {
        const kind = this.officeKindFromName(file.name)
        if (!kind) continue
        if (cadOnly && kind !== 'cad') continue
        if (pdfOnly && kind !== 'pdf') continue
        if (!allowed.has(kind)) continue
        const slot = {
          path: file.path,
          preview: '',
          kind,
          name: file.name,
          size: file.size
        }
        if (!unitGalleryUploadFileWithinSizeLimit(slot)) continue
        added.push(slot)
      }
      const hadFiles = list.some((file) => {
        const kind = this.officeKindFromName(file.name)
        if (!kind) return false
        if (cadOnly && kind !== 'cad') return false
        if (pdfOnly && kind !== 'pdf') return false
        return allowed.has(kind)
      })
      if (hadFiles && !added.length && list.length) {
        uni.showToast({ title: unitGalleryUploadTooLargeMessage('pdf'), icon: 'none' })
        return
      }
      if (!added.length) {
        const hint = unitGalleryUploadFieldHint(this.uploadMaterialType)
        const msg = cadOnly
          ? '请选择 dwg 或 dxf 文件'
          : pdfOnly
            ? '请选择 PDF 文件'
            : hint
              ? `当前类型仅支持：${hint}`
              : '文件类型不支持'
        uni.showToast({ title: msg, icon: 'none' })
        return
      }
      this.uploadSlots = [...this.uploadSlots, ...added].slice(0, this.maxUploadFiles)
    },
    async submitRoamingLink() {
      if (!this.folder || !this.building) return
      const normalized = normalizeUnitGalleryLinkUrl(this.roamLinkUrl)
      if (!normalized || !/^https?:\/\/.+/i.test(normalized)) {
        uni.showToast({ title: '请输入有效漫游链接', icon: 'none' })
        return
      }
      if (this.uploading) return
      this.uploading = true
      try {
        const scheme = normalizeUnitGalleryScheme(this.uploadScheme)
        const [name] = nextUnitGallerySpaceFileNames({
          space: '',
          materialType: this.uploadMaterialType,
          existingRows: this.images,
          count: 1,
          scheme
        })
        const remark = String(this.roamRemark || '').trim().slice(0, 200)
        appendUnitGalleryImages([
          {
            id: `ugi-${Date.now()}`,
            folderId: this.folder.id,
            buildingId: this.building.id,
            materialType: this.uploadMaterialType,
            scheme: normalizeUnitGalleryScheme(this.uploadScheme),
            space: '',
            name: name || `${this.uploadMaterialType}1`,
            url: normalized,
            mediaType: 'link',
            remark,
            uploadedAt: todayUnitGalleryDate(),
            uploader: this.uploader
          }
        ])
        try {
          await mpAdminPlatformApi.putBundle(exportAdminPlatformBundle())
        } catch {
          /* 下次进入会再同步 */
        }
        await this.reloadImages()
        this.activeTab = this.uploadMaterialType
        this.dismissUploadAfterSuccess()
        uni.showToast({ title: '漫游链接已保存', icon: 'success' })
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '保存失败', icon: 'none' })
      } finally {
        this.uploading = false
      }
    },
    async submitUpload() {
      if (this.modalIsRoaming) {
        await this.submitRoamingLink()
        return
      }
      const paths = this.uploadSlots
      if (!paths.length) {
        uni.showToast({ title: '请选择要上传的文件', icon: 'none' })
        return
      }
      const allowed = unitGalleryUploadAllowedMediaKinds(this.uploadMaterialType)
      const invalid = paths.some((slot) => !allowed.has(String(slot.kind || 'image').toLowerCase()))
      if (invalid) {
        const hint = unitGalleryUploadFieldHint(this.uploadMaterialType)
        uni.showToast({ title: hint ? `当前类型仅支持：${hint}` : '文件类型不支持', icon: 'none' })
        return
      }
      if (unitGalleryMaterialNeedsSpace(this.uploadMaterialType) && !this.uploadSpace) {
        uni.showToast({ title: '请选择空间', icon: 'none' })
        return
      }
      const tooBig = paths.find((slot) => !unitGalleryUploadFileWithinSizeLimit(slot))
      if (tooBig) {
        uni.showToast({ title: unitGalleryUploadTooLargeMessage(tooBig.kind), icon: 'none' })
        return
      }
      if (this.uploading) return
      this.uploading = true
      const created = []
      const space = unitGalleryMaterialNeedsSpace(this.uploadMaterialType) ? this.uploadSpace : ''
      const scheme = normalizeUnitGalleryScheme(this.uploadScheme)
      const uploadNames = nextUnitGallerySpaceFileNames({
        space,
        materialType: this.uploadMaterialType,
        existingRows: this.images,
        count: paths.length,
        scheme
      })
      try {
        for (let i = 0; i < paths.length; i += 1) {
          const slot = paths[i]
          let localPath = slot.path
          if (slot.kind === 'image') localPath = await compressImagePath(slot.path)
          const upload = await mpEstateBuildingApi.uploadUnitGalleryImage(localPath)
          const url = unitGalleryUploadStoredUrl(upload)
          if (!url) {
            const raw = pickUnitGalleryUploadUrl(upload)
            const hint = raw ? `（接口返回：${String(raw).slice(0, 120)}）` : ''
            throw new Error(`素材未写入公有存储，无法分享，请升级小程序后重试${hint}`)
          }
          const mediaType = unitGalleryMediaTypeFromUpload(upload)
          created.push({
            id: `ugi-${Date.now()}-${i}`,
            folderId: this.folder.id,
            buildingId: this.building.id,
            materialType: this.uploadMaterialType,
            scheme: normalizeUnitGalleryScheme(this.uploadScheme),
            space,
            name: uploadNames[i],
            url,
            mediaType,
            uploadedAt: todayUnitGalleryDate(),
            uploader: this.uploader
          })
        }
        appendUnitGalleryImages(created)
        try {
          await mpAdminPlatformApi.putBundle(exportAdminPlatformBundle())
        } catch {
          /* 下次进入会再同步 */
        }
        await this.reloadImages()
        this.activeTab = this.uploadMaterialType
        this.dismissUploadAfterSuccess()
        uni.showToast({ title: '上传成功', icon: 'success' })
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '上传失败', icon: 'none' })
      } finally {
        this.uploading = false
      }
    },
    buildGallerySharePayload() {
      return buildUnitGallerySharePayload(
        this.building || {},
        this.folder || {},
        this.gallerySharePicked,
        this.unitLabel
      )
    },
    gallerySharePayloadKey(payload) {
      const p = payload || this.buildGallerySharePayload()
      const ids = this.gallerySharePicked.map((item) => String(item.id)).sort()
      return JSON.stringify({ ids, title: p.title, n: (p.sheets || []).length })
    },
    resetGalleryShareCache() {
      this._galleryShareId = ''
      this._galleryShareLink = ''
      this._gallerySharePayloadKey = ''
      this._galleryShareTitle = ''
      this._galleryShareSheets = []
      this._galleryBookingToken = ''
      this._galleryBookingKey = ''
    },
    validateGalleryShareSelection() {
      const picked = this.gallerySharePicked
      if (!picked.length) {
        uni.showToast({ title: '请选择要分享的素材', icon: 'none' })
        return null
      }
      const payload = this.buildGallerySharePayload()
      if (!payload.sheets.length) {
        const diagnostics = unitGalleryShareSelectionDiagnostics(picked)
        uni.showToast({
          title: unitGalleryShareEmptyToast(diagnostics),
          icon: 'none',
          duration: 3200
        })
        return null
      }
      return payload
    },
    async openGalleryShare() {
      if (this.sharing) return
      await this.reloadImages()
      if (!this.validateGalleryShareSelection()) return
      this.galleryShareOpen = true
      this.ensureGalleryShareCreated()
    },
    closeGalleryShare() {
      this.galleryShareOpen = false
    },
    prepareGalleryShare() {
      this.ensureGalleryShareCreated()
    },
    shareGalleryMoments() {
      uni.showToast({
        title: '请点击右上角菜单，分享到朋友圈',
        icon: 'none',
        duration: 2500
      })
    },
    async ensureGalleryShareCreated() {
      const payload = this.validateGalleryShareSelection()
      if (!payload) return false
      const payloadKey = this.gallerySharePayloadKey(payload)
      if (this._galleryShareId && this._galleryShareLink && this._gallerySharePayloadKey === payloadKey) {
        return true
      }
      this.sharing = true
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
            kind: 'unit_gallery',
            title: payload.title,
            encyclopediaShareId: shareId,
            sharer
          },
          'gallery'
        )
        if (!bookingToken) throw new Error('预约分享标识生成失败')
        this._galleryBookingToken = bookingToken
        const link = buildEncyclopediaH5Link(BASE_URL, shareId, bookingToken)
        if (!link) throw new Error('分享创建失败')
        this._galleryShareId = shareId
        this._galleryShareLink = link
        this._gallerySharePayloadKey = payloadKey
        this._galleryShareTitle = payload.title
        this._galleryShareSheets = payload.sheets
        return true
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '生成分享失败', icon: 'none' })
        return false
      } finally {
        this.sharing = false
      }
    },
    async copyGalleryShareLink() {
      const ok = await this.ensureGalleryShareCreated()
      if (!ok || !this._galleryShareLink) return
      uni.setClipboardData({
        data: this._galleryShareLink,
        success: () => {
          uni.showToast({ title: 'H5 分享链接已复制', icon: 'success' })
          this.closeGalleryShare()
        }
      })
    }
  }
}
</script>

<style scoped>
.state-page {
  padding: 48px 24px;
  align-items: center;
  justify-content: center;
  text-align: center;
  background: #ebe7e3;
}
.state-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}
.state-hint {
  display: block;
  margin-top: 10px;
  font-size: 13px;
  color: #888;
  line-height: 1.5;
}
.retry-btn {
  margin-top: 20px;
  padding: 10px 24px;
}
.page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: #ebe7e3;
}
.scroll {
  flex: 1;
  min-height: 0;
}
.hero {
  padding: 10px 16px 4px;
  background: #fff;
}
.hero-line {
  display: block;
  font-size: 13px;
  color: #333;
  line-height: 1.45;
}
.hero-sub {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #888;
}
.tabs {
  display: flex;
  background: #fff;
  border-bottom: 1px solid #eee;
  padding: 0 12px;
}
.tab {
  flex: 1;
  text-align: center;
  padding: 12px 4px;
  font-size: 14px;
  color: #666;
}
.tab.active {
  color: #e83b35;
  font-weight: 600;
  border-bottom: 2px solid #e83b35;
}
.link-panel {
  margin: 12px 12px 0;
  padding-bottom: 16px;
}
.link-card {
  margin-bottom: 14px;
  padding: 18px 16px 16px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
}
.link-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.link-type {
  font-size: 16px;
  color: #e83b35;
  font-weight: 600;
  line-height: 1.4;
}
.link-style {
  flex-shrink: 0;
  font-size: 13px;
  color: #666;
  padding: 2px 8px;
  background: #f5f5f5;
  border-radius: 4px;
}
.link-remark {
  display: block;
  margin-top: 8px;
  font-size: 14px;
  color: #333;
  line-height: 1.5;
}
.link-remark-input {
  min-height: 72px;
}
.style-picker {
  padding: 10px 12px;
  font-size: 14px;
  color: #333;
  background: #f7f8fa;
  border-radius: 8px;
  border: 1px solid #e8e8e8;
}
.link-card-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 8px;
}
.link-edit {
  flex-shrink: 0;
  color: #287cf0;
  font-size: 14px;
}
.link-url {
  display: block;
  margin-top: 12px;
  font-size: 15px;
  color: #2563eb;
  word-break: break-all;
  line-height: 1.55;
  padding: 4px 0;
}
.link-meta {
  display: block;
  margin-top: 12px;
  font-size: 13px;
  color: #999;
  line-height: 1.4;
}
.link-input {
  width: 100%;
  box-sizing: border-box;
  min-height: 96px;
  padding: 14px;
  font-size: 16px;
  line-height: 1.5;
  background: #f5f5f5;
  border-radius: 10px;
}
.scheme-filter-scroll {
  width: 100%;
  margin-bottom: 12px;
  white-space: nowrap;
}
.scheme-filter-chips {
  display: inline-flex;
  flex-direction: row;
  gap: 8px;
  padding: 0 16px 4px;
}
.scheme-filter-chip {
  flex-shrink: 0;
  padding: 6px 14px;
  border-radius: 16px;
  font-size: 13px;
  color: #666;
  background: #f0f0f0;
  border: 1px solid transparent;
}
.share-selection-hint {
  margin: 0 16px 12px;
  padding: 8px 12px;
  font-size: 12px;
  line-height: 1.45;
  color: #8c6b4a;
  background: #fff8f0;
  border-radius: 8px;
}
.scheme-filter-chip.active {
  color: #c42b2b;
  background: #fff;
  border-color: #e8b4b0;
  font-weight: 600;
}
.scheme-section {
  margin-bottom: 20px;
}
.scheme-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 16px 12px;
}
.scheme-mark {
  width: 4px;
  height: 16px;
  border-radius: 2px;
  background: #24839a;
}
.scheme-title {
  font-size: 16px;
  font-weight: 600;
  color: #222;
}
.scheme-switch {
  margin-left: auto;
  font-size: 13px;
  color: #24839a;
}
.scheme-sheet-hint {
  display: block;
  margin: 4px 0 12px;
  font-size: 12px;
  color: #999;
  text-align: center;
}
.scheme-list {
  max-height: 50vh;
  overflow-y: auto;
  margin-bottom: 12px;
}
.scheme-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 8px;
  border-bottom: 1px solid #f0f0f0;
}
.scheme-option-text.active {
  color: #c42b2b;
  font-weight: 600;
}
.scheme-option-check {
  color: #c42b2b;
  font-size: 14px;
}
.scheme-cancel {
  width: 100%;
}
.scheme-form-row {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.scheme-row-label {
  flex-shrink: 0;
  font-size: 14px;
  color: #333;
  line-height: 1.35;
}
.scheme-row-label.required::before {
  content: '*';
  color: #e85c4a;
  margin-right: 2px;
}
.scheme-picker-box {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  padding: 0 12px;
  background: #fff;
  border: 1px solid #be2d22;
  border-radius: 10px;
  box-sizing: border-box;
}
.scheme-picker-box-value {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  color: #333;
  line-height: 40px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.scheme-picker-arrow {
  flex-shrink: 0;
  margin-left: 8px;
  font-size: 12px;
  color: #8a817c;
  line-height: 40px;
}

.photo-grid {
  display: flex;
  flex-wrap: wrap;
  padding: 12px 10px 0;
  gap: 10px;
}
.photo-card {
  width: calc(50% - 5px);
  background: #fff;
  border-radius: 8px;
  padding-bottom: 10px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}
.photo-frame {
  position: relative;
}
.photo-video-shell {
  position: relative;
  width: 100%;
  height: 110px;
  background: #1a1a1a;
}
.photo-img {
  width: 100%;
  height: 110px;
  display: block;
  background: #f0ebe6;
}
.photo-play-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.12);
  pointer-events: none;
}
.photo-play-icon {
  width: 44px;
  height: 44px;
  line-height: 44px;
  text-align: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 18px;
}
.photo-doc-shell {
  position: relative;
  width: 100%;
  height: 110px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: linear-gradient(145deg, #f0ebe6 0%, #faf8f6 50%, #ebe6e1 100%);
}
.photo-doc-icon {
  width: 48px;
  height: 48px;
}
.photo-doc-label {
  font-size: 12px;
  color: #666;
}
.media-kind-tag {
  position: absolute;
  left: 8px;
  bottom: 8px;
  padding: 2px 6px;
  font-size: 10px;
  color: #fff;
  background: rgba(0, 0, 0, 0.45);
  border-radius: 4px;
  z-index: 1;
}
.media-kind-tag--light {
  color: #666;
  background: rgba(255, 255, 255, 0.88);
}
.slot-doc {
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f3f1;
}
.slot-doc-icon {
  width: 40px;
  height: 40px;
}
.slot-pdf {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  font-weight: 700;
  color: #e83b35;
  background: #faf5f2;
}
.video-player-mask {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0 calc(24px + env(safe-area-inset-bottom));
  box-sizing: border-box;
  background: rgba(0, 0, 0, 0.94);
}
.video-player {
  width: 100%;
  max-height: 72vh;
}
.video-player-close {
  margin-top: 18px;
  padding: 8px 26px;
  color: #fff;
  font-size: 15px;
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 22px;
}
.photo-check {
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
}
.photo-check.on {
  background: #e83b35;
  border-color: #e83b35;
}
.check-mark {
  color: #fff;
  font-size: 12px;
  line-height: 1;
}
.photo-roam-shell {
  width: 100%;
  height: 100%;
  min-height: 120px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #eef5ff;
}
.photo-roam-label {
  font-size: 13px;
  color: #1677ff;
}
.photo-roam-url {
  display: block;
  font-size: 11px;
  color: #1677ff;
  padding: 4px 8px 0;
  word-break: break-all;
}
.photo-roam-remark {
  display: block;
  font-size: 11px;
  color: #888;
  padding: 2px 8px 0;
}
.photo-name {
  display: block;
  font-size: 12px;
  color: #222;
  padding: 8px 8px 2px;
  word-break: break-all;
}
.photo-meta {
  display: block;
  font-size: 11px;
  color: #999;
  padding: 0 8px;
}
.photo-tag {
  display: inline-block;
  margin: 6px 8px 0;
  padding: 2px 8px;
  font-size: 10px;
  color: #e86a4a;
  background: #ffefe8;
  border-radius: 4px;
}
.empty {
  padding: 40px 16px;
  text-align: center;
  color: #999;
  font-size: 14px;
}
.footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 30;
  background: #fff;
  border-top: 1px solid #eee8e4;
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.06);
}
.footer-actions {
  display: flex;
  gap: 10px;
  padding: 10px 14px;
}
.btn {
  flex: 1;
  text-align: center;
  padding: 11px 8px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 600;
}
.btn-primary {
  background: linear-gradient(180deg, #ee5a45 0%, #e83b35 100%);
  color: #fff;
}
.btn-outline {
  background: #fff;
  color: #e83b35;
  border: 1px solid #e8a8a0;
}
.btn-ghost {
  background: #f5f5f5;
  color: #666;
}
.btn.disabled {
  opacity: 0.6;
}
.modal-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 1000;
  display: flex;
  align-items: flex-end;
}
.modal-sheet {
  width: 100%;
  max-height: 80vh;
  background: #fff;
  border-radius: 14px 14px 0 0;
  padding: 16px 16px 24px;
  box-sizing: border-box;
}
.modal-title {
  display: block;
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 14px;
}
.form-row {
  margin-bottom: 14px;
}
.form-label {
  display: block;
  font-size: 12px;
  color: #888;
  margin-bottom: 6px;
}
.form-label.required::before {
  content: '*';
  color: #e85c4a;
  margin-right: 2px;
}
.form-static {
  font-size: 14px;
  color: #222;
}
.type-radio-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 16px;
}
.type-radio,
.space-radio {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 30%;
  flex: 0 0 auto;
}
.type-radio-dot {
  width: 16px;
  height: 16px;
  border: 1px solid #ccc;
  border-radius: 50%;
  box-sizing: border-box;
  flex-shrink: 0;
}
.type-radio-dot.on {
  border-color: #b03a2e;
  border-width: 5px;
}
.type-radio-text {
  font-size: 13px;
  color: #333;
}
.type-radio-text.active {
  color: #b03a2e;
}
.space-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 12px;
}
.upload-field-block {
  margin-bottom: 8px;
}
.upload-label-row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 6px;
}
.form-label.inline-label {
  display: inline;
  margin-bottom: 0;
}
.upload-hint {
  font-size: 12px;
  color: #e85c4a;
}
.roam-field-hint {
  display: block;
  margin-bottom: 8px;
  font-size: 12px;
  color: #999;
  line-height: 1.45;
}
.roam-link-input {
  min-height: 48px;
  height: 48px;
  padding: 0 14px;
  line-height: 48px;
  font-size: 15px;
}
.upload-slots {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.upload-slot {
  width: 96px;
  height: 96px;
  border: 1px dashed #ddd;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fafafa;
  overflow: hidden;
}
.slot-img {
  width: 100%;
  height: 100%;
}
.slot-plus {
  font-size: 28px;
  color: #ccc;
}
.modal-footer {
  display: flex;
  gap: 10px;
}
.modal-footer .btn {
  flex: 1;
}
.gallery-share-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.48);
  display: flex;
  align-items: flex-end;
}
.gallery-share-sheet {
  width: 100%;
  padding: 20px 20px calc(16px + env(safe-area-inset-bottom));
  background: #fff;
  border-radius: 16px 16px 0 0;
  box-sizing: border-box;
}
.gallery-share-title {
  display: block;
  font-size: 17px;
  font-weight: 600;
  color: #222;
  text-align: center;
}
.gallery-share-file {
  display: block;
  margin-top: 10px;
  font-size: 13px;
  color: #999;
  text-align: center;
  line-height: 1.4;
}
.gallery-share-meta {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #bbb;
  text-align: center;
}
.gallery-share-channels {
  display: flex;
  justify-content: space-around;
  margin-top: 22px;
  padding: 0 8px;
}
.gallery-share-channel {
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
.gallery-share-channel::after {
  border: none;
}
.gallery-share-icon {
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
.gallery-share-icon--wechat {
  background: #eef8f0;
}
.gallery-share-img {
  width: 32px;
  height: 32px;
}
.gallery-share-cancel {
  margin: 16px 0 0;
  background: #f3f3f3;
  color: #333;
  font-size: 16px;
  line-height: 2.6;
  border-radius: 10px;
}
.gallery-share-cancel::after {
  border: none;
}
</style>