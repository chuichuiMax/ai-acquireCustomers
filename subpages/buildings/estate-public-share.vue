<template>
  <view class="share-page">
    <view v-if="loading" class="state-view">正在加载…</view>
    <view v-else-if="loadError" class="state-view error-state">
      <text>{{ loadError }}</text>
      <button class="retry-button" @click="reload">重新加载</button>
    </view>
    <scroll-view
      v-else-if="kind === 'designer' && designerProfile"
      scroll-y
      class="designer-scroll"
      :show-scrollbar="false"
    >
      <designer-profile-body
        :profile="designerProfile"
        :designer-name="shareParams.name"
        @open-case="openDesignerCase"
      />
      <view class="footer-spacer" />
    </scroll-view>
  <template v-else>
      <scroll-view class="case-scroll" scroll-y>
        <case-share-content
          :case-info="caseInfo"
          :cover-url="coverUrl"
          :images="images"
          :image-section-title="imageSectionTitle"
          :field-labels="fieldLabels"
          :image-loading-text="imageLoadingText"
          :image-error-text="imageErrorText"
          :show-project-card="kind !== 'pm'"
          @preview="previewImage"
          @call="callAdvisor"
        />
        <view class="footer-spacer" />
      </scroll-view>
    </template>
    <view v-if="!loading && !loadError && showShareFooter" class="share-footer">
      <estate-share-advisor-card :advisor="advisor" @call="callAdvisor" />
    </view>
  </view>
</template>

<script>
import CaseShareContent from '../../components/case-share-content.vue'
import DesignerProfileBody from '../../components/designer-profile-body.vue'
import EstateShareAdvisorCard from '../../components/estate-share-advisor-card.vue'
import { mpEstateBuildingApi, mpEmployeeApi } from '../../apis/mp'
import { errorMessage, publicMediaUrl } from '../../utils/request'
import {
  buildDesignerShareTitle,
  pmPublicShareView
} from '../../utils/estate-public-share-view.mjs'
import {
  buildDesignerMpPublicSharePath,
  buildPmQualificationMpPublicSharePath,
  estateWechatShareImageUrl
} from '../../utils/estate-share.mjs'
import { DEFAULT_CASE_SHARE_COVER } from '../../utils/materials-logic.mjs'
import { openCaseSystemPage } from '../../utils/share-entry.mjs'
import { advisorFromShareParams } from '../../utils/estate-share-advisor.mjs'

