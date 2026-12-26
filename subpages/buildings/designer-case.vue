<template>
  <view class="page">
    <view v-if="!ready" class="state">正在打开案例…</view>
    <scroll-view v-else scroll-y class="scroll" :show-scrollbar="false">
      <case-share-content
        :case-info="caseInfo"
        :cover-url="coverUrl"
        :images="images"
        image-section-title="案例图片"
        :field-labels="fieldLabels"
        :show-project-card="true"
        @preview="previewImage"
      />
    </scroll-view>
  </view>
</template>

<script>
import CaseShareContent from '../../components/case-share-content.vue'
import {
  designerCaseToShareView,
  loadDesignerCasePreview,
  resolveDesignerCaseItem
} from '../../utils/designer-case-view.mjs'
import { markCaseSystemReturn, openCaseSystemPage } from '../../utils/share-entry.mjs'

export default {
  components: { CaseShareContent },
  data() {
    return {
      ready: false,
      caseInfo: {
        title: '案例',
        building: '',
        layout: '',
        area: '',
        style: '',
        sharerName: '',
        sharerPhone: ''
      },
      coverUrl: '',
      images: [],
      fieldLabels: {
        building: '楼盘',
        layout: '户型',
        area: '面积',
        style: '风格'
      }
    }
  },
  onLoad(options) {
    const indexRaw = options && options.index != null ? Number(options.index) : NaN
    let item = loadDesignerCasePreview()
    if (Number.isFinite(indexRaw)) {
      item = resolveDesignerCaseItem(item, indexRaw) || item
    }
    if (!item) {
      uni.showToast({ title: '案例数据无效', icon: 'none' })
      setTimeout(() => uni.navigateBack(), 800)
      return
    }
    const view = designerCaseToShareView(item)
    this.caseInfo = view.caseInfo
    this.coverUrl = view.coverUrl
    this.images = view.images
    this.ready = true
    const title = view.caseInfo.title || '案例详情'
    uni.setNavigationBarTitle({ title: title.length > 12 ? `${title.slice(0, 12)}…` : title })
  },
  onShow() {
    markCaseSystemReturn(this)
  },
  methods: {
    previewImage(index) {
      const urls = [this.coverUrl, ...this.images.map((row) => row.displayUrl)].filter(Boolean)
      if (!urls.length) return
      let current = this.coverUrl || urls[0]
      if (index >= 0 && this.images[index]?.displayUrl) {
        current = this.images[index].displayUrl
      }
      openCaseSystemPage('previewImage', { current, urls }, this)
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
}
.state {
  padding: 48px 20px;
  text-align: center;
  color: #888;
  font-size: 14px;
}
.scroll {
  height: 100vh;
  box-sizing: border-box;
}
</style>