<template>
  <view class="page">
    <view v-if="loading" class="state">正在加载证书…</view>
    <view v-else-if="error" class="state error">{{ error }}</view>
    <view v-else-if="!images.length" class="state">暂无项目经理资质证书</view>
    <scroll-view v-else scroll-y class="scroll" :show-scrollbar="false">
      <view class="top-actions">
        <text class="head-title inline">{{ pageTitle }}</text>
        <button class="share-btn" @click="openShareSheet">分享</button>
      </view>
      <image
        v-for="(src, index) in images"
        :key="index"
        class="cert-img"
        :src="src"
        mode="widthFix"
        @click="preview(index)"
      />
    </scroll-view>

    <view v-if="shareSheetOpen" class="share-mask" @click="closeShareSheet">
      <view class="share-sheet" @click.stop>
        <text class="share-sheet-title">分享资质证书</text>
        <text class="share-sheet-hint">好友将看到证书大图分享页（与案例分享一致），无需登录</text>
        <view class="share-channels">
          <button class="share-channel" open-type="share" @click="prepareWechatShare">
            <image class="share-channel-icon" src="/static/share-icons/wechat.png" mode="aspectFit" />
            <text>微信好友</text>
          </button>
          <button class="share-channel" @click="copyShareLink">
            <text class="share-channel-text">⧉</text>
            <text>复制链接</text>
          </button>
        </view>
        <button class="share-cancel" @click="closeShareSheet">取消</button>
      </view>
    </view>
  </view>
</template>

<script>
import { mpEmployeeApi, mpMeApi } from '../../apis/mp'
import { errorMessage, mediaUrl, publicMediaUrl } from '../../utils/request'
import { resolvePmShareImageUrl } from '../../utils/estate-public-share-view.mjs'
import { pmQualificationImageUrls } from '../../utils/estate-construction.mjs'
import {
  buildPmQualificationH5Link,
  buildPmWechatSharePayload
} from '../../utils/estate-share.mjs'
import { enableMpWechatShareAppMessageOnly } from '../../utils/mp-wechat-share.mjs'
import { advisorFromMe } from '../../utils/estate-share-advisor.mjs'
import { ensureEstatePersonShareToken } from '../../utils/estate-person-share-token.mjs'

