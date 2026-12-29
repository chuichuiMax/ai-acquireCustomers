import assert from 'node:assert/strict'
import test from 'node:test'
import {
  MP_TALKING_MAX_CASES,
  MP_VIDEO_MAX_MATERIALS,
  talkingMaxCases,
  videoMaxMaterials,
  buildVideoCreatePayload,
  buildVideoReuseDraft,
  canSubmitVideo,
  defaultVideoModelId,
  durationForImageCount,
  quoteVideoPoints,
  formatVideoElapsed,
  formatVideoPoints,
  formatVideoRelative,
  frameRoleConflict,
  moveSelectedImage,
  isVideoCoverBusy,
  isVideoCoverReady,
  mergeProductionRecords,
  resolveTagCombos,
  sharedVideoCaseImages,
  resolveVideoAudioMode,
  sameVideoMedia,
  subtitleSegmentLimit,
  subtitleSubmitError,
  stabilizeVideoJob,
  videoCoverStatusText,
  videoHeadline,
  videoImageRole,
  videoPixelSize,
  videoSpecParts,
  videoStatusLabel,
  videoStyleContents,
  videoStyleName,
  videoStyleTagNames
} from '../utils/mp-video-form.mjs'

test('duration follows image count at 3 seconds each', () => {
  const options = [
    { value: '3', is_default: false },
    { value: '5', is_default: true },
    { value: '8' },
    { value: '10' },
    { value: '15' },
    { value: '25' }
  ]
  assert.equal(durationForImageCount(options, 0), '5')
  assert.equal(durationForImageCount(options, 3), '10')
  assert.equal(durationForImageCount(options, 6), '25')
  assert.equal(durationForImageCount(options.slice(0, 5), 6), '15')
})

test('talking duration follows image count at 4 seconds each', () => {
  const options = [
    { value: '3', is_default: false },
    { value: '5', is_default: true },
    { value: '8' },
    { value: '10' },
    { value: '15' },
    { value: '25' }
  ]
  assert.equal(durationForImageCount(options, 1, 4), '5')
  assert.equal(durationForImageCount(options, 3, 4), '15')
  assert.equal(durationForImageCount(options, 6, 4), '25')
})

test('video quote uses the model rate per second', () => {
  const catalog = {
    audio_points: 8,
    cover_points: 8,
    models: [{ id: 'model-1', point_rates: { '720P': 6.552, '1080P': 14.112 } }],
    options: {
      duration: [{ value: '5', points: 20 }],
      clarity: [{ value: '720P', points: 12 }]
    }
  }
  assert.equal(
    quoteVideoPoints({
      catalog,
      modelId: 'model-1',
      durationValue: '5',
      clarityValue: '720P',
      withAudio: false
    }),
    40.76
  )
})

test('mini program falls back to 8 free images and 6 talking cases', () => {
  assert.equal(MP_VIDEO_MAX_MATERIALS, 8)
  assert.equal(MP_TALKING_MAX_CASES, 6)
  assert.equal(videoMaxMaterials({}), 8)
  assert.equal(talkingMaxCases({}), 6)
})

test('mini program image limits follow catalog duration rules', () => {
  const catalog = {
    max_images: 11,
    talking_max_cases: 8,
    options: { duration: [{ value: '25' }, { value: '35' }] }
  }
  assert.equal(videoMaxMaterials(catalog), 11)
  assert.equal(talkingMaxCases(catalog), 8)
  assert.equal(videoMaxMaterials({ options: { duration: [{ value: '45' }] } }), 15)
  assert.equal(talkingMaxCases({ options: { duration: [{ value: '45' }] } }), 11)
})

test('defaultVideoModelId prefers default then first model', () => {
  assert.equal(defaultVideoModelId({ models: [] }), '')
  assert.equal(
    defaultVideoModelId({
      models: [
        { id: 'a', name: 'A' },
        { id: 'b', name: 'B', is_default: true }
      ]
    }),
    'b'
  )
})

