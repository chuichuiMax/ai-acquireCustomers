import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const page = readFileSync(resolve(import.meta.dirname, '../pages/cover/cover.vue'), 'utf8')
const api = readFileSync(resolve(import.meta.dirname, '../apis/mp.js'), 'utf8')
const sourceSelectorPath = resolve(import.meta.dirname, '../components/image-source-selector.vue')

test('image design keeps the confirmed three-stage top navigation', () => {
  assert.match(page, /label: '生成图片'/)
  assert.match(page, /label: '图库管理'/)
  assert.match(page, /label: '生成结果'/)
})

test('folder selection saves a generation-library reference before filling its slot', () => {
  const method = page.match(/async confirmPicker\(\) \{([\s\S]*?)\r?\n    \},\r?\n    chooseUpload/)
  assert.ok(method)
  assert.match(method[1], /mpImageDesignApi\.addLibraryItem/)
  assert.match(method[1], /updateImageDesignDraftSourceBatch/)
  assert.match(method[1], /this\.closePicker\(\)/)
})

test('redesign source picker supports multi-select up to nine images', () => {
  assert.match(page, /togglePickerItem\(item\)/)
  assert.match(page, /MAX_BATCH_SOURCE_IMAGES/)
  assert.match(page, /pickerMultiSelect/)
  assert.match(page, /最多选择 \$\{MAX_BATCH_SOURCE_IMAGES\} 张/)
  assert.match(page, /batchSourceImages/)
  assert.match(page, /batchPolishComplete/)
})

test('local uploads use the dedicated image-design endpoint and immediately fill the current slot', () => {
  assert.match(page, /mpImageDesignApi\.uploadInput\(filePath, slot\)/)
  assert.match(page, /this\.setImageSlot\(slot, saved, workflow\)/)
  assert.match(api, /url: '\/api\/mp\/image-design\/uploads'/)
})

test('description changes invalidate AI polish and generation requires the refreshed result', () => {
  assert.match(page, /updateImageDesignDraftDescription\(this\.activeDraft, description\)/)
  assert.match(page, /this\.activeDraft\.polished_for !== description/)
  assert.match(page, /!this\.activeDraft\.refinement_id/)
})

test('redesign style selection uses image-design options and sends description mode without a preset', () => {
  assert.match(page, /designStyles: IMAGE_DESIGN_STYLE_OPTIONS/)
  assert.match(page, /IMAGE_DESIGN_STYLE_OPTIONS/)
  assert.match(page, /@click="selectDesignStyle\(style\.value\)"/)
  assert.match(page, /normalizeImageDesignDrafts\(received, this\.saveTargetScopes, this\.transferSpaces\)/)
  assert.match(page, /style: imageDesignStyleForPayload\(draftAtRequest\.style\)/)
})

test('drafts, jobs, result comparison, and photo-album download use the image-design contract', () => {
  assert.match(api, /\/api\/mp\/image-design\/drafts/)
  assert.match(api, /\/api\/mp\/image-design\/tasks/)
  assert.match(api, /\/api\/mp\/image-design\/results/)
  assert.match(page, /comparisonSources\(item\)/)
  assert.match(page, /uni\.saveImageToPhotosAlbum/)
})

