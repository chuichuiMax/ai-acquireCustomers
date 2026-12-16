<template>
  <view class="video-form">
    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>参考素材</text>
        <text class="clear" @click="clearMaterials">清空</text>
      </view>
      <text class="meta">{{ selectedImages.length }}/{{ maxMaterials }} · 图片</text>
      <view class="material-row">
        <view v-for="(item, index) in selectedImages" :key="`${item.id}-${index}`" class="picked">
          <image class="picked-thumb" :src="item.preview" mode="aspectFill" />
          <text class="picked-remove" @click="removeImage(item.id)">×</text>
          <picker :range="roleLabels" @change="onRoleChange(item, $event)">
            <view class="picked-role">{{ roleBadge(item) }} ▾</view>
          </picker>
          <view class="picked-order">
            <text
              class="order-btn"
              :class="{ disabled: !canMoveImage(item, -1) }"
              @click="moveImage(item, -1)"
            >左移</text>
            <text
              class="order-btn"
              :class="{ disabled: !canMoveImage(item, 1) }"
              @click="moveImage(item, 1)"
            >右移</text>
          </view>
          <text class="picked-name">{{ index + 1 }}. {{ item.name }}</text>
        </view>
        <view v-if="selectedImages.length < maxMaterials" class="material-tile" @click="pickUpload">+</view>
        <view v-if="selectedImages.length < maxMaterials" class="material-tile library" @click="openLibrary">
          <view class="library-folder-icon" aria-hidden="true">
            <view class="library-folder-tab" />
            <view class="library-folder-body" />
          </view>
          <text>素材库</text>
        </view>
      </view>
      <text v-if="!selectedImages.length" class="hint">还没有参考素材</text>
      <text class="hint">点左移、右移调整顺序。封面默认用最先选中的一张，可点角色改为封面。</text>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>封面标题</text>
        <text class="clear" @click="form.cover_title = ''">清空</text>
      </view>
      <textarea
        v-model="form.cover_title"
        class="textarea title-area"
        maxlength="60"
        placeholder="示例: 洋湖天序120㎡"
        placeholder-class="input-placeholder"
      />
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>封面副标题</text>
        <text class="clear" @click="form.cover_subtitle = ''">清空</text>
      </view>
      <input
        v-model="form.cover_subtitle"
        class="input subtitle-input"
        maxlength="120"
        placeholder="示例: 现代雅致实景案例分享"
        placeholder-class="subtitle-placeholder"
        placeholder-style="font-size:14px;line-height:44px;color:#b8b0aa;"
      />
    </view>

    <view class="block prompt-tag-block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>画面描述 {{ form.prompt.length }}/8000</text>
        <view class="field-actions">
          <text class="link" @click="promptOpen = !promptOpen">{{ promptOpen ? '收起' : '自定义' }}</text>
          <text class="clear" @click="clearPrompt">清空</text>
        </view>
      </view>
      <textarea
        v-if="promptOpen"
        v-model="form.prompt"
        class="textarea tall"
        maxlength="8000"
        placeholder="请输入画面描述"
        placeholder-class="input-placeholder"
      />
      <text v-else class="hint">默认使用视频配置中的画面描述，点「自定义」可修改</text>

      <view class="inner-divider" />

      <view class="field-head tag-head">
        <view class="tag-tabs">
          <text
            v-for="group in visualGroups"
            :key="group.code"
            class="tag-tab"
            :class="{ active: visualTab === group.code }"
            @click="visualTab = group.code"
          >{{ group.name }}</text>
        </view>
        <text class="clear" @click="clearVisualTags">清空</text>
      </view>
      <view class="choices">
        <text
          v-for="tag in activeVisualTags"
          :key="tag.id"
          class="choice"
          :class="{ on: form.tag_ids.includes(tag.id) }"
          @click="toggleTag(activeVisualGroup, tag)"
        >{{ tag.name }}</text>
      </view>
    </view>

    <view class="rule-sep">
      <view class="rule-line" />
      <text class="block-title rule-title">规则</text>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>时长</text>
        <text class="clear" @click="form.duration = ''">清空</text>
      </view>
      <view class="choices">
        <text
          v-for="item in options.duration"
          :key="item.id"
          class="choice"
          :class="{ on: form.duration === item.value }"
          @click="form.duration = item.value"
        >{{ item.label }}</text>
      </view>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>画幅</text>
        <text class="clear" @click="form.aspect = ''">清空</text>
      </view>
      <view class="option-grid">
        <view
          v-for="item in options.aspect"
          :key="item.id"
          class="option-tile"
          :class="{ on: form.aspect === item.value }"
          @click="form.aspect = item.value"
        >
          <view class="frame" :style="aspectBox(item.value)" />
          <text class="option-value">{{ item.value }}</text>
          <text class="option-note">{{ aspectHint(item.value) }}</text>
        </view>
      </view>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title"><text class="req">*</text>清晰度</text>
        <text class="clear" @click="form.clarity = ''">清空</text>
      </view>
      <view class="option-grid">
        <view
          v-for="item in options.clarity"
          :key="item.id"
          class="option-tile"
          :class="{ on: form.clarity === item.value }"
          @click="form.clarity = item.value"
        >
          <text class="option-value">{{ item.label }}</text>
          <text class="option-note">{{ clarityHint(item.value) }}</text>
        </view>
      </view>
    </view>

    <view class="block">
      <view class="field-head">
        <text class="block-title">生成音频</text>
        <switch :checked="form.with_audio" color="#BE2D22" @change="onAudioSwitch" />
      </view>
      <text class="hint">同步生成环境音中配乐</text>
      <view v-if="form.with_audio" class="audio-list">
        <view
          v-for="item in catalog.audios || []"
          :key="item.id"
          class="audio-row"
          :class="{ on: form.audio_id === item.id || previewId === item.id }"
          @click="form.audio_id = item.id"
        >
          <view
            v-if="item.preview_url"
            class="audio-play-btn"
            :class="{ playing: previewId === item.id }"
            @click.stop="previewAudio(item)"
          >
            <text class="audio-play-icon">{{ previewId === item.id ? '❚❚' : '▶' }}</text>
          </view>
          <view class="audio-meta">
            <text class="audio-name">{{ item.name }}</text>
            <view v-if="previewId === item.id" class="audio-progress-track">
              <view class="audio-progress-fill" :style="{ width: `${previewProgress}%` }" />
            </view>
            <text v-if="previewId === item.id" class="audio-playing-hint">
              {{ previewProgressLabel }}
            </text>
          </view>
        </view>
        <text v-if="!(catalog.audios || []).length" class="hint">还没有音频，请先在视频配置里上传</text>
      </view>
    </view>

    <view class="submit-spacer" />
    <view class="submit-bar">
      <text v-if="catalog.cover_backend_ready === false" class="error">
        封面能力未就绪，请联系管理员配置视频封面模型
      </text>
      <view class="submit-row">
        <view class="quote-wrap">
          <text class="quote-main">
            预计
            <text class="quote-points">{{ quotedPoints ?? '-' }}</text>
            积分
          </text>
          <text class="quote-balance">账户可用 {{ points.company_balance ?? '-' }}</text>
        </view>
        <button
          class="submit"
          :loading="submitting"
          :disabled="submitting || !canSubmit || catalog.cover_backend_ready === false"
          @click="submit"
        >生成视频</button>
      </view>
    </view>

    <gallery-material-picker
      :visible="libraryOpen"
      mode="multi"
      :max-count="maxMaterials"
      :initial-selected="libraryInitialSelected"
      @close="closeLibrary"
      @confirm="onLibraryConfirm"
    />
  </view>
