<template>
  <view v-if="internalAccessGranted" class="page">
    <view v-if="loading" class="empty">加载中…</view>
    <template v-else-if="job">
      <view class="card">
        <view class="row">
          <text class="label">状态</text>
          <text class="value" :class="statusClass">{{ statusText }}</text>
        </view>
        <view class="row">
          <text class="label">类型</text>
          <text class="value">{{ isTalking ? '口播视频' : '自由创作' }}</text>
        </view>
        <view class="row">
          <text class="label">任务编码</text>
          <text class="value">{{ job.id }}</text>
        </view>
        <view v-if="showsCover" class="row">
          <text class="label">封面标题</text>
          <text class="value">{{ coverTitle }}</text>
        </view>
        <view v-if="showsCover" class="row">
          <text class="label">封面副标题</text>
          <text class="value">{{ coverSubtitle }}</text>
        </view>
        <view class="row">
          <text class="label">规格</text>
          <text class="value">{{ specs }}</text>
        </view>
        <view v-if="styleName" class="row">
          <text class="label">视频风格</text>
          <text class="value">{{ styleName }}</text>
        </view>
        <view v-if="styleContents.length" class="row style-row">
          <text class="label">标签内容</text>
          <view class="style-contents">
            <text v-for="(line, index) in styleContents" :key="index" class="value">{{ line }}</text>
          </view>
        </view>
        <view class="row">
          <text class="label">创建时间</text>
          <text class="value">{{ formatCreatedAt(job.created_at) }}</text>
        </view>
        <view v-if="job.error_message" class="error">{{ job.error_message }}</view>
      </view>

      <view v-if="caseImages.length" class="card">
        <text class="section-title">{{ isTalking ? '案例图' : '参考图' }}</text>
        <view class="case-grid">
          <image
            v-for="(item, index) in caseImages"
            :key="item.id || index"
            class="case-thumb"
            :src="item.url"
            mode="aspectFill"
            lazy-load
            @click="previewCaseImages(index)"
          />
        </view>
      </view>
      <view v-if="isTalking" class="card">
        <text class="section-title">旁白</text>
        <text class="prompt">{{ narrationText }}</text>
      </view>
      <view v-if="isTalking" class="card">
        <text class="section-title">分镜脚本</text>
        <text class="prompt">{{ scriptText }}</text>
      </view>
      <view v-if="!isTalking" class="card">
        <text class="section-title">画面描述</text>
        <text class="prompt">{{ prompt }}</text>
      </view>
      <view v-if="job.subtitle" class="card">
        <text class="section-title">字幕</text>
        <text v-if="!job.subtitle.enabled" class="prompt">未生成字幕</text>
        <text v-if="subtitleSkipReason" class="prompt">{{ subtitleSkipReason }}</text>
        <text v-else class="subtitle-line">{{ subtitlePreviewText }}</text>
      </view>

      <view v-if="showsCover" class="card">
        <text class="section-title">封面</text>
        <view class="row">
          <text class="label">状态</text>
          <text class="value" :class="coverStatusClass">{{ coverStatusText || '暂无封面状态' }}</text>
        </view>
        <view v-if="coverBusy" class="cover-busy">
          <text class="muted">{{ coverStatusText }}</text>
        </view>
        <image
          v-else-if="coverUrl"
          class="cover"
          :key="coverMediaKey"
          :src="coverPreviewUrl"
          mode="widthFix"
        />
        <text v-else-if="coverFailed" class="error">{{ coverErrorText }}</text>
        <view v-if="coverUrl || canRetryCover" class="actions">
          <view v-if="coverUrl" class="action-btn ghost" @click="downloadCover">下载封面</view>
          <view
            v-if="canRetryCover"
            class="action-btn"
            :class="{ disabled: coverRetrying }"
            @click="retryCover"
          >{{ coverFailed ? '重新生成封面' : '再生成封面' }}</view>
        </view>
      </view>

      <view class="card">
        <text class="section-title">视频</text>
        <video
          v-if="playbackUrl && videoPlaying"
          id="detail-video"
          class="player"
          :src="playbackUrl"
          controls
          autoplay
          object-fit="contain"
        />
        <view
          v-else-if="playbackUrl"
          class="player player-poster"
          @click="playVideo"
        >
          <image
            v-if="videoPosterUrl"
            class="player-poster-image"
            :src="videoPosterUrl"
            mode="aspectFill"
            lazy-load
          />
          <text class="player-play">播放</text>
        </view>
        <text v-else class="muted">{{ videoPlaceholder }}</text>
        <view class="actions">
          <view v-if="canReuseParams" class="action-btn ghost" @click="reuseParams">复用参数</view>
          <view v-if="playbackUrl" class="action-btn ghost" @click="downloadVideo">下载视频</view>
          <view
            v-if="canCancel"
            class="action-btn ghost"
            :class="{ disabled: acting }"
            @click="cancelJob"
          >取消排队</view>
          <view
            v-if="canRetry"
            class="action-btn"
            :class="{ disabled: acting }"
            @click="retryJob"
          >重新生成</view>
        </view>
      </view>
    </template>
    <view v-else class="empty">任务不存在</view>
  </view>
