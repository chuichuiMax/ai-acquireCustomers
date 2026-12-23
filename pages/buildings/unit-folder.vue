<template>
  <view v-if="folder" class="page">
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

      <view class="select-card">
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
          <text>共 {{ visibleImages.length }} 张 · 含文件名称与上传时间</text>
          <text class="selected-count">已选 {{ selectedIds.length }} 张</text>
        </view>
      </view>

      <view v-if="visibleImages.length" class="photo-grid">
        <view v-for="item in visibleImages" :key="item.id" class="photo-card">
          <view class="photo-frame" @click="toggleSelect(item.id)">
            <image class="photo-img" :src="imageSrc(item)" mode="aspectFill" @click.stop="preview(item)" />
            <view class="photo-check" :class="{ on: isSelected(item.id) }" @click.stop="toggleSelect(item.id)">
              <text v-if="isSelected(item.id)" class="check-mark">✓</text>
            </view>
          </view>
          <text class="photo-name">{{ fileLabel(item) }}</text>
          <text class="photo-meta">上传时间：{{ item.uploadedAt || '—' }}</text>
          <text v-if="showSpaceTag(item)" class="photo-tag">{{ spaceTag(item) }}</text>
        </view>
      </view>
      <view v-else class="empty">
        <text>当前分类还没有图片</text>
      </view>

      <view class="upload-tip">
        <text class="tip-icon">ⓘ</text>
        <text class="tip-text">点击底部「上传」：毛坯图 / 效果图需选择空间，平面图不显示空间选项。</text>
      </view>
      <view class="scroll-pad" :style="{ height: scrollPadHeight + 'px' }" />
    </scroll-view>

    <view class="footer" :style="{ paddingBottom: safeBottom + 'px' }">
      <view class="footer-actions">
        <view class="btn btn-primary" @click="openUpload">+ 上传</view>
        <view class="btn btn-outline" @click="generateH5">生成 H5 分享页</view>
      </view>
    </view>

    <view v-if="uploadOpen" class="modal-mask" @click="closeUpload">
      <view class="modal-sheet" @click.stop>
        <text class="modal-title">上传图片</text>
        <view class="form-row">
          <text class="form-label">楼盘详细地址</text>
          <text class="form-static">{{ addressLine }}</text>
        </view>
        <view class="form-row">
          <text class="form-label required">素材类型</text>
          <text class="form-static">{{ activeTab }}</text>
        </view>
        <view v-if="needsUploadSpace" class="form-row">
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
          <view
            v-for="(slot, index) in uploadSlots"
            :key="index"
            class="upload-slot"
            @click="pickUpload(index)"
          >
            <image v-if="slot" class="slot-img" :src="slot" mode="aspectFill" />
            <text v-else class="slot-plus">+</text>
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
  </view>
</template>

