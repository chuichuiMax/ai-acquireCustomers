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
          <image class="picked-thumb" :src="item.preview" mode="aspectFill" @click="previewSelected(index)" />
          <text class="picked-remove" @click.stop="removeImage(item.id)">×</text>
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
        <text class="block-title">生成封面</text>
        <switch :checked="form.with_cover" color="#BE2D22" @change="onCoverSwitch" />
      </view>
      <text class="hint">{{ form.with_cover ? '开启后填写标题，并按封面图生成' : '关闭后不生成封面' }}</text>
      <template v-if="form.with_cover">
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
        <view class="field-head cover-subtitle-head">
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
      </template>
    </view>

    <view v-if="subtitleSwitchEnabled" class="block">
      <view class="field-head">
        <text class="block-title">生成字幕</text>
        <switch :checked="form.subtitle_enabled" color="#BE2D22" @change="onSubtitleSwitch" />
      </view>
      <text class="hint">{{ form.subtitle_enabled ? '每张参考图一句，成片按顺序贴到对应画面' : '关闭后不压字幕' }}</text>
      <template v-if="form.subtitle_enabled">
        <text v-if="!selectedImages.length" class="hint">请先选择参考图</text>
        <template v-else-if="subtitleFilledCount">
          <text class="hint">已填写 {{ subtitleFilledCount }}/{{ selectedImages.length }} 句</text>
          <text class="subtitle-preview">{{ subtitlePreviewText }}</text>
        </template>
        <text v-else class="hint">请为每张参考图填写一句字幕</text>
        <view class="subtitle-entry" @click="openSubtitleEditor">{{ subtitleFilledCount ? '修改字幕' : '填写字幕' }}</view>
      </template>
    </view>

    <view v-if="tagCombos.length" class="block">
      <view class="field-head">
        <text class="block-title">视频风格</text>
        <text class="link" @click="toggleVisualDetail">{{ visualDetailOpen ? '收起' : '详情' }}</text>
      </view>
      <view class="choices">
        <text
          v-for="combo in tagCombos"
          :key="combo.id || combo.name"
          class="choice"
          :class="{ on: tagComboSelected(combo) }"
          @click="applyTagCombo(combo)"
        >{{ combo.name }}</text>
      </view>
    </view>

    <view v-if="showVisualDetail" class="block prompt-tag-block">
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
      <text class="hint">开启后可选择 AI 自动配乐，或从曲库选曲混音</text>
      <view v-if="form.with_audio" class="audio-mode-row" :class="{ on: form.audio_mode === 'auto' }" @click="selectAudioAuto">
        <view class="audio-mode-radio" :class="{ on: form.audio_mode === 'auto' }" />
        <view class="audio-mode-copy">
          <text class="audio-mode-title">使用 AI 自动生成</text>
          <text class="audio-mode-desc">生成视频时由模型自动配置音轨，无需选曲</text>
        </view>
      </view>
      <view
        v-if="form.with_audio"
        class="audio-mode-row"
        :class="{ on: form.audio_mode === 'library' }"
        @click="selectAudioLibrary"
      >
        <view class="audio-mode-radio" :class="{ on: form.audio_mode === 'library' }" />
        <view class="audio-mode-copy">
          <text class="audio-mode-title">从曲库选曲</text>
          <text class="audio-mode-desc">从下方曲目中选择一条混音，最多展示 3 条</text>
        </view>
      </view>
      <view v-if="form.with_audio && form.audio_mode === 'library'" class="audio-list">
        <view
          v-for="item in visibleAudios"
          :key="item.id"
          class="audio-row"
          :class="{
            on: form.audio_id === item.id,
            playing: previewId === item.id
          }"
          @click="selectLibraryAudio(item)"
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
            <view v-if="previewId === item.id" class="audio-wave-wrap">
              <view class="audio-progress-rail">
                <view class="audio-wave" :style="{ width: `${Math.max(previewProgress, 4)}%` }">
                  <view
                    v-for="bar in audioWaveBars"
                    :key="bar"
                    class="audio-wave-bar"
                    :style="{ animationDelay: `${((bar - 1) % 8) * 0.07}s` }"
                  />
                </view>
                <view class="audio-progress-line" />
              </view>
              <text class="audio-playing-hint">{{ previewProgressLabel }}</text>
            </view>
          </view>
        </view>
        <text v-if="!visibleAudios.length" class="hint">还没有上传曲目时，可先选「AI 自动生成」</text>
      </view>
    </view>

    <view class="submit-spacer" />
    <view class="submit-bar">
      <text v-if="catalog.cover_backend_ready === false" class="error">
        封面能力未就绪，请联系管理员配置视频封面模型
      </text>
      <view class="submit-row">
        <view class="quote-wrap">
          <text class="quote-main">本月已使用 {{ monthlyUsed }} 条</text>
          <text class="quote-balance">剩余 {{ monthlyRemainingText }}</text>
          <text v-if="false" class="quote-main">
            预计
            <text class="quote-points">{{ quotedPoints ?? '-' }}</text>
            积分
          </text>
          <text v-if="false" class="quote-balance">账户可用 {{ points.company_balance ?? '-' }}</text>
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

    <view v-if="subtitleEditorOpen" class="subtitle-mask" @click="closeSubtitleEditor">
      <view class="subtitle-sheet" @click.stop>
        <view class="field-head">
          <text class="block-title">填写字幕</text>
          <text class="link" @click="closeSubtitleEditor">完成</text>
        </view>
        <text class="hint">每句至少 2 个字，这一段最多 {{ subtitleLimit }} 个字</text>
        <scroll-view scroll-y class="subtitle-scroll">
          <view v-for="(image, index) in selectedImages" :key="`${image.id}-${index}`" class="subtitle-edit-row">
            <image class="subtitle-thumb" :src="image.preview" mode="aspectFill" />
            <view class="subtitle-edit-main">
              <text class="subtitle-edit-label">参考图 {{ index + 1 }}</text>
              <textarea
                :value="form.subtitle_lines[index]"
                class="textarea subtitle-line-input"
                :maxlength="subtitleLimit"
                placeholder="这一张参考图对应画面的字幕"
                placeholder-class="input-placeholder"
                @input="onSubtitleInput(index, $event)"
              />
              <text class="subtitle-count">{{ subtitleLineLength(index) }}/{{ subtitleLimit }}</text>
            </view>
          </view>
        </scroll-view>
      </view>
    </view>
  </view>
