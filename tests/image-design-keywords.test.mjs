import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import * as logic from '../utils/image-design-logic.mjs'

const defaults = ['高级质感', '空间合理', '原图杂物不要显示', '符合装修后实景图', '专业空间摄影构图']

function readyDraft() {
  const draft = {
    ...logic.createImageDesignDrafts().redesign,
    source: { id: 'source-1' }, style: '现代轻奢', description: '增加阅读角',
    save_target: { scope: 'private', gallery_id: 'folder-1' },
    polished_prompt: '润色后的要求', refinement_id: 'refinement-1'
  }
  draft.polished_for = logic.imageDesignDescription(draft)
  return draft
}

function createPage(api = {}) {
  const source = readFileSync(new URL('../pages/cover/cover.vue', import.meta.url), 'utf8')
  const script = source.match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/^import[\s\S]*?from '[^']+'\r?$/gm, '')
    .replace('export default', 'const page =')
  const toasts = []
  const page = runInNewContext(`${script}\npage`, {
    ...logic, toggleTransferElementValue: logic.toggleTransferElement,
    TabBar: {}, CaseGalleryPickerWorkspace: {}, ImageSourceSelector: {}, SaveTargetSheet: {}, CaseStyleFilter: {}, internalPageMixin: {},
    mpImageDesignApi: api, mediaUrl: (url) => url, imageSourceLabel: logic.imageSourceLabel,
    errorMessage: (error) => error.message, uni: { showToast: ({ title }) => toasts.push(title) }
  })
  const instance = page.data()
  for (const [key, method] of Object.entries(page.methods)) instance[key] = method.bind(instance)
  for (const [key, getter] of Object.entries(page.computed)) Object.defineProperty(instance, key, { get: getter.bind(instance) })
  instance.scheduleDraftSave = () => {}
  return { instance, toasts }
}

test('all new workflows receive default keywords and structure-preserving description text', () => {
  const drafts = logic.createImageDesignDrafts()
  for (const draft of Object.values(drafts)) {
    assert.deepEqual(draft.description_keywords, defaults)
    assert.match(draft.description, /以毛坯图为唯一结构底图/)
    assert.match(draft.description, /临时裸灯泡/)
    assert.match(draft.description, /\n/)
  }
  drafts.redesign.description_keywords.pop()
  assert.deepEqual(drafts.adapt.description_keywords, defaults)
  assert.deepEqual(drafts.transfer.description_keywords, defaults)
  const { instance } = createPage()
  assert.deepEqual(Array.from(instance.displayDescriptionKeywords), ['专业空间摄影构图', '高级质感', '空间合理', '原图杂物不要显示', '符合装修后实景图'])
})

test('keywords and text form one canonical description for validation and task submission', () => {
  const draft = readyDraft()
  const expected =
    '高级质感、空间合理、原图杂物不要显示、符合装修后实景图、专业空间摄影构图\n增加阅读角'
  assert.equal(logic.imageDesignDescription(draft), expected)
  assert.equal(logic.buildImageDesignPayload('redesign', draft).description, expected)
  assert.equal(logic.draftCanGenerate('redesign', draft), true)
  assert.equal(
    logic.imageDesignDescription({ description_keywords: [' 木质 ', '木质', '', null], description: ' 阅读角 ' }),
    '木质\n阅读角'
  )
})

test('keyword edits invalidate polish and normal draft normalization does not restore deletions', () => {
  const edited = logic.updateImageDesignDraftKeywords(readyDraft(), ['空间合理', '暖色灯光'])
  assert.equal(edited.polished_prompt, '')
  assert.equal(edited.polished_for, '')
  assert.equal(edited.refinement_id, '')
  assert.equal(logic.draftCanGenerate('redesign', edited), false)
  const normalized = logic.normalizeImageDesignDrafts({ redesign: edited }).redesign
  assert.deepEqual(normalized.description_keywords, ['空间合理', '暖色灯光'])
  assert.equal(logic.updateImageDesignDraftKeywords(readyDraft(), defaults).refinement_id, 'refinement-1')
})

test('reopening resets keywords to defaults and preserves the free description', () => {
  const { instance } = createPage()
  const edited = { ...readyDraft(), description_keywords: ['空间合理', '暖色灯光'] }
  edited.polished_for = logic.imageDesignDescription(edited)
  instance.applyDrafts(JSON.parse(JSON.stringify({ redesign: edited })))
  assert.deepEqual(instance.activeDraft.description_keywords, defaults)
  assert.match(instance.activeDraft.description, /增加阅读角/)
  assert.match(instance.activeDraft.description, /以毛坯图为唯一结构底图/)
  assert.equal(instance.activeDraft.refinement_id, '')
  instance.applyDrafts({ redesign: readyDraft() })
  assert.equal(instance.activeDraft.refinement_id, '')
})

test('legacy drafts gain defaults without losing text or retaining stale polish', () => {
  const { instance } = createPage()
  const legacy = readyDraft()
  delete legacy.description_keywords
  legacy.polished_for = legacy.description
  instance.applyDrafts({ redesign: legacy })
  assert.deepEqual(instance.activeDraft.description_keywords, defaults)
  assert.match(instance.activeDraft.description, /增加阅读角/)
  assert.match(instance.activeDraft.description, /以毛坯图为唯一结构底图/)
  assert.equal(instance.activeDraft.refinement_id, '')
  const previous = { ...readyDraft(), description_keywords: ['高级质感', '空间合理', '专业空间摄影构图'] }
  previous.polished_for = logic.imageDesignDescription(previous)
  instance.applyDrafts({ redesign: previous })
  assert.deepEqual(instance.activeDraft.description_keywords, defaults)
  assert.match(instance.activeDraft.description, /增加阅读角/)
  assert.match(instance.activeDraft.description, /以毛坯图为唯一结构底图/)
  assert.equal(instance.activeDraft.refinement_id, '')
})

