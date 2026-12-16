import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { listRegisteredPageEntries, readPagesJson } from '../utils/pages-config.mjs'

const root = resolve(import.meta.dirname, '..')
const pages = readPagesJson(root)
const pageEntries = listRegisteredPageEntries(pages)
const mine = readFileSync(resolve(root, 'pages/mine/mine.vue'), 'utf8')
const leads = readFileSync(resolve(root, 'subpages/mine/leads.vue'), 'utf8')
const requirement = readFileSync(resolve(root, 'subpages/mine/requirement-list.vue'), 'utf8')

test('mine page lists customer leads and requirement list as separate entries', () => {
  assert.match(mine, /我的客资/)
  assert.match(mine, /需求清单/)
  assert.match(mine, /鸿扬百科/)
  assert.match(mine, /openRecords/)
  assert.match(mine, /\/subpages\/mine\/leads/)
  assert.match(mine, /\/subpages\/mine\/requirement-list/)
  assert.doesNotMatch(mine, /customer-assets/)
})

test('customer leads page uses the mp customer-leads API like the PC list', () => {
  assert.match(leads, /mpLeadApi\.list/)
  assert.match(leads, /mpLeadApi\.follow/)
  assert.doesNotMatch(leads, /requirementListUrl/)
})

test('requirement list uses native questionnaire fill like the prototype', () => {
  assert.match(requirement, /requirement-list-fill/)
  assert.match(requirement, /需求清单记录/)
  assert.match(requirement, /mpRequirementListApi/)
  assert.match(requirement, /listShareEmployees/)
  assert.match(requirement, /record-share-btn/)
  assert.match(requirement, /buildRequirementListSharePath/)
  const fill = readFileSync(resolve(root, 'subpages/mine/requirement-list-fill.vue'), 'utf8')
  assert.match(fill, /QUESTIONS/)
  assert.match(fill, /openPreview/)
  assert.match(fill, /stepIndex/)
  assert.doesNotMatch(fill, /<web-view/)
})

test('pages.json registers leads and requirement list without a hub page', () => {
  const paths = pageEntries.map((item) => item.path)
  assert.equal(paths.includes('pages/mine/customer-assets'), false)
  assert.equal(paths.includes('subpages/mine/requirement-list'), true)
  const leadsPage = pageEntries.find((item) => item.path === 'subpages/mine/leads')
  assert.equal(leadsPage.style.navigationBarTitleText, '我的客资')
})
