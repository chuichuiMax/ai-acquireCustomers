export const MP_VIDEO_MAX_MATERIALS = 8
export const MP_TALKING_MAX_CASES = 6
const TALKING_SECONDS_PER_IMAGE = 4

export function sharedVideoCaseImages(items, maxCount = MP_VIDEO_MAX_MATERIALS) {
  return (items || [])
    .filter((item) => item && item.id)
    .slice(0, maxCount)
    .map((item) => ({
      id: item.id,
      name: item.name || '案例图',
      preview: item.preview || '',
      role: item.role || 'reference'
    }))
}
const SECONDS_PER_IMAGE = 3
const VISUAL_TAG_GROUP_CODES = ['camera', 'rhythm', 'light', 'mood']
const DEFAULT_VIDEO_TAG_COMBOS = [
  { name: '晨光治愈', groups: { camera: ['镜头缓慢推近'], rhythm: ['渐快收尾'], light: ['清晨柔光'], mood: ['温馨居家'] } },
  { name: '暖调高级', groups: { camera: ['轻微环绕'], rhythm: ['节奏轻快'], light: ['暖色夕照'], mood: ['高级质感'] } },
  { name: '电影叙事', groups: { camera: ['平稳横移'], rhythm: ['一镜到底', '渐快收尾'], light: ['逆光轮廓'], mood: ['电影感'] } },
  { name: '极简艺术', groups: { camera: ['俯拍缓慢下降'], rhythm: ['节奏轻快'], light: ['明暗对比'], mood: ['极简克制'] } },
  { name: '沉浸纪实', groups: { camera: ['手持微晃'], rhythm: ['节奏轻快'], light: ['暖色夕照'], mood: ['电影感'] } },
  { name: '动感卡点', groups: { camera: ['低角度跟拍'], rhythm: ['快切卡点'], light: ['明暗对比'], mood: ['高级质感'] } }
]

export function maxImagesForDurationOptions(options, secondsPerImage = SECONDS_PER_IMAGE) {
  const longest = Math.max(
    0,
    ...(options || [])
      .map((item) => Number(item.value))
      .filter((seconds) => Number.isFinite(seconds) && seconds > 0)
  )
  if (!longest) return secondsPerImage >= TALKING_SECONDS_PER_IMAGE ? MP_TALKING_MAX_CASES : MP_VIDEO_MAX_MATERIALS
  return Math.max(1, Math.floor(longest / secondsPerImage))
}

export function videoMaxMaterials(catalog) {
  const configured = Number(catalog && catalog.max_images)
  if (Number.isFinite(configured) && configured > 0) return configured
  return maxImagesForDurationOptions((catalog && catalog.options && catalog.options.duration) || [], SECONDS_PER_IMAGE)
}

export function talkingMaxCases(catalog) {
  const configured = Number(catalog && catalog.talking_max_cases)
  if (Number.isFinite(configured) && configured > 0) return configured
  return maxImagesForDurationOptions(
    (catalog && catalog.options && catalog.options.duration) || [],
    TALKING_SECONDS_PER_IMAGE
  )
}

export function durationForImageCount(options, imageCount, secondsPerImage = SECONDS_PER_IMAGE) {
  const list = (options || [])
    .map((item) => ({ item, seconds: Number(item.value) }))
    .filter((row) => Number.isFinite(row.seconds) && row.seconds > 0)
    .sort((a, b) => a.seconds - b.seconds)
  if (!list.length) return ''
  const count = Number(imageCount) || 0
  if (count <= 0) {
    const fallback = (options || []).find((item) => item.is_default) || options[0]
    return fallback?.value || ''
  }
  const perImage = Number(secondsPerImage) > 0 ? Number(secondsPerImage) : SECONDS_PER_IMAGE
  const need = count * perImage
  const matched = list.find((row) => row.seconds >= need)
  return (matched || list[list.length - 1]).item.value
}

export const VIDEO_STATUS_LABELS = Object.freeze({
  preparing: '准备中',
  queued: '排队中',
  running: '创作中',
  succeeded: '已完成',
  failed: '失败',
  cancelled: '已取消'
})

