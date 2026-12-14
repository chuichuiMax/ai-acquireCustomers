<template>
  <view class="page">
    <view v-if="loading" class="state">正在打开…</view>
    <view v-else-if="error" class="state">{{ error }}</view>
    <block v-else>
      <scroll-view scroll-y class="scroll" :show-scrollbar="false">
        <view class="article">
          <block v-for="(block, bi) in bodyBlocks" :key="bi">
            <text v-if="block.type !== 'img'" class="block" :class="block.type">{{ block.text }}</text>
            <image v-else class="share-photo" :src="block.src" mode="widthFix" />
          </block>
        </view>
      </scroll-view>

      <view v-if="sharer.name || sharer.phone" class="consultant">
        <view class="consultant-main">
          <text class="consultant-name">{{ sharer.name }}</text>
          <text class="consultant-meta">{{ consultantLine }}</text>
        </view>
        <view v-if="sharer.phone" class="call-pill" @click="callPhone">
          <text class="call-icon">📞</text>
          <text class="call-num">{{ sharer.phone }}</text>
        </view>
      </view>

      <view class="foot-bar">
        <button class="foot-btn outline" open-type="share">分享文章</button>
        <button class="foot-btn primary" @click="goBack">{{ backLabel }}</button>
      </view>
    </block>
  </view>
</template>

<script>
import { mpEncyclopediaApi } from '../../apis/mp'
import { errorMessage, mediaUrl } from '../../utils/request'
import {
  ENCYCLOPEDIA_SHARE_PREVIEW_KEY,
  sharerFromMe,
  sharerSubtitle
} from '../../utils/encyclopedia-share.mjs'
import { mpMeApi } from '../../apis/mp'

function flattenShareParts(parts) {
  const blocks = []
  ;(parts || []).forEach((part) => {
    const partTitle = String(part?.title || '').trim()
    if (partTitle) blocks.push({ type: 'h2', text: partTitle })
    const groups = Array.isArray(part?.groups) ? part.groups : []
    if (groups.length) {
      groups.forEach((group) => {
        const gt = String(group?.title || '').trim()
        if (gt) blocks.push({ type: 'h3', text: gt })
        const gc = String(group?.content || '').trim()
        if (gc) blocks.push({ type: 'p', text: gc })
        ;(group.items || []).forEach((item) => pushItem(blocks, item))
      })
    } else {
      ;(part?.items || []).forEach((item) => pushItem(blocks, item))
    }
  })
  return blocks
}

function pushItem(blocks, item) {
  const title = String(item?.title || '').trim()
  const content = String(item?.content || '').trim()
  if (title) blocks.push({ type: 'h4', text: title })
  if (content) blocks.push({ type: 'p', text: content })
}

function flattenShareSheets(sheets) {
  const blocks = []
  ;(sheets || []).forEach((sheet) => {
    const title = String(sheet?.title || '').trim()
    const src = mediaUrl(sheet?.url)
    if (title) blocks.push({ type: 'h4', text: title })
    if (src) blocks.push({ type: 'img', src })
  })
  return blocks
}

function flattenShareOutline(parts, sheets) {
  return [...flattenShareParts(parts), ...flattenShareSheets(sheets)]
}

