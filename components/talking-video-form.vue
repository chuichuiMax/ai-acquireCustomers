<template>
  <view class="video-form">
    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>案例图</text>
        <text v-if="cases.length" class="clear" @click="clearCases">清空</text>
      </view>
      <text class="meta">{{ cases.length }}/{{ maxCases }} · 按讲解顺序</text>
      <view class="material-row">
        <view v-for="(item, index) in cases" :key="`${item.id}-${index}`" class="picked">
          <image class="picked-thumb" :src="item.preview" mode="aspectFill" @click="previewCases(index)" />
          <text class="picked-remove" @click.stop="removeCase(item.id)">×</text>
          <view class="picked-order">
            <text
              class="order-btn"
              :class="{ disabled: !canMoveCase(index, -1) }"
              @click="moveCase(index, -1)"
            >左移</text>
            <text
              class="order-btn"
              :class="{ disabled: !canMoveCase(index, 1) }"
              @click="moveCase(index, 1)"
            >右移</text>
          </view>
          <text class="picked-name">{{ index + 1 }}. {{ item.name || '案例图' }}</text>
        </view>
        <view v-if="cases.length < maxCases" class="material-tile" @click="pickUpload">+</view>
        <view v-if="cases.length < maxCases" class="material-tile library" @click="openLibrary">
          <view class="library-folder-icon" aria-hidden="true">
            <view class="library-folder-tab" />
            <view class="library-folder-body" />
          </view>
          <text>素材库</text>
        </view>
      </view>
      <text v-if="!cases.length" class="hint">还没有案例图</text>
      <text class="hint">点左移、右移调整顺序。生成后自动识图写旁白并分镜，无需改稿</text>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title">本人形象</text>
        <switch :checked="useLikeness" color="#BE2D22" @change="onLikenessSwitch" />
      </view>
      <text class="hint">开启后上传正面半身照，用于口播出镜</text>
      <template v-if="useLikeness">
        <view class="material-row">
          <view v-if="portrait" class="picked">
            <image class="picked-thumb" :src="portrait.preview" mode="aspectFill" @click="previewPortrait" />
            <text class="picked-remove" @click.stop="clearPortrait">×</text>
            <text class="picked-name">{{ portrait.name || '形象照' }}</text>
          </view>
          <view v-if="!portrait" class="material-tile" @click="pickPortrait">+</view>
          <view v-if="!portrait" class="material-tile library" @click="openPortraitLibrary">
            <view class="library-folder-icon" aria-hidden="true">
              <view class="library-folder-tab" />
              <view class="library-folder-body" />
            </view>
            <text>素材库</text>
          </view>
        </view>
        <view class="portrait-rules">
          <text class="portrait-rules-title">形象照基本要求</text>
          <text class="hint">正面半身或肩部以上，正脸对着镜头，五官清楚。</text>
          <text class="hint">画面里只有一个人，不要墨镜、口罩或帽檐遮挡面部。</text>
          <text class="hint">光线均匀，面部清晰。服装会作为出镜穿着。</text>
          <text class="hint">不要使用明星、公众人物或带平台水印的网图。</text>
        </view>
      </template>
    </view>

    <view v-if="ownVoiceEnabled" class="block">
      <view class="field-head">
        <text class="block-title">本人声音</text>
        <switch :checked="useOwnVoice" color="#BE2D22" @change="onOwnVoiceSwitch" />
      </view>
      <text class="hint">开启后用你的声纹。上传过的声纹会保存，下次可以直接选用</text>
      <text v-if="useOwnVoice" class="hint">打开本人声音后，成片按这段录音的音色讲解，不复述录音里的原话</text>
      <template v-if="useOwnVoice">
        <view
          v-for="item in ownVoices"
          :key="item.id"
          class="voice-option"
          :class="{ on: ownVoiceId === item.id }"
          @click="ownVoiceId = item.id"
        >
          <text class="voice-name">{{ item.name }}</text>
          <view class="voice-meta">
            <text class="voice-seconds">{{ Math.round(item.duration_seconds || 0) }}秒</text>
            <text class="voice-delete" @click.stop="removeOwnVoice(item)">删除</text>
          </view>
        </view>
        <text v-if="!ownVoices.length" class="hint">还没有保存的声纹，请先录一段或上传录音</text>
        <view class="voice-actions">
          <text class="voice-btn" @click="toggleRecord">{{ recording ? '停止录音' : '录一段' }}</text>
          <text class="voice-btn" @click="pickOwnVoiceFile">上传录音</text>
        </view>
      </template>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>时长</text>
      </view>
      <view class="choices">
        <text
          v-for="item in durationOptions"
          :key="item.value"
          class="choice"
          :class="{ on: duration === item.value }"
          @click="duration = item.value"
        >{{ item.label }}</text>
      </view>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>清晰度</text>
      </view>
      <view class="option-grid">
        <view
          v-for="item in clarityOptions"
          :key="item.value"
          class="option-tile"
          :class="{ on: clarity === item.value }"
          @click="clarity = item.value"
        >
          <text class="option-value">{{ item.label }}</text>
          <text class="option-note">{{ clarityHint(item.value) }}</text>
        </view>
      </view>
    </view>

    <view v-if="subtitleSwitchEnabled" class="block">
      <view class="field-head">
        <text class="block-title">空间字幕</text>
        <switch :checked="subtitleEnabled" color="#BE2D22" @change="onSubtitleSwitch" />
      </view>
      <text class="hint">开启后按识别到的空间自动压字幕</text>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title">生成封面</text>
        <switch :checked="withCover" color="#BE2D22" @change="onCoverSwitch" />
      </view>
      <text class="hint">{{ withCover ? '开启后填写标题，封面用第一张案例图' : '关闭后不生成封面' }}</text>
      <template v-if="withCover">
        <view class="field-head">
          <text class="block-title"><text class="req">*</text>封面标题</text>
          <text class="clear" @click="coverTitle = ''">清空</text>
        </view>
        <textarea
          v-model="coverTitle"
          class="textarea title-area"
          maxlength="60"
          placeholder="示例: 洋湖天序120㎡"
          placeholder-class="input-placeholder"
        />
        <view class="field-head cover-subtitle-head">
          <text class="block-title"><text class="req">*</text>封面副标题</text>
          <text class="clear" @click="coverSubtitle = ''">清空</text>
        </view>
        <input
          v-model="coverSubtitle"
          class="input"
          maxlength="120"
          placeholder="示例: 现代雅致实景案例分享"
          placeholder-class="input-placeholder"
        />
      </template>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title">讲解要求</text>
        <text v-if="requirements" class="clear" @click="requirements = ''">清空</text>
      </view>
      <input
        v-model="requirements"
        class="input"
        maxlength="500"
        placeholder="讲给谁、强调哪一点，可不填"
        placeholder-class="input-placeholder"
      />
    </view>

    <view class="submit-spacer" />
    <view class="submit-bar">
      <view class="submit-row">
        <view class="quote-wrap">
          <text class="quote-main">本月已使用 {{ monthlyUsed }} 条</text>
          <text class="quote-balance">剩余 {{ monthlyRemainingText }}</text>
          <text v-if="false" class="quote-main">
            预计
            <text class="quote-points">{{ estimatedPoints ?? '-' }}</text>
            积分
          </text>
          <text v-if="false" class="quote-balance">账户可用 {{ points.company_balance ?? '-' }}</text>
        </view>
        <button class="submit" :loading="submitting" :disabled="!canSubmit || submitting" @click="submit">
          生成视频
        </button>
      </view>
    </view>

    <gallery-material-picker
      :visible="libraryOpen"
      :mode="libraryTarget === 'portrait' ? 'single' : 'multi'"
      :max-count="libraryMax"
      :initial-selected="libraryInitial"
      @close="libraryOpen = false"
      @confirm="onLibraryConfirm"
    />
  </view>