</template>

<script>
import GalleryMaterialPicker from './gallery-material-picker.vue'
import { mpContentApi, mpVideoApi } from '../apis/mp'
import { errorMessage, mediaUrl } from '../utils/request'
import {
  MP_VIDEO_MAX_MATERIALS,
  videoMaxMaterials,
  sharedVideoCaseImages,
  aspectNote,
  aspectStyle,
  buildVideoCreatePayload,
  canSubmitVideo,
  clarityNote,
  defaultVideoModelId,
  durationForImageCount,
  quoteVideoPoints,
  resolveTagCombos,
  moveSelectedImage,
  subtitleCharCount,
  subtitleSegmentLimit,
  subtitleSubmitError
} from '../utils/mp-video-form.mjs'

const ROLE_OPTIONS = [
  { value: 'reference', label: '参考图' },
  { value: 'cover', label: '封面' }
]

export default {
  name: 'VideoProductionForm',
  components: { GalleryMaterialPicker },
  props: {
    reuseDraft: { type: Object, default: null },
    initialCases: { type: Array, default: () => [] }
  },
  data() {
    return {
      maxMaterials: MP_VIDEO_MAX_MATERIALS,
      catalog: { models: [], tag_groups: [], tag_combos: [], options: {}, audios: [], default_prompt: '' },
      points: {},
      quote: {},
      form: {
        prompt: '',
        tag_ids: [],
        combo_id: '',
        duration: '',
        aspect: '',
        clarity: '',
        with_audio: true,
        audio_mode: 'auto',
        audio_id: '',
        cover_title: '',
        cover_subtitle: '',
        cover_image_id: '',
        with_cover: true,
        subtitle_enabled: false,
        subtitle_lines: []
      },
      selectedImages: [],
      subtitleEditorOpen: false,
      promptOpen: false,
      visualDetailOpen: false,
      visualTab: 'camera',
      submitting: false,
      previewId: '',
      previewCtx: null,
      previewProgress: 0,
      previewCurrent: 0,
      previewDuration: 0,
      previewTick: 0,
      previewTimer: null,
      // 固定宽度竖条，进度只增加露出数量，不会把单条拉宽
      audioWaveBars: Array.from({ length: 64 }, (_, index) => index + 1),
      maxVisibleAudios: 3,
      insertedPrompts: {},
      libraryOpen: false,
      catalogReady: false
    }
  },
  computed: {
    libraryInitialSelected() {
      return this.selectedImages.filter((item) => item.id && !String(item.id).startsWith('local-'))
    },
    visibleAudios() {
      const list = this.catalog.audios || []
      const capped = list.slice(0, this.maxVisibleAudios)
      const selectedId = this.form.audio_id
      if (!selectedId || capped.some((item) => item.id === selectedId)) return capped
      const selected = list.find((item) => item.id === selectedId)
      if (!selected) return capped
      return [...capped.slice(0, Math.max(0, this.maxVisibleAudios - 1)), selected]
    },
    previewProgressLabel() {
      const format = (seconds) => {
        const total = Math.max(0, Math.floor(Number(seconds) || 0))
        const minute = String(Math.floor(total / 60)).padStart(2, '0')
        const second = String(total % 60).padStart(2, '0')
        return `${minute}:${second}`
      }
      if (!this.previewDuration) return `${format(this.previewCurrent)} / --:--`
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
    tagCombos() {
      return resolveTagCombos(this.catalog)
    },
    subtitleSwitchEnabled() {
      return this.catalog.subtitle_switch_enabled === true
    },
    subtitleLimit() {
      return subtitleSegmentLimit(this.form.duration, this.selectedImages.length)
    },
    subtitleFilledCount() {
      return (this.form.subtitle_lines || []).filter((line) => String(line || '').trim()).length
    },
    subtitlePreviewText() {
      return this.selectedImages
        .map((item, index) => {
          const line = String((this.form.subtitle_lines || [])[index] || '').trim()
          return line ? `${index + 1}. ${line}` : ''
        })
        .filter(Boolean)
        .join(' · ')
    },
    showVisualDetail() {
      return !this.tagCombos.length || this.visualDetailOpen
    },
    activeVisualGroup() {
      return this.visualGroups.find((item) => item.code === this.visualTab) || this.visualGroups[0] || null
    },
    activeVisualTags() {
      return (this.activeVisualGroup && this.activeVisualGroup.tags) || []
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
    canSubmit() {
      return canSubmitVideo({ form: this.form, images: this.selectedImages }) && this.monthlyQuotaOpen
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
    'selectedImages.length'(count) {
      const next = durationForImageCount(this.options.duration, count)
      if (next) this.form.duration = next
      this.syncSubtitleLines()
    },
    'form.clarity'() {
      this.refreshQuote()
    },
    'form.with_audio'(enabled) {
      if (!enabled) {
        this.form.audio_id = ''
        this.form.audio_mode = ''
      } else if (!this.form.audio_mode) {
        this.form.audio_mode = 'auto'
        this.form.audio_id = ''
      }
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
    onCoverSwitch(event) {
      this.form.with_cover = Boolean(event.detail && event.detail.value)
      this.refreshQuote()
    },
    onSubtitleSwitch(event) {
      this.form.subtitle_enabled = Boolean(event.detail && event.detail.value)
      if (!this.form.subtitle_enabled) this.subtitleEditorOpen = false
      this.syncSubtitleLines()
    },
    syncSubtitleLines() {
      const count = this.selectedImages.length
      const next = (this.form.subtitle_lines || []).slice(0, count)
      while (next.length < count) next.push('')
      this.form.subtitle_lines = next
    },
    subtitleLineLength(index) {
      return subtitleCharCount(this.form.subtitle_lines[index])
    },
    onSubtitleInput(index, event) {
      const next = [...(this.form.subtitle_lines || [])]
      next[index] = (event.detail && event.detail.value) || ''
      this.form.subtitle_lines = next
    },
    openSubtitleEditor() {
      if (!this.selectedImages.length) {
        uni.showToast({ title: '请先选择参考图', icon: 'none' })
        return
      }
      this.syncSubtitleLines()
      this.subtitleEditorOpen = true
    },
    closeSubtitleEditor() {
      this.subtitleEditorOpen = false
    },
    async bootstrap() {
      try {
        const [catalog, points] = await Promise.all([mpVideoApi.catalog(), mpVideoApi.points()])
        this.catalog = catalog || this.catalog
        this.maxMaterials = videoMaxMaterials(this.catalog)
        this.points = points || {}
        if (!this.subtitleSwitchEnabled) {
          this.form.subtitle_enabled = false
          this.subtitleEditorOpen = false
        }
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
        else {
          this.applyInitialCases()
          await this.refreshQuote()
        }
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
        combo_id: '',
        duration: this.optionValue(this.options.duration, draft.duration),
        aspect: this.optionValue(this.options.aspect, draft.aspect),
        clarity: this.optionValue(this.options.clarity, draft.clarity),
        with_audio: Boolean(draft.with_audio),
        audio_mode: draft.with_audio
          ? draft.audio_mode === 'library' || draft.audio_id
            ? 'library'
            : 'auto'
          : '',
        audio_id: draft.with_audio && (draft.audio_mode === 'library' || draft.audio_id) ? draft.audio_id || '' : '',
        cover_title: draft.cover_title || '',
        cover_subtitle: draft.cover_subtitle || '',
        cover_image_id: draft.cover_image_id || (images[0] && images[0].id) || '',
        with_cover: Boolean(String(draft.cover_title || '').trim() && String(draft.cover_subtitle || '').trim())
      }
      const inserted = {}
      for (const tag of draft.tags || []) {
        if (tag && tag.id && tag.prompt_text) inserted[tag.id] = tag.prompt_text
      }
      this.insertedPrompts = inserted
      this.selectedImages = images
      this.syncSubtitleLines()
      this.form.duration = this.optionValue(this.options.duration, draft.duration)
      this.syncComboId()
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
    applyInitialCases() {
      const images = sharedVideoCaseImages(this.initialCases, this.maxMaterials)
      if (!images.length) return
      this.selectedImages = images
      this.syncSubtitleLines()
      this.form.cover_image_id = images[0].id
    },
    getCaseImages() {
      return sharedVideoCaseImages(this.selectedImages, this.maxMaterials)
    },
    clearMaterials() {
      this.selectedImages = []
      this.form.cover_image_id = ''
    },
    previewSelected(index) {
      const urls = this.selectedImages.map((item) => item.preview).filter(Boolean)
      if (!urls.length) return
      const current = urls[Math.max(0, Math.min(index, urls.length - 1))]
      uni.previewImage({ urls, current })
    },
    removeImage(id) {
      const index = this.selectedImages.findIndex((item) => item.id === id)
      this.selectedImages = this.selectedImages.filter((item) => item.id !== id)
      if (index >= 0) {
        const next = [...(this.form.subtitle_lines || [])]
        next.splice(index, 1)
        this.form.subtitle_lines = next
      }
      if (this.form.cover_image_id === id) this.form.cover_image_id = ''
    },
    visualTagsById() {
      const map = new Map()
      for (const group of this.visualGroups) {
        for (const tag of group.tags || []) map.set(tag.id, tag)
      }
      return map
    },
    tagComboSelected(combo) {
      const ids = combo.tag_ids || []
      const visualIds = this.visualTagsById()
      const selected = this.form.tag_ids.filter((id) => visualIds.has(id))
      return ids.length > 0 && selected.length === ids.length && ids.every((id) => selected.includes(id))
    },
    syncComboId() {
      const found = this.tagCombos.find((combo) => this.tagComboSelected(combo))
      this.form.combo_id = found ? found.id : ''
    },
    replaceVisualTags(tags) {
      const visualIds = [...this.visualTagsById().keys()]
      this.form.tag_ids = this.form.tag_ids.filter((id) => !visualIds.includes(id))
      let prompt = this.form.prompt
      const inserted = { ...this.insertedPrompts }
      visualIds.forEach((id) => {
        const sentence = inserted[id]
        if (sentence && prompt.includes(sentence)) {
          prompt = prompt.replace(sentence, '').replace(/\n{3,}/g, '\n\n')
        }
        delete inserted[id]
      })
      tags.forEach((tag) => {
        this.form.tag_ids = [...this.form.tag_ids, tag.id]
        if (tag.prompt_text) {
          prompt = `${prompt.trim()}\n${tag.prompt_text}`.trim()
          inserted[tag.id] = tag.prompt_text
        }
      })
      this.insertedPrompts = inserted
      this.form.prompt = prompt.trim()
      this.syncComboId()
    },
    applyTagCombo(combo) {
      if (this.tagComboSelected(combo)) {
        this.replaceVisualTags([])
        return
      }
      const tagsById = this.visualTagsById()
      const tags = (combo.tag_ids || []).map((id) => tagsById.get(id)).filter(Boolean)
      if (!tags.length) return
      this.replaceVisualTags(tags)
    },
    toggleVisualDetail() {
      this.visualDetailOpen = !this.visualDetailOpen
      this.promptOpen = this.visualDetailOpen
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
      this.form.combo_id = ''
      this.insertedPrompts = {}
    },
    toggleTag(group, tag) {
      if (!group || !tag) return
      const sameGroup = (group.tags || []).map((item) => item.id)
      const removing = this.form.tag_ids.includes(tag.id)
      const groups = this.visualGroups
      const index = groups.findIndex((item) => item.code === group.code)
      const laterSelected = groups.slice(index + 1).some((item) =>
        (item.tags || []).some((entry) => this.form.tag_ids.includes(entry.id))
      )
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
      this.syncComboId()
      const next = groups[index + 1]
      // 首次点选当前组：自动切到下一组；后面组已选过则不打断用户
      if (!removing && next && !laterSelected) this.visualTab = next.code
    },
    onAudioSwitch(event) {
      this.form.with_audio = Boolean(event.detail.value)
      if (!this.form.with_audio) {
        this.stopPreview()
        this.form.audio_mode = ''
        this.form.audio_id = ''
        return
      }
      if (!this.form.audio_mode) {
        this.form.audio_mode = 'auto'
        this.form.audio_id = ''
      }
    },
    selectAudioAuto() {
      this.form.audio_mode = 'auto'
      this.form.audio_id = ''
      this.stopPreview()
    },
    selectAudioLibrary() {
      this.form.audio_mode = 'library'
      const first = this.visibleAudios[0]
      if (!this.form.audio_id || !this.visibleAudios.some((item) => item.id === this.form.audio_id)) {
        this.form.audio_id = first ? first.id : ''
      }
      if (!this.visibleAudios.some((item) => item.id === this.previewId)) this.stopPreview()
    },
    selectLibraryAudio(item) {
      if (!item || !item.id) return
      this.form.audio_mode = 'library'
      this.form.audio_id = item.id
    },
    clearPreviewTimer() {
      if (this.previewTimer) {
        clearInterval(this.previewTimer)
        this.previewTimer = null
      }
    },
    syncPreviewProgress(ctx) {
      if (!ctx || this.previewCtx !== ctx) return
      const current = Math.max(0, Number(ctx.currentTime) || 0)
      this.previewCurrent = current
      const duration = Number(ctx.duration)
      if (Number.isFinite(duration) && duration > 0) {
        this.previewDuration = duration
        this.previewProgress = Math.min(100, Math.max(6, (current / duration) * 100))
      }
    },
    stopPreview() {
      this.clearPreviewTimer()
      if (this.previewCtx) {
        try {
          this.previewCtx.onCanplay(() => {})
          this.previewCtx.onTimeUpdate(() => {})
          this.previewCtx.onEnded(() => {})
          this.previewCtx.onStop(() => {})
          this.previewCtx.onError(() => {})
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
      this.previewTick = 0
    },
    previewAudio(item) {
      if (!item.preview_url) return
      if (this.previewId === item.id) {
        this.stopPreview()
        return
      }
      this.stopPreview()
      this.selectLibraryAudio(item)
      const ctx = uni.createInnerAudioContext()
      ctx.src = item.preview_url
      ctx.obeyMuteSwitch = false
      ctx.onCanplay(() => {
        this.syncPreviewProgress(ctx)
      })
      ctx.onTimeUpdate(() => {
        if (this.previewCtx !== ctx) return
        const now = Date.now()
        if (now - this.previewTick < 80) return
        this.previewTick = now
        this.syncPreviewProgress(ctx)
      })
      ctx.onEnded(() => {
        if (this.previewCtx !== ctx) return
        this.previewProgress = 100
        if (this.previewDuration) this.previewCurrent = this.previewDuration
        this.stopPreview()
      })
      ctx.onError(() => {
        if (this.previewCtx !== ctx) return
        uni.showToast({ title: '试听失败', icon: 'none' })
        this.stopPreview()
      })
      this.previewCtx = ctx
      this.previewId = item.id
      this.previewProgress = 6
      this.clearPreviewTimer()
      this.previewTimer = setInterval(() => this.syncPreviewProgress(ctx), 200)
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
      this.syncSubtitleLines()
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
      const subtitleOn = this.subtitleSwitchEnabled && this.form.subtitle_enabled
      const subtitleError = subtitleSubmitError({
        enabled: subtitleOn,
        lines: this.form.subtitle_lines,
        images: this.selectedImages,
        duration: this.form.duration
      })
      if (subtitleError) {
        uni.showToast({ title: subtitleError, icon: 'none' })
        return
      }
      this.submitting = true
      try {
        const payload = buildVideoCreatePayload({
          form: { ...this.form, subtitle_enabled: subtitleOn },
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
            uni.navigateTo({
              url: `/subpages/generate/video-detail?job_id=${encodeURIComponent(jobId)}`
            })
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
.cover-subtitle-head {
  margin-top: 16px;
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
.audio-mode-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin-top: 10px;
  padding: 12px;
  border-radius: 12px;
  background: #f7f4f2;
}
.audio-mode-row.on {
  background: rgba(190, 45, 34, 0.12);
}
.audio-mode-radio {
  width: 18px;
  height: 18px;
  margin-top: 2px;
  border-radius: 50%;
  border: 1.5px solid #c4bbb4;
  box-sizing: border-box;
  flex-shrink: 0;
}
.audio-mode-radio.on {
  border-color: #be2d22;
  background: radial-gradient(circle at center, #be2d22 0 45%, transparent 48%);
}
.audio-mode-copy {
  flex: 1;
  min-width: 0;
}
.audio-mode-title {
  display: block;
  color: #2b2422;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}
.audio-mode-desc {
  display: block;
  margin-top: 2px;
  color: #8a817c;
  font-size: 12px;
  line-height: 18px;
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
.audio-row.on,
.audio-row.playing {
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
.audio-wave-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin-top: 2px;
}
.audio-progress-rail {
  display: flex;
  align-items: center;
  width: 100%;
  height: 22px;
  gap: 0;
}
.audio-wave {
  display: flex;
  align-items: center;
  flex-shrink: 0;
  height: 22px;
  gap: 2px;
  overflow: hidden;
}
.audio-progress-line {
  flex: 1;
  min-width: 0;
  height: 2px;
  border-radius: 1px;
  background: rgba(43, 36, 34, 0.16);
}
.audio-wave-bar {
  width: 3px;
  flex-shrink: 0;
  height: 20px;
  border-radius: 2px;
  background: #be2d22;
  transform: scaleY(0.28);
  transform-origin: center center;
  animation: audio-wave-pulse 0.9s ease-in-out infinite;
}
.audio-wave-bar:nth-child(3n) {
  animation-duration: 0.75s;
}
.audio-wave-bar:nth-child(3n + 1) {
  animation-duration: 1.05s;
}
.audio-wave-bar:nth-child(4n) {
  opacity: 0.7;
}
@keyframes audio-wave-pulse {
  0%,
  100% {
    transform: scaleY(0.25);
    opacity: 0.45;
  }
  35% {
    transform: scaleY(1);
    opacity: 1;
  }
  65% {
    transform: scaleY(0.5);
    opacity: 0.75;
  }
}
.audio-playing-hint {
  color: #be2d22;
  font-size: 11px;
  line-height: 14px;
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
.subtitle-preview {
  display: block;
  overflow: hidden;
  color: #2b2422;
  font-size: 13px;
  line-height: 20px;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.subtitle-entry {
  margin-top: 8px;
  height: 36px;
  line-height: 36px;
  text-align: center;
  border-radius: 18px;
  background: #f7f4f2;
  color: #be2d22;
  font-size: 14px;
}
.subtitle-mask {
  position: fixed;
  left: 0;
  right: 0;
  top: 0;
  bottom: 0;
  z-index: 60;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: flex-end;
}
.subtitle-sheet {
  width: 100%;
  max-height: 78vh;
  padding: 16px 14px calc(16px + env(safe-area-inset-bottom));
  border-radius: 16px 16px 0 0;
  background: #fff;
  box-sizing: border-box;
}
.subtitle-scroll {
  max-height: 58vh;
}
.subtitle-edit-row {
  display: flex;
  gap: 10px;
  margin-top: 12px;
}
.subtitle-thumb {
  width: 56px;
  height: 56px;
  border-radius: 8px;
  background: #f7f4f2;
  flex: none;
}
.subtitle-edit-main {
  flex: 1;
  min-width: 0;
}
.subtitle-edit-label {
  display: block;
  margin-bottom: 6px;
  color: #2b2422;
  font-size: 13px;
}
.subtitle-line-input {
  min-height: 64px;
  height: 64px;
}
.subtitle-count {
  display: block;
  margin-top: 4px;
  color: #8a817c;
  font-size: 12px;
  text-align: right;
}
</style>
