<template>
  <view class="share-page">
    <view v-if="loading" class="state-view">正在加载…</view>
    <view v-else-if="loadError" class="state-view error-state">
      <text>{{ loadError }}</text>
      <button class="retry-button" @click="reload">重新加载</button>
    </view>
    <template v-else-if="contentReady">
      <scroll-view
        v-if="kind === 'designer' && designerProfile"
        scroll-y
        class="designer-scroll"
        :show-scrollbar="false"
      >
        <designer-profile-body
          :profile="designerProfile"
          :designer-name="shareParams.name"
          @open-case="openDesignerCase"
        />
        <view :class="bottomDockSpacerClass" />
      </scroll-view>
      <scroll-view v-else class="case-scroll" scroll-y>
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
        <view :class="bottomDockSpacerClass" />
      </scroll-view>
      <view v-if="shareToken" class="share-bottom-dock">
        <estate-share-advisor-card
          v-if="hasAdvisor"
          dock
          :advisor="advisor"
          @call="callAdvisor"
        />
        <button class="booking-cta" @click="openBooking">预约免费参观工地</button>
      </view>
      <view v-else-if="showShareFooter" class="share-footer">
        <estate-share-advisor-card :advisor="advisor" @call="callAdvisor" />
      </view>
    </template>
    <view v-if="bookingVisible" class="booking-mask" @click="closeBooking">
      <view class="booking-sheet" role="dialog" aria-label="预约免费参观工地" @click.stop>
        <view class="booking-heading">
          <view><text class="booking-title">预约免费参观工地</text><text class="booking-subtitle">授权联系电话，我们为您安排参观</text></view>
          <button class="booking-close" :disabled="bookingSubmitting" aria-label="关闭预约" @click="closeBooking">×</button>
        </view>
        <view class="booking-consent">
          <button class="booking-consent-toggle" role="checkbox" :aria-checked="bookingConsent ? 'true' : 'false'"
            aria-label="同意预约信息使用说明" :disabled="bookingSubmitting" @click="toggleBookingConsent">
            <view class="booking-consent-circle" :class="{ checked: bookingConsent }"><text v-if="bookingConsent">✓</text></view>
          </button>
          <view class="booking-consent-text">
            <text>手机号仅用于工作人员联系安排本次参观。请阅读</text>
            <text class="booking-privacy" @click.stop="openBookingPrivacy">《隐私保护指引》</text>
            <text>，确认后点击下方按钮同意并授权。</text>
          </view>
        </view>
        <text v-if="bookingError" class="booking-error">{{ bookingError }}</text>
        <button v-if="!bookingSession" class="booking-cta" :loading="bookingSessionLoading"
          :disabled="bookingSessionLoading" @click="prepareBookingSession">{{ bookingSessionLoading ? '正在准备预约…' : '重试准备预约' }}</button>
        <button v-else class="booking-cta" :open-type="bookingReady ? 'getPhoneNumber|agreePrivacyAuthorization' : ''" :disabled="!bookingReady" :loading="bookingSubmitting"
          @click="beginBookingPhone" @getphonenumber="submitBooking">{{ bookingSubmitting ? '正在提交…' : '同意并授权手机号预约' }}</button>
        <text class="booking-footnote">提交成功后，工作人员将电话联系您确认参观安排</text>
      </view>
    </view>
  </view>
</template>

