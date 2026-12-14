<template>
  <view class="page">
    <view v-if="loading" class="state">正在加载设计师资料…</view>
    <view v-else-if="error" class="state error">{{ error }}</view>
    <scroll-view v-else-if="profile" scroll-y class="scroll" :show-scrollbar="false">
      <view class="hero">
        <image
          v-if="heroImage"
          class="hero-img"
          :src="heroImage"
          mode="aspectFill"
        />
        <view class="hero-mask" />
        <view class="hero-body">
          <view class="hero-name-row">
            <text class="hero-name">{{ profile.title || designerName }}</text>
            <text v-if="profile.level_name" class="hero-level">{{ profile.level_name }}</text>
          </view>
          <view class="badge-row">
            <text v-if="experienceLabel" class="badge">{{ experienceLabel }}</text>
            <text v-if="caseCountLabel" class="badge badge-alt">{{ caseCountLabel }}</text>
          </view>
          <text v-if="profile.store_name" class="hero-store">{{ profile.store_name }}</text>
          <view v-if="styleTags.length" class="tag-row">
            <text v-for="(tag, index) in styleTags" :key="index" class="style-tag">{{ tag }}</text>
          </view>
        </view>
      </view>

      <view v-if="profile.sjln" class="section">
        <text class="section-title">设计理念</text>
        <text class="section-text">{{ profile.sjln }}</text>
      </view>

      <view v-if="profile.school || profile.fengge" class="section">
        <text class="section-title">个人简介</text>
        <text v-if="profile.school" class="section-line">毕业院校：{{ profile.school }}</text>
        <text v-if="profile.fengge" class="section-line">擅长风格：{{ profile.fengge }}</text>
      </view>

      <view v-if="profile.content" class="section">
        <rich-text class="rich-body" :nodes="profile.content" />
      </view>

      <view class="section">
        <text class="section-title">精选案例</text>
        <view v-if="cases.length" class="case-grid">
          <view
            v-for="(item, index) in cases"
            :key="index"
            class="case-card"
            @click="openCase(item)"
          >
            <image
              v-if="caseThumb(item)"
              class="case-thumb"
              :src="caseThumb(item)"
              mode="aspectFill"
            />
            <view class="case-copy">
              <text class="case-title">{{ item.title || '案例' }}</text>
              <text v-if="item.subtitle || item.desc" class="case-sub">{{ item.subtitle || item.desc }}</text>
            </view>
          </view>
        </view>
        <text v-else class="section-text muted">官网暂未返回案例列表</text>
        <button v-if="profile.url" class="link-btn" @click="openOfficialPage">打开官网设计师主页</button>
      </view>
    </scroll-view>
  </view>
</template>

<script>
import { mpEstateBuildingApi } from '../../apis/mp'
import { errorMessage, mediaUrl } from '../../utils/request'
import {
  designerCaseCount,
  designerExperienceText,
  designerStyleTags
} from '../../utils/estate-construction.mjs'

function remoteAsset(path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return mediaUrl(path)
}

export default {
  data() {
    return {
      designerName: '',
      designerStore: '',
      loading: true,
      error: '',
      profile: null
    }
  },
  computed: {
    heroImage() {
      return remoteAsset(this.profile && this.profile.thumb)
    },
    experienceLabel() {
      return designerExperienceText(this.profile || {})
    },
    caseCountLabel() {
      const n = designerCaseCount(this.profile || {})
      return n ? `${n}套案例` : ''
    },
    styleTags() {
      return designerStyleTags((this.profile && this.profile.fengge) || '')
    },
    cases() {
      const rows = this.profile && this.profile.cases
      return Array.isArray(rows) ? rows : []
    }
  },
  async onLoad(options) {
    this.designerName = options && options.name ? decodeURIComponent(options.name) : ''
    this.designerStore = options && options.store ? decodeURIComponent(options.store) : ''
    uni.setNavigationBarTitle({
      title: this.designerName || '设计师'
    })
    await this.loadProfile()
  },
  methods: {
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
      } catch (err) {
        this.profile = null
        this.error = (err && err.message) || errorMessage(err) || '加载失败'
      } finally {
        this.loading = false
      }
    },
    caseThumb(item) {
      return remoteAsset(item?.thumb || item?.image)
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
    openOfficialPage() {
      const url = this.profile && this.profile.url
      if (!url) return
      uni.setClipboardData({
        data: url,
        success: () => {
          uni.showToast({ title: '官网链接已复制，请在浏览器打开', icon: 'none', duration: 2500 })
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
.state {
  padding: 48px 16px;
  text-align: center;
  color: #888;
  font-size: 14px;
}
.state.error {
  color: #be2d22;
}
.hero {
  position: relative;
  min-height: 360px;
  background: #2a2a2a;
}
.hero-img {
  width: 100%;
  height: 360px;
  display: block;
}
.hero-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 75%;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.72) 100%);
}
.hero-body {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 16px 16px 20px;
  color: #fff;
}
.hero-name-row {
  display: flex;
  align-items: baseline;
  gap: 10px;
  flex-wrap: wrap;
}
.hero-name {
  font-size: 26px;
  font-weight: 700;
}
.hero-level {
  font-size: 14px;
  opacity: 0.9;
}
.badge-row {
  display: flex;
  gap: 8px;
  margin-top: 10px;
  flex-wrap: wrap;
}
.badge {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 14px;
  border: 1px solid rgba(255, 255, 255, 0.65);
  background: rgba(255, 255, 255, 0.12);
}
.badge-alt {
  border-color: rgba(255, 200, 220, 0.8);
}
.hero-store {
  display: block;
  margin-top: 10px;
  font-size: 13px;
  opacity: 0.92;
}
.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}
.style-tag {
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.16);
}
.section {
  padding: 18px 16px 8px;
}
.section-title {
  display: block;
  font-size: 17px;
  font-weight: 700;
  color: #222;
  margin-bottom: 10px;
}
.section-text {
  font-size: 14px;
  color: #555;
  line-height: 1.7;
}
.section-text.muted {
  color: #999;
}
.section-line {
  display: block;
  font-size: 14px;
  color: #555;
  line-height: 1.7;
  margin-bottom: 4px;
}
.rich-body {
  font-size: 14px;
  color: #444;
  line-height: 1.7;
}
.case-grid {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.case-card {
  display: flex;
  gap: 10px;
  background: #faf8f6;
  border-radius: 10px;
  overflow: hidden;
}
.case-thumb {
  width: 108px;
  height: 82px;
  flex-shrink: 0;
  background: #eee;
}
.case-copy {
  flex: 1;
  padding: 10px 10px 10px 0;
  min-width: 0;
}
.case-title {
  display: block;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}
.case-sub {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #888;
}
.link-btn {
  margin: 14px 0 24px;
  background: #8b4a32;
  color: #fff;
  font-size: 14px;
  border-radius: 8px;
}
.link-btn::after {
  border: none;
}
</style>