<script>
import { BASE_URL } from '../../config'
import { mpAdminPlatformApi, mpContentApi, mpEstateBuildingApi, mpMeApi } from '../../apis/mp'
import { compressImagePath } from '../../utils/admin-platform-news.mjs'
import { resolveAdminPublicAsset } from '../../utils/admin-platform-buildings.mjs'
import {
  fetchEstateBuildingById,
  findEstateBuilding,
  normalizeEstateBuildingRow
} from '../../utils/estate-buildings.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'
import { syncAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'
import {
  UNIT_GALLERY_MATERIAL_TABS,
  UNIT_GALLERY_SPACES,
  unitGalleryMaterialNeedsSpace,
  appendUnitGalleryImages,
  buildUnitGalleryH5ShareLink,
  findUnitGalleryFolder,
  formatUnitFolderLabel,
  formatUnitGalleryAddressLine,
  todayUnitGalleryDate,
  DEFAULT_UNIT_GALLERY_SCHEME,
  nextUnitGallerySpaceFileNames,
  unitGalleryImagesForFolder,
  unitImageFileLabel,
  unitImageSpaceTag
} from '../../utils/admin-platform-unit-galleries.mjs'

const FOOTER_ACTION_HEIGHT = 58

export default {
  data() {
    return {
      building: null,
      folder: null,
      unitLabel: '',
      images: [],
      activeTab: '毛坯图',
      materialTabs: UNIT_GALLERY_MATERIAL_TABS,
      selectedIds: [],
      uploadOpen: false,
      uploading: false,
      uploadSpace: '客厅',
      uploadSlots: [null, null],
      spaceOptions: UNIT_GALLERY_SPACES,
      uploader: '当前用户',
      safeBottom: 0,
      scrollPadHeight: FOOTER_ACTION_HEIGHT + 24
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
    needsUploadSpace() {
      return unitGalleryMaterialNeedsSpace(this.activeTab)
    }
  },
  async onLoad(options) {
    const folderId = options && options.folderId != null ? String(options.folderId) : ''
    const buildingId = options && options.id != null ? String(options.id) : ''
    this.unitLabel = options && options.unitLabel ? decodeURIComponent(String(options.unitLabel)) : ''
    await syncAdminPlatformBundle(
      () => mpAdminPlatformApi.getBundle(),
      (bundle) => mpAdminPlatformApi.putBundle(bundle)
    )
    this.folder = findUnitGalleryFolder(folderId)
    await this.loadBuilding(buildingId)
    try {
      const me = await mpMeApi.get()
      const emp = (me && me.employee) || {}
      this.uploader = emp.name || emp.employee_name || '当前用户'
    } catch {
      /* ignore */
    }
    this.reloadImages()
    if (this.folder) {
      uni.setNavigationBarTitle({ title: formatUnitFolderLabel(this.folder) })
    }
  },
  onShow() {
    this.reloadImages()
  },
  methods: {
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
    reloadImages() {
      if (!this.folder) return
      this.images = unitGalleryImagesForFolder(this.folder.id)
      const visible = new Set(this.visibleImages.map((row) => row.id))
      this.selectedIds = this.selectedIds.filter((id) => visible.has(id))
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
      if (!unitGalleryMaterialNeedsSpace(this.activeTab)) return false
      return Boolean(this.spaceTag(item))
    },
    imageSrc(item) {
      const url = String((item && item.url) || '').trim()
      if (!url) return ''
      if (url.startsWith('data:') || url.startsWith('wxfile://')) return url
      if (url.startsWith('/static/')) return url
      return resolveAdminPublicAsset(url, BASE_URL)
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
    preview(item) {
      const src = this.imageSrc(item)
      if (!src) return
      uni.previewImage({ urls: [src], current: src })
    },
    openUpload() {
      this.uploadSlots = [null, null]
      this.uploadSpace = '客厅'
      this.uploadOpen = true
    },
    closeUpload() {
      if (this.uploading) return
      this.uploadOpen = false
      this.uploadSlots = [null, null]
    },
    pickUpload(index) {
      if (this.uploading) return
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const path = res.tempFilePaths && res.tempFilePaths[0]
          if (!path) return
          const slots = [...this.uploadSlots]
          slots[index] = path
          this.uploadSlots = slots
        }
      })
    },
    async submitUpload() {
      const paths = this.uploadSlots.filter(Boolean)
      if (!paths.length) {
        uni.showToast({ title: '请上传图片', icon: 'none' })
        return
      }
      if (unitGalleryMaterialNeedsSpace(this.activeTab) && !this.uploadSpace) {
        uni.showToast({ title: '请选择空间', icon: 'none' })
        return
      }
      if (this.uploading) return
      this.uploading = true
      const created = []
      const space = unitGalleryMaterialNeedsSpace(this.activeTab) ? this.uploadSpace : ''
      const uploadNames = nextUnitGallerySpaceFileNames({
        space,
        materialType: this.activeTab,
        existingRows: this.images,
        count: paths.length,
        scheme: DEFAULT_UNIT_GALLERY_SCHEME
      })
      try {
        for (let i = 0; i < paths.length; i += 1) {
          const localPath = await compressImagePath(paths[i])
          const upload = await mpContentApi.uploadCover(localPath, 'building-unit', 'uploads')
          const url =
            (upload && (upload.image_url || upload.url || upload.path)) ||
            (upload && upload.data && (upload.data.image_url || upload.data.url)) ||
            ''
          if (!url) throw new Error('上传失败')
          created.push({
            id: `ugi-${Date.now()}-${i}`,
            folderId: this.folder.id,
            buildingId: this.building.id,
            materialType: this.activeTab,
            space,
            name: uploadNames[i],
            url,
            uploadedAt: todayUnitGalleryDate(),
            uploader: this.uploader
          })
        }
        appendUnitGalleryImages(created)
        this.reloadImages()
        this.closeUpload()
        uni.showToast({ title: '上传成功', icon: 'success' })
      } catch (err) {
        uni.showToast({ title: (err && err.message) || '上传失败', icon: 'none' })
      } finally {
        this.uploading = false
      }
    },
    generateH5() {
      const picked = this.visibleImages.filter((item) => this.selectedIds.includes(item.id))
      if (!picked.length) {
        uni.showToast({ title: '请选择要分享的图片', icon: 'none' })
        return
      }
      const link = buildUnitGalleryH5ShareLink(
        this.building,
        this.folder,
        picked.map((row) => row.id),
        BASE_URL
      )
      uni.setClipboardData({
        data: link,
        success: () => {
          uni.showToast({ title: 'H5 链接已复制', icon: 'success' })
        }
      })
    }
  }
}
</script>

<style scoped>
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
.photo-img {
  width: 100%;
  height: 110px;
  display: block;
  background: #f0ebe6;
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