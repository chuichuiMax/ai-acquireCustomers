<template>
  <view v-if="file" class="page">
    <view class="head-card">
      <view class="head-top">
        <text class="file-title">{{ pageTitle }}</text>
        <text
          v-if="hasContent"
          class="select-all-doc"
          @click="toggleDocumentSelect"
        >{{ documentSelectLabel }}</text>
      </view>
      <text class="file-meta">{{ file.name }} · {{ file.uploader }}</text>
    </view>

    <view v-if="!hasContent" class="empty">
      <text>{{ isGallery ? '图库还没有图片。' : '该文档暂无识别目录。' }}</text>
      <text class="sub">在 PC 鸿扬百科上传后，将与小程序列表同步展示。</text>
    </view>

    <scroll-view v-else scroll-y class="outline-scroll" :show-scrollbar="false">
      <text v-if="isGallery && galleryDescription" class="gallery-desc">{{ galleryDescription }}</text>
      <view v-for="(part, pi) in parts" :key="pi" class="part-block">
        <view class="part-head">
          <text class="part-title">{{ part.title || `第${pi + 1}部分` }}</text>
          <view
            class="part-check"
            :class="{
              on: partCheckState(pi, part) === 'all',
              partial: partCheckState(pi, part) === 'some'
            }"
            @click.stop="togglePartSelect(pi, part)"
          >
            <text v-if="partCheckState(pi, part) === 'all'">✓</text>
            <view v-else-if="partCheckState(pi, part) === 'some'" class="partial-mark" />
          </view>
        </view>
        <view
          v-for="(item, ii) in partItems(part)"
          :key="ii"
          class="outline-item"
        >
          <view
            class="check"
            :class="{ on: selected.includes(partKey(pi, ii)) }"
            @click.stop="toggleSelect(partKey(pi, ii))"
          >
            <text v-if="selected.includes(partKey(pi, ii))">✓</text>
          </view>
          <view class="outline-body" @click="openChapterPreview(pi, ii, item)">
            <text class="item-title">{{ item.title || '未命名章节' }}</text>
            <text v-if="item.content" class="item-content">{{ item.content }}</text>
          </view>
        </view>
      </view>

      <view v-if="shareSheetTabs.length" class="sheet-section">
        <text v-if="parts.length" class="sheet-section-title">文档页面</text>
        <view class="image-grid">
          <view
            v-for="(sheet, si) in shareSheetTabs"
            :key="sheetSelectKey(sheet, si)"
            class="image-card"
            @click="previewSheet(si)"
          >
            <view
              class="image-check"
              :class="{ on: selected.includes(sheetSelectKey(sheet, si)) }"
              @click.stop="toggleSelect(sheetSelectKey(sheet, si))"
            >
              <text v-if="selected.includes(sheetSelectKey(sheet, si))">✓</text>
            </view>
            <view v-if="sheetKind(sheet) === 'video'" class="image-thumb media-video-wrap">
              <video
                class="image-thumb"
                :src="encyclopediaImageUrl(sheet.url)"
                muted
                :controls="false"
                :show-center-play-btn="false"
                :show-play-btn="false"
                object-fit="cover"
              />
              <view class="media-play-mask"><text class="media-play-icon">▶</text></view>
              <text class="media-kind-tag">视频</text>
            </view>
            <view v-else-if="isDocumentKind(sheetKind(sheet))" class="image-thumb media-doc-wrap">
              <image class="media-doc-icon" :src="documentIconSrc(sheet)" mode="aspectFit" />
              <text class="media-kind-tag">{{ documentLabel(sheet) }}</text>
            </view>
            <view v-else class="image-thumb image-thumb-clip">
              <image
                class="image-thumb-long"
                :src="encyclopediaImageUrl(sheet.url)"
                mode="widthFix"
              />
            </view>
            <text class="image-name">{{ sheet.title }}</text>
          </view>
        </view>
      </view>

      <view class="list-hint">
        <text class="hint-dot">ⓘ</text>
        <text class="hint-text">{{ shareHintText }}</text>
      </view>
    </scroll-view>

    <view v-if="hasContent" class="share-fab" @click="openShareSheet">
      <text class="share-fab-icon">↑</text>
      <text class="share-fab-text">分享</text>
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
        @click.stop
      />
      <text class="video-player-close" @click.stop="closeVideoPlayer">关闭</text>
    </view>

    <view v-if="shareOpen" class="share-mask" @click="closeShareSheet">
      <view class="share-sheet" @click.stop>
        <text class="share-title">分享鸿扬百科</text>
        <text class="share-meta">已勾选 {{ selectedShareCount }} 项 · 可生成对外分享内容</text>
        <view class="share-channels">
          <button class="share-channel" open-type="share" :disabled="!hasShareSelection" @click="prepareWechatShare">
            <view class="share-icon share-icon--wechat">
              <image src="/static/share-icons/wechat.png" mode="aspectFit" class="share-img" />
            </view>
            <text>微信好友</text>
          </button>
          <button class="share-channel" :disabled="!hasShareSelection" @click="shareMoments">
            <view class="share-icon">☆</view>
            <text>朋友圈</text>
          </button>
          <button class="share-channel" :disabled="!hasShareSelection || shareCreating" @click="copyShareLink">
            <view class="share-icon">⧉</view>
            <text>复制链接</text>
          </button>
        </view>
        <view class="share-extra" @click="openPreviewDemo">
          <view class="share-extra-icon">👁</view>
          <text>预览文章正文（可演示）</text>
        </view>
        <button class="share-cancel" @click="closeShareSheet">取消</button>
      </view>
    </view>
  </view>
  <view v-else class="empty-page">文档不存在或已移除</view>
