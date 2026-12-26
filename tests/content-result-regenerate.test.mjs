import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { resolve } from 'node:path'

const resultPage = readFileSync(resolve(import.meta.dirname, '../subpages/generate/result.vue'), 'utf8')
const managePage = readFileSync(resolve(import.meta.dirname, '../subpages/generate/manage.vue'), 'utf8')

test('content record detail reuses result page and shows regenerate below body', () => {
  assert.match(managePage, /\/subpages\/generate\/result\?task_id=/)
  const bodyIndex = resultPage.indexOf('class="label">正文')
  const regenIndex = resultPage.indexOf('class="regen-btn"')
  const tagsIndex = resultPage.indexOf('class="label">话题标签')
  assert.ok(bodyIndex >= 0)
  assert.ok(regenIndex > bodyIndex)
  assert.ok(tagsIndex > regenIndex)
  assert.match(resultPage, /mpContentApi\.regenerateCopy/)
  assert.equal(resultPage.split('class="regen-btn"').length - 1, 1)
})