test('removing the new keywords excludes them from submission and invalidates polish', () => {
  const { instance } = createPage()
  instance.drafts.redesign = readyDraft()
  instance.removeDescriptionKeyword('原图杂物不要显示')
  instance.removeDescriptionKeyword('符合装修后实景图')
  assert.deepEqual(instance.activeDraft.description_keywords, ['高级质感', '空间合理', '专业空间摄影构图'])
  assert.equal(
    logic.buildImageDesignPayload('redesign', instance.activeDraft).description,
    '高级质感、空间合理、专业空间摄影构图\n增加阅读角'
  )
  assert.equal(instance.activeDraft.refinement_id, '')
  assert.equal(logic.draftCanGenerate('redesign', instance.activeDraft), false)
})

test('custom keyword controls reject blanks and duplicates, preserve edits, and isolate workflows', () => {
  const { instance, toasts } = createPage()
  instance.addDescriptionKeyword()
  instance.keywordInput = ' 高级质感 '
  instance.addDescriptionKeyword()
  assert.equal(toasts.length, 2)
  instance.keywordInput = ' 暖色灯光 '
  instance.addDescriptionKeyword()
  assert.deepEqual(instance.activeDraft.description_keywords, [...defaults, '暖色灯光'])
  assert.equal(instance.keywordInputVisible, false)
  instance.removeDescriptionKeyword('高级质感')
  instance.removeDescriptionKeyword('暖色灯光')
  assert.deepEqual(instance.activeDraft.description_keywords, defaults.slice(1))
  instance.selectWorkflow('adapt')
  assert.deepEqual(instance.activeDraft.description_keywords, defaults)
  instance.selectWorkflow('redesign')
  assert.deepEqual(instance.activeDraft.description_keywords, defaults.slice(1))
})

test('keyword-only prompts can be polished; removing every keyword and all text blocks generation', () => {
  const draft = { ...readyDraft(), description: '' }
  draft.polished_for = logic.imageDesignDescription(draft)
  assert.equal(logic.draftCanGenerate('redesign', draft), true)
  assert.equal(logic.draftCanGenerate('redesign', { ...draft, description_keywords: [] }), false)
})

test('polish sends exactly the task description and ignores a response after keyword editing', async () => {
  let finish
  let payload
  const { instance } = createPage({ polish: async (data) => {
    payload = data
    return new Promise((resolve) => { finish = resolve })
  } })
  instance.drafts.redesign = readyDraft()
  const expected = logic.buildImageDesignPayload('redesign', instance.activeDraft).description
  const pending = instance.polishDescription()
  assert.equal(payload.description, expected)
  instance.removeDescriptionKeyword('高级质感')
  finish({ polished_prompt: '已过时', refinement_id: 'refinement-old' })
  await pending
  assert.equal(instance.activeDraft.refinement_id, '')
  const current = instance.polishDescription()
  finish({ polished_prompt: '新润色', refinement_id: 'refinement-new' })
  await current
  assert.equal(instance.activeDraft.polished_for, payload.description)
  assert.equal(logic.buildImageDesignPayload('redesign', instance.activeDraft).description, payload.description)
  assert.equal(logic.draftCanGenerate('redesign', instance.activeDraft), true)
})

test('restoreImageDesignDraftDescription appends default paragraph when missing', () => {
  const draft = logic.updateImageDesignDraftDescription(logic.createImageDesignDrafts().adapt, '增加阅读角')
  const restored = logic.restoreImageDesignDraftDescription(draft)
  assert.match(restored.description, /增加阅读角/)
  assert.match(restored.description, /以毛坯图为唯一结构底图/)
  assert.match(restored.description, /临时裸灯泡/)
  assert.ok(restored.description.indexOf('增加阅读角') < restored.description.indexOf('以毛坯图为唯一结构底图'))
})

test('restoreImageDesignDraftDescription appends lighting paragraph to legacy single-paragraph default', () => {
  const legacy = logic.DEFAULT_DESCRIPTION_PARAGRAPHS[0]
  const draft = logic.updateImageDesignDraftDescription(logic.createImageDesignDrafts().redesign, legacy)
  const restored = logic.restoreImageDesignDraftDescription(draft)
  assert.match(restored.description, /临时裸灯泡/)
  assert.equal(restored.description.split('\n').length, 2)
})

test('default description is exactly two paragraphs separated by one newline', () => {
  const parts = logic.DEFAULT_DESCRIPTION_TEXT.split('\n')
  assert.equal(parts.length, 2)
  assert.match(parts[0], /参考图仅用于风格、配色、材质和灯光/)
  assert.match(parts[1], /临时裸灯泡/)
})

test('offline reopening resets cached custom keywords to defaults', async () => {
  const { instance } = createPage({ drafts: async () => { throw new Error('offline') } })
  instance.loadCachedDrafts = () => ({ redesign: { ...readyDraft(), description_keywords: ['暖色灯光'] } })
  instance.loadSourceFolders = async () => {}
  instance.loadSaveTargets = async () => {}
  instance.loadTransferProfiles = async () => {}
  await instance.initializeDrafts()
  assert.deepEqual(instance.activeDraft.description_keywords, defaults)
  assert.equal(instance.draftSyncIssue, true)
})
