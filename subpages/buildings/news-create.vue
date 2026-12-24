<template>
  <view v-if="building" class="page">
    <view class="form-card">
      <view class="field">
        <text class="label">楼盘名称</text>
        <text class="static-value">{{ building.name }}</text>
      </view>

      <view class="field">
        <text class="label required">动态类型</text>
        <picker mode="selector" :range="newsTypeOptions" :value="newsTypeIndex" @change="onNewsTypeChange">
          <view class="picker-value" :class="{ placeholder: !newsType }">
            <text class="picker-text">{{ newsType || '请选择动态类型' }}</text>
            <text class="picker-arrow">▾</text>
          </view>
        </picker>
      </view>

      <view class="field">
        <text class="label required">上传（图片/视频）</text>
        <view class="upload-row">
          <view
            v-for="(slot, index) in mediaSlots"
            :key="index"
            class="upload-slot"
          >
            <image
              v-if="slot && slot.kind === 'image'"
              class="slot-img"
              :src="slot.path"
              mode="aspectFill"
            />
            <video
              v-else-if="slot && slot.kind === 'video'"
              class="slot-video"
              :src="slot.path"
              :show-center-play-btn="true"
              :controls="false"
              object-fit="cover"
            />
            <view v-if="slot" class="slot-remove" @click.stop="removeSlot(index)">×</view>
          </view>
          <view class="upload-slot slot-add" @click="pickMedia">
            <text class="slot-plus">+</text>
            <text class="slot-hint">添加素材</text>
          </view>
        </view>
        <text class="field-hint">可多次添加图片或视频，点击右上角可移除（图片≤20MB，视频≤80MB）</text>
      </view>

      <view class="field">
        <text class="label">动态描述</text>
        <textarea
          class="textarea"
          v-model="content"
          placeholder="请输入动态描述"
          maxlength="500"
          :auto-height="true"
        />
      </view>

      <text class="form-note">发布后将同步展示在楼盘动态列表与 H5 分享页</text>
    </view>

    <view class="preview-card">
      <view class="preview-head">
        <text class="preview-icon">👁</text>
        <text class="preview-title">发布预览 · 实时</text>
      </view>
      <text class="preview-body">
        {{ previewBody }}
      </text>
      <text class="preview-meta">
        已上传 {{ filledCount }} 个素材 · 发布人: {{ publisherLabel }}
      </text>
    </view>

    <button class="submit-btn" :loading="submitting" :disabled="submitting" @click="onSubmit">
      确定
    </button>
  </view>
  <view v-else class="empty">未找到该楼盘</view>
</template>

