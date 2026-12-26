import { mpVisitorApi } from '../apis/mp'
import { errorMessage } from './request'
import {
  beginCaseComponentAction,
  finishCaseComponentAction,
  clearCaseSystemAction,
  markCaseSystemReturn,
  openCaseSystemPage
} from './share-entry.mjs'

export function materialShareBookingState() {
  return {
    bookingVisible: false,
    bookingConsent: false,
    bookingSession: '',
    bookingSessionExpiresAt: 0,
    bookingSessionLoading: false,
    bookingSubmitting: false,
    bookingError: '',
    bookingVersion: 0
  }
}

/** @param {() => string} getShareToken */
export function createMaterialShareBookingMethods(getShareToken) {
  return {
    openMaterialShareBooking() {
      const shareToken = String(getShareToken.call(this) || '').trim()
      if (!shareToken) {
        uni.showToast({ title: '请让分享人重新分享后再预约', icon: 'none' })
        return
      }
      this.bookingConsent = false
      this.bookingVisible = true
      this.bookingError = ''
      if (!this.bookingSession || Date.now() >= this.bookingSessionExpiresAt) {
        this.prepareMaterialShareBookingSession()
      }
    },
    closeMaterialShareBooking() {
      if (this.bookingSubmitting) return
      this.bookingVisible = false
      this.bookingConsent = false
      this.bookingVersion += 1
      this.bookingSessionLoading = false
    },
    toggleMaterialShareBookingConsent() {
      if (!this.bookingSubmitting) this.bookingConsent = !this.bookingConsent
    },
    async prepareMaterialShareBookingSession() {
      const shareToken = String(getShareToken.call(this) || '').trim()
      if (this.bookingSessionLoading || !shareToken) return
      const version = ++this.bookingVersion
      this.bookingSessionLoading = true
      this.bookingSession = ''
      this.bookingError = ''
      try {
        const login = await new Promise((resolve, reject) =>
          uni.login({ timeout: 10000, success: resolve, fail: reject })
        )
        const session = await mpVisitorApi.createSession({ code: login.code, share_token: shareToken })
        if (version !== this.bookingVersion) return
        this.bookingSession = session.session_id
        this.bookingSessionExpiresAt = Date.now() + (session.expires_in - 10) * 1000
      } catch (error) {
        finishCaseComponentAction(this, true)
        if (version === this.bookingVersion) {
          this.bookingError = /deny|cancel/i.test(error.errMsg || '')
            ? '请同意微信隐私保护指引后继续预约'
            : errorMessage(error)
        }
      } finally {
        if (version === this.bookingVersion) this.bookingSessionLoading = false
      }
    },
    beginMaterialShareBookingPhone() {
      if (!this.materialShareBookingReady) return
      beginCaseComponentAction('getPhoneNumber', this)
    },
    async submitMaterialShareBooking(event) {
      const shareToken = String(getShareToken.call(this) || '').trim()
      const detail = event.detail || {}
      finishCaseComponentAction(this, !detail.code)
      if (!this.materialShareBookingReady || !shareToken) return
      if (!detail.code) {
        this.bookingError = /deny|cancel/i.test(detail.errMsg || '')
          ? '已取消手机号授权，预约尚未提交'
          : /frequently|too many/i.test(detail.errMsg || '')
            ? '手机号授权过于频繁，请稍后重试'
            : '未能获取微信手机号，请稍后重试'
        return
      }
      const version = this.bookingVersion
      this.bookingSubmitting = true
      this.bookingError = ''
      try {
        const response = await mpVisitorApi.submitBooking(shareToken, {
          session_id: this.bookingSession,
          phone_code: detail.code,
          consent: String(this.bookingConsent)
        })
        if (version !== this.bookingVersion) return
        this.bookingVisible = false
        this.bookingConsent = false
        this.bookingSession = ''
        uni.showModal({
          title: response.recorded === false ? '无需提交预约' : '预约申请已提交',
          content:
            response.recorded === false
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
    openMaterialShareBookingPrivacy() {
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
    onMaterialShareBookingShow() {
      markCaseSystemReturn(this)
    },
    onMaterialShareBookingUnload() {
      this.bookingConsent = false
      this.bookingVersion += 1
      clearCaseSystemAction(this)
    }
  }
}

export function materialShareBookingReadyComputed(getShareToken) {
  return {
    materialShareBookingReady() {
      return Boolean(
        this.bookingVisible &&
        this.bookingConsent &&
        this.bookingSession &&
        !this.bookingSessionLoading &&
        !this.bookingSubmitting &&
        String(getShareToken.call(this) || '').trim()
      )
    }
  }
}