</template>

<script>
import { mpEncyclopediaApi, mpMeApi } from '../../apis/mp'
import { BASE_URL } from '../../config'
import { errorMessage, mediaUrl, publicMediaUrl } from '../../utils/request'
import { loadWikiFilesCached } from '../../utils/admin-platform-store.mjs'
import {
  fetchEncyclopediaFiles,
  normalizeWikiFile,
  wikiShareSheetTabs,
  encyclopediaImageDisplayUrl,
  encyclopediaSheetKind,
  isEncyclopediaDocumentKind,
  encyclopediaDocumentIconSrc,
  encyclopediaDocumentLabel,
  encyclopediaOpenDocumentFileType
} from '../../utils/encyclopedia-files.mjs'
import {
  buildEncyclopediaH5Link,
  buildEncyclopediaMpSharePath,
  buildEncyclopediaSharePayloadKey,
  collectEncyclopediaShareParts,
  collectEncyclopediaShareSheets,
  encyclopediaCheckState,
  encyclopediaPartCheckState,
  encyclopediaPartItemKeys,
  encyclopediaSheetKey,
  encyclopediaSheetKeys,
  ENCYCLOPEDIA_ARTICLE_PREVIEW_KEY,
  ENCYCLOPEDIA_OPEN_SHARE_SHEET_KEY,
  ENCYCLOPEDIA_SHARE_PREVIEW_KEY,
  ENCYCLOPEDIA_SHARE_SELECTION_KEY,
  extractShareId,
  sharerFromMe,
  toggleEncyclopediaPartSelection
} from '../../utils/encyclopedia-share.mjs'
import { ensureEncyclopediaMaterialBookingToken } from '../../utils/estate-person-share-token.mjs'
import { encyclopediaShareCoverUrl } from '../../utils/encyclopedia-share-view.mjs'
import { estateWechatShareImageUrl } from '../../utils/estate-share.mjs'
import { DEFAULT_CASE_SHARE_COVER } from '../../utils/materials-logic.mjs'
import { enableMpWechatShareAppMessageOnly } from '../../utils/mp-wechat-share.mjs'
const FILE_CACHE_KEY = 'encyclopedia_mp_file_cache'

