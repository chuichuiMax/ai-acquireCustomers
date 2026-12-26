<template>
  <view class="profile-body">
    <view class="hero">
      <image v-if="heroImage" class="hero-img" :src="heroImage" mode="widthFix" />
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

    <view class="section section-cases">
      <text class="section-title">精选案例</text>
      <view v-if="cases.length" class="case-grid">
        <view v-for="(item, index) in cases" :key="index" class="case-card" @click="openCase(item, index)">
          <image v-if="caseThumb(item)" class="case-thumb" :src="caseThumb(item)" mode="aspectFill" />
          <view class="case-copy">
            <text class="case-title">{{ item.title || '案例' }}</text>
            <text v-if="item.subtitle || item.desc" class="case-sub">{{ item.subtitle || item.desc }}</text>
          </view>
        </view>
      </view>
      <text v-else class="section-text muted">官网暂未返回案例列表</text>
    </view>
  </view>
</template>

<script>
import { mediaUrl } from '../utils/request'
import {
  designerCaseCount,
  designerExperienceText,
  designerStyleTags
} from '../utils/estate-construction.mjs'

function remoteAsset(path) {
  if (!path) return ''
  if (/^https?:\/\//i.test(path)) return path
  return mediaUrl(path)
}

export default {
  props: {
    profile: { type: Object, required: true },
    designerName: { type: String, default: '' }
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
  methods: {
    caseThumb(item) {
      return remoteAsset(item?.thumb || item?.image)
    },
    openCase(item, index) {
      this.$emit('open-case', item, index)
    }
  }
}
</script>

<style scoped>
.hero {
  position: relative;
  background: #2a2a2a;
  overflow: hidden;
}
.hero-img {
  width: 100%;
  height: auto;
  display: block;
  vertical-align: top;
}
.hero-mask {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 42%;
  max-height: 220px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.72) 100%);
  pointer-events: none;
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
.section-cases {
  padding-bottom: 24px;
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
</style>