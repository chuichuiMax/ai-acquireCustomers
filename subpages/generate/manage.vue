<template>
  <view v-if="internalAccessGranted" class="page">
    <view class="filters">
      <view
        v-for="item in filters"
        :key="item.value"
        class="filter"
        :class="{ active: serviceEntry === item.value }"
        @click="changeFilter(item.value)"
      >
        {{ item.label }}
      </view>
    </view>
    <view v-if="loading" class="empty">加载中…</view>
    <view v-else-if="!items.length" class="empty">暂无内容</view>

    <view v-for="item in items" :key="recordKey(item)" class="card" :class="cardClass(item)">
      <template v-if="isVideo(item)">
        <view class="video-card-body" @click="openVideo(item)">
          <text class="video-headline">{{ videoHeadline(item) }}</text>
          <text class="video-prompt">{{ videoPrompt(item) }}</text>
          <view class="spec-card">
            <text v-for="spec in videoSpecParts(item)" :key="spec" class="spec-chip">{{ spec }}</text>
            <text v-if="videoStyleName(item)" class="spec-chip">【{{ videoStyleName(item) }}】</text>
            <text v-for="name in videoStyleTagNames(item)" :key="name" class="spec-chip">{{ name }}</text>
          </view>
          <video
            v-if="playingVideoId === item.id && videoPlayback(item)"
            :id="videoElementId(item)"
            class="record-video"
            :src="videoPlayback(item)"
            controls
            autoplay
            object-fit="contain"
            @click.stop
            @play="onVideoPlay(item)"
          />
          <view
            v-else-if="videoPlayback(item)"
            class="record-video record-poster"
            @click.stop="playVideo(item)"
          >
            <image
              v-if="videoPoster(item)"
              class="record-poster-image"
              :src="videoPoster(item)"
              mode="aspectFill"
              lazy-load
            />
            <text class="record-play">播放</text>
          </view>
          <text v-else class="video-wait" :class="videoStatusClass(item)">{{ videoStatus(item) }}</text>
          <view class="video-meta">
            <text>尺寸：{{ videoPixelSize(item) }}</text>
            <text>创建时间：{{ videoCreatedStamp(item) }}</text>
          </view>
          <view class="video-meta">
            <text>耗时：{{ videoElapsed(item) }}</text>
            <text>积分：{{ videoPointsText(item) }}</text>
          </view>
        </view>
        <view class="card-actions" @click.stop>
          <view v-if="videoSucceeded(item)" class="action-btn" @click="downloadVideo(item)">下载视频</view>
          <view v-else class="action-btn ghost" @click="openVideo(item)">查看</view>
          <view
            v-if="videoCover(item)"
            class="action-btn ghost"
            @click="downloadCover(item)"
          >下载封面</view>
          <view
            v-if="canRetryVideo(item)"
            class="action-btn"
            :class="{ disabled: regeneratingId === item.id }"
            @click="retryVideo(item)"
          >重新生成</view>
          <view
            v-if="videoCover(item)"
            class="action-btn ghost"
            @click="previewCover(item)"
          >预览封面</view>
        </view>
      </template>

      <template v-else>
        <view class="row">
          <text class="label">类型</text>
          <text class="value" :class="contentTypeClass(item)">{{ item.service_entry || '-' }}</text>
        </view>
        <view class="row">
          <text class="label">内容编码</text>
          <text class="value">{{ item.content_code || '-' }}</text>
        </view>
        <view class="row">
          <text class="label">爆款标题</text>
          <text class="value ellipsis">{{ listTitle(item) }}</text>
        </view>
        <view class="row">
          <text class="label">正文</text>
          <text class="value ellipsis">{{ listBody(item) }}</text>
        </view>
        <view class="row">
          <text class="label">状态</text>
          <text class="value" :class="statusClass(item)">{{ displayStatus(item) }}</text>
        </view>
        <view class="row">
          <text class="label">创建时间</text>
          <text class="value">{{ item.created_at_display || formatCreatedAt(item.created_at) }}</text>
        </view>
        <view v-if="item.service_entry === '装修家居'" class="row cover-row">
          <text class="label">封面</text>
          <image
            v-if="item.cover_file_url"
            class="cover"
            :src="thumbUrl(item.cover_file_url, 400)"
            mode="aspectFill"
            lazy-load
          />
          <text v-else class="value muted">暂无封面</text>
        </view>
        <view class="card-actions">
          <view v-if="canView(item)" class="action-btn ghost" @click="open(item)">查看</view>
          <view
            v-if="canRegenerate(item)"
            class="action-btn"
            :class="{ disabled: regeneratingId === taskIdOf(item) }"
            @click="regenerate(item)"
          >再次生成</view>
        </view>
      </template>
    </view>
    <view v-if="items.length" class="list-footer">
      <text v-if="loadingMore">加载中…</text>
      <text v-else-if="hasMore" @click="load(false)">加载更多</text>
      <text v-else>没有更多了</text>
    </view>
  </view>
