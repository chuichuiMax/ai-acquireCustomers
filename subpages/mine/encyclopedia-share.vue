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
        <view v-else-if="sheets.length && !showShareMedia" class="state empty-body">
          <text>图片无法展示</text>
          <text class="empty-hint">链接可能已失效，请让分享人重新生成分享</text>
        </view>
        <view v-else-if="sheetOnlyLayout" class="sheet-share">
          <view class="sheet-head">
            <text v-if="textBlocks.length" class="sheet-brand">鸿扬百科</text>
            <text v-else-if="sheetProductTypeLabel" class="sheet-type-pill">{{ sheetProductTypeLabel }}</text>
            <text class="sheet-title">{{ sheetHeadTitle }}</text>
            <text v-if="sheetHeadMeta" class="sheet-head-meta">{{ sheetHeadMeta }}</text>
          </view>
          <view
            v-for="(row, index) in shareSheetRows"
            :key="row.id"
            class="sheet-block"
          >
            <image
              v-if="row.kind === 'image' && row.displayUrl"
              class="sheet-image"
              :src="row.displayUrl"
              mode="widthFix"
              show-menu-by-longpress
              @click="previewSheetImages(index)"
            />
            <video
              v-else-if="row.kind === 'video' && row.displayUrl"
              class="sheet-video"
              :src="row.displayUrl"
              controls
              object-fit="contain"
              show-center-play-btn
            />
            <view
              v-else-if="isDocumentSheet(row)"
              class="sheet-doc"
              @click="openSheetDocument(row)"
            >
              <image class="sheet-doc-icon" :src="documentIcon(row.kind)" mode="aspectFit" />
              <text class="sheet-doc-name">{{ row.title || '文档' }}</text>
              <text class="sheet-doc-action">点击查看</text>
            </view>
            <view v-else-if="row.kind === 'link' && row.rawUrl" class="sheet-link" @click="openExternalLink(row.rawUrl)">
              <text>{{ row.title || row.rawUrl }}</text>
            </view>
            <text v-if="row.title" class="sheet-caption">{{ row.title }}</text>
          </view>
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
  encyclopediaShareSheetRows,
  encyclopediaSharerToAdvisor,
  normalizeEncyclopediaSharePayload
} from '../../utils/encyclopedia-share-view.mjs'
import {
  encyclopediaDocumentIconSrc,
  isEncyclopediaDocumentKind
} from '../../utils/encyclopedia-files.mjs'
import { unitGalleryOpenDocumentFileType } from '../../utils/admin-platform-unit-galleries.mjs'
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
    shareSheetRows() {
      return encyclopediaShareSheetRows(this.sheets, publicMediaUrl)
    },
    sheetOnlyLayout() {
      return !this.textBlocks.length && this.sheets.length > 0
    },
    showShareMedia() {
      if (this.sheetOnlyLayout) {
        return this.shareSheetRows.some(
          (row) =>
            row.kind === 'image' ||
            row.kind === 'video' ||
            row.kind === 'link' ||
            (this.isDocumentSheet(row) && row.displayUrl)
        )
      }
      return this.showImageContent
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
    },
    sheetHeadTitle() {
      const raw = String(this.title || '').trim()
      if (!this.sheetOnlyLayout || !raw) return raw
      const sep = raw.includes('·') ? '·' : raw.includes(' • ') ? ' • ' : ''
      if (!sep) return raw
      const idx = raw.indexOf(sep)
      return idx >= 0 ? raw.slice(0, idx).trim() : raw
    },
    sheetProductTypeLabel() {
      if (!this.sheetOnlyLayout || this.textBlocks.length) return ''
      const raw = String(this.title || '').trim()
      const sep = raw.includes('·') ? '·' : raw.includes(' • ') ? ' • ' : ''
      if (!sep) return ''
      const idx = raw.indexOf(sep)
      return idx >= 0 ? raw.slice(idx + sep.length).trim() : ''
    },
    sheetHeadMeta() {
      if (!this.sheetOnlyLayout) return ''
      const who = String(this.advisor.name || '').trim()
      const branch = String(this.advisor.branch || '').trim()
      if (who && branch) return `分享人：${who} · ${branch}`
      if (who) return `分享人：${who}`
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
    isDocumentSheet(row) {
      return isEncyclopediaDocumentKind(row && row.kind)
    },
    documentIcon(kind) {
      return encyclopediaDocumentIconSrc(kind)
    },
    sheetImageUrls() {
      return this.shareSheetRows.filter((row) => row.kind === 'image' && row.displayUrl).map((row) => row.displayUrl)
    },
    previewSheetImages(sheetIndex) {
      const urls = this.sheetImageUrls()
      if (!urls.length) return
      const row = this.shareSheetRows[sheetIndex]
      const current = (row && row.displayUrl) || urls[0]
      openCaseSystemPage('previewImage', { current, urls }, this)
    },
    openSheetDocument(row) {
      const url = row && row.displayUrl
      if (!url) {
        uni.showToast({ title: '无法打开文档', icon: 'none' })
        return
      }
      uni.showLoading({ title: '正在打开…', mask: true })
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
            fileType: unitGalleryOpenDocumentFileType({ url: row.rawUrl, mediaType: row.kind }),
            showMenu: true
          })
        },
        fail: () => {
          uni.hideLoading()
          uni.showToast({ title: '文档打开失败', icon: 'none' })
        }
      })
    },
    openExternalLink(url) {
      const link = String(url || '').trim()
      if (!link) return
      uni.setClipboardData({
        data: link,
        success: () => uni.showToast({ title: '链接已复制，请在浏览器打开', icon: 'none' })
      })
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
.sheet-share {
  background: #fff;
}
.sheet-head {
  padding: 16px 16px 8px;
}
.sheet-brand {
  display: block;
  font-size: 12px;
  color: #999;
  margin-bottom: 6px;
}
.sheet-type-pill {
  display: inline-block;
  margin-bottom: 8px;
  padding: 2px 10px;
  font-size: 12px;
  color: #2a5ea8;
  background: #eef3fb;
  border-radius: 4px;
}
.sheet-head-meta {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #999;
  line-height: 1.5;
}
.sheet-title {
  display: block;
  font-size: 18px;
  font-weight: 600;
  color: #222;
  line-height: 1.4;
}
.sheet-block {
  padding: 0 0 12px;
}
.sheet-image {
  width: 100%;
  display: block;
  background: #f0f0f0;
}
.sheet-video {
  width: 100%;
  min-height: 220px;
  background: #111;
}
.sheet-doc {
  margin: 12px 16px 0;
  padding: 20px 16px;
  background: #f7f5f3;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.sheet-doc-icon {
  width: 48px;
  height: 48px;
}
.sheet-doc-name {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}
.sheet-doc-action {
  font-size: 12px;
  color: #b33a2e;
}
.sheet-link {
  margin: 12px 16px 0;
  padding: 14px;
  background: #faf8f6;
  border-radius: 10px;
  font-size: 14px;
  color: #2a5ea8;
}
.sheet-caption {
  display: block;
  padding: 8px 16px 0;
  font-size: 12px;
  color: #999;
  text-align: center;
}
</style>