export const TALKING_PREPARE_STAGE_LABELS = Object.freeze({
  queued: '等待识图旁白…',
  narration: '识图写旁白中…',
  script: '生成分镜中…',
  ready: '准备完成，排队出片…',
  failed: '准备失败'
})

export function videoStatusLabel(status, job) {
  const key = String(status || '').toLowerCase()
  if (key === 'preparing') {
    const stage = String((job && job.prepare_stage) || '').toLowerCase()
    return TALKING_PREPARE_STAGE_LABELS[stage] || VIDEO_STATUS_LABELS.preparing
  }
  return VIDEO_STATUS_LABELS[key] || status || '-'
}

export function isTalkingJob(job) {
  return Boolean(job && (job.kind === 'talking' || job.creation_mode === '口播视频'))
}

export function videoCoverStatus(job) {
  return String((job && job.result && job.result.cover && job.result.cover.status) || '').toLowerCase()
}

export function isVideoCoverReady(job) {
  return videoCoverStatus(job) === 'succeeded' && Boolean(job && job.result && job.result.cover && job.result.cover.playback_url)
}

export function isVideoCoverBusy(job) {
  return ['queued', 'running', 'saving'].includes(videoCoverStatus(job))
}

export function videoCoverStatusText(job) {
  const status = videoCoverStatus(job)
  if (status === 'succeeded') return isVideoCoverReady(job) ? '封面已生成，可下载' : '封面已生成'
  if (status === 'failed') {
    const raw = (job && job.result && job.result.cover && job.result.cover.error_message) || ''
    return raw ? `封面失败：${raw}` : '封面生成失败'
  }
  if (status === 'queued') return '封面排队中…'
  if (status === 'running' || status === 'saving') return '封面生成中…'
  return ''
}

export function sameVideoMedia(prev, next) {
  return Boolean(
    prev &&
      next &&
      prev.object_name &&
      next.object_name &&
      prev.object_name === next.object_name &&
      prev.bucket_name === next.bucket_name
  )
}

export function stabilizeVideoJob(prev, next) {
  if (!prev || !next || prev.id !== next.id) return next
  const prevResult = prev.result || {}
  const nextResult = { ...(next.result || {}) }
  if (prevResult.playback_url && sameVideoMedia(prevResult, nextResult)) {
    nextResult.playback_url = prevResult.playback_url
  }
  const prevCover = prevResult.cover || {}
  const nextCover = { ...(nextResult.cover || {}) }
  if (prevCover.playback_url && sameVideoMedia(prevCover, nextCover)) {
    nextCover.playback_url = prevCover.playback_url
    if (prevCover.preview_url) nextCover.preview_url = prevCover.preview_url
  }
  nextResult.cover = nextCover
  const reuseSignedImages = (prevList, nextList) => {
    const prevImages = new Map((prevList || []).map((item) => [item.id, item]))
    return (nextList || []).map((item) => {
      const old = prevImages.get(item.id)
      if (sameVideoMedia(old, item) && old && old.playback_url) {
        return { ...item, playback_url: old.playback_url }
      }
      return item
    })
  }
  const images = reuseSignedImages(prev.images, next.images)
  const stabilized = { ...next, result: nextResult, images }
  if (Array.isArray(next.case_images)) {
    stabilized.case_images = reuseSignedImages(prev.case_images, next.case_images)
  }
  return stabilized
}

export function quoteVideoPoints({ catalog, modelId, durationValue, clarityValue, withAudio }) {
  const models = (catalog && catalog.models) || []
  const model = models.find((item) => item && item.id === modelId) || models.find((item) => item && item.id)
  const options = (catalog && catalog.options) || {}
  const duration = (options.duration || []).find((item) => item.value === durationValue)
  const clarity = (options.clarity || []).find((item) => item.value === clarityValue)
  const rate = Number(model && model.point_rates && clarity ? model.point_rates[clarity.value] : NaN)
  const seconds = Number(duration && duration.value)
  if (!Number.isFinite(rate) || !Number.isFinite(seconds)) return null
  const audio = withAudio ? Number(catalog.audio_points || 0) : 0
  const cover = Number(catalog.cover_points || 0)
  return Math.round((rate * seconds + audio + cover) * 100) / 100
}