</template>

<script>
import { mpVideoApi } from '../../apis/mp'
import { errorMessage, mediaUrl } from '../../utils/request'
import { internalPageMixin } from '../../utils/internal-access'
import {
  isTalkingJob,
  isVideoCoverBusy,
  isVideoCoverReady,
  saveVideoReuseDraft,
  stabilizeVideoJob,
  videoCoverStatus,
  videoCoverStatusText,
  videoStatusLabel,
  videoStyleContents,
  videoStyleName
} from '../../utils/mp-video-form.mjs'

export default {
  mixins: [internalPageMixin],
  data() {
    return {
      jobId: '',
      job: null,
      loading: false,
      acting: false,
      coverRetrying: false,
      videoPlaying: false,
      pollTimer: null
    }
  },
  computed: {
    statusText() {
      return videoStatusLabel(this.job && this.job.status, this.job)
    },
    statusClass() {
      const status = String((this.job && this.job.status) || '').toLowerCase()
      if (status === 'failed') return 'is-failed'
      if (status === 'succeeded') return 'is-ok'
      return 'is-busy'
    },
    isTalking() {
      return isTalkingJob(this.job)
    },
    caseImages() {
      const source = this.isTalking
        ? (this.job && this.job.case_images) || []
        : (this.job && this.job.images) || []
      return source
        .map((item) => ({
          id: item && item.id,
          url: mediaUrl((item && (item.playback_url || item.preview)) || '')
        }))
        .filter((item) => item.url)
    },
    narrationText() {
      return (this.job && this.job.narration) || '准备中…'
    },
    scriptText() {
      return (this.job && this.job.script) || '准备中…'
    },
    coverTitle() {
      return (
        (this.job && this.job.cover && this.job.cover.title) ||
        (this.job && this.job.request && this.job.request.cover && this.job.request.cover.title) ||
        '-'
      )
    },
    coverSubtitle() {
      return (
        (this.job && this.job.cover && this.job.cover.subtitle) ||
        (this.job && this.job.request && this.job.request.cover && this.job.request.cover.subtitle) ||
        '-'
      )
    },
    prompt() {
      return (this.job && (this.job.prompt || (this.job.request && this.job.request.prompt))) || '-'
    },
    subtitlePreviewText() {
      const subtitle = (this.job && this.job.subtitle) || {}
      const lines = Array.isArray(subtitle.lines) ? subtitle.lines.map((line) => String(line || '').trim()).filter(Boolean) : []
      if (lines.length) return lines.map((line, index) => `${index + 1}. ${line}`).join(' · ')
      const text = String(subtitle.text || '').trim()
      return text || '暂无'
    },
    subtitleSkipReason() {
      const subtitle = (this.job && this.job.subtitle) || {}
      if (subtitle.enabled) return ''
      return String(subtitle.skip_reason || '').trim()
    },
    showsSubtitle() {
      const subtitle = this.job && this.job.subtitle
      return Boolean(subtitle && (subtitle.enabled || this.subtitleSkipReason))
    },
    specs() {
      const options = (this.job && (this.job.options || (this.job.request && this.job.request.options))) || {}
      return [options.duration && `${options.duration}秒`, options.aspect, options.clarity, this.job && this.job.with_audio ? '有声' : '无声']
        .filter(Boolean)
        .join(' · ')
    },
    styleName() {
      return videoStyleName(this.job)
    },
    styleContents() {
      return videoStyleContents(this.job)
    },
    coverUrl() {
      if (!isVideoCoverReady(this.job)) return ''
      const url = this.job && this.job.result && this.job.result.cover && this.job.result.cover.playback_url
      return url ? mediaUrl(url) : ''
    },
    coverPreviewUrl() {
      if (!this.coverUrl) return ''
      const url = this.job.result.cover.preview_url
      return url ? mediaUrl(url) : this.coverUrl
    },
    coverMediaKey() {
      const cover = this.job && this.job.result && this.job.result.cover
      if (cover && cover.bucket_name && cover.object_name) {
        return `${cover.bucket_name}/${cover.object_name}`
      }
      return this.coverUrl
    },
    coverStatusText() {
      return videoCoverStatusText(this.job)
    },
    coverBusy() {
      return isVideoCoverBusy(this.job)
    },
    coverFailed() {
      return videoCoverStatus(this.job) === 'failed'
    },
    coverErrorText() {
      return (
        (this.job && this.job.result && this.job.result.cover && this.job.result.cover.error_message) ||
        '封面生成失败'
      )
    },
    coverStatusClass() {
      if (this.coverFailed) return 'is-failed'
      if (isVideoCoverReady(this.job)) return 'is-ok'
      if (this.coverBusy) return 'is-busy'
      return ''
    },
    playbackUrl() {
      const url = this.job && this.job.result && this.job.result.playback_url
      return url ? mediaUrl(url) : ''
    },
    videoPosterUrl() {
      if (this.coverPreviewUrl) return this.coverPreviewUrl
      const first = this.caseImages[0]
      return (first && first.url) || ''
    },
    videoPlaceholder() {
      const status = String((this.job && this.job.status) || '').toLowerCase()
      if (status === 'failed') return '视频生成失败'
      if (status === 'cancelled') return '任务已取消'
      if (status === 'succeeded') return '暂无播放地址'
      if (status === 'preparing') return this.statusText
      return '视频生成中，请稍候…'
    },
    canCancel() {
      return ['queued', 'preparing'].includes(String((this.job && this.job.status) || '').toLowerCase())
    },
    canRetry() {
      return String((this.job && this.job.status) || '').toLowerCase() === 'failed'
    },
    canReuseParams() {
      return !this.isTalking && String((this.job && this.job.status) || '').toLowerCase() === 'succeeded'
    },
    showsCover() {
      const cover = (this.job && this.job.cover) || {}
      if (cover.enabled === false) return false
      const resultCover = this.job && this.job.result && this.job.result.cover
      return Boolean(String(cover.title || '').trim() || resultCover)
    },
    canRetryCover() {
      const status = videoCoverStatus(this.job)
      return status === 'failed' || status === 'succeeded'
    }
  },
  async onLoad(query = {}) {
    this.jobId = String(query.job_id || '')
    if (!(await this.ensureInternalAccess())) return
    await this.load()
    this.startPoll()
  },
  onUnload() {
    this.stopPoll()
    this.videoPlaying = false
  },
  methods: {
    playVideo() {
      if (!this.playbackUrl) return
      this.videoPlaying = true
      this.$nextTick(() => {
        const ctx = uni.createVideoContext('detail-video', this)
        if (ctx && ctx.play) ctx.play()
      })
    },
    previewCaseImages(index) {
      const urls = this.caseImages.map((item) => item.url)
      if (!urls.length) return
      const current = urls[Math.max(0, Math.min(index, urls.length - 1))]
      uni.previewImage({ urls, current })
    },
    formatCreatedAt(value) {
      if (!value) return '-'
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      const pad = (n) => String(n).padStart(2, '0')
      return (
        `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}`
      )
    },
    jobStillBusy() {
      const status = String((this.job && this.job.status) || '').toLowerCase()
      const coverStatus = String((this.job && this.job.result && this.job.result.cover && this.job.result.cover.status) || '')
      return (
        ['preparing', 'queued', 'running'].includes(status) ||
        ['queued', 'running', 'saving'].includes(coverStatus)
      )
    },
    startPoll() {
      this.stopPoll()
      if (!this.jobStillBusy()) return
      this.pollTimer = setInterval(() => {
        if (!this.jobStillBusy()) {
          this.stopPoll()
          return
        }
        this.load({ silent: true })
      }, 3000)
    },
    stopPoll() {
      if (this.pollTimer) {
        clearInterval(this.pollTimer)
        this.pollTimer = null
      }
    },
    async load({ silent = false } = {}) {
      if (!this.jobId) return
      if (!silent) this.loading = true
      try {
        const next = await mpVideoApi.getJob(this.jobId)
        // 轮询会重新签发预签名 URL，复用同一对象的旧地址，避免封面图反复闪烁
        this.job = stabilizeVideoJob(this.job, next)
      } catch (error) {
        if (!silent) uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        if (!silent) this.loading = false
      }
    },
    saveRemoteFile(url, filename) {
      if (!url) return
      uni.showLoading({ title: '下载中' })
      uni.downloadFile({
        url,
        success: (res) => {
          if (res.statusCode !== 200) {
            uni.showToast({ title: '下载失败', icon: 'none' })
            return
          }
          // #ifdef MP-WEIXIN
          if (/\.mp4($|\?)/i.test(url) || filename.endsWith('.mp4')) {
            uni.saveVideoToPhotosAlbum({
              filePath: res.tempFilePath,
              success: () => uni.showToast({ title: '已保存到相册', icon: 'success' }),
              fail: () => uni.showToast({ title: '保存失败，请检查相册权限', icon: 'none' })
            })
            return
          }
          uni.saveImageToPhotosAlbum({
            filePath: res.tempFilePath,
            success: () => uni.showToast({ title: '已保存到相册', icon: 'success' }),
            fail: () => uni.showToast({ title: '保存失败，请检查相册权限', icon: 'none' })
          })
          // #endif
        },
        fail: () => uni.showToast({ title: '下载失败', icon: 'none' }),
        complete: () => uni.hideLoading()
      })
    },
    downloadCover() {
      this.saveRemoteFile(this.coverUrl, `${this.jobId}-cover.png`)
    },
    downloadVideo() {
      this.saveRemoteFile(this.playbackUrl, `${this.jobId}.mp4`)
    },
    reuseParams() {
      if (!this.canReuseParams || !this.job) return
      saveVideoReuseDraft(this.job)
      uni.redirectTo({ url: '/pages/generate/generate' })
    },
    async cancelJob() {
      if (!this.canCancel || this.acting) return
      this.acting = true
      try {
        await mpVideoApi.cancelJob(this.jobId)
        uni.showToast({ title: '已取消', icon: 'success' })
        await this.load()
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        this.acting = false
      }
    },
    async retryJob() {
      if (!this.canRetry || this.acting) return
      this.acting = true
      try {
        const data = this.isTalking
          ? await mpVideoApi.regenerateTalkingJob(this.jobId)
          : await mpVideoApi.regenerateJob(this.jobId)
        const nextId = this.isTalking
          ? (data.job && data.job.id) || ''
          : ((data.jobs || [])[0] || {}).id
        uni.showToast({ title: '已重新提交', icon: 'success' })
        if (nextId && nextId !== this.jobId) {
          this.jobId = nextId
          uni.redirectTo({
            url: `/subpages/generate/video-detail?job_id=${encodeURIComponent(nextId)}`
          })
          return
        }
        await this.load()
        this.startPoll()
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        this.acting = false
      }
    },
    async retryCover() {
      if (!this.canRetryCover || this.coverRetrying) return
      this.coverRetrying = true
      try {
        await mpVideoApi.regenerateCover(this.jobId)
        uni.showToast({ title: '封面已重新排队', icon: 'success' })
        await this.load()
        this.startPoll()
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        this.coverRetrying = false
      }
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 16px 16px 32px;
}
.empty {
  text-align: center;
  color: #8a817c;
  padding: 48px 0;
}
.card {
  background: #fff;
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 12px;
}
.row {
  display: flex;
  margin-bottom: 10px;
}
.label {
  width: 84px;
  flex-shrink: 0;
  color: #8a817c;
  font-size: 13px;
}
.value {
  flex: 1;
  color: #2b2422;
  font-size: 13px;
  word-break: break-all;
}
.style-row {
  align-items: flex-start;
}
.style-contents {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.value.is-failed {
  color: #be2d22;
}
.value.is-ok {
  color: #2b6cb0;
}
.value.is-busy {
  color: #b45309;
}
.section-title {
  display: block;
  color: #2b2422;
  font-size: 15px;
  font-weight: 600;
  margin-bottom: 10px;
}
.prompt {
  color: #2b2422;
  font-size: 13px;
  line-height: 20px;
  white-space: pre-wrap;
}
.subtitle-line {
  display: block;
  overflow: hidden;
  color: #2b2422;
  font-size: 13px;
  line-height: 20px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.case-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.case-thumb {
  width: 100%;
  height: 88px;
  border-radius: 8px;
  background: #eee;
}
.cover {
  width: 100%;
  min-height: 180px;
  border-radius: 10px;
  background: #eee;
}
.cover-busy {
  min-height: 88px;
  border-radius: 10px;
  background: #f7f4f2;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  text-align: center;
}
.player {
  width: 100%;
  height: 220px;
  background: #111;
  border-radius: 10px;
}
.player-poster {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.player-poster-image {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 220px;
}
.player-play {
  position: relative;
  min-width: 72px;
  height: 36px;
  line-height: 36px;
  padding: 0 16px;
  border-radius: 18px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 14px;
  text-align: center;
}
.muted {
  color: #8a817c;
  font-size: 13px;
}
.error {
  color: #be2d22;
  font-size: 12px;
  margin-top: 4px;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}
.action-btn {
  flex: 1;
  height: 40px;
  line-height: 40px;
  text-align: center;
  border-radius: 20px;
  background: #be2d22;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
}
.action-btn.ghost {
  background: #f7f4f2;
  color: #be2d22;
}
.action-btn.disabled {
  opacity: 0.55;
}
</style>
