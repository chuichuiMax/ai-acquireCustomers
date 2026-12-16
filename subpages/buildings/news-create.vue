<template>
  <view v-if="building" class="page">
    <view class="form-card">
      <view class="field">
        <text class="label">楼盘名称</text>
        <text class="static-value">{{ building.name }}</text>
      </view>

      <view class="field">
        <text class="label required">上传（图片/视频）</text>
        <view class="upload-row">
          <view
            v-for="(slot, index) in imageSlots"
            :key="index"
            class="upload-slot"
            @click="onSlotTap(index)"
          >
            <image v-if="slot" class="slot-img" :src="slot" mode="aspectFill" />
            <view v-if="slot" class="slot-remove" @click.stop="removeSlot(index)">×</view>
            <view v-else class="slot-empty">
              <text class="slot-plus">+</text>
              <text class="slot-hint">添加图片</text>
            </view>
          </view>
        </view>
        <text class="field-hint">最多上传 {{ maxImages }} 张，点击图片右上角可移除</text>
      </view>

      <view class="field">
        <text class="label">楼盘信息</text>
        <textarea
          class="textarea"
          v-model="content"
          placeholder="请输入楼盘动态信息"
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
        已上传 {{ filledCount }} 张图片 · 发布人: {{ publisherLabel }}
      </text>
    </view>

    <button class="submit-btn" :loading="submitting" :disabled="submitting" @click="onSubmit">
      确定
    </button>
  </view>
  <view v-else class="empty">未找到该楼盘</view>
</template>

<script>
import { mpContentApi, mpMeApi } from '../../apis/mp'
import {
  composeNewsAuthor,
  composePublisherPreview,
  compressImagePath,
  formatNewsPublishedAt,
} from '../../utils/admin-platform-news.mjs'
import { uploadCoverFilePath } from '../../utils/mp-upload-cover.mjs'
import { errorMessage } from '../../utils/request'
import { loadBuildingsCached, publishBuildingNews } from '../../utils/admin-platform-store.mjs'
import { mpEstateBuildingApi } from '../../apis/mp'
import {
  fetchEstateBuildingById,
  findEstateBuilding,
  normalizeEstateBuildingRow
} from '../../utils/estate-buildings.mjs'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'

const MAX_IMAGES = 3

export default {
  data() {
    return {
      building: null,
      employee: {},
      content: '',
      imageSlots: [null, null, null],
      submitting: false,
      maxImages: MAX_IMAGES
    }
  },
  computed: {
    filledCount() {
      return this.imageSlots.filter(Boolean).length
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
  methods: {
    onSlotTap(index) {
      if (!this.imageSlots[index]) this.pickImage(index)
    },
    pickImage(index) {
      if (index >= MAX_IMAGES) return
      const remain = MAX_IMAGES - this.filledCount
      uni.chooseImage({
        count: Math.min(remain, 1),
        sizeType: ['compressed'],
        sourceType: ['album', 'camera'],
        success: (res) => {
          const path = res.tempFilePaths && res.tempFilePaths[0]
          if (!path) return
          const slots = [...this.imageSlots]
          let target = index
          if (!slots[target]) {
            slots[target] = path
          } else {
            const empty = slots.findIndex((s) => !s)
            if (empty === -1) return
            target = empty
            slots[target] = path
          }
          this.imageSlots = slots
        },
        fail: () => {
          uni.showToast({ title: '无法打开相册，请检查权限', icon: 'none' })
        }
      })
    },
    removeSlot(index) {
      const slots = [...this.imageSlots]
      slots[index] = null
      this.imageSlots = slots
    },
    async onSubmit() {
      const text = String(this.content || '').trim()
      const picked = this.imageSlots.filter(Boolean)
      if (!picked.length && !text) {
        uni.showToast({ title: '请上传图片或填写楼盘信息', icon: 'none' })
        return
      }
      if (this.submitting) return
      this.submitting = true
      try {
        const mediaPreviews = []
        for (const path of picked) {
          const compressed = await compressImagePath(path)
          const filePath = await uploadCoverFilePath(
            mpContentApi.uploadCover.bind(mpContentApi),
            compressed,
            'building-news',
            'uploads'
          )
          mediaPreviews.push(filePath)
        }
        const author = composeNewsAuthor(this.building, this.employee)
        const { saved, mediaSaved } = publishBuildingNews(
          {
            buildingId: this.building.id,
            author,
            publishedAt: formatNewsPublishedAt(new Date()),
            content: text || '这里是一线更新动态时自定义录入的文案',
            state: '已发布',
            hasMedia: mediaPreviews.length > 0
          },
          mediaPreviews
        )
        if (!saved) {
          uni.showToast({ title: '文案保存失败', icon: 'none' })
          return
        }
        if (mediaPreviews.length && !mediaSaved) {
          uni.showToast({ title: '已发布；图片未写入本地缓存', icon: 'none', duration: 2500 })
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
.slot-empty {
  width: 100%;
  height: 100%;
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
.slot-img {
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