export function defaultVideoModelId(catalog) {
  const models = (catalog && catalog.models) || []
  const preferred = models.find((item) => item && item.is_default && item.id)
  if (preferred) return preferred.id
  const first = models.find((item) => item && item.id)
  return first ? first.id : ''
}

export function moveSelectedImage(images, index, direction) {
  const list = [...(images || [])]
  const target = index + direction
  if (index < 0 || target < 0 || index >= list.length || target >= list.length) return list
  const [item] = list.splice(index, 1)
  list.splice(target, 0, item)
  return list
}

export function videoImageRole(_role) {
  // 小程序视频生产仅支持参考图；首帧/尾帧已下线，统一按 reference 提交
  return 'reference'
}

export function frameRoleConflict(_images, _coverImageId = '') {
  return false
}

export function clarityNote(value) {
  return { '480P': '流畅', '720P': '高清', '1080P': '超清', '1440P': '超高清' }[value] || '点选清晰度'
}

export function aspectNote(value) {
  return { '9:16': '竖屏短视频', '16:9': '详情横屏', '1:1': '方形', '3:4': '种草竖版', '4:3': '横版' }[value] || ''
}

export function aspectStyle(value) {
  const [width, height] = String(value || '').split(':').map(Number)
  if (!width || !height) return {}
  const longSide = 14
  return width >= height
    ? { width: `${longSide}px`, height: `${Math.max(8, Math.round((longSide * height) / width))}px` }
    : { width: `${Math.max(8, Math.round((longSide * width) / height))}px`, height: `${longSide}px` }
}

export function resolveVideoAudioMode(form) {
  if (!form || !form.with_audio) return ''
  const mode = String(form.audio_mode || '').trim().toLowerCase()
  if (mode === 'auto') return 'auto'
  if (form.audio_id) return 'library'
  return mode === 'library' ? 'library' : ''
}

export function subtitleCharCount(text) {
  return String(text || '').replace(/\s/g, '').length
}

export function subtitleSegmentLimit(duration, imageCount) {
  const seconds = Number(duration)
  const count = Math.max(1, Number(imageCount) || 1)
  if (!Number.isFinite(seconds) || seconds <= 0) return 40
  const slice = Math.max(1, Math.ceil(seconds / count))
  return Math.min(40, Math.max(4, slice * 6))
}

export function subtitleSubmitError({ enabled, lines, images, duration }) {
  if (!enabled) return ''
  const list = images || []
  if (!list.length) return '请先选择参考图，再填写字幕'
  if (list.some((item) => String((item && item.id) || '').startsWith('local-'))) return '请等待图片上传完成'
  const rows = list.map((_, index) => String((lines || [])[index] || '').trim())
  if (rows.some((line) => !line)) return '请为每张参考图填写字幕'
  const limit = subtitleSegmentLimit(duration, list.length)
  for (const line of rows) {
    const count = subtitleCharCount(line)
    if (count < 2) return '每句字幕至少 2 个字'
    if (count > limit) return `每句字幕不能超过 ${limit} 个字`
  }
  return ''
}