</template>

<script>
import GalleryMaterialPicker from './gallery-material-picker.vue'
import { mpContentApi, mpVideoApi } from '../apis/mp'
import { errorMessage, mediaUrl } from '../utils/request'
import {
  MP_VIDEO_MAX_MATERIALS,
  aspectNote,
  aspectStyle,
  buildVideoCreatePayload,
  canSubmitVideo,
  clarityNote,
  defaultVideoModelId,
  quoteVideoPoints,
  moveSelectedImage
} from '../utils/mp-video-form.mjs'

const ROLE_OPTIONS = [
  { value: 'reference', label: '参考图' },
  { value: 'cover', label: '封面' }
]

export default {
  name: 'VideoProductionForm',
  components: { GalleryMaterialPicker },
  props: {
    reuseDraft: { type: Object, default: null }
  },
  data() {
    return {
      maxMaterials: MP_VIDEO_MAX_MATERIALS,
      catalog: { models: [], tag_groups: [], options: {}, audios: [], default_prompt: '' },
      points: {},
      quote: {},
      form: {
        prompt: '',
        tag_ids: [],
        duration: '',
        aspect: '',
        clarity: '',
        with_audio: false,
        audio_id: '',
        cover_title: '',
        cover_subtitle: '',
        cover_image_id: ''
      },
      selectedImages: [],
      promptOpen: false,
      visualTab: 'camera',
      submitting: false,
      previewId: '',
      previewCtx: null,
      previewProgress: 0,
      previewCurrent: 0,
      previewDuration: 0,
      insertedPrompts: {},
      libraryOpen: false,
      catalogReady: false
    }
  },
  computed: {
    libraryInitialSelected() {
      return this.selectedImages.filter((item) => item.id && !String(item.id).startsWith('local-'))
    },
    previewProgressLabel() {
      const format = (seconds) => {
        const total = Math.max(0, Math.floor(Number(seconds) || 0))
        const minute = String(Math.floor(total / 60)).padStart(2, '0')
        const second = String(total % 60).padStart(2, '0')
        return `${minute}:${second}`
      }
      if (!this.previewDuration) return '正在播放'
      return `${format(this.previewCurrent)} / ${format(this.previewDuration)}`
    },
    roleLabels() {
      return ROLE_OPTIONS.map((item) => item.label)
    },
    options() {
      return this.catalog.options || {}
    },
    visualGroups() {
      return (this.catalog.tag_groups || []).filter((item) => item.code !== 'audio')
    },
    activeVisualGroup() {
      return this.visualGroups.find((item) => item.code === this.visualTab) || this.visualGroups[0] || null
    },
    activeVisualTags() {
      return (this.activeVisualGroup && this.activeVisualGroup.tags) || []
    },
    canSubmit() {
      return canSubmitVideo({ form: this.form, images: this.selectedImages })
    },
    quotedPoints() {
      const points = quoteVideoPoints({
        catalog: this.catalog,
        modelId: defaultVideoModelId(this.catalog),
        durationValue: this.form.duration,
        clarityValue: this.form.clarity,
        withAudio: this.form.with_audio
      })
      return points == null ? this.quote.points : points
    }
  },
  watch: {
    'form.duration'() {
      this.refreshQuote()
    },
    'form.clarity'() {
      this.refreshQuote()
    },
    'form.with_audio'(enabled) {
      if (!enabled) this.form.audio_id = ''
      this.refreshQuote()
    },
    reuseDraft(draft) {
      if (draft && this.catalogReady) this.applyReuse(draft)
    }
  },
  mounted() {
    this.bootstrap()
  },
  beforeUnmount() {
    this.stopPreview()
  },
  methods: {
    aspectHint: aspectNote,
    clarityHint: clarityNote,
    aspectBox: aspectStyle,
    async bootstrap() {
      try {
        const [catalog, points] = await Promise.all([mpVideoApi.catalog(), mpVideoApi.points()])
        this.catalog = catalog || this.catalog
        this.points = points || {}
        if (!this.form.prompt) this.form.prompt = catalog.default_prompt || ''
        if (!this.visualTab && this.visualGroups[0]) this.visualTab = this.visualGroups[0].code
        const defaults = catalog.options || {}
        if (!this.form.duration) {
          const item = (defaults.duration || []).find((row) => row.is_default) || (defaults.duration || [])[0]
          if (item) this.form.duration = item.value
        }
        if (!this.form.aspect) {
          const item = (defaults.aspect || []).find((row) => row.is_default) || (defaults.aspect || [])[0]
          if (item) this.form.aspect = item.value
        }
        if (!this.form.clarity) {
          const item = (defaults.clarity || []).find((row) => row.is_default) || (defaults.clarity || [])[0]
          if (item) this.form.clarity = item.value
        }
        this.catalogReady = true
        if (this.reuseDraft) this.applyReuse(this.reuseDraft)
        else await this.refreshQuote()
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      }
    },
    optionValue(list, value) {
      const found = (list || []).find((item) => String(item.value) === String(value))
      return found ? found.value : value
    },
    applyReuse(draft) {
      if (!draft) return
      const images = (draft.images || [])
        .filter((item) => item && item.id)
        .slice(0, this.maxMaterials)
        .map((item) => ({
          id: item.id,
          name: item.name || '参考图',
          preview: mediaUrl(item.preview || ''),
          role: 'reference'
        }))
      this.form = {
        ...this.form,
        prompt: draft.prompt || this.form.prompt,
        tag_ids: [...(draft.tag_ids || [])],
        duration: this.optionValue(this.options.duration, draft.duration),
        aspect: this.optionValue(this.options.aspect, draft.aspect),
        clarity: this.optionValue(this.options.clarity, draft.clarity),
        with_audio: Boolean(draft.with_audio),
        audio_id: draft.audio_id || '',
        cover_title: draft.cover_title || '',
        cover_subtitle: draft.cover_subtitle || '',
        cover_image_id: draft.cover_image_id || (images[0] && images[0].id) || ''
      }
      const inserted = {}
      for (const tag of draft.tags || []) {
        if (tag && tag.id && tag.prompt_text) inserted[tag.id] = tag.prompt_text
      }
      this.insertedPrompts = inserted
      this.selectedImages = images
      this.promptOpen = Boolean(String(draft.prompt || '').trim())
      this.$emit('reuse-applied')
      this.refreshQuote()
    },
    async refreshQuote() {
      try {
        const payload = buildVideoCreatePayload({
          form: this.form,
          images: this.selectedImages,
          modelId: defaultVideoModelId(this.catalog)
        })
        this.quote = await mpVideoApi.quote(payload)
      } catch (error) {
        this.quote = {}
      }
    },
    roleBadge(item) {
      if (this.form.cover_image_id === item.id) return '封面'
      return '参考图'
    },
    canMoveImage(item, direction) {
      const index = this.selectedImages.findIndex((row) => row.id === item.id)
      if (index < 0) return false
      const target = index + direction
      return target >= 0 && target < this.selectedImages.length
    },
    moveImage(item, direction) {
      if (!this.canMoveImage(item, direction)) return
      const index = this.selectedImages.findIndex((row) => row.id === item.id)
      this.selectedImages = moveSelectedImage(this.selectedImages, index, direction)
    },
    onRoleChange(item, event) {
      const option = ROLE_OPTIONS[event.detail.value]
      if (!option || option.value !== 'cover') return
      if (String(item.id).startsWith('local-')) {
        uni.showToast({ title: '请等待上传完成后再设为封面', icon: 'none' })
        return
      }
      this.form.cover_image_id = item.id
    },
    clearMaterials() {
      this.selectedImages = []
      this.form.cover_image_id = ''
    },
    removeImage(id) {
      this.selectedImages = this.selectedImages.filter((item) => item.id !== id)
      if (this.form.cover_image_id === id) this.form.cover_image_id = ''
    },
    clearPrompt() {
      this.clearVisualTags()
      this.form.prompt = ''
    },
    clearVisualTags() {
      let prompt = this.form.prompt
      Object.values(this.insertedPrompts).forEach((sentence) => {
        if (sentence && prompt.includes(sentence)) {
          prompt = prompt.replace(sentence, '').replace(/\n{3,}/g, '\n\n').trim()
        }
      })
      this.form.prompt = prompt
      this.form.tag_ids = []
      this.insertedPrompts = {}
    },
    toggleTag(group, tag) {
      if (!group || !tag) return
      const sameGroup = (group.tags || []).map((item) => item.id)
      const removing = this.form.tag_ids.includes(tag.id)
      this.form.tag_ids = this.form.tag_ids.filter((id) => !sameGroup.includes(id))
      let prompt = this.form.prompt
      sameGroup.forEach((id) => {
        const sentence = this.insertedPrompts[id]
        if (sentence && prompt.includes(sentence)) {
          prompt = prompt.replace(sentence, '').replace(/\n{3,}/g, '\n\n')
        }
        delete this.insertedPrompts[id]
      })
      if (!removing) {
        this.form.tag_ids = [...this.form.tag_ids, tag.id]
        if (tag.prompt_text) {
          prompt = `${prompt.trim()}\n${tag.prompt_text}`.trim()
          this.insertedPrompts = { ...this.insertedPrompts, [tag.id]: tag.prompt_text }
        }
      }
      this.form.prompt = prompt.trim()
    },
    onAudioSwitch(event) {
      this.form.with_audio = Boolean(event.detail.value)
      if (!this.form.with_audio) this.stopPreview()
    },
    stopPreview() {
      if (this.previewCtx) {
        try {
          this.previewCtx.stop()
          this.previewCtx.destroy()
        } catch (error) {
          /* ignore */
        }
        this.previewCtx = null
      }
      this.previewId = ''
      this.previewProgress = 0
      this.previewCurrent = 0
      this.previewDuration = 0
    },
    previewAudio(item) {
      if (!item.preview_url) return
      if (this.previewId === item.id) {
        this.stopPreview()
        return
      }
      this.stopPreview()
      this.form.audio_id = item.id
      const ctx = uni.createInnerAudioContext()
      ctx.src = item.preview_url
      ctx.autoplay = true
      ctx.onCanplay(() => {
        const duration = Number(ctx.duration) || 0
        if (duration > 0) this.previewDuration = duration
      })
      ctx.onTimeUpdate(() => {
        const current = Number(ctx.currentTime) || 0
        const duration = Number(ctx.duration) || this.previewDuration || 0
        this.previewCurrent = current
        this.previewDuration = duration
        this.previewProgress = duration > 0 ? Math.min(100, (current / duration) * 100) : 0
      })
      ctx.onEnded(() => this.stopPreview())
      ctx.onStop(() => {
        this.previewProgress = 0
        this.previewCurrent = 0
      })
      ctx.onError(() => {
        uni.showToast({ title: '试听失败', icon: 'none' })
        this.stopPreview()
      })
      this.previewCtx = ctx
      this.previewId = item.id
      try {
        ctx.play()
      } catch (error) {
        uni.showToast({ title: '试听失败', icon: 'none' })
        this.stopPreview()
      }
    },
    pickUpload() {
      const remain = this.maxMaterials - this.selectedImages.length
      if (remain <= 0) {
        uni.showToast({ title: `最多选择${this.maxMaterials}张`, icon: 'none' })
        return
      }
      uni.chooseImage({
        count: remain,
        sizeType: ['compressed'],
        success: async (res) => {
          for (const filePath of res.tempFilePaths || []) {
            if (this.selectedImages.length >= this.maxMaterials) break
            const localId = `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
            this.selectedImages = [
              ...this.selectedImages,
              { id: localId, name: '上传中', preview: filePath, role: 'reference' }
            ]
            try {
              const uploaded = await mpContentApi.uploadCover(filePath, 'uncategorized')
              const id = uploaded.library_item_id || ''
              if (!id) throw new Error('上传未返回素材编号')
              this.selectedImages = this.selectedImages.map((item) =>
                item.id === localId
                  ? {
                      id,
                      name: (uploaded.asset && uploaded.asset.original_file_name) || '上传图片',
                      preview: filePath,
                      role: 'reference'
                    }
                  : item
              )
              if (!this.form.cover_image_id) this.form.cover_image_id = id
            } catch (error) {
              this.selectedImages = this.selectedImages.filter((item) => item.id !== localId)
              uni.showToast({ title: error.message || errorMessage(error), icon: 'none' })
              break
            }
          }
          this.refreshQuote()
        }
      })
    },
    openLibrary() {
      this.libraryOpen = true
    },
    closeLibrary() {
      this.libraryOpen = false
    },
    onLibraryConfirm(draft) {
      const locals = this.selectedImages.filter((item) => String(item.id || '').startsWith('local-'))
      const room = Math.max(0, this.maxMaterials - locals.length)
      const drafted = (draft || []).slice(0, room)
      this.selectedImages = [...locals, ...drafted].slice(0, this.maxMaterials)
      if (!this.selectedImages.some((item) => item.id === this.form.cover_image_id)) {
        this.form.cover_image_id =
          this.selectedImages.find((item) => !String(item.id).startsWith('local-'))?.id || ''
      }
      this.closeLibrary()
      this.refreshQuote()
    },
    async submit() {
      if (!this.canSubmit || this.submitting) return
      const modelId = defaultVideoModelId(this.catalog)
      if (!modelId) {
        uni.showToast({ title: '暂无可用视频模型', icon: 'none' })
        return
      }
      this.submitting = true
      try {
        const payload = buildVideoCreatePayload({
          form: this.form,
          images: this.selectedImages,
          modelId
        })
        const data = await mpVideoApi.createJobs(payload)
        if (data.queue_warning) {
          uni.showToast({ title: data.queue_warning, icon: 'none' })
        } else {
          uni.showToast({ title: '已提交生成', icon: 'success' })
        }
        const jobId = ((data.jobs || [])[0] || {}).id
        if (jobId) {
          setTimeout(() => {
            uni.navigateTo({ url: `/pages/manage/video-detail?job_id=${encodeURIComponent(jobId)}` })
          }, 400)
        }
        this.$emit('submitted', data)
      } catch (error) {
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        this.submitting = false
        try {
          this.points = await mpVideoApi.points()
        } catch (error) {
          /* ignore */
        }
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
.clear,
.link {
  color: #8a817c;
  font-size: 13px;
}
.field-actions {
  display: flex;
  gap: 12px;
}
.meta,
.hint {
  display: block;
  color: #8a817c;
  font-size: 12px;
  line-height: 18px;
  margin-bottom: 8px;
}
.hint.center {
  text-align: center;
  padding: 24px 0;
}
.error {
  display: block;
  color: #be2d22;
  font-size: 12px;
  margin-bottom: 8px;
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
.picked-role {
  margin-top: 4px;
  padding: 2px 6px;
  border-radius: 8px;
  background: #f7f4f2;
  color: #be2d22;
  font-size: 11px;
  text-align: center;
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
.input,
.textarea {
  width: 100%;
  box-sizing: border-box;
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
.subtitle-input {
  height: 44px;
  line-height: 44px;
  padding-top: 0;
  padding-bottom: 0;
  font-size: 14px;
}
.subtitle-placeholder {
  color: #b8b0aa;
  font-size: 14px;
  line-height: 44px;
}
.textarea.tall {
  min-height: 140px;
}
.input-placeholder {
  color: #b8b0aa;
  font-size: 13px;
}
.prompt-tag-block .hint {
  margin-bottom: 0;
}
.inner-divider {
  height: 1px;
  background: #e8e2dd;
  margin: 14px 0;
}
.tag-head {
  margin-bottom: 10px;
  align-items: flex-end;
}
.tag-tabs {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  flex: 1;
  min-width: 0;
}
.tag-tab {
  position: relative;
  padding: 0 0 6px;
  color: #8a817c;
  font-size: 14px;
  line-height: 20px;
  background: transparent;
}
.tag-tab.active {
  color: #be2d22;
  font-weight: 600;
}
.tag-tab.active::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2px;
  border-radius: 1px;
  background: currentColor;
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
.rule-sep {
  margin: 4px 0 12px;
}
.rule-line {
  height: 1px;
  background: #e8e2dd;
  margin-bottom: 10px;
}
.rule-title {
  display: block;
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
.frame {
  border: 1.5px solid #8a817c;
  border-radius: 2px;
  margin-bottom: 2px;
}
.option-tile.on .frame {
  border-color: #be2d22;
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
.audio-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 8px;
}
.audio-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: #f7f4f2;
}
.audio-row.on {
  background: rgba(190, 45, 34, 0.12);
}
.audio-play-btn {
  width: 36px;
  height: 36px;
  border-radius: 18px;
  background: #be2d22;
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.audio-play-btn.playing {
  background: #8a2119;
}
.audio-play-icon {
  font-size: 12px;
  line-height: 1;
}
.audio-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.audio-name {
  color: #2b2422;
  font-size: 11px;
  line-height: 16px;
}
.audio-progress-track {
  width: 100%;
  height: 3px;
  border-radius: 2px;
  background: rgba(43, 36, 34, 0.12);
  overflow: hidden;
}
.audio-progress-fill {
  height: 100%;
  border-radius: 2px;
  background: #be2d22;
}
.audio-playing-hint {
  color: #be2d22;
  font-size: 11px;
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