test('result grid uses thumbnails while preview and download keep the original file', () => {
  assert.match(page, /:src="resultThumbUrl\(item\)"/)
  assert.match(page, /resultThumbUrl\(item\) \{ return galleryThumbUrl\(item, 720\)/)
  assert.match(page, /previewResult\(item\) \{ const url = this\.resultOriginalUrl\(item\)/)
  assert.match(page, /downloadResult\(item\) \{\r?\n      const url = this\.resultOriginalUrl\(item\)/)
})

test('completed tasks refresh both generated results and the image-design gallery', () => {
  const method = page.match(/async refreshTasks\(\) \{([\s\S]*?)\r?\n    \},\r?\n    async retryTask/)
  assert.ok(method)
  assert.match(method[1], /this\.loadResults\(\)/)
  assert.match(method[1], /this\.loadDesignLibrary\(\)/)
})

test('the latest save target becomes the default for all workflow drafts', () => {
  const method = page.match(/async confirmSaveTarget\(target\) \{([\s\S]*?)\r?\n    \},\r?\n    validateGeneration/)
  assert.ok(method)
  assert.match(method[1], /Object\.keys\(this\.drafts\)/)
  assert.match(method[1], /save_target: normalizeSaveTarget\(target\)/)
})

test('transfer addon choices support all options for the selected space', () => {
  assert.match(page, /activeDraft\.extra_element\.includes\(element\.id\)/)
  assert.match(page, /toggleTransferElement\(element\.id\)/)
  assert.doesNotMatch(page, /最多选择两个附加元素/)
  assert.match(page, /imageDesignTransferPayload\(draftAtRequest, this\.transferSpaces\)/)
})

test('save path uses the API-backed fixed choices and validates the canonical target', () => {
  assert.match(api, /url: '\/api\/mp\/image-design\/save-targets'/)
  assert.match(page, /<save-target-sheet[^>]+:scopes="saveTargetScopes"/)
  assert.match(page, /class="save-target-control"/)
  assert.match(page, /:loading="saveTargetsLoading"/)
  assert.match(page, /:error="saveTargetsError"/)
  assert.match(page, /@confirm="confirmSaveTarget"/)
  assert.match(page, /isWritableSaveTarget\(target\)/)
  assert.doesNotMatch(page, /保存位置暂时无法加载/)
  assert.doesNotMatch(page, /save_target_id/)
})

test('source selector uses compact case-style cover folders with scope badges', () => {
  assert.equal(existsSync(sourceSelectorPath), true)
  const sourceSelector = readFileSync(sourceSelectorPath, 'utf8')
  assert.match(sourceSelector, /--folder-back-color:\s*#ffc238/i)
  assert.match(sourceSelector, /entry\.badge/)
  assert.match(sourceSelector, /folderCoverUrl\(entry\)/)
  assert.match(sourceSelector, /galleryCoverPath\(entry && entry\.folder\)/)
  assert.match(sourceSelector, /class="folder-preview"/)
  assert.match(sourceSelector, /mode="aspectFill"/)
  assert.match(sourceSelector, /\.yellow-folder::before/)
  assert.doesNotMatch(sourceSelector, /folder-photo/)
  assert.match(sourceSelector, /scroll-x/)
  assert.match(sourceSelector, /class="source-entry-row"/)
  assert.match(sourceSelector, /选择图库/)
  assert.match(sourceSelector, /上传照片/)
  assert.match(page, /<image-source-selector/)
})

test('gallery item requests paginate only the current folder', () => {
  assert.match(api, /include_descendants/)
  assert.match(page, /@scrolltolower="loadMoreFolderItems"/)
  assert.match(page, /mergeGalleryItems/)
  assert.match(page, /include_descendants: false/)
})

test('image picker shows child galleries and supports nested navigation for every source scope', () => {
  assert.match(page, /pickerFolders/)
  assert.match(page, /selectPickerFolder\(folder\)/)
  assert.match(page, /pickerFolderStack/)
  assert.match(page, /childFolders\(this\.sourceFolders, folder\.id\)/)
  assert.match(page, /pickerFolderStack\.length > 1/)
})

test('all image slots open their chosen first-level gallery with its scope path', () => {
  assert.match(page, /openPicker\('source', \$event\)/)
  assert.equal((page.match(/openPicker\('reference', \$event\)/g) || []).length, 2)
  assert.match(page, /openPicker\('rough', \$event\)/)
  assert.match(page, /this\.pickerScopeLabel = entry\.scopeLabel/)
  assert.match(page, /this\.pickerFolderStack = \[entry\.folder\]/)
  assert.match(page, /@click="backPicker"/)
})

test('source gallery failures are distinct from missing gallery configuration', () => {
  assert.match(page, /sourceFolderErrors: \{ private: false, enterprise: false \}/)
  assert.match(page, /我的素材加载失败，请重新加载/)
  assert.match(page, /企业图库加载失败，请重新加载/)
  assert.match(page, /mpContentApi\.galleries\(\)/)
  assert.match(page, /@click="loadSourceFolders"/)
})

test('image design page does not wait for gallery folders before showing restored drafts', () => {
  const method = page.match(/async initializeDrafts\(\) \{([\s\S]*?)\r?\n    \},/)
  assert.ok(method)
  assert.match(method[1], /this\.loadSourceFolders\(\)/)
  assert.doesNotMatch(method[1], /await Promise\.all\(\[this\.loadSourceFolders\(\)/)
  assert.match(method[1], /mpImageDesignApi\.drafts\(\)/)
  assert.match(method[1], /this\.draftsInitialized = true/)
})

test('image picker distinguishes request failures from a genuinely empty folder', () => {
  assert.match(page, /folderItemsError/)
  assert.match(page, /图库加载失败/)
  assert.match(page, /该图库暂无图片或子图库/)
  assert.match(page, /retryFolderItems/)
  assert.match(page, /@click="retryFolderItems"/)
})