export function buildVideoCreatePayload({ form, images, modelId }) {
  const imageIds = (images || [])
    .map((item) => item.id)
    .filter((id) => id && !String(id).startsWith('local-'))
  const coverImageId =
    form.cover_image_id && imageIds.includes(form.cover_image_id) ? form.cover_image_id : imageIds[0] || ''
  const withAudio = Boolean(form.with_audio)
  const audioMode = resolveVideoAudioMode(form)
  return {
    model_id: modelId || '',
    prompt: String(form.prompt || '').trim(),
    image_ids: imageIds,
    image_roles: Object.fromEntries(
      (images || [])
        .filter((item) => item.id && !String(item.id).startsWith('local-'))
        .map((item) => [item.id, videoImageRole(item.role)])
    ),
    tag_ids: [...(form.tag_ids || [])],
    combo_id: form.combo_id || '',
    duration: form.duration || null,
    aspect: form.aspect || null,
    clarity: form.clarity || null,
    count: '1',
    with_audio: withAudio,
    audio_mode: withAudio ? audioMode || null : null,
    audio_id: withAudio && audioMode === 'library' ? form.audio_id || null : null,
    cover_title: form.with_cover === false ? '' : String(form.cover_title || '').trim(),
    cover_subtitle: form.with_cover === false ? '' : String(form.cover_subtitle || '').trim(),
    cover_image_id: coverImageId || null,
    with_cover: form.with_cover !== false,
    subtitle_enabled: Boolean(form.subtitle_enabled),
    subtitle_lines: form.subtitle_enabled
      ? (images || [])
          .map((item, index) => ({ item, line: String((form.subtitle_lines || [])[index] || '').trim() }))
          .filter(({ item }) => item && item.id && !String(item.id).startsWith('local-'))
          .map(({ line }) => line)
      : [],
    subtitle_text: form.subtitle_enabled
      ? (images || [])
          .map((item, index) => ({ item, line: String((form.subtitle_lines || [])[index] || '').trim() }))
          .filter(({ item, line }) => item && item.id && !String(item.id).startsWith('local-') && line)
          .map(({ line }) => line)
          .join(' / ')
      : ''
  }
}

export function canSubmitVideo({ form, images }) {
  const ready = (images || []).some((item) => item.id && !String(item.id).startsWith('local-'))
  const audioMode = resolveVideoAudioMode(form)
  const audioReady = !form.with_audio || audioMode === 'auto' || (audioMode === 'library' && form.audio_id)
  const withCover = form.with_cover !== false
  return Boolean(
    ready &&
      String(form.prompt || '').trim() &&
      (!withCover || (String(form.cover_title || '').trim() && String(form.cover_subtitle || '').trim())) &&
      form.duration &&
      form.aspect &&
      form.clarity &&
      audioReady
  )
}

export function contentRecordKind(item) {
  if (item && item.record_kind === 'video') return 'video'
  if (item && (item.job_kind === 'video' || item.playback_kind === 'video')) return 'video'
  return 'content'
}

export function videoSpecParts(job) {
  const options = (job && (job.options || (job.request && job.request.options))) || {}
  return [options.duration && `${options.duration}秒`, options.aspect, options.clarity, job && job.with_audio ? '有声' : '无声'].filter(
    Boolean
  )
}

export function videoStyleName(job) {
  return String((job && job.combo_name) || '').trim()
}

export function videoStyleTagNames(job) {
  return ((job && job.tags) || []).map((item) => String((item && item.name) || '').trim()).filter(Boolean)
}

export function videoStyleContents(job) {
  return ((job && job.tags) || [])
    .map((item) => String((item && (item.prompt_text || item.name)) || '').trim())
    .filter(Boolean)
}

export function videoPixelSize(job) {
  const options = (job && (job.options || (job.request && job.request.options))) || {}
  const short = { '480P': 480, '720P': 720, '1080P': 1080, '1440P': 1440 }[options.clarity] || 720
  const [width, height] = String(options.aspect || '9:16')
    .split(':')
    .map(Number)
  if (!width || !height) return '-'
  return height >= width
    ? `${short}*${Math.round((short * height) / width)}px`
    : `${Math.round((short * width) / height)}*${short}px`
}

export function formatVideoRelative(value, now = Date.now()) {
  const time = Date.parse(value)
  if (!time) return ''
  const diff = now - time
  if (diff < 60 * 1000) return '刚刚'
  const minutes = Math.floor(diff / 60000)
  if (minutes < 60) return `${minutes}分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}小时前`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}天前`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months}个月前`
  return `${Math.floor(months / 12)}年前`
}

export function videoHeadline(job, now = Date.now()) {
  return [
    formatVideoRelative(job && job.created_at, now),
    (job && job.creation_mode) || '自由创作',
    job && job.creator_store,
    job && job.creator_name,
    job && job.creator_role
  ]
    .filter(Boolean)
    .join('·')
}

