<template>
  <view class="page">
    <view v-if="loadError" class="state">
      <text>{{ loadError }}</text>
      <button v-if="h5Link" class="retry" @click="copyLink">复制 H5 链接</button>
    </view>
    <!-- #ifdef MP-WEIXIN -->
    <web-view v-else-if="frameUrl" :key="frameKey" class="frame" :src="frameUrl" />
    <!-- #endif -->
    <!-- #ifndef MP-WEIXIN -->
    <view v-else class="state">请在微信小程序中打开分享页</view>
    <!-- #endif -->
  </view>
</template>

<script>
import { resolveEstateH5ShareUrl } from '../../utils/estate-share.mjs'

function pickOption(options, key) {
  if (!options || typeof options !== 'object') return ''
  return options[key] != null ? String(options[key]) : ''
}

export default {
  data() {
    return {
      frameUrl: '',
      frameKey: 0,
      h5Link: '',
      loadError: ''
    }
  },
  onLoad(options) {
    const link = resolveEstateH5ShareUrl({
      kind: pickOption(options, 'kind'),
      name: pickOption(options, 'name'),
      store: pickOption(options, 'store'),
      employeeId: pickOption(options, 'employeeId'),
      title: pickOption(options, 'title')
    })
    this.h5Link = link
    if (!link) {
      this.loadError = '分享链接无效或已过期'
      return
    }
    this.frameUrl = link
    this.frameKey += 1
    uni.setNavigationBarTitle({ title: pickOption(options, 'kind') === 'pm' ? '项目经理资质' : '设计师' })
  },
  onShow() {
    if (typeof uni.hideHomeButton === 'function') uni.hideHomeButton()
  },
  onShareAppMessage() {
    const pages = getCurrentPages()
    const page = pages[pages.length - 1]
    const route = page && page.route ? `/${page.route}` : '/subpages/buildings/estate-h5-share'
    const query = page && page.options
      ? Object.keys(page.options)
          .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(page.options[key])}`)
          .join('&')
      : ''
    const path = query ? `${route}?${query}` : route
    return {
      title: this.frameUrl ? '查看分享' : '分享',
      path
    }
  },
  methods: {
    copyLink() {
      if (!this.h5Link) return
      uni.setClipboardData({
        data: this.h5Link,
        success: () => uni.showToast({ title: '链接已复制', icon: 'success' })
      })
    }
  }
}
</script>

<style scoped>
.page {
  height: 100vh;
  background: #f4f1ee;
}
.frame {
  width: 100%;
  height: 100%;
}
.state {
  padding: 48px 20px;
  text-align: center;
  color: #666;
  font-size: 14px;
}
.retry {
  margin-top: 16px;
  font-size: 14px;
}
</style>