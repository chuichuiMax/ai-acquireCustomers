<template>
  <view class="page">
    <view v-if="loading" class="state">正在打开…</view>
    <view v-else-if="error" class="state">{{ error }}</view>
    <template v-else>
      <scroll-view scroll-y class="scroll" :show-scrollbar="false">
        <view v-if="textBlocks.length" class="article">
          <block v-for="(block, bi) in textBlocks" :key="bi">
            <text class="block" :class="block.type">{{ block.text }}</text>
          </block>
        </view>
        <view v-if="!hasShareBody" class="state empty-body">
          <text>暂无分享内容</text>
          <text class="empty-hint">请分享人重新勾选百科图片或章节后再分享</text>
        </view>
        <view v-else-if="sheets.length && !showImageContent" class="state empty-body">
          <text>图片无法展示</text>
          <text class="empty-hint">链接可能已失效，请让分享人重新生成分享</text>
        </view>
        <case-share-content
          v-else-if="showImageContent"
          :case-info="{ title: '', building: '', area: '', style: '', sharerName: '', sharerPhone: '' }"
          :cover-url="coverUrl"
          :images="galleryTailImages"
          :image-section-title="galleryImageSectionTitle"
          :show-project-card="false"
          image-loading-text="正在加载图片…"
          image-error-text="图片加载失败"
          @preview="previewImage"
        />
        <view class="footer-spacer" />
      </scroll-view>
      <view v-if="showAdvisorCard" class="share-footer">
        <estate-share-advisor-card :advisor="advisor" @call="callAdvisor" />
      </view>
      <view v-if="isDraftPreview" class="foot-bar">
        <button class="foot-btn primary" @click="goBack">{{ backLabel }}</button>
      </view>
    </template>
  </view>
</template>

<script>
import CaseShareContent from '../../components/case-share-content.vue'
import EstateShareAdvisorCard from '../../components/estate-share-advisor-card.vue'
import { mpEncyclopediaApi } from '../../apis/mp'
import { errorMessage, publicMediaUrl } from '../../utils/request'
import {
  ENCYCLOPEDIA_SHARE_PREVIEW_KEY
} from '../../utils/encyclopedia-share.mjs'
import {
  encyclopediaShareCoverUrl,
  encyclopediaShareGalleryImages,
  encyclopediaSharerToAdvisor,
  normalizeEncyclopediaSharePayload
} from '../../utils/encyclopedia-share-view.mjs'
import { estateWechatShareImageUrl } from '../../utils/estate-share.mjs'
import { DEFAULT_CASE_SHARE_COVER } from '../../utils/materials-logic.mjs'
import { advisorFromMe } from '../../utils/estate-share-advisor.mjs'
import { openCaseSystemPage } from '../../utils/share-entry.mjs'
import { mpMeApi } from '../../apis/mp'
import { buildEncyclopediaMpSharePath } from '../../utils/encyclopedia-share.mjs'

function flattenTextParts(parts) {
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
        ;(group.items || []).forEach((item) => pushTextItem(blocks, item))
      })
    } else {
      ;(part?.items || []).forEach((item) => pushTextItem(blocks, item))
    }
  })
  return blocks
}

function pushTextItem(blocks, item) {
  const title = String(item?.title || '').trim()
  const content = String(item?.content || '').trim()
  if (title) blocks.push({ type: 'h4', text: title })
  if (content) blocks.push({ type: 'p', text: content })
}