test('moveSelectedImage swaps neighbors and ignores the ends', () => {
  const images = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  assert.deepEqual(moveSelectedImage(images, 1, -1).map((item) => item.id), ['b', 'a', 'c'])
  assert.deepEqual(moveSelectedImage(images, 0, -1).map((item) => item.id), ['a', 'b', 'c'])
  assert.deepEqual(moveSelectedImage(images, 2, 1).map((item) => item.id), ['a', 'b', 'c'])
})

test('video production no longer uses first/last frame roles', () => {
  assert.equal(frameRoleConflict([{ id: '1', role: 'first' }, { id: '2', role: 'reference' }]), false)
  assert.equal(videoImageRole('first'), 'reference')
  assert.equal(videoImageRole('last'), 'reference')
  assert.equal(videoImageRole('reference'), 'reference')
})

test('stabilizeVideoJob keeps previous signed urls for the same media object', () => {
  const prev = {
    id: 'vjob_1',
    result: {
      bucket_name: 'content-covers',
      object_name: 'video/a.mp4',
      playback_url: 'https://cdn.example/a.mp4?sig=old',
      cover: {
        status: 'succeeded',
        bucket_name: 'content-covers',
        object_name: 'video/cover.png',
        playback_url: 'https://cdn.example/cover.png?sig=old',
        preview_url: 'https://cdn.example/cover.webp?sig=old'
      }
    },
    images: [],
    case_images: [
      {
        id: 'case_1',
        bucket_name: 'image',
        object_name: 'cases/1.jpg',
        playback_url: 'https://cdn.example/cases/1.jpg?sig=old'
      }
    ]
  }
  const next = {
    id: 'vjob_1',
    result: {
      bucket_name: 'content-covers',
      object_name: 'video/a.mp4',
      playback_url: 'https://cdn.example/a.mp4?sig=new',
      cover: {
        status: 'succeeded',
        bucket_name: 'content-covers',
        object_name: 'video/cover.png',
        playback_url: 'https://cdn.example/cover.png?sig=new',
        preview_url: 'https://cdn.example/cover.webp?sig=new'
      }
    },
    images: [],
    case_images: [
      {
        id: 'case_1',
        bucket_name: 'image',
        object_name: 'cases/1.jpg',
        playback_url: 'https://cdn.example/cases/1.jpg?sig=new'
      }
    ]
  }
  assert.equal(sameVideoMedia(prev.result.cover, next.result.cover), true)
  const stable = stabilizeVideoJob(prev, next)
  assert.equal(stable.result.playback_url, 'https://cdn.example/a.mp4?sig=old')
  assert.equal(stable.result.cover.playback_url, 'https://cdn.example/cover.png?sig=old')
  assert.equal(stable.result.cover.preview_url, 'https://cdn.example/cover.webp?sig=old')
  assert.equal(stable.case_images[0].playback_url, 'https://cdn.example/cases/1.jpg?sig=old')
})

test('videoCoverStatusText shows queued and busy states', () => {
  assert.equal(videoCoverStatusText({ result: { cover: { status: 'queued' } } }), '封面排队中…')
  assert.equal(videoCoverStatusText({ result: { cover: { status: 'running' } } }), '封面生成中…')
  assert.equal(videoCoverStatusText({ result: { cover: { status: 'saving' } } }), '封面生成中…')
  assert.equal(videoCoverStatusText({ result: { cover: { status: 'failed', error_message: 'timeout' } } }), '封面失败：timeout')
  assert.equal(
    videoCoverStatusText({ result: { cover: { status: 'succeeded', playback_url: 'https://x/cover.png' } } }),
    '封面已生成，可下载'
  )
  assert.equal(isVideoCoverBusy({ result: { cover: { status: 'queued' } } }), true)
  assert.equal(isVideoCoverReady({ result: { cover: { status: 'succeeded' } } }), false)
  assert.equal(
    isVideoCoverReady({ result: { cover: { status: 'succeeded', playback_url: 'https://x/cover.png' } } }),
    true
  )
})

