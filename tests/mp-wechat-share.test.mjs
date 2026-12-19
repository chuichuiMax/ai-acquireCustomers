import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'

import {
  buildMpShareAppMessage,
  buildMpShareTimeline,
  mpShareTitleForRoute
} from '../utils/mp-wechat-share.mjs'

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..')

test('mpShareTitleForRoute maps generate page', () => {
  assert.equal(mpShareTitleForRoute('pages/generate/generate'), '鸿扬AI获客 · 内容生产')
  assert.match(mpShareTitleForRoute('pages/unknown/x'), /鸿扬AI获客/)
})

test('buildMpShareAppMessage and timeline payloads', () => {
  const app = buildMpShareAppMessage({ title: '测试', path: '/pages/mine/mine' })
  assert.equal(app.title, '测试')
  assert.equal(app.path, '/pages/mine/mine')
  const tl = buildMpShareTimeline({ title: '测试', query: 'tab=1' })
  assert.equal(tl.query, 'tab=1')
})

test('internal mixin registers share handlers', () => {
  const source = fs.readFileSync(path.join(root, 'utils/internal-access.js'), 'utf8')
  assert.match(source, /onShareAppMessage/)
  assert.match(source, /onShareTimeline/)
  assert.match(source, /enableMpWechatShareMenus/)
})