<script>
import { mpMeApi } from '../../apis/mp'
import {
  buildingNewsMediaUrlFromUpload,
  composeNewsAuthor,
  composePublisherPreview,
  compressImagePath,
  formatNewsPublishedAt,
  prepareNewsMediaPick
} from '../../utils/admin-platform-news.mjs'
import { errorMessage } from '../../utils/request'
import { exportAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'
import { loadBuildingsCached, publishBuildingNews } from '../../utils/admin-platform-store.mjs'
import { mpAdminPlatformApi, mpEstateBuildingApi } from '../../apis/mp'
import {
  fetchEstateBuildingById,
  findEstateBuilding,
  normalizeEstateBuildingRow
} from '../../utils/estate-buildings.mjs'
import { markCaseSystemReturn, openCaseSystemPage } from '../../utils/share-entry.mjs'
import { BUILDING_NEWS_TYPES } from '../../utils/building-news-types.mjs'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'

export default {
  data() {
    return {
      building: null,
      employee: {},
      content: '',
      newsType: '',
      newsTypeOptions: BUILDING_NEWS_TYPES,
      mediaSlots: [],
      submitting: false,
      pickingMedia: false
    }
  },
  computed: {
    newsTypeIndex() {
      const i = BUILDING_NEWS_TYPES.indexOf(this.newsType)
      return i >= 0 ? i : 0
    },
    filledCount() {
      return this.mediaSlots.length
    },
    publisherLabel() {
      return composePublisherPreview(this.building || {}, this.employee)
    },
    previewBody() {
      const text = String(this.content || '').trim()
      if (text) return text
      return '输入的动态内容将在这里实时预览，发布后客户可在楼盘动态与 H5 分享页看到'
    }
  },
  async onLoad(options) {
    const id = options && options.id != null ? String(options.id) : ''
    try {
      const raw = uni.getStorageSync(BUILDING_ROW_CACHE_KEY)
      const cached = typeof raw === 'string' ? JSON.parse(raw) : raw
      if (cached && String(cached.id) === String(id)) this.building = normalizeEstateBuildingRow(cached)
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
    try {
      const me = await mpMeApi.get()
      this.employee = (me && me.employee) || {}
    } catch {
      this.employee = {}
    }
  },
  onShow() {
    markCaseSystemReturn(this)
  },
  methods: {
    onNewsTypeChange(event) {
      const index = Number(event.detail && event.detail.value)
      this.newsType = BUILDING_NEWS_TYPES[index] || ''
    },
    pickMedia() {
      if (this.pickingMedia || this.submitting) return
      const onPickFail = () => {
        uni.showToast({ title: '无法打开相册，请检查权限', icon: 'none' })
      }
      const handleFile = async (file) => {
        if (!file || !file.tempFilePath) return
        const fileType = file.fileType === 'video' ? 'video' : 'image'
        this.pickingMedia = true
        uni.showLoading({ title: fileType === 'video' ? '处理视频…' : '处理图片…', mask: true })
        try {
          const previewPath = await prepareNewsMediaPick(file.tempFilePath, fileType)
          this.mediaSlots = [...this.mediaSlots, { kind: fileType, path: previewPath }]
        } catch (err) {
          uni.showToast({
            title: errorMessage(err) || (err && err.message) || '文件不可用',
            icon: 'none'
          })
        } finally {
          uni.hideLoading()
          this.pickingMedia = false
        }
      }
      if (typeof uni.chooseMedia === 'function') {
        openCaseSystemPage(
          'chooseMedia',
          {
            count: 1,
            mediaType: ['image', 'video'],
            sourceType: ['album', 'camera'],
            sizeType: ['compressed'],
            success: (res) => {
              const file = res.tempFiles && res.tempFiles[0]
              handleFile(file)
            },
            fail: onPickFail
          },
          this
        )
        return
      }
      openCaseSystemPage(
        'chooseImage',
        {
          count: 1,
          sizeType: ['compressed'],
          sourceType: ['album', 'camera'],
          success: async (res) => {
            const path = res.tempFilePaths && res.tempFilePaths[0]
            if (!path) return
            await handleFile({ tempFilePath: path, fileType: 'image' })
          },
          fail: onPickFail
        },
        this
      )
    },
    removeSlot(index) {
      const slots = [...this.mediaSlots]
      slots.splice(index, 1)
      this.mediaSlots = slots
    },
    async onSubmit() {
      const text = String(this.content || '').trim()
      const picked = [...this.mediaSlots]
      if (!String(this.newsType || '').trim()) {
        uni.showToast({ title: '请选择动态类型', icon: 'none' })
        return
      }
      if (!picked.length && !text) {
        uni.showToast({ title: '请上传图片/视频或填写动态描述', icon: 'none' })
        return
      }
      if (this.submitting) return
      this.submitting = true
      try {
        const mediaPreviews = []
        for (const slot of picked) {
          const uploadPath =
            slot.kind === 'video' ? slot.path : await compressImagePath(slot.path)
          const upload = await mpEstateBuildingApi.uploadBuildingNewsImage(uploadPath)
          const publicPath = buildingNewsMediaUrlFromUpload(upload)
          if (!publicPath) throw new Error('素材未写入公有存储，请升级服务端后重试')
          mediaPreviews.push(publicPath)
        }
        const author = composeNewsAuthor(this.building, this.employee)
        const { saved, mediaSaved } = publishBuildingNews(
          {
            buildingId: this.building.id,
            author,
            publishedAt: formatNewsPublishedAt(new Date()),
            content: text,
            newsType: this.newsType,
            state: '已发布',
            hasMedia: mediaPreviews.length > 0
          },
          mediaPreviews
        )
        if (!saved) {
          uni.showToast({ title: '文案保存失败', icon: 'none' })
          return
        }
        try {
          await mpAdminPlatformApi.putBundle(exportAdminPlatformBundle())
        } catch {
          /* 下次进入详情会再同步 */
        }
        if (mediaPreviews.length && !mediaSaved) {
          uni.showToast({ title: '已发布；素材未写入本地缓存', icon: 'none', duration: 2500 })
        } else {
          uni.showToast({ title: '动态已发布', icon: 'success' })
        }
        setTimeout(() => uni.navigateBack(), 400)
      } catch (err) {
        console.error(err)
        uni.showToast({
          title: errorMessage(err) || (err && err.message) || '发布失败，请检查网络后重试',
          icon: 'none',
          duration: 3000
        })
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
  padding: 12px 12px 32px;
  box-sizing: border-box;
}
.form-card,
.preview-card {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.preview-card {
  border: 1px dashed #e0d8d3;
  box-shadow: none;
}
.field {
  margin-bottom: 16px;
}
.label {
  display: block;
  font-size: 13px;
  color: #666;
  margin-bottom: 8px;
}
.label.required::before {
  content: '* ';
  color: #be2d22;
}
.static-value {
  font-size: 16px;
  font-weight: 600;
  color: #222;
}
.picker-value {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  padding: 0 12px;
  box-sizing: border-box;
  background: #fff;
  border: 1px solid #be2d22;
  border-radius: 10px;
}
.picker-text {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  line-height: 40px;
  color: #222;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picker-value.placeholder .picker-text {
  color: #b8b0aa;
  font-weight: 400;
}
.picker-arrow {
  flex-shrink: 0;
  margin-left: 8px;
  font-size: 12px;
  line-height: 40px;
  color: #8a817c;
}
.upload-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.upload-slot {
  position: relative;
  width: 96px;
  height: 96px;
  border-radius: 8px;
  border: 1px dashed #ddd5cf;
  background: #faf8f6;
  overflow: hidden;
}
.slot-add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
}
.slot-plus {
  font-size: 28px;
  color: #ccc;
  line-height: 1;
}
.slot-hint {
  font-size: 11px;
  color: #999;
}
.slot-img,
.slot-video {
  width: 100%;
  height: 100%;
}
.slot-remove {
  position: absolute;
  top: 0;
  right: 0;
  width: 22px;
  height: 22px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 16px;
  line-height: 20px;
  text-align: center;
  border-radius: 0 0 0 6px;
  z-index: 2;
}
.field-hint {
  display: block;
  margin-top: 8px;
  font-size: 11px;
  color: #aaa;
}
.textarea {
  width: 100%;
  min-height: 100px;
  padding: 10px 12px;
  font-size: 14px;
  color: #333;
  background: #faf8f6;
  border-radius: 8px;
  border: 1px solid #ebe6e1;
  box-sizing: border-box;
}
.form-note {
  display: block;
  font-size: 11px;
  color: #bbb;
  line-height: 1.5;
}
.preview-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
}
.preview-icon {
  font-size: 14px;
}
.preview-title {
  font-size: 13px;
  font-weight: 600;
  color: #444;
}
.preview-body {
  display: block;
  font-size: 13px;
  color: #666;
  line-height: 1.55;
  min-height: 48px;
}
.preview-meta {
  display: block;
  margin-top: 12px;
  font-size: 11px;
  color: #aaa;
}
.submit-btn {
  margin-top: 8px;
  background: #be2d22;
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 600;
  height: 48px;
  line-height: 48px;
}
.submit-btn::after {
  border: none;
}
.empty {
  padding: 48px 16px;
  text-align: center;
  color: #888;
}
</style>