test('canSubmitVideo requires core fields and ready images', () => {
  const form = {
    prompt: 'desc',
    cover_title: 'title',
    cover_subtitle: 'sub',
    duration: '5',
    aspect: '9:16',
    clarity: '720P',
    with_audio: false,
    tag_ids: []
  }
  assert.equal(canSubmitVideo({ form, images: [{ id: 'local-1', role: 'reference' }] }), false)
  assert.equal(
    canSubmitVideo({
      form: { ...form, with_cover: false, cover_title: '', cover_subtitle: '' },
      images: [{ id: 'img-1', role: 'reference' }]
    }),
    true
  )
  assert.equal(
    canSubmitVideo({
      form: { ...form, with_audio: true, audio_mode: 'auto', audio_id: '' },
      images: [{ id: 'img-1', role: 'reference' }]
    }),
    true
  )
  assert.equal(
    canSubmitVideo({
      form: { ...form, with_audio: true, audio_mode: 'library', audio_id: '' },
      images: [{ id: 'img-1', role: 'reference' }]
    }),
    false
  )
  assert.equal(
    canSubmitVideo({
      form: { ...form, with_audio: true, audio_mode: 'library', audio_id: 'audio-1' },
      images: [{ id: 'img-1', role: 'reference' }]
    }),
    true
  )
})

test('resolveVideoAudioMode prefers auto or library with audio_id', () => {
  assert.equal(resolveVideoAudioMode({ with_audio: false }), '')
  assert.equal(resolveVideoAudioMode({ with_audio: true, audio_mode: 'auto' }), 'auto')
  assert.equal(resolveVideoAudioMode({ with_audio: true, audio_mode: 'library', audio_id: 'a1' }), 'library')
  assert.equal(resolveVideoAudioMode({ with_audio: true, audio_id: 'a1' }), 'library')
  assert.equal(resolveVideoAudioMode({ with_audio: true, audio_mode: 'library' }), 'library')
  assert.equal(resolveVideoAudioMode({ with_audio: true }), '')
})

test('buildVideoCreatePayload uses silent model and cover fallback', () => {
  const payload = buildVideoCreatePayload({
    modelId: 'model-1',
    form: {
      prompt: ' p ',
      cover_title: ' t ',
      cover_subtitle: ' s ',
      duration: '5',
      aspect: '9:16',
      clarity: '720P',
      with_audio: true,
      audio_mode: 'library',
      audio_id: 'audio-1',
      tag_ids: ['tag-1'],
      combo_id: 'combo-1',
      cover_image_id: ''
    },
    images: [
      { id: 'local-x', role: 'reference' },
      { id: 'img-1', role: 'reference' },
      { id: 'img-2', role: 'first' }
    ]
  })
  assert.equal(payload.model_id, 'model-1')
  assert.deepEqual(payload.image_ids, ['img-1', 'img-2'])
  assert.equal(payload.cover_image_id, 'img-1')
  assert.equal(payload.image_roles['img-2'], 'reference')
  assert.equal(payload.count, '1')
  assert.equal(payload.with_audio, true)
  assert.equal(payload.with_cover, true)
  assert.equal(payload.audio_mode, 'library')
  assert.equal(payload.audio_id, 'audio-1')
  assert.equal(payload.subtitle_enabled, false)
  assert.deepEqual(payload.subtitle_lines, [])
  assert.equal(payload.combo_id, 'combo-1')
})