function decodeOption(value) {
  const raw = String(value || '').trim()
  if (!raw) return ''
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

const DEFAULT_FIELD_LABELS = {
  building: '楼盘',
  area: '面积',
  contact: '联系人',
  style: '风格'
}

export default {
  components: { CaseShareContent, DesignerProfileBody, EstateShareAdvisorCard },
  data() {
    return {
      kind: '',
      loading: true,
      loadError: '',
      designerProfile: null,
      caseInfo: {
        title: '分享',
        building: '',
        area: '',
        style: '',
        sharerName: '',
        sharerPhone: ''
      },
      coverUrl: '',
      shareCardCoverUrl: '',
      images: [],
      imageSectionTitle: '实景案例',
      fieldLabels: { ...DEFAULT_FIELD_LABELS },
      imageLoadingText: '正在加载案例图片…',
      imageErrorText: '案例图片加载失败',
      shareParams: {},
      pageTitle: ''
    }
  },
  computed: {
    advisor() {
      return advisorFromShareParams(this.shareParams)
    },
    showShareFooter() {
      return Boolean(
        (this.kind === 'designer' && this.designerProfile) ||
        (this.kind === 'pm' && this.coverUrl)
      )
    }
  },
  async onLoad(options) {
    this.kind = decodeOption(options?.kind) || 'designer'
    if (this.kind === 'pm') {
      this.shareParams = {
        employeeId: decodeOption(options?.employeeId),
        title: decodeOption(options?.title),
        sharerName: decodeOption(options?.sharerName),
        sharerPhone: decodeOption(options?.sharerPhone),
        sharerRole: decodeOption(options?.sharerRole),
        sharerBranch: decodeOption(options?.sharerBranch)
      }
    } else {
      this.shareParams = {
        name: decodeOption(options?.name),
        store: decodeOption(options?.store),
        sharerName: decodeOption(options?.sharerName),
        sharerPhone: decodeOption(options?.sharerPhone),
        sharerRole: decodeOption(options?.sharerRole),
        sharerBranch: decodeOption(options?.sharerBranch)
      }
    }
    await this.reload()
  },
  onShow() {
    // #ifdef MP-WEIXIN
    if (typeof uni.hideHomeButton === 'function') uni.hideHomeButton()
    // #endif
  },
  onShareAppMessage() {
    const imageUrl = estateWechatShareImageUrl(this.shareCardCoverUrl) || DEFAULT_CASE_SHARE_COVER
    if (this.kind === 'pm') {
      return {
        title: this.caseInfo.title || this.pageTitle,
        path: buildPmQualificationMpPublicSharePath(this.shareParams),
        imageUrl
      }
    }
    const title = buildDesignerShareTitle(this.designerProfile || {}, this.shareParams)
    return {
      title,
      path: buildDesignerMpPublicSharePath(this.shareParams),
      imageUrl
    }
  },
  methods: {
    async reload() {
      this.loading = true
      this.loadError = ''
      try {
        if (this.kind === 'pm') {
          await this.loadPm()
        } else {
          await this.loadDesigner()
        }
      } catch (error) {
        this.loadError = errorMessage(error) || '加载失败'
      } finally {
        this.loading = false
      }
    },
    applyShareView(view, defaults = {}) {
      this.caseInfo = view.caseInfo
      this.coverUrl = view.coverUrl
      this.shareCardCoverUrl = view.shareCardCoverUrl || DEFAULT_CASE_SHARE_COVER
      this.images = view.images
      this.imageSectionTitle = view.imageSectionTitle || defaults.imageSectionTitle || '实景案例'
      this.fieldLabels = view.fieldLabels || defaults.fieldLabels || DEFAULT_FIELD_LABELS
      this.imageLoadingText = view.imageLoadingText || defaults.imageLoadingText || '正在加载案例图片…'
      this.imageErrorText = view.imageErrorText || defaults.imageErrorText || '案例图片加载失败'
      uni.setNavigationBarTitle({ title: view.caseInfo.title })
    },
    async loadDesigner() {
      const { name, store } = this.shareParams
      if (!name) {
        this.loadError = '分享链接无效'
        return
      }
      const data = await mpEstateBuildingApi.getDesignerInfo({ name, store })
      const profile = data?.designer
      if (!profile) {
        this.loadError = '暂无设计师资料'
        return
      }
      this.designerProfile = profile
      this.shareCardCoverUrl = publicMediaUrl(profile.thumb || '')
      this.pageTitle = buildDesignerShareTitle(profile, this.shareParams)
      uni.setNavigationBarTitle({ title: profile.title || this.shareParams.name || '设计师' })
    },
    openDesignerCase(item) {
      const url = item?.url || (this.designerProfile && this.designerProfile.url)
      if (!url) return
      uni.setClipboardData({
        data: url,
        success: () => uni.showToast({ title: '案例链接已复制', icon: 'none' })
      })
    },
    async loadPm() {
      const { employeeId } = this.shareParams
      if (!employeeId) {
        this.loadError = '分享链接无效'
        return
      }
      const data = await mpEmployeeApi.pmQualification(employeeId)
      if (data?.name && !this.shareParams.title) this.shareParams.title = data.name
      const paths = data?.images || []
      if (!paths.length) {
        this.loadError = '暂无项目经理资质证书'
        return
      }
      const view = pmPublicShareView(paths, this.shareParams, publicMediaUrl)
      this.applyShareView(view, {
        imageSectionTitle: '证书照片',
        imageLoadingText: '正在加载证书图片…',
        imageErrorText: '证书图片加载失败'
      })
      this.pageTitle = view.caseInfo.title
    },
    callAdvisor(phone) {
      const number = String(phone || this.advisor.phone || this.caseInfo.sharerPhone || '').trim()
      if (!number) {
        uni.showToast({ title: '暂无分享人电话', icon: 'none' })
        return
      }
      openCaseSystemPage('makePhoneCall', { phoneNumber: number }, this)
    },
    previewImage(index) {
      const urls = [this.coverUrl, ...this.images.map((image) => image.previewUrl)].filter(Boolean)
      if (!urls.length) return
      let current = this.coverUrl
      if (index >= 0 && this.images[index]?.previewUrl) {
        current = this.images[index].previewUrl
      }
      openCaseSystemPage('previewImage', { current, urls }, this)
    }
  }
}
</script>

<style scoped>
.share-page {
  height: 100vh;
  overflow: hidden;
  background: #f5f5f5;
}
.designer-scroll,
.case-scroll {
  height: 100vh;
  box-sizing: border-box;
}
.designer-scroll {
  background: #fff;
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
.state-view {
  min-height: 100vh;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #847b75;
  font-size: 14px;
}
.error-state {
  color: #5b514c;
}
.retry-button {
  width: 112px;
  height: 38px;
  margin-top: 18px;
  border-radius: 4px;
  color: #fff;
  font-size: 14px;
  line-height: 38px;
  background: #be2d22;
}
.retry-button::after {
  border: 0;
}
</style>