</template>

<script>
import { mpContentApi, mpVideoApi } from '../../apis/mp'
import { downloadMediaToTempFile, errorMessage, mediaUrl, saveImageUrlToPhotosAlbum, thumbUrl } from '../../utils/request'
import { internalPageMixin } from '../../utils/internal-access'
import { saveActiveGeneration } from '../../utils/active-generation.mjs'
import { resolveProductionStatusLabel } from '../../utils/manage-production-status.mjs'
import {
  formatVideoCreatedStamp,
  formatVideoElapsed,
  formatVideoPoints,
  mergeProductionRecords,
  isTalkingJob,
  videoHeadline,
  videoPixelSize,
  videoSpecParts,
  videoStatusLabel,
  videoStyleName,
  videoStyleTagNames,
  pickNextProductionRecord
} from '../../utils/mp-video-form.mjs'

const PAGE_SIZE = 10

export default {
  mixins: [internalPageMixin],
  data() {
    return {
      serviceEntry: '',
      regeneratingId: '',
      playingVideoId: '',
      loading: false,
      loadingMore: false,
      hasMore: false,
      contentPage: 0,
      videoPage: 0,
      contentHasMore: false,
      videoHasMore: false,
      videoPaged: true,
      contentQueue: [],
      videoQueue: [],
      filters: [
        { value: '', label: '全部' },
        { value: '装修家居', label: '装修家居' },
        { value: '好评笔记', label: '好评笔记' },
        { value: '视频生产', label: '视频生产' }
      ],
      items: []
    }
  },
  async onShow() {
    if (!(await this.ensureInternalAccess())) return
    this.load()
  },
  onHide() {
    this.pausePlayingVideo()
  },
  onReachBottom() {
    this.load(false)
  },
  methods: {
    thumbUrl,
    isVideo(item) {
      return item && item.record_kind === 'video'
    },
    isTalking(item) {
      return isTalkingJob(item)
    },
    recordKey(item) {
      return this.isVideo(item) ? `video-${item.id}` : `content-${item.task_id || item.id}`
    },
    cardClass(item) {
      return this.isVideo(item) ? 'card-video' : 'card-content'
    },
    contentTypeClass(item) {
      return String(item.service_entry || '').includes('好评') ? 'tag-review' : 'tag-home'
    },
    statusKey(item) {
      return String((item && item.status) || '').toLowerCase()
    },
    listTitle(item) {
      const text = String((item && item.title) || '')
        .replace(/\s+/g, ' ')
        .trim()
      return text || '-'
    },
    listBody(item) {
      const text = String((item && item.body) || '')
        .replace(/\s+/g, ' ')
        .trim()
      return text || '-'
    },
    displayStatus(item) {
      return resolveProductionStatusLabel(this.statusKey(item))
    },
    statusClass(item) {
      const label = this.displayStatus(item)
      if (label === '失败') return 'is-failed'
      if (label === '已审核') return 'is-reviewed'
      return 'is-queued'
    },
    canRegenerate(item) {
      const label = this.displayStatus(item)
      return label === '失败' || label === '排队中'
    },
    taskIdOf(item) {
      return (item && (item.task_id || item.id)) || ''
    },
    canView(item) {
      return this.displayStatus(item) === '已审核' || Boolean(item && item.content_code)
    },
    videoHeadline,
    videoSpecParts,
    videoStyleName,
    videoStyleTagNames,
    videoPixelSize,
    videoPrompt(item) {
      return String(item.prompt || (item.request && item.request.prompt) || '').replace(/\s+/g, ' ').trim() || '-'
    },
    videoCreatedStamp(item) {
      return formatVideoCreatedStamp(item && item.created_at)
    },
    videoElapsed(item) {
      return formatVideoElapsed(item)
    },
    videoPointsText(item) {
      return formatVideoPoints(item && item.points)
    },
    videoSucceeded(item) {
      return this.statusKey(item) === 'succeeded' && Boolean(this.videoPlayback(item))
    },
    videoElementId(item) {
      return `job-video-${item && item.id}`
    },
    videoPlayback(item) {
      const url = item && item.result && item.result.playback_url
      return url ? mediaUrl(url) : ''
    },
    videoPoster(item) {
      const url = String((item && item.poster_url) || '')
      if (!/\.thumb\.|x-oss-process=/i.test(url)) return ''
      return mediaUrl(url)
    },
    playVideo(item) {
      const id = item && item.id
      if (!id || !this.videoPlayback(item)) return
      if (this.playingVideoId && this.playingVideoId !== id) this.pauseVideo(this.playingVideoId)
      this.playingVideoId = id
      this.$nextTick(() => {
        const ctx = uni.createVideoContext(this.videoElementId(item), this)
        if (ctx && ctx.play) ctx.play()
      })
    },
    videoStatus(item) {
      return videoStatusLabel(item.status, item)
    },
    videoStatusClass(item) {
      const status = this.statusKey(item)
      if (status === 'failed') return 'is-failed'
      if (status === 'succeeded') return 'is-reviewed'
      return 'is-queued'
    },
    videoCover(item) {
      const url = item.result && item.result.cover && item.result.cover.playback_url
      return url ? mediaUrl(url) : ''
    },
    onVideoPlay(item) {
      const id = item && item.id
      if (!id) return
      if (this.playingVideoId && this.playingVideoId !== id) this.pauseVideo(this.playingVideoId)
      this.playingVideoId = id
    },
    pauseVideo(id) {
      if (!id || typeof uni.createVideoContext !== 'function') return
      const ctx = uni.createVideoContext(this.videoElementId({ id }), this)
      if (ctx && ctx.pause) ctx.pause()
    },
    pausePlayingVideo() {
      if (!this.playingVideoId) return
      this.pauseVideo(this.playingVideoId)
      this.playingVideoId = ''
    },
    previewCover(item) {
      const url = this.videoCover(item)
      if (!url) return
      uni.previewImage({ urls: [url], current: url })
    },
    downloadCover(item) {
      const url = this.videoCover(item)
      if (!url) return
      saveImageUrlToPhotosAlbum(url).catch(() => {})
    },
    downloadVideo(item) {
      const url = this.videoPlayback(item)
      if (!url) return
      uni.showLoading({ title: '下载中' })
      downloadMediaToTempFile(url)
        .then(
          (filePath) =>
            new Promise((resolve, reject) => {
              uni.saveVideoToPhotosAlbum({
                filePath,
                success: resolve,
                fail: reject
              })
            })
        )
        .then(() => uni.showToast({ title: '已保存到相册', icon: 'success' }))
        .catch(() => uni.showToast({ title: '保存失败，请检查相册权限', icon: 'none' }))
        .finally(() => uni.hideLoading())
    },
    canRetryVideo(item) {
      return this.statusKey(item) === 'failed'
    },
    formatCreatedAt(value) {
      if (!value) return '-'
      const date = new Date(value)
      if (Number.isNaN(date.getTime())) return String(value)
      const pad = (n) => String(n).padStart(2, '0')
      return (
        `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())} ` +
        `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
      )
    },
    changeFilter(value) {
      this.serviceEntry = value
      this.load(true)
    },
    async load(reset = true) {
      if (!reset && (this.loading || this.loadingMore || !this.hasMore)) return
      if (reset) {
        this.playingVideoId = ''
        this.loading = true
        this.loadingMore = false
        this.hasMore = false
        this.contentPage = 0
        this.videoPage = 0
        this.contentHasMore = this.serviceEntry !== '视频生产'
        this.videoHasMore = this.serviceEntry === '' || this.serviceEntry === '视频生产'
        this.videoPaged = true
        this.contentQueue = []
        this.videoQueue = []
        this.items = []
      } else {
        this.loadingMore = true
      }
      try {
        const next = await this.fetchNextPage()
        this.items = reset ? next : this.items.concat(next)
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        this.loading = false
        this.loadingMore = false
      }
    },
    async fetchNextPage() {
      if (this.serviceEntry === '视频生产') return this.fetchVideoPage()
      if (this.serviceEntry === '装修家居' || this.serviceEntry === '好评笔记') return this.fetchContentPage()
      return this.fetchMergedPage()
    },
    async fetchContentPage() {
      this.contentPage += 1
      const params = { page: this.contentPage, page_size: PAGE_SIZE }
      if (this.serviceEntry) params.service_entry = this.serviceEntry
      const data = await mpContentApi.list(params)
      const rows = mergeProductionRecords((data.items || []).slice(0, PAGE_SIZE), [])
      const total = Number(data.total || 0)
      this.hasMore = this.contentPage * PAGE_SIZE < total
      return rows
    },
    takeVideoJobs(data) {
      const jobs = data.jobs || []
      if (Object.prototype.hasOwnProperty.call(data, 'has_more')) {
        this.videoPaged = true
        return { jobs: jobs.slice(0, PAGE_SIZE), hasMore: Boolean(data.has_more) }
      }
      this.videoPaged = false
      return { jobs: jobs.slice(0, PAGE_SIZE), hasMore: jobs.length > PAGE_SIZE, rest: jobs.slice(PAGE_SIZE) }
    },
    async fetchVideoPage() {
      if (!this.videoPaged && this.videoQueue.length) {
        const jobs = this.videoQueue.splice(0, PAGE_SIZE)
        this.hasMore = this.videoQueue.length > 0
        return mergeProductionRecords([], jobs)
      }
      this.videoPage += 1
      const data = await mpVideoApi.listJobs('', '', { page: this.videoPage, page_size: PAGE_SIZE })
      const page = this.takeVideoJobs(data)
      if (!this.videoPaged) this.videoQueue = page.rest || []
      this.hasMore = page.hasMore
      return mergeProductionRecords([], page.jobs)
    },
    async fetchMergedPage() {
      const page = []
      while (page.length < PAGE_SIZE) {
        if (!this.contentQueue.length && this.contentHasMore) {
          this.contentPage += 1
          const data = await mpContentApi.list({ page: this.contentPage, page_size: PAGE_SIZE })
          this.contentQueue = this.contentQueue.concat(data.items || [])
          this.contentHasMore = this.contentPage * PAGE_SIZE < Number(data.total || 0)
        }
        if (!this.videoQueue.length && this.videoHasMore) {
          this.videoPage += 1
          try {
            const data = await mpVideoApi.listJobs('', '', { page: this.videoPage, page_size: PAGE_SIZE })
            const pageJobs = this.takeVideoJobs(data)
            this.videoQueue = this.videoQueue.concat(this.videoPaged ? pageJobs.jobs : pageJobs.jobs.concat(pageJobs.rest || []))
            this.videoHasMore = this.videoPaged ? pageJobs.hasMore : false
          } catch (error) {
            this.videoHasMore = false
            if (!this.contentQueue.length && !page.length) throw error
          }
        }
        const nextKind = pickNextProductionRecord(this.contentQueue[0], this.videoQueue[0])
        if (!nextKind) break
        if (nextKind === 'content') page.push(...mergeProductionRecords([this.contentQueue.shift()], []))
        else page.push(...mergeProductionRecords([], [this.videoQueue.shift()]))
      }
      this.hasMore =
        page.length === PAGE_SIZE &&
        Boolean(this.contentQueue.length || this.videoQueue.length || this.contentHasMore || this.videoHasMore)
      return page
    },
    open(item) {
      const taskId = this.taskIdOf(item)
      if (!taskId) {
        uni.showToast({ title: '缺少任务编号', icon: 'none' })
        return
      }
      uni.navigateTo({
        url: `/subpages/generate/result?task_id=${taskId}&service_entry=${encodeURIComponent(item.service_entry || '')}`
      })
    },
    openVideo(item) {
      if (!item || !item.id) return
      this.pausePlayingVideo()
      uni.navigateTo({
        url: `/subpages/generate/video-detail?job_id=${encodeURIComponent(item.id)}`
      })
    },
    async retryVideo(item) {
      if (!item || !item.id || this.regeneratingId) return
      this.regeneratingId = item.id
      try {
        if (this.isTalking(item)) await mpVideoApi.regenerateTalkingJob(item.id)
        else await mpVideoApi.regenerateJob(item.id)
        uni.showToast({ title: '已重新提交', icon: 'success' })
        await this.load(true)
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        this.regeneratingId = ''
      }
    },
    regenerate(item) {
      const taskId = this.taskIdOf(item)
      if (!taskId || this.regeneratingId) return
      this.regeneratingId = taskId
      saveActiveGeneration(taskId, item.service_entry || '')
      uni.navigateTo({
        url: `/subpages/generate/locked?task_id=${taskId}&service_entry=${encodeURIComponent(
          item.service_entry || ''
        )}&from=manage`
      })
      this.regeneratingId = ''
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 16px 16px 24px;
}
.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.filter {
  padding: 6px 12px;
  border-radius: 14px;
  background: #fff;
  color: #8a817c;
  font-size: 13px;
}
.filter.active {
  background: #be2d22;
  color: #fff;
}
.empty {
  text-align: center;
  color: #8a817c;
  padding: 40px 0;
}
.card {
  background: #fff;
  border-radius: 14px;
  padding: 14px 14px 12px;
  margin-bottom: 12px;
}
.card-video {
  border: 1px solid rgba(190, 45, 34, 0.12);
}
.row {
  display: flex;
  align-items: flex-start;
  margin-bottom: 10px;
}
.label {
  width: 72px;
  flex-shrink: 0;
  color: #8a817c;
  font-size: 13px;
  line-height: 20px;
}
.value {
  flex: 1;
  min-width: 0;
  color: #2b2422;
  font-size: 13px;
  line-height: 20px;
  word-break: break-all;
}
.value.ellipsis {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  word-break: normal;
}
.value.muted {
  color: #b8b0aa;
}
.value.is-failed {
  color: #be2d22;
}
.value.is-queued {
  color: #2b6cb0;
}
.value.is-reviewed {
  color: #2b6cb0;
}
.tag-video {
  color: #be2d22;
  font-weight: 600;
}
.tag-review {
  color: #b45309;
  font-weight: 600;
}
.tag-home {
  color: #2b6cb0;
  font-weight: 600;
}
.cover-row {
  align-items: center;
}
.cover {
  width: 72px;
  height: 96px;
  border-radius: 8px;
  background: #eee;
}
.video-headline {
  display: block;
  margin-bottom: 8px;
  color: #8a817c;
  font-size: 12px;
  line-height: 18px;
}
.video-prompt {
  display: block;
  margin-bottom: 8px;
  color: #2b2422;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.spec-card {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
  padding: 8px;
  border-radius: 10px;
  background: #f7f4f2;
}
.spec-chip {
  padding: 2px 8px;
  border-radius: 8px;
  background: #fff;
  color: #2b2422;
  font-size: 12px;
  line-height: 18px;
}
.record-video {
  width: 100%;
  height: 200px;
  margin-bottom: 8px;
  border-radius: 10px;
  background: #111;
}
.record-poster {
  position: relative;
  overflow: hidden;
}
.record-poster-image {
  width: 100%;
  height: 200px;
}
.record-play {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  padding: 6px 14px;
  border-radius: 16px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 13px;
}
.video-wait {
  display: block;
  margin-bottom: 8px;
  color: #8a817c;
  font-size: 13px;
}
.video-card-body {
  display: block;
}
.video-meta {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  color: #8a817c;
  font-size: 11px;
  line-height: 16px;
}
.card-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
.action-btn {
  flex: 1;
  min-width: 0;
  height: 40px;
  line-height: 40px;
  text-align: center;
  border-radius: 20px;
  background: #be2d22;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  white-space: nowrap;
}
.action-btn.ghost {
  background: #f7f4f2;
  color: #be2d22;
}
.action-btn.disabled {
  opacity: 0.6;
}
.list-footer {
  text-align: center;
  color: #8a817c;
  font-size: 13px;
  padding: 8px 0 16px;
}
</style>