test('subtitle helpers keep one handwritten line per ready image', () => {
  assert.equal(subtitleSegmentLimit(5, 2), 18)
  assert.equal(
    subtitleSubmitError({
      enabled: true,
      images: [{ id: 'img-1' }, { id: 'img-2' }],
      lines: ['客厅采光很好', '餐厅更显宽敞'],
      duration: '5'
    }),
    ''
  )
  assert.equal(
    subtitleSubmitError({
      enabled: true,
      images: [{ id: 'img-1' }, { id: 'img-2' }],
      lines: ['客厅采光很好', ''],
      duration: '5'
    }),
    '请为每张参考图填写字幕'
  )
  assert.equal(
    subtitleSubmitError({
      enabled: true,
      images: [{ id: 'img-1' }, { id: 'img-2' }],
      lines: ['客厅', '餐厅'],
      duration: '5'
    }),
    ''
  )
  assert.equal(
    subtitleSubmitError({
      enabled: true,
      images: [{ id: 'img-1' }, { id: 'img-2' }],
      lines: ['厅', '餐厅'],
      duration: '5'
    }),
    '每句字幕至少 2 个字'
  )
  const payload = buildVideoCreatePayload({
    modelId: 'model-1',
    form: {
      prompt: 'desc',
      cover_title: 't',
      cover_subtitle: 's',
      duration: '5',
      aspect: '9:16',
      clarity: '720P',
      with_audio: false,
      tag_ids: [],
      subtitle_enabled: true,
      subtitle_lines: ['客厅采光很好', '餐厅更显宽敞']
    },
    images: [
      { id: 'img-1', role: 'reference' },
      { id: 'img-2', role: 'reference' }
    ]
  })
  assert.equal(payload.subtitle_enabled, true)
  assert.deepEqual(payload.subtitle_lines, ['客厅采光很好', '餐厅更显宽敞'])
  assert.equal(payload.subtitle_text, '客厅采光很好 / 餐厅更显宽敞')
})

test('buildVideoCreatePayload sends AI auto audio without audio_id', () => {
  const payload = buildVideoCreatePayload({
    modelId: 'model-1',
    form: {
      prompt: 'desc',
      cover_title: 't',
      cover_subtitle: 's',
      duration: '5',
      aspect: '9:16',
      clarity: '720P',
      with_audio: true,
      audio_mode: 'auto',
      audio_id: 'audio-ignored',
      tag_ids: [],
      cover_image_id: ''
    },
    images: [{ id: 'img-1', role: 'reference' }]
  })
  assert.equal(payload.audio_mode, 'auto')
  assert.equal(payload.audio_id, null)
})

test('mergeProductionRecords sorts content and video by time', () => {
  const merged = mergeProductionRecords(
    [{ task_id: 'c1', created_at: '2026-01-01T10:00:00Z', service_entry: '装修家居' }],
    [{ id: 'v1', created_at: '2026-01-02T10:00:00Z' }]
  )
  assert.equal(merged[0].record_kind, 'video')
  assert.equal(merged[1].record_kind, 'content')
  assert.equal(videoStatusLabel('queued'), '排队中')
})

test('video record headline, specs, size and reuse draft follow the production card', () => {
  const now = Date.parse('2026-12-15T08:06:00Z')
  const job = {
    created_at: '2026-12-15T08:00:00Z',
    updated_at: '2026-12-15T08:02:30Z',
    status: 'succeeded',
    creation_mode: '自由创作',
    creator_store: '长沙芙蓉店',
    creator_name: '张三',
    creator_role: '家装顾问',
    prompt: '镜头缓慢推近',
    points: 98.28,
    with_audio: false,
    audio_id: '',
    options: { duration: 5, aspect: '9:16', clarity: '720P' },
    tags: [{ id: 'tag-cam' }, { id: 'tag-light' }],
    cover: { title: '桂语云峯', subtitle: '180㎡', image_id: 'img-1' },
    images: [{ id: 'img-1', role: 'reference', playback_url: 'https://cdn.example/a.jpg' }]
  }
  assert.equal(formatVideoRelative(job.created_at, now), '6分钟前')
  assert.equal(videoHeadline(job, now), '6分钟前·自由创作·长沙芙蓉店·张三·家装顾问')
  assert.deepEqual(videoSpecParts(job), ['5秒', '9:16', '720P', '无声'])
  assert.equal(videoStyleName({ combo_name: '晨光治愈' }), '晨光治愈')
  assert.deepEqual(
    videoStyleTagNames({
      tags: [{ name: '镜头缓慢推近' }, { name: '清晨柔光' }]
    }),
    ['镜头缓慢推近', '清晨柔光']
  )
  assert.deepEqual(
    videoStyleContents({
      tags: [
        { name: '镜头缓慢推近', prompt_text: '镜头缓慢推近整个空间，保持画面稳定。' },
        { name: '清晨柔光', prompt_text: '清晨柔光倾洒，光线柔和通透。' }
      ]
    }),
    ['镜头缓慢推近整个空间，保持画面稳定。', '清晨柔光倾洒，光线柔和通透。']
  )
  assert.equal(videoPixelSize(job), '720*1280px')
  assert.equal(formatVideoElapsed(job), '2分30秒')
  assert.equal(formatVideoElapsed({ status: 'queued' }), '--')
  assert.equal(formatVideoPoints(98.28), '98.28积分')
  const draft = buildVideoReuseDraft(job)
  assert.equal(draft.prompt, '镜头缓慢推近')
  assert.deepEqual(draft.tag_ids, ['tag-cam', 'tag-light'])
  assert.equal(draft.duration, 5)
  assert.equal(draft.aspect, '9:16')
  assert.equal(draft.clarity, '720P')
  assert.equal(draft.cover_title, '桂语云峯')
  assert.equal(draft.cover_image_id, '')
  assert.deepEqual(draft.images, [])
  assert.equal(draft.with_audio, false)
  assert.equal(draft.audio_mode, '')
})