export default {
  components: { CaseShareContent, EstateShareAdvisorCard },
  data() {
    return {
      loading: true,
      error: '',
      title: '',
      textBlocks: [],
      sheets: [],
      advisor: { name: '', role: '家装顾问', branch: '', phone: '' },
      shareId: '',
      fromCatalog: false,
      isDraftPreview: false,
      shareCardCoverUrl: ''
    }
  },
  computed: {
    coverUrl() {
      return encyclopediaShareCoverUrl(this.sheets, publicMediaUrl)
    },
    galleryImages() {
      return encyclopediaShareGalleryImages(this.sheets, publicMediaUrl)
    },
    galleryTailImages() {
      return this.galleryImages.slice(1)
    },
    showAdvisorCard() {
      return Boolean(this.advisor.name || this.advisor.phone)
    },
    hasShareBody() {
      return this.textBlocks.length > 0 || this.sheets.length > 0
    },
    showImageContent() {
      return Boolean(this.coverUrl || this.galleryImages.length)
    },
    backLabel() {
      return this.fromCatalog ? '返回目录' : '返回'
    },
    galleryImageSectionTitle() {
      if (this.textBlocks.length) return '鸿扬百科'
      return ''
    }
  },
  async onLoad(options) {
    const shareId = options && options.shareId
    const mode = options && options.mode
    this.fromCatalog = options && options.from === 'catalog'
    if (mode === 'draft') {
      this.isDraftPreview = true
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
  onShow() {
    // #ifdef MP-WEIXIN
    if (typeof uni.hideHomeButton === 'function') uni.hideHomeButton()
    // #endif
  },
  onShareAppMessage() {
    const imageUrl = estateWechatShareImageUrl(this.shareCardCoverUrl) || DEFAULT_CASE_SHARE_COVER
    return {
      title: this.title || '鸿扬百科',
      path: this.shareId
        ? buildEncyclopediaMpSharePath(this.shareId)
        : '/subpages/mine/encyclopedia',
      imageUrl
    }
  },
  methods: {
    applyShareContent({ title, parts, sheets, sharer }) {
      this.title = title || '鸿扬百科'
      this.textBlocks = flattenTextParts(parts)
      this.sheets = Array.isArray(sheets) ? sheets : []
      this.advisor = encyclopediaSharerToAdvisor(sharer || {})
      this.shareCardCoverUrl = encyclopediaShareCoverUrl(this.sheets, publicMediaUrl)
      uni.setNavigationBarTitle({ title: this.title.replace(/\.[^.]+$/, '') || '鸿扬百科' })
    },
    async loadDraft() {
      try {
        const raw = uni.getStorageSync(ENCYCLOPEDIA_SHARE_PREVIEW_KEY)
        const draft = typeof raw === 'string' ? JSON.parse(raw) : raw
        const parts = draft && Array.isArray(draft.parts) ? draft.parts : []
        const sheets = draft && Array.isArray(draft.sheets) ? draft.sheets : []
        if (!parts.length && !sheets.length) throw new Error('无预览内容')
        const sharer = draft.sharer && draft.sharer.name ? draft.sharer : await this.loadLocalAdvisor()
        this.applyShareContent({
          title: draft.title,
          parts,
          sheets,
          sharer
        })
      } catch (err) {
        this.error = (err && err.message) || '预览内容已失效'
      } finally {
        this.loading = false
      }
    },
    async loadShare(shareId) {
      try {
        const data = await mpEncyclopediaApi.getShare(shareId)
        this.applyShareContent(normalizeEncyclopediaSharePayload(data))
      } catch (err) {
        this.error = errorMessage(err) || '分享不存在或已失效'
      } finally {
        this.loading = false
      }
    },
    async loadLocalAdvisor() {
      try {
        return advisorFromMe(await mpMeApi.get())
      } catch {
        return { name: '', role: '家装顾问', branch: '', phone: '' }
      }
    },
    callAdvisor(phone) {
      const number = String(phone || this.advisor.phone || '').trim()
      if (!number) return
      openCaseSystemPage('makePhoneCall', { phoneNumber: number }, this)
    },
    previewImage(index) {
      const urls = this.galleryImages.map((image) => image.previewUrl).filter(Boolean)
      if (!urls.length) return
      let current = urls[0]
      if (index >= 0) {
        current = this.galleryTailImages[index]?.previewUrl || urls[Math.min(index + 1, urls.length - 1)] || urls[0]
      }
      openCaseSystemPage('previewImage', { current, urls }, this)
    },
    goBack() {
      uni.navigateBack({ fail: () => uni.redirectTo({ url: '/subpages/mine/encyclopedia' }) })
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f5f5f5;
}
.state {
  padding: 48px 20px;
  text-align: center;
  color: #888;
  font-size: 14px;
}
.empty-body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 80px;
}
.empty-hint {
  font-size: 12px;
  color: #aaa;
  line-height: 1.6;
}
.scroll {
  height: 100vh;
  box-sizing: border-box;
}
.article {
  background: #fff;
  margin: 0;
  padding: 16px 16px 8px;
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
}
.block.h3,
.block.h4 {
  font-size: 15px;
  font-weight: 600;
}
.share-footer {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
  background: #f5f5f5;
}
.footer-spacer {
  height: calc(168px + env(safe-area-inset-bottom));
}
.foot-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  background: #fff;
  box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.06);
  box-sizing: border-box;
}
.foot-btn {
  width: 100%;
  margin: 0;
  font-size: 15px;
  line-height: 2.6;
  border-radius: 24px;
  background: #be2d22;
  color: #fff;
}
.foot-btn::after {
  border: none;
}
</style>