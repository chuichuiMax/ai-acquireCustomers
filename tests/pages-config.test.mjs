import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  listRegisteredPageEntries,
  listRegisteredPagePaths,
  readPagesJson,
} from '../utils/pages-config.mjs'

const projectRoot = resolve(import.meta.dirname, '..')
const pagesJson = readPagesJson(projectRoot)
const pages = listRegisteredPageEntries(pagesJson)
const paths = listRegisteredPagePaths(pagesJson)

for (const page of pages) {
  const pageComponent = resolve(projectRoot, `${page.path}.vue`)
  assert.equal(
    existsSync(pageComponent),
    true,
    `Registered page "${page.path}" must have a matching .vue component`,
  )
}

test('WeChat home opens the neutral entry page instead of an internal page', () => {
  assert.equal(pagesJson.pages[0].path, 'pages/index/index')
})

test('tab bar entry pages stay in the main package', () => {
  const mainPaths = pagesJson.pages.map((page) => page.path)
  for (const tabPath of [
    'pages/generate/generate',
    'pages/buildings/buildings',
    'pages/cover/cover',
    'pages/materials/materials',
    'pages/mine/mine',
  ]) {
    assert.equal(mainPaths.includes(tabPath), true, `${tabPath} must remain in the main package`)
  }
})

test('heavy secondary routes are moved into subPackages', () => {
  assert.equal(paths.includes('subpages/generate/manage'), true)
  assert.equal(paths.includes('subpages/generate/video-detail'), true)
  assert.equal(
    pagesJson.pages.some((page) => page.path === 'pages/manage/manage'),
    true,
    '主包保留旧路径占位页，实际页面在分包'
  )
  assert.equal(
    paths.includes('subpages/buildings/detail'),
    true,
  )
  assert.equal(
    pagesJson.pages.some((page) => page.path === 'subpages/buildings/detail'),
    false,
  )
  assert.equal(
    pagesJson.subPackages.some((pkg) => pkg.root === 'subpages/mine'),
    true,
  )
  assert.equal(
    pagesJson.pages.some((page) => page.path === 'subpages/mine/encyclopedia'),
    false,
  )
})

test('personal center still registers dedicated works and uploads pages', () => {
  assert.equal(paths.includes('subpages/mine/works'), true)
  assert.equal(paths.includes('subpages/mine/uploads'), true)
})