<script>
import CaseShareContent from '../../components/case-share-content.vue'
import DesignerProfileBody from '../../components/designer-profile-body.vue'
import EstateShareAdvisorCard from '../../components/estate-share-advisor-card.vue'
import { mpEstateBuildingApi, mpEmployeeApi, mpVisitorApi } from '../../apis/mp'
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
import {
  beginCaseComponentAction,
  finishCaseComponentAction,
  clearCaseSystemAction,
  markCaseSystemReturn,
  openCaseSystemPage
} from '../../utils/share-entry.mjs'
import { advisorFromShareParams, hasAdvisorIdentity } from '../../utils/estate-share-advisor.mjs'
import { openDesignerCaseDetail, storeDesignerShareCases } from '../../utils/designer-case-view.mjs'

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
      shareToken: '',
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
      pageTitle: '',
      bookingVisible: false,
      bookingConsent: false,
      bookingSession: '',
      bookingSessionExpiresAt: 0,
      bookingSessionLoading: false,
      bookingSubmitting: false,
      bookingError: '',
      bookingVersion: 0
    }
  },
  computed: {
    advisor() {
      return advisorFromShareParams(this.shareParams)
    },
    hasAdvisor() {
      return hasAdvisorIdentity(this.advisor)
    },
    contentReady() {
      return Boolean(
        (this.kind === 'designer' && this.designerProfile) ||
        (this.kind === 'pm' && this.coverUrl)
      )
    },
    showShareFooter() {
      return Boolean(this.hasAdvisor && !this.shareToken && this.contentReady)
    },
    bottomDockSpacerClass() {
      if (this.shareToken && this.hasAdvisor) return 'dock-spacer dock-spacer--advisor'
      if (this.shareToken) return 'dock-spacer'
      if (this.hasAdvisor && this.showShareFooter) return 'footer-spacer'
      return ''
    },
    bookingReady() {
      return Boolean(
        this.bookingVisible && this.bookingConsent && this.bookingSession &&
        !this.bookingSessionLoading && !this.bookingSubmitting && this.shareToken
      )
    }
  },
  async onLoad(options) {
    this.kind = decodeOption(options?.kind) || 'designer'
    this.shareToken = decodeOption(options?.shareToken)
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
  markCaseSystemReturn(this)
    // #ifdef MP-WEIXIN
    if (typeof uni.hideHomeButton === 'function') uni.hideHomeButton()
    // #endif
  },
  onUnload() {
    this.bookingConsent = false
    this.bookingVersion += 1
    clearCaseSystemAction(this)
  },
  onShareAppMessage() {
    const imageUrl = estateWechatShareImageUrl(this.shareCardCoverUrl) || DEFAULT_CASE_SHARE_COVER
    const shareToken = this.shareToken
    if (this.kind === 'pm') {
      return {
        title: this.caseInfo.title || this.pageTitle,
        path: buildPmQualificationMpPublicSharePath({ ...this.shareParams, shareToken }),
        imageUrl
      }
    }
    const title = buildDesignerShareTitle(this.designerProfile || {}, this.shareParams)
    return {
      title,
      path: buildDesignerMpPublicSharePath({ ...this.shareParams, shareToken }),
      imageUrl
    }
  },
  methods: {
    openBooking() {
      if (!this.shareToken) {
        uni.showToast({ title: '请让分享人重新分享后再预约', icon: 'none' })
        return
      }
      this.bookingConsent = false
      this.bookingVisible = true
      this.bookingError = ''
      if (!this.bookingSession || Date.now() >= this.bookingSessionExpiresAt) this.prepareBookingSession()
    },
    closeBooking() {
      if (this.bookingSubmitting) return
      this.bookingVisible = false
      this.bookingConsent = false
      this.bookingVersion += 1
      this.bookingSessionLoading = false
    },
    toggleBookingConsent() {
      if (!this.bookingSubmitting) this.bookingConsent = !this.bookingConsent
    },
    async prepareBookingSession() {
      if (this.bookingSessionLoading || !this.shareToken) return
      const version = ++this.bookingVersion
      this.bookingSessionLoading = true
      this.bookingSession = ''
      this.bookingError = ''
      try {
        const login = await new Promise((resolve, reject) => uni.login({ timeout: 10000, success: resolve, fail: reject }))
        const session = await mpVisitorApi.createSession({ code: login.code, share_token: this.shareToken })
        if (version !== this.bookingVersion) return
        this.bookingSession = session.session_id
        this.bookingSessionExpiresAt = Date.now() + (session.expires_in - 10) * 1000
      } catch (error) {
        finishCaseComponentAction(this, true)
        if (version === this.bookingVersion) {
          this.bookingError = /deny|cancel/i.test(error.errMsg || '')
            ? '请同意微信隐私保护指引后继续预约' : errorMessage(error)
        }
      } finally {
        if (version === this.bookingVersion) this.bookingSessionLoading = false
      }
    },
    beginBookingPhone() {
      if (!this.bookingReady) return
      beginCaseComponentAction('getPhoneNumber', this)
    },
    async submitBooking(event) {
      const detail = event.detail || {}
      finishCaseComponentAction(this, !detail.code)
      if (!this.bookingReady) return
      if (!detail.code) {
        this.bookingError = /deny|cancel/i.test(detail.errMsg || '')
          ? '已取消手机号授权，预约尚未提交'
          : /frequently|too many/i.test(detail.errMsg || '') ? '手机号授权过于频繁，请稍后重试' : '未能获取微信手机号，请稍后重试'
        return
      }
      const version = this.bookingVersion
      this.bookingSubmitting = true
      this.bookingError = ''
      try {
        const response = await mpVisitorApi.submitBooking(this.shareToken, {
          session_id: this.bookingSession, phone_code: detail.code, consent: String(this.bookingConsent)
        })
        if (version !== this.bookingVersion) return
        this.bookingVisible = false
        this.bookingConsent = false
        this.bookingSession = ''
        uni.showModal({
          title: response.recorded === false ? '无需提交预约' : '预约申请已提交',
          content: response.recorded === false
            ? '您授权的手机号与分享账号相同，无需预约自己分享的内容。'
            : '工作人员将联系您安排免费工地参观。',
          showCancel: false
        })
      } catch (error) {
        if (version !== this.bookingVersion) return
        this.bookingError = errorMessage(error)
        if (error.statusCode === 401) this.bookingSession = ''
      } finally {
        this.bookingSubmitting = false
      }
    },
    openBookingPrivacy() {
      // #ifdef MP-WEIXIN
      if (typeof wx !== 'undefined' && typeof wx.openPrivacyContract === 'function') {
        beginCaseComponentAction('privacyContract', this)
        wx.openPrivacyContract({
          fail: () => {
            finishCaseComponentAction(this, true)
            this.bookingError = '隐私保护指引暂时无法打开，请稍后重试'
          }
        })
      }
      // #endif
    },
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
      storeDesignerShareCases(profile.cases)
      this.shareCardCoverUrl = publicMediaUrl(profile.thumb || '')
      this.pageTitle = buildDesignerShareTitle(profile, this.shareParams)
      uni.setNavigationBarTitle({ title: profile.title || this.shareParams.name || '设计师' })
    },
    openDesignerCase(item, index) {
      if (openDesignerCaseDetail(item, index)) return
      const url = item?.url || (this.designerProfile && this.designerProfile.url)
      if (!url) {
        uni.showToast({ title: '暂无案例详情', icon: 'none' })
        return
      }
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
.share-bottom-dock {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 20;
  padding: 8px 12px calc(12px + env(safe-area-inset-bottom));
  background: #f5f5f5;
  box-shadow: 0 -2px 12px rgba(0, 0, 0, 0.06);
  box-sizing: border-box;
}
.footer-spacer {
  height: calc(168px + env(safe-area-inset-bottom));
}
.dock-spacer {
  height: calc(88px + env(safe-area-inset-bottom));
}
.dock-spacer--advisor {
  height: calc(220px + env(safe-area-inset-bottom));
}
.booking-cta { width: 100%; margin: 0; min-height: 52px; line-height: 52px; border-radius: 8px;
  background: #e60012; color: #fff; font-size: 16px; font-weight: 600; }
.booking-cta[disabled] { background: #e4d9da; color: #8b7e7e; }
.booking-cta::after, .booking-close::after, .booking-consent-toggle::after { border: 0; }
.booking-mask { position: fixed; inset: 0; z-index: 100; background: rgba(0,0,0,.46);
  display: flex; align-items: flex-end; }
.booking-sheet { width: 100%; box-sizing: border-box; padding: 24px 22px calc(24px + env(safe-area-inset-bottom));
  max-height: 88vh; overflow-y: auto; background: #fff; border-radius: 20px 20px 0 0; }
.booking-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.booking-title { display: block; color: #202020; font-size: 20px; font-weight: 600; }
.booking-subtitle { display: block; margin-top: 8px; color: #837c7c; font-size: 13px; }
.booking-close { padding: 0; margin: -6px -4px 0 0; width: 36px; height: 36px; line-height: 34px;
  background: transparent; font-size: 28px; color: #898080; flex-shrink: 0; }
.booking-consent { display: flex; align-items: flex-start; font-size: 12px; line-height: 1.8; color: #817777; margin: 24px 0 18px; }
.booking-consent-toggle { display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  width: 36px; height: 36px; padding: 0; margin: -7px 0 -7px -8px; background: transparent; }
.booking-consent-circle { display: flex; align-items: center; justify-content: center; box-sizing: border-box;
  width: 18px; height: 18px; border: 1px solid #b7adad; border-radius: 50%; color: #fff; font-size: 12px; line-height: 1; }
.booking-consent-circle.checked { border-color: #e60012; background: #e60012; }
.booking-consent-text { flex: 1; min-width: 0; }
.booking-privacy { color: #b62626; }
.booking-error { display: block; color: #c32b2b; margin-bottom: 14px; font-size: 13px; line-height: 1.5; }
.booking-footnote { display: block; text-align: center; font-size: 11px; color: #9c9191; margin-top: 14px; }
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