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

      <view v-if="isLinkTab" class="link-panel">
        <view v-for="row in links" :key="row.id" class="link-card">
          <view class="link-card-head">
            <text class="link-type">{{ row.materialType || '链接' }}</text>
            <text v-if="row.designStyle" class="link-style">{{ row.designStyle }}</text>
          </view>
          <text v-if="row.remark" class="link-remark">{{ row.remark }}</text>
          <text class="link-url" @click.stop="copyLink(row.url)">{{ row.url }}</text>
          <view class="link-card-foot">
            <text class="link-meta">{{ row.uploader || '—' }} · {{ row.uploadedAt || '—' }}</text>
            <text class="link-edit" @click.stop="openLinkEdit(row)">编辑</text>
          </view>
        </view>
        <view v-if="!links.length" class="empty">
          <text>当前还没有链接</text>
        </view>
      </view>

      <view v-else class="select-card">
        <text class="select-line">{{ addressLine }}</text>
        <text v-if="unitLabel" class="select-sub">{{ unitLabel }}</text>
        <view class="select-toolbar">
          <text class="select-hint">勾选图片，用于生成 H5 分享页</text>
          <view class="select-actions">
            <text class="link-btn" @click="selectAll">全选</text>
            <text class="link-btn" @click="clearSelection">清空</text>
          </view>
        </view>
        <view class="select-meta">
          <text>共 {{ visibleImages.length }} 项 · 含文件名称与上传时间</text>
          <text class="selected-count">已选 {{ selectedIds.length }} 张</text>
        </view>
      </view>

      <view v-if="!isLinkTab && visibleImages.length" class="photo-grid">
        <view v-for="item in visibleImages" :key="item.id" class="photo-card">
          <view class="photo-frame" @click="onPhotoFrameClick(item)">
            <view
              v-if="isVideoItem(item)"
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
          <text class="photo-meta">上传时间：{{ item.uploadedAt || '—' }}</text>
          <text v-if="showSpaceTag(item)" class="photo-tag">{{ spaceTag(item) }}</text>
        </view>
      </view>
      <view v-else-if="!isLinkTab" class="empty">
        <text>当前分类还没有素材</text>
      </view>

      <view v-if="!isLinkTab" class="upload-tip">
        <text class="tip-icon">ⓘ</text>
        <text class="tip-text">
          {{
            activeTab === '平面图'
              ? '平面图支持上传 CAD（dwg/dxf）及图片；无需选空间。'
              : '毛坯图 / 效果图需选择空间；平面图支持 CAD 与图片。'
          }}
        </text>
      </view>
      <view class="scroll-pad" :style="{ height: scrollPadHeight + 'px' }" />
    </scroll-view>

    <view class="footer" :style="{ paddingBottom: safeBottom + 'px' }">
      <view class="footer-actions">
        <view class="btn btn-primary" @click="isLinkTab ? openLinkUpload() : openUpload()">
          {{ isLinkTab ? '+ 上传链接' : '+ 上传' }}
        </view>
        <view v-if="!isLinkTab" class="btn btn-outline" :class="{ disabled: sharing }" @click="generateH5">
          {{ sharing ? '生成中…' : '生成 H5 分享页' }}
        </view>
      </view>
    </view>

    <view v-if="linkUploadOpen" class="modal-mask" @click="closeLinkUpload">
      <view class="modal-sheet" @click.stop>
        <text class="modal-title">{{ linkEditingId ? '编辑链接' : '上传链接' }}</text>
        <view class="form-row">
          <text class="form-label required">素材类型</text>
          <scroll-view class="space-scroll" scroll-x>
            <text
              v-for="sp in linkMaterialOptions"
              :key="sp"
              class="space-chip"
              :class="{ active: linkMaterialType === sp }"
              @click="linkMaterialType = sp"
            >{{ sp }}</text>
          </scroll-view>
        </view>
        <view class="form-row">
          <text class="form-label">备注</text>
          <textarea
            class="link-input link-remark-input"
            :value="linkRemark"
            placeholder="选填"
            :maxlength="200"
            :show-confirm-bar="false"
            @input="onLinkRemarkInput"
          />
        </view>
        <view class="form-row">
          <text class="form-label">风格</text>
          <picker mode="selector" :range="designStyleOptions" @change="onLinkDesignStylePick">
            <view class="style-picker">{{ linkDesignStyle || '请选择设计风格（与案例图库一致）' }}</view>
          </picker>
        </view>
        <view class="form-row">
          <text class="form-label required">上传链接</text>
          <textarea
            class="link-input"
            :value="linkUrl"
            placeholder="https://"
            :maxlength="-1"
            :show-confirm-bar="false"
            @input="onLinkUrlInput"
          />
        </view>
        <view class="modal-footer">
          <view class="btn btn-ghost" @click="closeLinkUpload">取消</view>
          <view class="btn btn-primary" :class="{ disabled: linkSaving }" @click="submitLinkUpload">
            {{ linkSaving ? '保存中…' : '确定' }}
          </view>
        </view>
      </view>
    </view>

    <view v-if="uploadOpen" class="modal-mask" @click="closeUpload">
      <view class="modal-sheet" @click.stop>
        <text class="modal-title">
          {{ activeTab === '平面图' ? '上传平面图（图/CAD）' : '上传图片 / 视频 / 文档' }}
        </text>
        <view class="form-row">
          <text class="form-label">楼盘详细地址</text>
          <text class="form-static">{{ addressLine }}</text>
        </view>
        <view class="form-row">
          <text class="form-label required">素材类型</text>
          <text class="form-static">{{ activeTab }}</text>
        </view>
        <view v-if="activeTab !== '平面图'" class="form-row">
          <text class="form-label required">空间</text>
          <scroll-view class="space-scroll" scroll-x>
            <text
              v-for="sp in spaceOptions"
              :key="sp"
              class="space-chip"
              :class="{ active: uploadSpace === sp }"
              @click="uploadSpace = sp"
            >{{ sp }}</text>
          </scroll-view>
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
        <view class="modal-footer">
          <view class="btn btn-ghost" @click="closeUpload">取消</view>
          <view class="btn btn-primary" :class="{ disabled: uploading }" @click="submitUpload">
            {{ uploading ? '上传中…' : '确定' }}
          </view>
        </view>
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
  UNIT_GALLERY_SPACES,
  appendUnitGalleryImages,
  buildUnitGallerySharePayload,
  findUnitGalleryFolder,
  formatUnitFolderLabel,
  formatUnitGalleryAddressLine,
  todayUnitGalleryDate,
  unitGalleryLinkTimestamp,
  unitGalleryImageName,
  unitGalleryImageDisplayUrl,
  unitGalleryImagesForFolder,
  unitGalleryLinksForFolder,
  loadUnitGalleryLinks,
  saveUnitGalleryLinks,
  mergeUnitGalleryImagesFromServer,
  mergeUnitGalleryLinksFromServer,
  normalizeUnitGalleryLinkUrl,
  pickUnitGalleryUploadUrl,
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
  officeKindFromFileName
} from '../../utils/admin-platform-unit-galleries.mjs'
import { buildEncyclopediaH5Link, extractShareId } from '../../utils/encyclopedia-share.mjs'
import { DECORATION_GALLERY_STYLES } from '../../utils/decoration-gallery-styles.mjs'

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
      materialTabs: UNIT_GALLERY_FOLDER_TABS,
      linkMaterialOptions: UNIT_GALLERY_MATERIAL_TABS,
      selectedIds: [],
      uploadOpen: false,
      uploading: false,
      sharing: false,
      uploadSpace: '客厅',
      uploadSlots: [],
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
    visibleImages() {
      return this.images.filter((item) => item.materialType === this.activeTab)
    },
    isLinkTab() {
      return this.activeTab === '链接'
    }
  },
  async onLoad(options) {
    const folderId = options && options.folderId != null ? String(options.folderId) : ''
    const buildingId = options && options.id != null ? String(options.id) : ''
    this.unitLabel = options && options.unitLabel ? decodeURIComponent(String(options.unitLabel)) : ''
    try {
      await syncAdminPlatformBundle(
        () => mpAdminPlatformApi.getBundle(),
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
    } catch {
      /* 仍可读本地缓存 */
    }
    await this.loadBuilding(buildingId)
    this.folder = findUnitGalleryFolder(folderId)
    this.folderLoading = false
    try {
      const me = await mpMeApi.get()
      const emp = (me && me.employee) || {}
      this.uploader = emp.name || emp.employee_name || '当前用户'
    } catch {
      /* ignore */
    }
    await this.reloadImages()
    await this.reloadLinks()
    if (this.folder) {
      uni.setNavigationBarTitle({ title: formatUnitFolderLabel(this.folder) })
    }
  },
  async onShow() {
    markCaseSystemReturn(this)
    await syncAdminPlatformBundle(
      () => mpAdminPlatformApi.getBundle(),
      (bundle) => mpAdminPlatformApi.putBundle(bundle)
    )
    await this.reloadImages()
    await this.reloadLinks()
  },
  methods: {
    async retryLoad() {
      this.folderLoading = true
      const pages = getCurrentPages()
      const cur = pages[pages.length - 1]
      const options = (cur && cur.options) || {}
      const folderId = options.folderId != null ? String(options.folderId) : ''
      await syncAdminPlatformBundle(
        () => mpAdminPlatformApi.getBundle(),
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      this.folder = findUnitGalleryFolder(folderId)
      this.folderLoading = false
      await this.reloadImages()
      await this.reloadLinks()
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
      const visible = new Set(this.visibleImages.map((row) => row.id))
      this.selectedIds = this.selectedIds.filter((id) => visible.has(id))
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
    switchTab(tab) {
      this.activeTab = tab
      this.selectedIds = []
    },
    fileLabel(item) {
      return unitImageFileLabel(item)
    },
    spaceTag(item) {
      return unitImageSpaceTag(item)
    },
    showSpaceTag(item) {
      if (this.activeTab === '平面图') return false
      return Boolean(this.spaceTag(item))
    },
    imageSrc(item) {
      return unitGalleryImageDisplayUrl(item && item.url)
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
    },
    selectAll() {
      this.selectedIds = this.visibleImages.map((item) => item.id)
    },
    clearSelection() {
      this.selectedIds = []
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
      uni.previewImage({ urls: [src], current: src })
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
          () => mpAdminPlatformApi.getBundle(),
          (bundle) => mpAdminPlatformApi.putBundle(bundle)
        )
        this.activeTab = '链接'
        if (editing) {
          this.links = unitGalleryLinksForFolder(this.folder.id)
        } else {
          await this.reloadLinks()
        }
        this.closeLinkUpload()
        uni.showToast({ title: editing ? '链接已更新' : '链接已保存', icon: 'success' })
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '保存失败', icon: 'none' })
      } finally {
        this.linkSaving = false
      }
    },
    openUpload() {
      this.uploadSlots = []
      this.uploadSpace = '客厅'
      this.uploadOpen = true
    },
    closeUpload() {
      if (this.uploading) return
      this.uploadOpen = false
      this.uploadSlots = []
    },
    pickUpload() {
      if (this.uploading) return
      const remain = this.maxUploadFiles - this.uploadSlots.length
      if (remain <= 0) return
      const itemList =
        this.activeTab === '平面图'
          ? ['照片', 'CAD 图纸（dwg/dxf）', 'PDF / Office']
          : ['图片或视频', 'PDF / Word / Excel / PPT / CAD']
      uni.showActionSheet({
        itemList,
        success: (sheet) => {
          if (this.activeTab === '平面图') {
            if (sheet.tapIndex === 0) this.pickImageOrVideo(remain)
            else if (sheet.tapIndex === 1) this.pickCadFiles(remain)
            else if (sheet.tapIndex === 2) this.pickOfficeFiles(remain)
            return
          }
          if (sheet.tapIndex === 0) this.pickImageOrVideo(remain)
          else if (sheet.tapIndex === 1) this.pickOfficeFiles(remain, { includeCad: true })
        }
      })
    },
    pickImageOrVideo(remain) {
      openCaseSystemPage(
        'chooseMedia',
        {
          count: remain,
          mediaType: ['image', 'video'],
          sourceType: ['album', 'camera'],
          maxDuration: 120,
          success: (res) => {
            const list = res.tempFiles || []
            if (!list.length) return
            const added = list.map((file) => ({
              path: file.tempFilePath,
              preview: file.thumbTempFilePath || file.tempFilePath,
              kind: file.fileType === 'video' ? 'video' : 'image'
            }))
            this.uploadSlots = [...this.uploadSlots, ...added].slice(0, this.maxUploadFiles)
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
    pickOfficeFiles(remain, { includeCad = false } = {}) {
      if (typeof uni.chooseMessageFile !== 'function') {
        uni.showToast({ title: '当前环境不支持选文档', icon: 'none' })
        return
      }
      const extension = ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx']
      if (includeCad) extension.push('dwg', 'dxf')
      openCaseSystemPage(
        'chooseMessageFile',
        {
          count: remain,
          type: 'file',
          extension,
          success: (res) => this.mergePickedOfficeFiles(res.tempFiles || [], { includeCad })
        },
        this
      )
    },
    mergePickedOfficeFiles(list, { cadOnly = false, includeCad = false } = {}) {
      if (!list.length) return
      const added = []
      for (const file of list) {
        const kind = this.officeKindFromName(file.name)
        if (!kind) continue
        if (cadOnly && kind !== 'cad') continue
        if (!cadOnly && kind === 'cad' && !includeCad) continue
        added.push({
          path: file.path,
          preview: '',
          kind,
          name: file.name
        })
      }
      if (!added.length) {
        const msg = cadOnly
          ? '请选择 dwg 或 dxf 文件'
          : includeCad
            ? '支持 PDF/Word/Excel/PPT/CAD'
            : '仅支持 PDF/Word/Excel/PPT'
        uni.showToast({ title: msg, icon: 'none' })
        return
      }
      this.uploadSlots = [...this.uploadSlots, ...added].slice(0, this.maxUploadFiles)
    },
    async submitUpload() {
      const paths = this.uploadSlots
      if (!paths.length) {
        uni.showToast({ title: '请上传图片、视频或文档', icon: 'none' })
        return
      }
      if (this.activeTab !== '平面图' && !this.uploadSpace) {
        uni.showToast({ title: '请选择空间', icon: 'none' })
        return
      }
      if (this.uploading) return
      this.uploading = true
      const created = []
      try {
        for (let i = 0; i < paths.length; i += 1) {
          const slot = paths[i]
          let localPath = slot.path
          if (slot.kind === 'image') localPath = await compressImagePath(slot.path)
          const upload = await mpEstateBuildingApi.uploadUnitGalleryImage(localPath)
          const url = normalizeUnitGalleryStoredUrl(pickUnitGalleryUploadUrl(upload))
          if (!url) throw new Error('上传失败')
          if (!url.startsWith('/public/')) {
            throw new Error('素材未写入公有存储，无法分享，请升级服务端后重试')
          }
          const mediaType = unitGalleryMediaTypeFromUpload(upload)
          const extMap = {
            video: '.mp4',
            pdf: '.pdf',
            word: '.docx',
            excel: '.xlsx',
            ppt: '.pptx',
            cad: /\.dxf$/i.test(slot.name || '') ? '.dxf' : '.dwg',
            image: '.jpg'
          }
          const stemMap = {
            video: 'VID',
            pdf: 'PDF',
            word: 'DOC',
            excel: 'XLS',
            ppt: 'PPT',
            cad: 'CAD',
            image: 'IMG'
          }
          const ext = extMap[mediaType] || '.jpg'
          const stemPrefix = stemMap[mediaType] || 'IMG'
          const fileStem = `${stemPrefix}_${todayUnitGalleryDate().replace(/\./g, '')}_${String(i + 1).padStart(3, '0')}${ext}`
          const space = this.activeTab === '平面图' ? '' : this.uploadSpace
          created.push({
            id: `ugi-${Date.now()}-${i}`,
            folderId: this.folder.id,
            buildingId: this.building.id,
            materialType: this.activeTab,
            space,
            name: unitGalleryImageName(fileStem, space),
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
        this.closeUpload()
        uni.showToast({ title: '上传成功', icon: 'success' })
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '上传失败', icon: 'none' })
      } finally {
        this.uploading = false
      }
    },
    async generateH5() {
      if (this.sharing) return
      const picked = this.images.filter((item) => this.selectedIds.includes(item.id))
      if (!picked.length) {
        uni.showToast({ title: '请选择要分享的图片', icon: 'none' })
        return
      }
      const payload = buildUnitGallerySharePayload(
        this.building || {},
        this.folder || {},
        picked,
        this.unitLabel
      )
      if (!payload.sheets.length) {
        uni.showToast({
          title: '所选图片不是可分享的公有地址，请重新上传或先在 PC 上传',
          icon: 'none',
          duration: 3000
        })
        return
      }
      this.sharing = true
      uni.showLoading({ title: '生成分享…', mask: true })
      try {
        const saved = await mpEncyclopediaApi.createShare(payload)
        const link = buildEncyclopediaH5Link(BASE_URL, extractShareId(saved))
        if (!link) throw new Error('分享创建失败')
        await new Promise((resolve, reject) => {
          uni.setClipboardData({
            data: link,
            success: resolve,
            fail: reject
          })
        })
        uni.showModal({
          title: '分享户型图',
          content: 'H5 分享链接已复制。请在微信聊天中粘贴发送，对方在浏览器打开即可查看，无需进入小程序。',
          showCancel: false
        })
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '生成分享失败', icon: 'none' })
      } finally {
        this.sharing = false
        uni.hideLoading()
      }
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
.select-card {
  margin: 10px 12px 0;
  padding: 12px 14px;
  background: #fff;
  border-radius: 10px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.05);
}
.select-line {
  display: block;
  font-size: 13px;
  color: #222;
}
.select-sub {
  display: block;
  margin-top: 2px;
  font-size: 12px;
  color: #888;
}
.select-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
}
.select-hint {
  flex: 1;
  font-size: 12px;
  color: #666;
  line-height: 1.4;
}
.select-actions {
  display: flex;
  flex-shrink: 0;
  gap: 14px;
}
.link-btn {
  font-size: 13px;
  color: #e83b35;
}
.select-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 10px;
  font-size: 11px;
  color: #999;
  gap: 8px;
}
.selected-count {
  color: #e83b35;
  flex-shrink: 0;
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
.upload-tip {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 16px 14px;
  font-size: 11px;
  color: #999;
  line-height: 1.45;
}
.tip-icon {
  flex-shrink: 0;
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
.space-scroll {
  white-space: nowrap;
  width: 100%;
}
.space-chip {
  display: inline-block;
  margin-right: 8px;
  padding: 6px 10px;
  font-size: 12px;
  color: #666;
  background: #f5f5f5;
  border-radius: 16px;
}
.space-chip.active {
  color: #e85c4a;
  background: #fff0eb;
}
.upload-slots {
  display: flex;
  gap: 12px;
  margin: 8px 0 16px;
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
</style>