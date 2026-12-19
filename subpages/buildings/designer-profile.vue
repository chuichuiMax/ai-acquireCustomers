<template>
  <view class="page">
    <view v-if="loading" class="state">正在加载设计师资料…</view>
    <view v-else-if="error" class="state error">{{ error }}</view>
    <scroll-view v-else-if="profile" scroll-y class="scroll" :show-scrollbar="false">
      <view class="top-actions">
        <button class="share-btn" @click="openShareSheet">分享</button>
      </view>
      <designer-profile-body
        :profile="profile"
        :designer-name="designerName"
        @open-case="openCase"
      />
    </scroll-view>

    <view v-if="shareSheetOpen" class="share-mask" @click="closeShareSheet">
      <view class="share-sheet" @click.stop>
        <text class="share-sheet-title">分享设计师</text>
        <text class="share-sheet-hint">好友将看到设计师资料页，无需登录</text>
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
import DesignerProfileBody from '../../components/designer-profile-body.vue'
import { mpEstateBuildingApi, mpMeApi } from '../../apis/mp'
import { errorMessage, mediaUrl } from '../../utils/request'
import {
  buildDesignerH5Link,
  buildDesignerWechatSharePayload
} from '../../utils/estate-share.mjs'
import { advisorFromMe } from '../../utils/estate-share-advisor.mjs'
import { enableMpWechatShareAppMessageOnly } from '../../utils/mp-wechat-share.mjs'

function remoteAsset(path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return mediaUrl(path)
}

export default {
  components: { DesignerProfileBody },
  data() {
    return {
      designerName: '',
      designerStore: '',
      loading: true,
      error: '',
      profile: null,
      shareSheetOpen: false,
      shareCardCoverUrl: '',
      shareContact: { sharerName: '', sharerPhone: '', sharerRole: '', sharerBranch: '' }
    }
  },
  computed: {
    heroImage() {
      return remoteAsset(this.profile && this.profile.thumb)
    }
  },
  async onLoad(options) {
    this.designerName = options && options.name ? decodeURIComponent(options.name) : ''
    this.designerStore = options && options.store ? decodeURIComponent(options.store) : ''
    uni.setNavigationBarTitle({
      title: this.designerName || '设计师'
    })
    enableMpWechatShareAppMessageOnly()
    await this.loadProfile()
  },
  onShow() {
    enableMpWechatShareAppMessageOnly()
  },
  onShareAppMessage() {
    return buildDesignerWechatSharePayload(
      {
        name: this.designerName,
        store: this.designerStore,
        ...this.shareContact
      },
      this.profile || {},
      { shareCardCoverUrl: this.shareCardCoverUrl || this.heroImage }
    )
  },
  methods: {
    openShareSheet() {
      this.shareSheetOpen = true
      this.ensureShareContact()
    },
    closeShareSheet() {
      this.shareSheetOpen = false
    },
    prepareWechatShare() {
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
    async loadProfile() {
      if (!this.designerName) {
        this.error = '缺少设计师姓名'
        this.loading = false
        return
      }
      this.loading = true
      this.error = ''
      try {
        const data = await mpEstateBuildingApi.getDesignerInfo({
          name: this.designerName,
          store: this.designerStore
        })
        this.profile = data?.designer || null
        if (!this.profile) this.error = '暂无设计师资料'
        else this.shareCardCoverUrl = remoteAsset(this.profile.thumb)
      } catch (err) {
        this.profile = null
        this.error = (err && err.message) || errorMessage(err) || '加载失败'
      } finally {
        this.loading = false
      }
    },
    openCase(item) {
      const url = item?.url || (this.profile && this.profile.url)
      if (!url) return
      uni.setClipboardData({
        data: url,
        success: () => {
          uni.showToast({ title: '案例链接已复制', icon: 'none' })
        }
      })
    },
    copyShareLink() {
      const link = buildDesignerH5Link({
        name: this.designerName,
        store: this.designerStore
      })
      if (!link) {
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
  background: #fff;
}
.scroll {
  height: 100vh;
}
.top-actions {
  display: flex;
  justify-content: flex-end;
  padding: 8px 12px 0;
  background: #fff;
}
.share-btn {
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
.state {
  padding: 48px 16px;
  text-align: center;
  color: #888;
  font-size: 14px;
}
.state.error {
  color: #be2d22;
}
.share-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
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
  border: none;
  font-size: 12px;
  color: #333;
  line-height: 1.2;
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
  background: #f4f1ee;
  font-size: 20px;
}
.share-cancel {
  margin-top: 16px;
  width: 100%;
  background: #f4f1ee;
  color: #333;
  font-size: 15px;
  border-radius: 10px;
}
</style>