</template>

<script>
import { mpContentApi, mpVideoApi } from '../apis/mp'
import GalleryMaterialPicker from './gallery-material-picker.vue'
import {
  MP_TALKING_MAX_CASES,
  talkingMaxCases,
  clarityNote,
  durationForImageCount,
  moveSelectedImage,
  sharedVideoCaseImages
} from '../utils/mp-video-form.mjs'
import { errorMessage, galleryThumbUrl, mediaUrl, thumbUrl } from '../utils/request'

export default {
  name: 'TalkingVideoForm',
  components: { GalleryMaterialPicker },
  props: {
    initialCases: { type: Array, default: () => [] }
  },
  data() {
    return {
      maxCases: MP_TALKING_MAX_CASES,
      catalog: { models: [], options: {} },
      points: {},
      cases: [],
      portrait: null,
      useLikeness: false,
      useOwnVoice: false,
      ownVoices: [],
      ownVoiceId: '',
      recording: false,
      voiceUploading: false,
      voiceDeletingId: '',
      duration: '',
      clarity: '',
      withCover: true,
      subtitleEnabled: false,
      coverTitle: '',
      coverSubtitle: '',
      requirements: '',
      submitting: false,
      libraryOpen: false,
      libraryTarget: 'cases'
    }
  },
  computed: {
    durationOptions() {
      return ((this.catalog.options && this.catalog.options.duration) || []).map((item) => ({
        value: item.value,
        label: item.label || `${item.value}秒`
      }))
    },
    clarityOptions() {
      return ((this.catalog.options && this.catalog.options.clarity) || []).map((item) => ({
        value: item.value,
        label: item.label || item.value
      }))
    },
    libraryMax() {
      return this.libraryTarget === 'portrait' ? 1 : Math.max(0, this.maxCases - this.cases.length)
    },
    libraryInitial() {
      return []
    },
    estimatedPoints() {
      const model = (this.catalog.models || []).find((item) => item.enabled !== false) || (this.catalog.models || [])[0]
      const rate = model && model.point_rates && model.point_rates[this.clarity]
      if (!Number.isFinite(Number(rate)) || !this.duration) return null
      const cover = this.withCover ? Number(this.catalog.cover_points || 0) : 0
      return Math.round((Number(rate) * Number(this.duration) + cover) * 100) / 100
    },
    monthlyUsed() {
      return Number(this.points.monthly_used ?? 0)
    },
    monthlyRemainingText() {
      if (this.points.monthly_unlimited) return '不限'
      if (this.points.monthly_remaining == null) return '-'
      return String(this.points.monthly_remaining)
    },
    monthlyQuotaOpen() {
      if (this.points.monthly_unlimited) return true
      if (this.points.monthly_remaining == null) return true
      return Number(this.points.monthly_remaining) > 0
    },
    ownVoiceEnabled() {
      return this.catalog.own_voice_enabled === true
    },
    ownVoiceOn() {
      return this.ownVoiceEnabled && this.useOwnVoice
    },
    subtitleSwitchEnabled() {
      if (this.catalog.subtitle_switch_enabled !== true) return false
      const styles = this.catalog.subtitle_styles
      if (!styles) return true
      return styles.some((item) => item.id === 'dot-center' && item.enabled !== false)
    },
    subtitleOn() {
      return this.subtitleSwitchEnabled && this.subtitleEnabled
    },
    canSubmit() {
      if (!this.cases.length || !this.duration || !this.clarity || this.submitting) return false
      if (this.cases.some((item) => String(item.id).startsWith('local-'))) return false
      if (this.useLikeness) {
        if (!this.portrait || String(this.portrait.id).startsWith('local-')) return false
      }
      if (this.ownVoiceOn && !this.ownVoiceId) return false
      if (this.withCover && (!String(this.coverTitle || '').trim() || !String(this.coverSubtitle || '').trim())) return false
      if (!this.monthlyQuotaOpen) return false
      return true
    }
  },
  mounted() {
    this.bootstrap()
  },
  watch: {
    'cases.length'(count) {
      const next = durationForImageCount((this.catalog.options && this.catalog.options.duration) || [], count, 4)
      if (next) this.duration = next
    }
  },
  methods: {
    clarityHint(value) {
      return clarityNote(value)
    },
    canMoveCase(index, direction) {
      const target = index + direction
      return index >= 0 && target >= 0 && target < this.cases.length
    },
    moveCase(index, direction) {
      if (!this.canMoveCase(index, direction)) return
      this.cases = moveSelectedImage(this.cases, index, direction)
    },
    async bootstrap() {
      try {
        const [catalog, points] = await Promise.all([mpVideoApi.catalog(), mpVideoApi.points()])
        this.catalog = catalog || this.catalog
        this.maxCases = talkingMaxCases(this.catalog)
        this.points = points || {}
        const defaults = this.catalog.options || {}
        if (!this.duration) {
          const item = (defaults.duration || []).find((row) => row.is_default) || (defaults.duration || [])[0]
          if (item) this.duration = item.value
        }
        if (!this.clarity) {
          const item = (defaults.clarity || []).find((row) => row.is_default) || (defaults.clarity || [])[0]
          if (item) this.clarity = item.value
        }
        this.applyInitialCases()
        if (!this.ownVoiceEnabled) {
          this.useOwnVoice = false
          this.ownVoiceId = ''
        } else {
          try {
            await this.loadOwnVoices()
          } catch (error) {
            this.ownVoices = []
          }
        }
        if (!this.subtitleSwitchEnabled) this.subtitleEnabled = false
      } catch (error) {
        uni.showToast({ title: errorMessage(error) || '加载失败', icon: 'none' })
      }
    },
    onLikenessSwitch(event) {
      this.useLikeness = Boolean(event.detail.value)
      if (!this.useLikeness) {
        this.clearPortrait()
      }
    },
    onOwnVoiceSwitch(event) {
      this.useOwnVoice = Boolean(event.detail.value)
      if (this.useOwnVoice && !this.ownVoiceId && this.ownVoices[0]) this.ownVoiceId = this.ownVoices[0].id
    },
    async loadOwnVoices() {
      const data = await mpVideoApi.listTalkingVoices()
      this.ownVoices = (data && data.items) || []
      if (!this.ownVoices.some((item) => item.id === this.ownVoiceId)) {
        this.ownVoiceId = this.ownVoices[0] ? this.ownVoices[0].id : ''
      }
    },
    removeOwnVoice(item) {
      if (!item || this.voiceDeletingId) return
      uni.showModal({
        title: '删除录音',
        content: '删除后这条录音不会再出现在列表里。正在生成中的视频如果还在用它，需要等任务结束。',
        confirmText: '删除',
        success: async ({ confirm }) => {
          if (!confirm) return
          this.voiceDeletingId = item.id
          try {
            await mpVideoApi.deleteTalkingVoice(item.id)
            if (this.ownVoiceId === item.id) this.ownVoiceId = ''
            await this.loadOwnVoices()
            uni.showToast({ title: '录音已删除', icon: 'none' })
          } catch (error) {
            uni.showToast({ title: errorMessage(error) || '录音删除失败', icon: 'none' })
          } finally {
            this.voiceDeletingId = ''
          }
        }
      })
    },
    toggleRecord() {
      if (this.voiceUploading) return
      if (typeof uni.getRecorderManager !== 'function') {
        uni.showToast({ title: '当前环境不能录音，请上传录音文件', icon: 'none' })
        return
      }
      if (!this.recorder) {
        this.recorder = uni.getRecorderManager()
        this.recorder.onStop((result) => {
          this.recording = false
          if (result && result.tempFilePath) this.uploadOwnVoice(result.tempFilePath, '本人录音.mp3')
        })
        this.recorder.onError(() => {
          this.recording = false
          uni.showToast({ title: '录音失败', icon: 'none' })
        })
      }
      if (this.recording) {
        this.recorder.stop()
        return
      }
      this.recording = true
      this.recorder.start({ duration: 20000, format: 'mp3', sampleRate: 16000 })
    },
    pickOwnVoiceFile() {
      if (this.voiceUploading) return
      const chooser = typeof uni.chooseMessageFile === 'function' ? uni.chooseMessageFile : uni.chooseFile
      if (typeof chooser !== 'function') {
        uni.showToast({ title: '当前环境不能选择录音文件', icon: 'none' })
        return
      }
      chooser({
        count: 1,
        type: 'file',
        extension: ['mp3', 'wav', 'm4a'],
        success: (result) => {
          const file = ((result && result.tempFiles) || [])[0]
          const path = file && (file.path || file.tempFilePath)
          if (path) this.uploadOwnVoice(path, (file && file.name) || '本人录音.mp3')
        }
      })
    },
    async uploadOwnVoice(filePath, filename) {
      this.voiceUploading = true
      try {
        const saved = await mpVideoApi.uploadTalkingVoice(filePath, filename)
        await this.loadOwnVoices()
        if (saved && saved.id) this.ownVoiceId = saved.id
        uni.showToast({ title: '声纹已保存，下次可以直接选用', icon: 'none' })
      } catch (error) {
        uni.showToast({ title: errorMessage(error) || '声纹保存失败', icon: 'none' })
      } finally {
        this.voiceUploading = false
      }
    },
    onCoverSwitch(event) {
      this.withCover = Boolean(event.detail && event.detail.value)
    },
    onSubtitleSwitch(event) {
      this.subtitleEnabled = Boolean(event.detail && event.detail.value)
    },
    applyInitialCases() {
      const images = sharedVideoCaseImages(this.initialCases, this.maxCases).map((item) => ({
        id: item.id,
        name: item.name,
        preview: item.preview
      }))
      if (images.length) this.cases = images
    },
    getCaseImages() {
      return sharedVideoCaseImages(this.cases, this.maxCases)
    },
    clearCases() {
      this.cases = []
    },
    clearPortrait() {
      this.portrait = null
    },
    removeCase(id) {
      this.cases = this.cases.filter((item) => item.id !== id)
    },
    previewCases(index) {
      const urls = this.cases.map((item) => item.preview).filter(Boolean)
      if (!urls.length) return
      const current = urls[Math.max(0, Math.min(index, urls.length - 1))]
      uni.previewImage({ urls, current })
    },
    previewPortrait() {
      if (!this.portrait || !this.portrait.preview) return
      uni.previewImage({ urls: [this.portrait.preview], current: this.portrait.preview })
    },
    openLibrary() {
      this.libraryTarget = 'cases'
      this.libraryOpen = true
    },
    openPortraitLibrary() {
      this.libraryTarget = 'portrait'
      this.libraryOpen = true
    },
    onLibraryConfirm(selected) {
      this.libraryOpen = false
      const items = (selected || []).filter((item) => item && item.id)
      if (this.libraryTarget === 'portrait') {
        const item = items[0]
        if (!item) return
        this.portrait = {
          id: item.id,
          name: item.name || '形象照',
          preview: galleryThumbUrl(item, 400) || thumbUrl(item.file_url || item.url || '', 400) || mediaUrl(item.file_url || '')
        }
        return
      }
      const exist = new Set(this.cases.map((item) => item.id))
      for (const item of items) {
        if (this.cases.length >= this.maxCases) break
        if (exist.has(item.id)) continue
        this.cases = [
          ...this.cases,
          {
            id: item.id,
            name: item.name || '案例图',
            preview: galleryThumbUrl(item, 400) || thumbUrl(item.file_url || item.url || '', 400) || mediaUrl(item.file_url || '')
          }
        ]
      }
    },
    pickUpload() {
      const remain = this.maxCases - this.cases.length
      if (remain <= 0) return
      uni.chooseImage({
        count: remain,
        sizeType: ['compressed'],
        success: async (res) => {
          for (const filePath of res.tempFilePaths || []) {
            if (this.cases.length >= this.maxCases) break
            await this.uploadCase(filePath)
          }
        }
      })
    },
    pickPortrait() {
      uni.chooseImage({
        count: 1,
        sizeType: ['compressed'],
        success: async (res) => {
          const filePath = (res.tempFilePaths || [])[0]
          if (!filePath) return
          await this.uploadPortrait(filePath)
        }
      })
    },
    async uploadCase(filePath) {
      const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      this.cases = [...this.cases, { id: localId, name: '上传中', preview: filePath }]
      try {
        const uploaded = await mpContentApi.uploadCover(filePath, 'uncategorized')
        const id = uploaded.library_item_id || ''
        if (!id) throw new Error('上传未返回素材编号')
        this.cases = this.cases.map((item) =>
          item.id === localId
            ? {
                id,
                name: (uploaded.asset && uploaded.asset.original_file_name) || '案例图',
                preview: filePath
              }
            : item
        )
      } catch (error) {
        this.cases = this.cases.filter((item) => item.id !== localId)
        uni.showToast({ title: errorMessage(error) || '上传失败', icon: 'none' })
      }
    },
    async uploadPortrait(filePath) {
      this.portrait = { id: `local-${Date.now()}`, name: '上传中', preview: filePath }
      try {
        const uploaded = await mpContentApi.uploadCover(filePath, 'uncategorized')
        const id = uploaded.library_item_id || ''
        if (!id) throw new Error('上传未返回素材编号')
        this.portrait = {
          id,
          name: (uploaded.asset && uploaded.asset.original_file_name) || '形象照',
          preview: filePath
        }
      } catch (error) {
        this.portrait = null
        uni.showToast({ title: errorMessage(error) || '上传失败', icon: 'none' })
      }
    },
    async submit() {
      if (!this.canSubmit) return
      this.submitting = true
      try {
        const data = await mpVideoApi.createTalkingJob({
          image_ids: this.cases.map((item) => item.id),
          portrait_image_id: this.useLikeness && this.portrait ? this.portrait.id : '',
          use_likeness: this.useLikeness,
          consented: this.useLikeness,
          use_own_voice: this.ownVoiceOn,
          own_voice_id: this.ownVoiceOn ? this.ownVoiceId : '',
          requirements: this.requirements.trim(),
          duration: this.duration,
          clarity: this.clarity,
          subtitle_enabled: this.subtitleOn,
          with_cover: this.withCover,
          cover_title: this.withCover ? this.coverTitle.trim() : '',
          cover_subtitle: this.withCover ? this.coverSubtitle.trim() : ''
        })
        const jobId = data && data.job && data.job.id
        if (!jobId) throw new Error('未返回任务编号')
        if (data.cover_warning) {
          uni.showToast({ title: data.cover_warning, icon: 'none' })
        } else {
          uni.showToast({ title: '已开始自动准备', icon: 'none' })
        }
        uni.navigateTo({
          url: `/subpages/generate/video-detail?job_id=${encodeURIComponent(jobId)}`
        })
      } catch (error) {
        uni.showModal({
          title: '生成失败',
          content: errorMessage(error) || '提交失败',
          showCancel: false
        })
      } finally {
        this.submitting = false
      }
    }
  }
}
</script>