export default {
  data() {
    return {
      loading: true,
      error: '',
      title: '',
      bodyBlocks: [],
      sharer: { name: '', role: '', branch: '', phone: '' },
      shareId: '',
      fromCatalog: false
    }
  },
  computed: {
    consultantLine() {
      return sharerSubtitle(this.sharer)
    },
    backLabel() {
      return this.fromCatalog ? '返回目录' : '返回'
    }
  },
  async onLoad(options) {
    const shareId = options && options.shareId
    const mode = options && options.mode
    this.fromCatalog = options && options.from === 'catalog'
    if (mode === 'draft') {
      await this.loadDraft()
      return
    }
    if (!shareId) {
      this.error = '分享不存在'
      this.loading = false
      return
    }
    this.shareId = shareId
    await this.loadShare(shareId)
  },
  onShareAppMessage() {
    return {
      title: this.title || '鸿扬百科',
      path: this.shareId
        ? `/pages/mine/encyclopedia-share?shareId=${encodeURIComponent(this.shareId)}`
        : '/pages/mine/encyclopedia'
    }
  },
  methods: {
    async loadDraft() {
      try {
        const raw = uni.getStorageSync(ENCYCLOPEDIA_SHARE_PREVIEW_KEY)
        const draft = typeof raw === 'string' ? JSON.parse(raw) : raw
        const parts = draft && Array.isArray(draft.parts) ? draft.parts : []
        const sheets = draft && Array.isArray(draft.sheets) ? draft.sheets : []
        if (!parts.length && !sheets.length) throw new Error('无预览内容')
        this.title = draft.title || '鸿扬百科'
        this.bodyBlocks = flattenShareOutline(parts, sheets)
        this.sharer = draft.sharer && draft.sharer.name ? draft.sharer : await this.loadLocalSharer()
        uni.setNavigationBarTitle({ title: this.title.replace(/\.[^.]+$/, '') || '品牌介绍' })
      } catch (err) {
        this.error = (err && err.message) || '预览内容已失效'
      } finally {
        this.loading = false
      }
    },
    async loadShare(shareId) {
      try {
        const data = await mpEncyclopediaApi.getShare(shareId)
        this.title = data.title || '鸿扬百科'
        this.bodyBlocks = flattenShareOutline(data.parts, data.sheets)
        const sharer = data.sharer || {}
        this.sharer = {
          name: sharer.name || '',
          role: sharer.role || '家装顾问',
          branch: sharer.branch || '',
          phone: sharer.phone || ''
        }
        uni.setNavigationBarTitle({ title: this.title.replace(/\.[^.]+$/, '') || '鸿扬百科' })
      } catch (err) {
        this.error = errorMessage(err) || '分享不存在或已失效'
      } finally {
        this.loading = false
      }
    },
    async loadLocalSharer() {
      try {
        const me = await mpMeApi.get()
        return sharerFromMe(me)
      } catch {
        return { name: '', role: '家装顾问', branch: '', phone: '' }
      }
    },
    callPhone() {
      const phone = String(this.sharer.phone || '').trim()
      if (!phone) return
      uni.makePhoneCall({ phoneNumber: phone })
    },
    goBack() {
      uni.navigateBack({ fail: () => uni.redirectTo({ url: '/pages/mine/encyclopedia' }) })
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
  padding-bottom: calc(88px + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.state {
  padding: 48px 20px;
  text-align: center;
  color: #888;
  font-size: 14px;
}
.scroll {
  flex: 1;
  max-height: calc(100vh - 200px);
}
.article {
  background: #fff;
  margin: 0;
  padding: 16px 16px 24px;
}
.block {
  display: block;
  color: #333;
  line-height: 1.75;
  font-size: 14px;
  margin-bottom: 12px;
  white-space: pre-wrap;
}
.block.h2 {
  font-size: 17px;
  font-weight: 600;
  margin-top: 8px;
}
.share-photo {
  display: block;
  width: 100%;
  margin: 12px 0;
  border-radius: 8px;
}
.block.h3,
.block.h4 {
  font-size: 15px;
  font-weight: 600;
}
.consultant {
  margin: 12px;
  padding: 14px 16px;
  border-radius: 12px;
  background: linear-gradient(135deg, #c43d32 0%, #9a2a22 100%);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.consultant-name {
  display: block;
  font-size: 17px;
  font-weight: 600;
  color: #fff;
}
.consultant-meta {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: rgba(255, 255, 255, 0.85);
}
.call-pill {
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 22px;
  padding: 8px 12px;
  display: flex;
  align-items: center;
  gap: 6px;
}
.call-icon {
  font-size: 14px;
}
.call-num {
  font-size: 13px;
  color: #9a2a22;
  font-weight: 600;
}
.foot-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: flex;
  gap: 12px;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.06);
  box-sizing: border-box;
}
.foot-btn {
  flex: 1;
  margin: 0;
  font-size: 15px;
  line-height: 2.6;
  border-radius: 24px;
}
.foot-btn::after {
  border: none;
}
.foot-btn.outline {
  background: #fff;
  color: #be2d22;
  border: 1px solid #e8d8d5;
}
.foot-btn.primary {
  background: #be2d22;
  color: #fff;
}
</style>