test('resolveTagCombos uses catalog combos and otherwise builds the PC default styles', () => {
  const remote = [{ id: 'vcombo_1', name: '自定义风格', tag_ids: ['t1'] }]
  assert.deepEqual(resolveTagCombos({ tag_combos: remote, tag_groups: [] }), remote)

  const groups = [
    { code: 'camera', tags: [{ id: 'c1', name: '镜头缓慢推近' }, { id: 'c2', name: '平稳横移' }, { id: 'c3', name: '轻微环绕' }, { id: 'c4', name: '俯拍缓慢下降' }, { id: 'c5', name: '手持微晃' }, { id: 'c6', name: '低角度跟拍' }] },
    { code: 'rhythm', tags: [{ id: 'r1', name: '渐快收尾' }, { id: 'r2', name: '节奏轻快' }, { id: 'r3', name: '一镜到底' }, { id: 'r4', name: '快切卡点' }] },
    { code: 'light', tags: [{ id: 'l1', name: '清晨柔光' }, { id: 'l2', name: '暖色夕照' }, { id: 'l3', name: '逆光轮廓' }, { id: 'l4', name: '明暗对比' }] },
    { code: 'mood', tags: [{ id: 'm1', name: '温馨居家' }, { id: 'm2', name: '高级质感' }, { id: 'm3', name: '电影感' }, { id: 'm4', name: '极简克制' }] }
  ]
  const combos = resolveTagCombos({ tag_groups: groups })
  assert.deepEqual(combos.map((item) => item.name), ['晨光治愈', '暖调高级', '电影叙事', '极简艺术', '沉浸纪实', '动感卡点'])
  assert.deepEqual(combos[0].tag_ids, ['c1', 'r1', 'l1', 'm1'])
  assert.deepEqual(combos[2].tag_ids, ['c2', 'r3', 'r1', 'l3', 'm3'])
  assert.equal(resolveTagCombos({ tag_groups: [{ code: 'camera', tags: [{ id: 'c1', name: '镜头缓慢推近' }] }] }).length, 0)
})

test('shared case images keep order and cap at 8', () => {
  const items = Array.from({ length: 9 }, (_, index) => ({
    id: `img-${index + 1}`,
    name: `图${index + 1}`,
    preview: `/p/${index + 1}.jpg`
  }))
  const shared = sharedVideoCaseImages(items)
  assert.equal(shared.length, 8)
  assert.deepEqual(shared.map((item) => item.id), [
    'img-1',
    'img-2',
    'img-3',
    'img-4',
    'img-5',
    'img-6',
    'img-7',
    'img-8'
  ])
})

test('buildVideoReuseDraft keeps AI auto audio mode', () => {
  const draft = buildVideoReuseDraft({
    with_audio: true,
    audio_mode: 'auto',
    audio_id: '',
    options: { duration: 5, aspect: '9:16', clarity: '720P' },
    cover: {},
    tags: []
  })
  assert.equal(draft.with_audio, true)
  assert.equal(draft.audio_mode, 'auto')
  assert.equal(draft.audio_id, '')
})