<style scoped>
.video-form {
  padding-bottom: 0;
}
.block {
  background: #fff;
  border-radius: 14px;
  padding: 14px;
  margin-bottom: 12px;
}
.field-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.block-title {
  color: #2b2422;
  font-size: 15px;
  font-weight: 600;
}
.req {
  color: #be2d22;
  margin-right: 2px;
}
.clear {
  color: #8a817c;
  font-size: 13px;
}
.meta,
.hint {
  display: block;
  color: #8a817c;
  font-size: 12px;
  line-height: 18px;
  margin-bottom: 8px;
}
.portrait-rules {
  margin: 4px 0 8px;
}
.portrait-rules-title {
  display: block;
  margin-bottom: 4px;
  color: #2b2422;
  font-size: 13px;
  font-weight: 600;
}
.portrait-rules .hint {
  margin-bottom: 2px;
}
.voice-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
  padding: 10px 12px;
  overflow: hidden;
  border: 1px solid #eadfd8;
  border-radius: 10px;
  color: #2b2422;
  font-size: 14px;
}
.voice-option.on {
  border-color: #be2d22;
  background: #fdf4f2;
  color: #be2d22;
}
.voice-name {
  display: block;
  flex: 1;
  min-width: 0;
  width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.voice-meta {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  gap: 12px;
}
.voice-seconds {
  color: #8a817c;
  font-size: 12px;
}
.voice-delete {
  color: #8a817c;
  font-size: 12px;
}
.voice-actions {
  display: flex;
  gap: 12px;
  margin-top: 4px;
}
.voice-btn {
  color: #be2d22;
  font-size: 13px;
}
.material-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: flex-start;
}
.picked {
  width: calc((100% - 24px) / 4);
  max-width: 96px;
  position: relative;
}
.picked-thumb {
  width: 100%;
  height: 72px;
  border-radius: 10px;
  background: #eee;
  display: block;
}
.picked-remove {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  line-height: 18px;
  text-align: center;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 14px;
}
.picked-order {
  display: flex;
  justify-content: space-between;
  margin-top: 2px;
}
.order-btn {
  color: #8a817c;
  font-size: 11px;
  line-height: 18px;
}
.order-btn.disabled {
  opacity: 0.35;
}
.picked-name {
  display: block;
  margin-top: 4px;
  color: #8a817c;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.material-tile {
  width: calc((100% - 24px) / 4);
  max-width: 96px;
  height: 72px;
  flex-shrink: 0;
  border-radius: 10px;
  border: 1px dashed #d7cfc9;
  background: #faf8f6;
  color: #8a817c;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  box-sizing: border-box;
}
.material-tile.library {
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
.library-folder-icon {
  position: relative;
  width: 22px;
  height: 17px;
}
.library-folder-tab {
  position: absolute;
  top: 0;
  left: 0;
  width: 10px;
  height: 5px;
  border-radius: 2px 2px 0 0;
  background: #c4b8b0;
}
.library-folder-body {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 12px;
  border-radius: 2px;
  background: #a89b93;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
}
.choices {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.choice {
  padding: 8px 12px;
  border-radius: 12px;
  background: #f7f4f2;
  color: #2b2422;
  font-size: 13px;
}
.choice.on {
  background: rgba(190, 45, 34, 0.12);
  color: #be2d22;
  font-weight: 600;
}
.option-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.option-tile {
  min-height: 76px;
  padding: 10px 8px;
  border-radius: 12px;
  background: #f7f4f2;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  text-align: center;
  box-sizing: border-box;
}
.option-tile.on {
  background: rgba(190, 45, 34, 0.12);
}
.option-value {
  color: #2b2422;
  font-size: 13px;
  font-weight: 600;
  line-height: 18px;
}
.option-tile.on .option-value {
  color: #be2d22;
}
.option-note {
  color: #8a817c;
  font-size: 11px;
  line-height: 15px;
}
.input {
  width: 100%;
  box-sizing: border-box;
  height: 44px;
  line-height: 44px;
  background: #f7f4f2;
  border-radius: 10px;
  padding: 0 12px;
  color: #2b2422;
  font-size: 14px;
}
.input-placeholder {
  color: #b8b0aa;
  font-size: 14px;
}
.textarea {
  width: 100%;
  box-sizing: border-box;
  min-height: 64px;
  background: #f7f4f2;
  border-radius: 10px;
  padding: 10px 12px;
  color: #2b2422;
  font-size: 14px;
  line-height: 22px;
}
.textarea.title-area {
  min-height: 64px;
  height: 64px;
}
.cover-subtitle-head {
  margin-top: 16px;
}
.submit-spacer {
  height: 118px;
}
.submit-bar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: calc(52px + env(safe-area-inset-bottom));
  z-index: 15;
  padding: 10px 16px 12px;
  background: rgba(244, 241, 238, 0.96);
  border-top: 1px solid #eee8e4;
}
.submit-row {
  display: flex;
  align-items: center;
  gap: 12px;
}
.quote-wrap {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.quote-main {
  color: #2b2422;
  font-size: 13px;
  line-height: 20px;
}
.quote-points {
  color: #be2d22;
  font-size: 16px;
  font-weight: 700;
  margin: 0 2px;
}
.quote-balance {
  color: #8a817c;
  font-size: 12px;
  line-height: 16px;
}
.submit {
  flex: 2;
  height: 44px;
  line-height: 44px;
  margin: 0;
  padding: 0;
  border-radius: 22px;
  background: #be2d22;
  color: #fff;
  font-size: 16px;
  font-weight: 600;
}
.submit[disabled] {
  opacity: 0.55;
}
</style>
