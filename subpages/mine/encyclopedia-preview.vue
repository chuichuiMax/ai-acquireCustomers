<template>
  <view v-if="article" class="page">
    <scroll-view scroll-y class="scroll">
      <view class="article">
        <text v-if="sectionTitle" class="section">{{ sectionTitle }}</text>
        <text class="content">{{ article.content || '该章节暂无正文' }}</text>
      </view>
    </scroll-view>

    <view v-if="consultant.name" class="consultant">
      <view class="consultant-main">
        <text class="consultant-name">{{ consultant.name }}</text>
        <text class="consultant-meta">{{ consultantLine }}</text>
      </view>
      <view v-if="consultant.phone" class="call-pill" @click="callPhone">
        <text class="call-icon">📞</text>
        <text class="call-num">{{ consultant.phone }}</text>
      </view>
    </view>

    <view class="foot-bar">
      <button class="foot-btn outline" @click="shareArticle">分享文章</button>
      <button class="foot-btn primary" @click="goBack">返回目录</button>
    </view>
  </view>
  <view v-else class="empty">章节不存在</view>
</template>

<script>
import { mpMeApi } from '../../apis/mp'
import {
  ENCYCLOPEDIA_ARTICLE_PREVIEW_KEY,
  ENCYCLOPEDIA_OPEN_SHARE_SHEET_KEY,
  ENCYCLOPEDIA_SHARE_SELECTION_KEY,
  sharerFromMe,
  sharerSubtitle
} from '../../utils/encyclopedia-share.mjs'

export default {
  data() {
    return {
      article: null,
      fileId: '',
      selectionKey: '',
      consultant: { name: '', role: '', branch: '', phone: '' }
    }
  },
  computed: {
    sectionTitle() {
      return (this.article && this.article.title) || ''
    },
    consultantLine() {
      return sharerSubtitle(this.consultant)
    }
  },
  async onLoad(options) {
    this.fileId = (options && options.fileId) || ''
    try {
      const raw = uni.getStorageSync(ENCYCLOPEDIA_ARTICLE_PREVIEW_KEY)
      const row = typeof raw === 'string' ? JSON.parse(raw) : raw
      if (row && (!this.fileId || String(row.fileId) === String(this.fileId))) {
        this.article = row
        this.selectionKey = String(row.selectionKey || '').trim()
      }
    } catch {
      this.article = null
    }
    const title = this.sectionTitle.replace(/\.[^.]+$/, '') || '品牌介绍'
    uni.setNavigationBarTitle({ title })
    try {
      const me = await mpMeApi.get()
      this.consultant = sharerFromMe(me)
    } catch {
      /* ignore */
    }
  },
  methods: {
    callPhone() {
      const phone = String(this.consultant.phone || '').trim()
      if (phone) uni.makePhoneCall({ phoneNumber: phone })
    },
    shareArticle() {
      try {
        if (this.fileId && this.selectionKey) {
          uni.setStorageSync(
            ENCYCLOPEDIA_SHARE_SELECTION_KEY,
            JSON.stringify({ fileId: this.fileId, keys: [this.selectionKey] })
          )
        }
        uni.setStorageSync(ENCYCLOPEDIA_OPEN_SHARE_SHEET_KEY, '1')
      } catch {
        /* ignore */
      }
      uni.navigateBack({
        delta: 1,
        fail: () => {
          if (this.fileId) {
            uni.redirectTo({ url: `/subpages/mine/encyclopedia-file?id=${encodeURIComponent(this.fileId)}` })
          }
        }
      })
    },
    goBack() {
      uni.navigateBack({ fail: () => this.fallbackCatalog() })
    },
    fallbackCatalog() {
      if (this.fileId) {
        uni.redirectTo({ url: `/subpages/mine/encyclopedia-file?id=${encodeURIComponent(this.fileId)}` })
      } else {
        uni.redirectTo({ url: '/subpages/mine/encyclopedia' })
      }
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding-bottom: calc(88px + env(safe-area-inset-bottom));
  box-sizing: border-box;
}
.scroll {
  max-height: calc(100vh - 200px);
}
.article {
  background: #fff;
  padding: 16px;
}
.section {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: #222;
  margin-bottom: 12px;
}
.content {
  display: block;
  font-size: 14px;
  color: #444;
  line-height: 1.75;
  white-space: pre-wrap;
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
.empty {
  padding: 40px;
  text-align: center;
  color: #888;
}
</style>