export default {
  data() {
    return {
      employeeId: '',
      displayName: '',
      loading: true,
      error: '',
      images: [],
      shareSheetOpen: false,
      shareCardCoverUrl: '',
      shareContact: { sharerName: '', sharerPhone: '', sharerRole: '', sharerBranch: '' }
    }
  },
  computed: {
    pageTitle() {
      const name = String(this.displayName || '').trim()
      return name ? `${name} · 家装施工交付工程师证书` : '项目经理资质'
    }
  },
  async onLoad(options) {
    this.employeeId = options && options.employeeId ? String(options.employeeId) : ''
    this.displayName = options && options.title ? decodeURIComponent(options.title) : ''
    uni.setNavigationBarTitle({ title: '项目经理资质' })
    enableMpWechatShareAppMessageOnly()
    await this.loadImages()
  },
  onShow() {
    enableMpWechatShareAppMessageOnly()
  },
  onShareAppMessage() {
    return buildPmWechatSharePayload(
      {
        employeeId: this.employeeId,
        title: this.displayName,
        shareToken: this._estateShareToken,
        ...this.shareContact
      },
      this.pageTitle,
      { shareCardCoverUrl: this.shareCardCoverUrl || (this.images[0] || '') }
    )
  },
  methods: {
    openShareSheet() {
      this.shareSheetOpen = true
      this.ensureShareContact()
      this.prefetchShareToken()
    },
    closeShareSheet() {
      this.shareSheetOpen = false
    },
    async prepareWechatShare() {
      await this.ensureShareToken()
      this.shareSheetOpen = false
      this.ensureShareContact()
    },
    async ensureShareContact() {
      if (this.shareContact.sharerName || this.shareContact.sharerPhone) return
      try {
        const profile = await mpMeApi.get()
        const advisor = advisorFromMe(profile)
        this.shareContact = {
          sharerName: advisor.name,
          sharerPhone: advisor.phone,
          sharerRole: advisor.role,
          sharerBranch: advisor.branch
        }
      } catch {
        this.shareContact = { sharerName: '', sharerPhone: '', sharerRole: '', sharerBranch: '' }
      }
    },
    async loadImages() {
      if (!this.employeeId) {
        this.error = '缺少员工信息'
        this.loading = false
        return
      }
      this.loading = true
      this.error = ''
      try {
        const data = await mpEmployeeApi.pmQualification(this.employeeId)
        if (data?.name && !this.displayName) this.displayName = data.name
        const paths = pmQualificationImageUrls(data?.images)
        this.images = paths.map((url) => mediaUrl(url))
        const cover = paths[0] ? resolvePmShareImageUrl(paths[0], publicMediaUrl) : ''
        this.shareCardCoverUrl = cover || this.images[0] || ''
      } catch (err) {
        this.images = []
        this.error = (err && err.message) || errorMessage(err) || '加载失败'
      } finally {
        this.loading = false
      }
    },
    preview(index) {
      if (!this.images.length) return
      uni.previewImage({
        urls: this.images,
        current: this.images[index] || this.images[0]
      })
    },
    shareTokenPayload() {
      return {
        kind: 'pm',
        employee_id: this.employeeId,
        title: this.displayName,
        contact_name: this.shareContact.sharerName,
        contact_phone: this.shareContact.sharerPhone
      }
    },
    prefetchShareToken() {
      this.ensureShareContact().then(() => this.ensureShareToken())
    },
    async ensureShareToken() {
      await this.ensureShareContact()
      return ensureEstatePersonShareToken(this, this.shareTokenPayload())
    },
    async copyShareLink() {
      const shareToken = await this.ensureShareToken()
      const link = buildPmQualificationH5Link({
        employeeId: this.employeeId,
        title: this.displayName,
        shareToken,
        ...this.shareContact
      })
      if (!link || !shareToken) {
        uni.showToast({ title: '暂无法生成分享链接', icon: 'none' })
        return
      }
      uni.setClipboardData({
        data: link,
        success: () => {
          this.closeShareSheet()
          uni.showToast({ title: 'H5 链接已复制', icon: 'success' })
        }
      })
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
}
.scroll {
  height: 100vh;
  padding: 12px 12px 24px;
  box-sizing: border-box;
}
.state {
  padding: 48px 16px;
  text-align: center;
  color: #888;
  font-size: 14px;
}
.state.error {
  color: #be2d22;
}
.top-actions {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 12px;
}
.head-title {
  display: block;
  margin-bottom: 12px;
  font-size: 15px;
  font-weight: 600;
  color: #333;
  line-height: 1.5;
}
.head-title.inline {
  flex: 1;
  margin-bottom: 0;
}
.share-btn {
  flex-shrink: 0;
  margin: 0;
  padding: 6px 14px;
  font-size: 13px;
  line-height: 1.4;
  border-radius: 16px;
  background: #8b4a32;
  color: #fff;
}
.share-btn::after {
  border: none;
}
.cert-img {
  display: block;
  width: 100%;
  margin-bottom: 12px;
  border-radius: 8px;
  background: #fff;
}
.share-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.45);
  z-index: 100;
  display: flex;
  align-items: flex-end;
}
.share-sheet {
  width: 100%;
  background: #fff;
  border-radius: 16px 16px 0 0;
  padding: 18px 16px calc(16px + env(safe-area-inset-bottom));
}
.share-sheet-title {
  display: block;
  font-size: 16px;
  font-weight: 700;
  color: #222;
}
.share-sheet-hint {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #888;
}
.share-channels {
  display: flex;
  gap: 24px;
  margin-top: 18px;
  padding: 0 8px;
}
.share-channel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 0;
  margin: 0;
  background: transparent;
  font-size: 12px;
  color: #333;
}
.share-channel::after {
  border: none;
}
.share-channel-icon {
  width: 44px;
  height: 44px;
}
.share-channel-text {
  width: 44px;
  height: 44px;
  line-height: 44px;
  text-align: center;
  border-radius: 50%;
  background: #ebe7e3;
  font-size: 20px;
}
.share-cancel {
  margin-top: 16px;
  width: 100%;
  background: #ebe7e3;
  color: #333;
  font-size: 15px;
  border-radius: 10px;
}
</style>