export function formatVideoCreatedStamp(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function formatVideoElapsed(job) {
  const status = String((job && job.status) || '').toLowerCase()
  if (!status || status === 'preparing' || status === 'queued' || status === 'running' || status === 'cancelled') return '--'
  const start = Date.parse(job && job.created_at)
  const end = Date.parse(job && job.updated_at)
  if (!start || !end || end <= start) return '--'
  const seconds = Math.round((end - start) / 1000)
  const minutes = Math.floor(seconds / 60)
  return minutes > 0 ? `${minutes}分${seconds % 60}秒` : `${seconds}秒`
}

export function formatVideoPoints(points) {
  const value = Number(points)
  if (!Number.isFinite(value)) return '--'
  return `${Math.round(value * 100) / 100}积分`
}

export function buildVideoReuseDraft(job) {
  const options = (job && (job.options || (job.request && job.request.options))) || {}
  const cover = (job && job.cover) || {}
  return {
    prompt: (job && job.prompt) || '',
    tag_ids: ((job && job.tags) || []).map((item) => item && item.id).filter(Boolean),
    tags: ((job && job.tags) || [])
      .filter((item) => item && item.id)
      .map((item) => ({ id: item.id, prompt_text: item.prompt_text || '' })),
    duration: options.duration || '',
    aspect: options.aspect || '',
    clarity: options.clarity || '',
    with_audio: Boolean(job && job.with_audio),
    audio_mode:
      (job && job.audio_mode) ||
      (job && job.with_audio && !job.audio_id ? 'auto' : job && job.audio_id ? 'library' : ''),
    audio_id: (job && job.audio_id) || '',
    cover_title: cover.title || '',
    cover_subtitle: cover.subtitle || '',
    // 复用参数不带回参考图，需用户重新选择素材
    cover_image_id: '',
    images: []
  }
}

const VIDEO_REUSE_KEY = 'mp_video_reuse_draft'

export function saveVideoReuseDraft(job) {
  uni.setStorageSync(VIDEO_REUSE_KEY, JSON.stringify(buildVideoReuseDraft(job)))
}

export function consumeVideoReuseDraft() {
  const raw = uni.getStorageSync(VIDEO_REUSE_KEY)
  if (!raw) return null
  uni.removeStorageSync(VIDEO_REUSE_KEY)
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function resolveTagCombos(catalog) {
  const remote = Array.isArray(catalog && catalog.tag_combos)
    ? catalog.tag_combos.filter((item) => item && item.name)
    : []
  if (remote.length) return remote
  return defaultTagCombosFromGroups((catalog && catalog.tag_groups) || [])
}

function defaultTagCombosFromGroups(groups) {
  const tags = []
  for (const group of groups || []) {
    for (const tag of group.tags || []) {
      tags.push({ ...tag, group_code: tag.group_code || group.code })
    }
  }
  const byGroupName = new Map(tags.map((tag) => [`${tag.group_code}:${tag.name}`, tag]))
  return DEFAULT_VIDEO_TAG_COMBOS.map((spec) => {
    const tag_ids = []
    const covered = new Set()
    for (const code of VISUAL_TAG_GROUP_CODES) {
      for (const name of spec.groups[code] || []) {
        const tag = byGroupName.get(`${code}:${name}`)
        if (!tag || !tag.id) continue
        tag_ids.push(tag.id)
        covered.add(code)
      }
    }
    if (VISUAL_TAG_GROUP_CODES.some((code) => !covered.has(code))) return null
    return { id: '', name: spec.name, tag_ids }
  }).filter(Boolean)
}

export function mergeProductionRecords(contentItems, videoJobs) {
  const contents = (contentItems || []).map((item) => ({
    ...item,
    record_kind: 'content',
    sort_at: item.created_at || ''
  }))
  const videos = (videoJobs || []).map((item) => ({
    ...item,
    record_kind: 'video',
    service_entry: '视频生产',
    sort_at: item.created_at || ''
  }))
  return [...contents, ...videos].sort((a, b) => String(b.sort_at).localeCompare(String(a.sort_at)))
}

export function pickNextProductionRecord(contentHead, videoHead) {
  if (!contentHead) return videoHead ? 'video' : ''
  if (!videoHead) return 'content'
  return String(contentHead.created_at || '') >= String(videoHead.created_at || '') ? 'content' : 'video'
}