export default {
  data() {
    return {
      fileId: '',
      file: null,
      selected: [],
      shareOpen: false,
      shareCreating: false,
      _shareId: '',
      _shareLink: '',
      _sharePayloadKey: '',
      videoPlayerOpen: false,
      videoPlayerSrc: ''
    }
  },
  computed: {
    pageTitle() {
      const outline = this.file && this.file.outline
      if (outline && outline.title) return outline.title
      const name = (this.file && this.file.name) || ''
      return name.replace(/\.[^.]+$/, '') || '文档目录'
    },
    parts() {
      const outline = this.file && this.file.outline
      return outline && Array.isArray(outline.parts) ? outline.parts : []
    },
    isGallery() {
      return this.file && this.file.type === 'gallery'
    },
    galleryDescription() {
      const outline = this.file && this.file.outline
      return outline && outline.description ? String(outline.description).trim() : ''
    },
    shareSheetTabs() {
      return wikiShareSheetTabs(this.file)
    },
    hasContent() {
      return this.parts.length > 0 || this.shareSheetTabs.length > 0
    },
    allSelectableKeys() {
      const partKeys = this.parts.flatMap((part, pi) =>
        encyclopediaPartItemKeys(pi, part, (row) => this.partItems(row))
      )
      return [...partKeys, ...encyclopediaSheetKeys(this.shareSheetTabs)]
    },
    selectedShareCount() {
      const allowed = new Set(this.allSelectableKeys)
      return this.selected.filter((key) => allowed.has(key)).length
    },
    hasShareSelection() {
      return this.selectedShareCount > 0
    },
    shareHintText() {
      if (this.isGallery || (!this.parts.length && this.shareSheetTabs.length)) {
        return '勾选内容后点右下「分享」；点击项可预览图片、播放视频或打开 PDF'
      }
      if (this.shareSheetTabs.length) {
        return '可勾选章节或页面图片分享；点击章节可预览正文'
      }
      return '勾选章节后点右下「分享」，或点击章节直接预览正文'
    },
    documentSelectLabel() {
      return encyclopediaCheckState(this.allSelectableKeys, this.selected) === 'all' ? '取消全选' : '全选'
    }
  },
  async onLoad(options) {
    const id = options && options.id
    this.fileId = id != null ? String(id) : ''
    this.resetShareCache()
    this.selected = []
    this.hydrateFileFromCache(id)
    if (!this.file) {
      await this.refreshFileFromServer()
    }
    if (!this.file) {
      uni.showToast({ title: '请从列表重新打开', icon: 'none' })
    }
  },
  async onShow() {
    enableMpWechatShareAppMessageOnly()
    if (this.fileId) await this.refreshFileFromServer()
    try {
      const raw = uni.getStorageSync(ENCYCLOPEDIA_SHARE_SELECTION_KEY)
      if (raw) {
        uni.removeStorageSync(ENCYCLOPEDIA_SHARE_SELECTION_KEY)
        const row = typeof raw === 'string' ? JSON.parse(raw) : raw
        const fileId = this.file && this.file.id
        if (
          row &&
          fileId != null &&
          String(row.fileId) === String(fileId) &&
          Array.isArray(row.keys) &&
          row.keys.length
        ) {
          this.selected = [...row.keys]
          this.resetShareCache()
        }
      }
      if (uni.getStorageSync(ENCYCLOPEDIA_OPEN_SHARE_SHEET_KEY) === '1') {
        uni.removeStorageSync(ENCYCLOPEDIA_OPEN_SHARE_SHEET_KEY)
        if (this.hasShareSelection) this.openShareSheet()
      }
    } catch {
      /* ignore */
    }
  },
  onShareAppMessage() {
    const title = this.pageTitle || '鸿扬百科'
    const { sheets } = this.buildSharePayload()
    const imageUrl =
      estateWechatShareImageUrl(encyclopediaShareCoverUrl(sheets, publicMediaUrl)) ||
      DEFAULT_CASE_SHARE_COVER
    const wechatPayload = (shareId) => ({
      title,
      path: buildEncyclopediaMpSharePath(shareId, this._wikiBookingToken),
      imageUrl
    })
    if (this._shareId) return wechatPayload(this._shareId)
    // 与案例库一致：等 createShare 完成后再带 shareId，禁止分享内部 encyclopedia-file 路径。
    const pending = wechatPayload('')
    return {
      ...pending,
      promise: this.ensureShareCreated().then((ok) => {
        if (ok && this._shareId) return wechatPayload(this._shareId)
        uni.showToast({ title: '分享准备失败，请重试', icon: 'none' })
        return null
      })
    }
  },
  methods: {
    hydrateFileFromCache(id) {
      try {
        const raw = uni.getStorageSync(FILE_CACHE_KEY)
        const cached = typeof raw === 'string' ? JSON.parse(raw) : raw
        if (cached && String(cached.id) === String(id)) this.file = normalizeWikiFile(cached)
      } catch {
        this.file = null
      }
      if (!this.file) {
        const fromStore = loadWikiFilesCached()
          .map(normalizeWikiFile)
          .find((row) => String(row.id) === String(id))
        if (fromStore) this.file = fromStore
      }
    },
    async refreshFileFromServer() {
      if (!this.fileId) return
      try {
        const files = await fetchEncyclopediaFiles(() => mpEncyclopediaApi.listFiles())
        const fresh = files.find((row) => String(row.id) === String(this.fileId))
        if (!fresh) return
        this.file = fresh
        try {
          uni.setStorageSync(FILE_CACHE_KEY, JSON.stringify(fresh))
        } catch {
          /* ignore */
        }
      } catch {
        /* 保留本地缓存，避免弱网空白 */
      }
    },
    resetShareCache() {
      this._shareId = ''
      this._shareLink = ''
      this._sharePayloadKey = ''
      this._wikiBookingToken = ''
      this._wikiBookingKey = ''
    },
    partItems(part) {
      if (part.groups && part.groups.length) {
        return part.groups.flatMap((g) => g.items || [])
      }
      return part.items || []
    },
    partKey(pi, ii) {
      return `${pi}-${ii}`
    },
    toggleSelect(key) {
      const set = new Set(this.selected)
      if (set.has(key)) set.delete(key)
      else set.add(key)
      this.selected = [...set]
      this.resetShareCache()
    },
    partCheckState(pi, part) {
      return encyclopediaPartCheckState(pi, part, this.selected, (row) => this.partItems(row))
    },
    togglePartSelect(pi, part) {
      this.selected = toggleEncyclopediaPartSelection(pi, part, this.selected, (row) => this.partItems(row))
      this.resetShareCache()
    },
    toggleDocumentSelect() {
      const state = encyclopediaCheckState(this.allSelectableKeys, this.selected)
      this.selected = state === 'all' ? [] : [...this.allSelectableKeys]
      this.resetShareCache()
    },
    sheetSelectKey(sheet, index) {
      return encyclopediaSheetKey(sheet, index)
    },
    sheetKind(sheet) {
      return encyclopediaSheetKind(sheet)
    },
    isDocumentKind(kind) {
      return isEncyclopediaDocumentKind(kind)
    },
    documentIconSrc(sheet) {
      return encyclopediaDocumentIconSrc(this.sheetKind(sheet))
    },
    documentLabel(sheet) {
      return encyclopediaDocumentLabel(this.sheetKind(sheet))
    },
    previewSheet(index) {
      const sheet = this.shareSheetTabs[index]
      if (!sheet) return
      const kind = this.sheetKind(sheet)
      const url = this.encyclopediaImageUrl(sheet.url)
      if (!url) {
        uni.showToast({ title: '文件地址无效', icon: 'none' })
        return
      }
      if (kind === 'video') {
        this.videoPlayerSrc = url
        this.videoPlayerOpen = true
        return
      }
      if (isEncyclopediaDocumentKind(kind)) {
        this.openGalleryDocument(url, encyclopediaOpenDocumentFileType(sheet))
        return
      }
      const imageUrls = this.shareSheetTabs
        .filter((row) => this.sheetKind(row) === 'image')
        .map((row) => this.encyclopediaImageUrl(row.url))
        .filter(Boolean)
      const current = url
      uni.previewImage({ urls: imageUrls.length ? imageUrls : [current], current })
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
    closeVideoPlayer() {
      this.videoPlayerOpen = false
      this.videoPlayerSrc = ''
    },
    encyclopediaImageUrl(url) {
      return encyclopediaImageDisplayUrl(url, publicMediaUrl, mediaUrl)
    },
    openChapterPreview(pi, ii, item) {
      if (!item || !this.file) return
      try {
        uni.setStorageSync(
          ENCYCLOPEDIA_ARTICLE_PREVIEW_KEY,
          JSON.stringify({
            fileId: this.file.id,
            selectionKey: this.partKey(pi, ii),
            title: item.title || '',
            content: item.content || ''
          })
        )
      } catch {
        /* ignore */
      }
      uni.navigateTo({
        url: `/subpages/mine/encyclopedia-preview?fileId=${encodeURIComponent(this.file.id)}`
      })
    },
    openShareSheet() {
      if (!this.hasShareSelection) {
        uni.showToast({ title: '请先勾选要分享的章节或图片', icon: 'none' })
        return
      }
      this.shareOpen = true
      this.ensureShareCreated()
    },
    buildSharePayload() {
      return {
        parts: collectEncyclopediaShareParts(this.parts, this.selected, (part) => this.partItems(part)),
        sheets: collectEncyclopediaShareSheets(this.shareSheetTabs, this.selected)
      }
    },
    closeShareSheet() {
      this.shareOpen = false
    },
    async ensureShareCreated() {
      const { parts, sheets } = this.buildSharePayload()
      if (!parts.length && !sheets.length) return false
      const payloadKey = buildEncyclopediaSharePayloadKey(this.pageTitle, parts, sheets)
      if (this._shareId && this._shareLink && this._sharePayloadKey === payloadKey) return true
      this.shareCreating = true
      try {
        const data = await mpEncyclopediaApi.createShare({
          title: this.pageTitle,
          parts,
          sheets
        })
        const shareId = extractShareId(data)
        if (!shareId) return false
        let sharer = { name: '', phone: '' }
        try {
          sharer = sharerFromMe(await mpMeApi.get({ silentAuth: true }))
        } catch {
          /* ignore */
        }
        const bookingToken = await ensureEncyclopediaMaterialBookingToken(
          this,
          {
            kind: 'encyclopedia',
            title: this.pageTitle,
            encyclopediaShareId: shareId,
            sharer
          },
          'wiki'
        )
        if (!bookingToken) {
          uni.showToast({ title: '预约分享标识生成失败', icon: 'none' })
          return false
        }
        this._wikiBookingToken = bookingToken
        this._shareId = shareId
        this._shareLink = buildEncyclopediaH5Link(BASE_URL, shareId, bookingToken)
        this._sharePayloadKey = payloadKey
        return true
      } catch (err) {
        uni.showToast({ title: errorMessage(err) || '生成分享失败', icon: 'none' })
        return false
      } finally {
        this.shareCreating = false
      }
    },
    async prepareWechatShare() {
      await this.ensureShareCreated()
    },
    shareMoments() {
      uni.showToast({
        title: '请点击右上角菜单，分享到朋友圈',
        icon: 'none',
        duration: 2500
      })
    },
    async copyShareLink() {
      const ok = await this.ensureShareCreated()
      if (!ok || !this._shareLink) return
      uni.setClipboardData({
        data: this._shareLink,
        success: () => {
          uni.showToast({ title: 'H5 分享链接已复制', icon: 'success' })
          this.closeShareSheet()
        }
      })
    },
    async openPreviewDemo() {
      const { parts, sheets } = this.buildSharePayload()
      if (!parts.length && !sheets.length) {
        uni.showToast({ title: '请先勾选章节或图片', icon: 'none' })
        return
      }
      let sharer = { name: '', role: '家装顾问', branch: '', phone: '' }
      try {
        sharer = sharerFromMe(await mpMeApi.get())
      } catch {
        /* ignore */
      }
      try {
        uni.setStorageSync(
          ENCYCLOPEDIA_SHARE_PREVIEW_KEY,
          JSON.stringify({
            title: this.pageTitle,
            parts,
            sheets,
            sharer
          })
        )
      } catch {
        uni.showToast({ title: '预览数据写入失败', icon: 'none' })
        return
      }
      this.closeShareSheet()
      uni.navigateTo({
        url: '/subpages/mine/encyclopedia-share?mode=draft&from=catalog'
      })
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 12px 12px calc(100px + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.head-card {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 12px;
}
.head-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}
.file-title {
  flex: 1;
  font-size: 17px;
  font-weight: 600;
  color: #222;
}
.select-all-doc {
  flex-shrink: 0;
  font-size: 13px;
  color: #be2d22;
  padding: 2px 0;
}
.file-meta {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #999;
}
.outline-scroll {
  max-height: calc(100vh - 160px);
}
.part-block {
  background: #fff;
  border-radius: 12px;
  padding: 12px 14px;
  margin-bottom: 10px;
}
.part-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid #f5f2ef;
}
.part-title {
  flex: 1;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}
.part-check {
  width: 22px;
  height: 22px;
  border: 1px solid #ccc;
  border-radius: 4px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #fff;
  background: #fff;
}
.part-check.on {
  background: #be2d22;
  border-color: #be2d22;
}
.part-check.partial {
  border-color: #be2d22;
}
.partial-mark {
  width: 10px;
  height: 2px;
  background: #be2d22;
  border-radius: 1px;
}
.outline-item {
  display: flex;
  gap: 10px;
  padding: 10px 0;
  border-top: 1px solid #f5f2ef;
}
.check {
  width: 20px;
  height: 20px;
  border: 1px solid #ccc;
  border-radius: 4px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #fff;
  margin-top: 2px;
}
.check.on {
  background: #be2d22;
  border-color: #be2d22;
}
.outline-body {
  flex: 1;
  min-width: 0;
}
.item-title {
  display: block;
  font-size: 14px;
  color: #333;
}
.item-content {
  margin-top: 4px;
  font-size: 12px;
  color: #888;
  line-height: 1.5;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.list-hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin: 8px 4px 16px;
}
.hint-dot {
  color: #be2d22;
  font-size: 14px;
}
.hint-text {
  flex: 1;
  font-size: 12px;
  color: #999;
  line-height: 1.5;
}
.share-fab {
  position: fixed;
  right: 16px;
  bottom: calc(24px + env(safe-area-inset-bottom));
  width: 56px;
  height: 56px;
  border-radius: 50%;
  background: #be2d22;
  box-shadow: 0 4px 14px rgba(190, 45, 34, 0.4);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 18;
}
.share-fab-icon {
  font-size: 18px;
  color: #fff;
  line-height: 1;
  transform: rotate(0deg);
}
.share-fab-text {
  font-size: 11px;
  color: #fff;
  margin-top: 2px;
}
.share-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.48);
  display: flex;
  align-items: flex-end;
}
.share-sheet {
  width: 100%;
  padding: 20px 20px calc(16px + env(safe-area-inset-bottom));
  background: #fff;
  border-radius: 16px 16px 0 0;
  box-sizing: border-box;
}
.share-title {
  display: block;
  font-size: 17px;
  font-weight: 600;
  color: #222;
  text-align: center;
}
.share-meta {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #999;
  text-align: center;
}
.share-channels {
  display: flex;
  justify-content: space-around;
  margin-top: 22px;
  padding: 0 8px;
}
.share-channel {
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
}
.share-channel::after {
  border: none;
}
.share-icon {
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
.share-icon--wechat {
  background: #eef8f0;
}
.share-img {
  width: 32px;
  height: 32px;
}
.share-extra {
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
.share-extra-icon {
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
.share-cancel {
  margin: 16px 0 0;
  background: #f3f3f3;
  color: #333;
  font-size: 16px;
  line-height: 2.6;
  border-radius: 10px;
}
.share-cancel::after {
  border: none;
}
.empty,
.empty-page {
  padding: 40px 16px;
  text-align: center;
  color: #888;
  font-size: 14px;
  line-height: 1.6;
}
.sub {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #aaa;
}
.gallery-desc {
  display: block;
  margin-bottom: 10px;
  padding: 10px 12px;
  background: #fff;
  border-radius: 10px;
  font-size: 13px;
  color: #666;
  line-height: 1.5;
}
.sheet-section {
  margin-top: 4px;
}
.sheet-section-title {
  display: block;
  margin-bottom: 8px;
  padding: 0 2px;
  font-size: 13px;
  font-weight: 600;
  color: #555;
}
.image-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.image-card {
  position: relative;
  width: calc(50% - 5px);
  background: #fff;
  border-radius: 10px;
  overflow: hidden;
  box-sizing: border-box;
}
.image-check {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 2;
  width: 22px;
  height: 22px;
  border: 1px solid #ccc;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #fff;
  background: rgba(255, 255, 255, 0.92);
}
.image-check.on {
  background: #be2d22;
  border-color: #be2d22;
}
.image-thumb {
  display: block;
  width: 100%;
  aspect-ratio: 3 / 4;
  background: #f0eeeb;
}

/** 长图缩略：3:4 视窗 + 顶部裁切（与 PC 图库卡片一致） */
.image-thumb-clip {
  overflow: hidden;
  aspect-ratio: 3 / 4;
  height: auto;
}

.image-thumb-long {
  width: 100%;
  display: block;
}
.image-name {
  display: block;
  padding: 8px 10px;
  font-size: 12px;
  color: #444;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.media-video-wrap,
.media-doc-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 3 / 4;
  min-height: 160px;
  background: #2a2a2a;
}
.media-doc-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #f0e8e4 0%, #faf7f4 50%, #ebe3de 100%);
}
.media-doc-icon {
  width: 52px;
  height: 52px;
}
.media-play-mask {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.15);
  pointer-events: none;
}
.media-play-icon {
  width: 40px;
  height: 40px;
  line-height: 40px;
  text-align: center;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 16px;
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
.media-doc-wrap .media-kind-tag {
  color: #666;
  background: rgba(255, 255, 255, 0.85);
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
</style>