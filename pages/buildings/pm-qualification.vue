<template>
  <view class="page">
    <view v-if="loading" class="state">正在加载证书…</view>
    <view v-else-if="error" class="state error">{{ error }}</view>
    <view v-else-if="!images.length" class="state">暂无项目经理资质证书</view>
    <scroll-view v-else scroll-y class="scroll" :show-scrollbar="false">
      <text class="head-title">{{ pageTitle }}</text>
      <image
        v-for="(src, index) in images"
        :key="index"
        class="cert-img"
        :src="src"
        mode="widthFix"
        @click="preview(index)"
      />
    </scroll-view>
  </view>
</template>

<script>
import { mpEmployeeApi } from '../../apis/mp'
import { errorMessage, mediaUrl } from '../../utils/request'
import { pmQualificationImageUrls } from '../../utils/estate-construction.mjs'

export default {
  data() {
    return {
      employeeId: '',
      displayName: '',
      loading: true,
      error: '',
      images: []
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
    await this.loadImages()
  },
  methods: {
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
        this.images = pmQualificationImageUrls(data?.images).map((url) => mediaUrl(url))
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
.head-title {
  display: block;
  margin-bottom: 12px;
  font-size: 15px;
  font-weight: 600;
  color: #333;
  line-height: 1.5;
}
.cert-img {
  display: block;
  width: 100%;
  margin-bottom: 12px;
  border-radius: 8px;
  background: #fff;
}
</style>