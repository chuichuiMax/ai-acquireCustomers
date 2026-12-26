import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { resolve } from 'node:path'
import {
  filterCoverPromptsForMode,
  AI_COVER_SMART_RANDOM_VARIANT
} from '../utils/ai-cover-prompt-catalog.mjs'

const page = readFileSync(resolve(import.meta.dirname, '../pages/generate/generate.vue'), 'utf8')

test('generate page offers builtin and AI cover modes like PC content studio', () => {
  assert.match(page, /封面方式/)
  assert.match(page, /内置封面/)
  assert.match(page, /AI 封面/)
  assert.match(page, /setCoverMode\('builtin'\)/)
  assert.match(page, /setCoverMode\('ai'\)/)
  assert.match(page, /选择封面模板 \*/)
  assert.match(page, /aiCoverPromptCatalog/)
  assert.match(page, /selectedCoverPromptVariant/)
  assert.match(page, /builtin-cover-templates\.mjs/)
  assert.match(page, /coverPromptCatalogEmptyText/)
  assert.match(page, /cover-overlay\.mjs/)
  assert.match(page, /preserveOverlayAlpha/)
})

test('cover lists load from cover-mode prompt catalogs instead of HyCanvas templates', () => {
  assert.match(page, /cover_mode: this\.coverMode === 'builtin' \? 'builtin' : 'ai'/)
  assert.match(page, /mpContentApi\.listAiCoverPrompts\(query\)/)
  assert.match(page, /builtin_cover_prompts_by_type_code/)
  assert.match(page, /filterCoverPromptsForMode/)
  assert.doesNotMatch(page, /mpContentApi\.hycanvasTemplates\(\)/)
  assert.doesNotMatch(page, /小红书封面模板 \*/)
  assert.doesNotMatch(page, /模板叠加效果/)

  const selectContentType = page.match(/async selectContentType\(typeCode\) \{([\s\S]*?)\r?\n    \},\r?\n    async prepareDirectProduction/)
  assert.ok(selectContentType)
  assert.match(selectContentType[1], /loadAiCoverPromptCatalog/)
  assert.doesNotMatch(selectContentType[1], /preloadBuiltinCoverTemplates/)

  const setCoverMode = page.match(/async setCoverMode\(mode\) \{([\s\S]*?)\r?\n    \},\r?\n    selectAiCoverPrompt/)
  assert.ok(setCoverMode)
  assert.match(setCoverMode[1], /loadAiCoverPromptCatalog/)
})

test('cover mode still submits ai or builtin to compile payload', () => {
  assert.match(page, /coverMode === 'builtin' && !this\.coverTemplateId/)
  assert.match(page, /payload\.cover_mode = this\.coverMode === 'ai' \? 'ai' : 'builtin'/)
  assert.match(page, /payload\.ai_cover_prompt_variant = this\.coverTemplateId/)
  assert.match(page, /payload\.hycanvas_template_id = null/)
})

test('filterCoverPromptsForMode splits assigned-model templates', () => {
  const prompts = [
    { variant: AI_COVER_SMART_RANDOM_VARIANT, image_model: '' },
    { variant: 'p1', image_model: 'm0123456789abcdef' },
    { variant: 'c0123456789abcdef', image_model: '' }
  ]
  assert.deepEqual(
    filterCoverPromptsForMode(prompts, 'builtin').map((item) => item.variant),
    ['p1']
  )
  assert.deepEqual(
    filterCoverPromptsForMode(prompts, 'ai').map((item) => item.variant),
    [AI_COVER_SMART_RANDOM_VARIANT, 'c0123456789abcdef']
  )
})
