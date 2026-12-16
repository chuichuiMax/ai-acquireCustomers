import assert from 'node:assert/strict'
import test from 'node:test'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { BUILDING_ALBUM_MASTER_PLAN_DEFAULT } from '../utils/admin-platform-buildings.mjs'
import { readPagesJson } from '../utils/pages-config.mjs'

const root = resolve(import.meta.dirname, '..')

test('building demo master plan image lives with the buildings subpackage', () => {
  assert.equal(BUILDING_ALBUM_MASTER_PLAN_DEFAULT, '/subpages/buildings/static/master-plan-demo.png')
  const relative = BUILDING_ALBUM_MASTER_PLAN_DEFAULT.replace(/^\//, '')
  assert.equal(existsSync(resolve(root, relative)), true)
  assert.equal(existsSync(resolve(root, 'static/buildings/master-plan-demo.png')), false)
})

test('pages.json defines preload rules for tab entry subpackages', () => {
  const config = readPagesJson(root)
  assert.equal(config.preloadRule['pages/buildings/buildings'].packages.includes('subpages/buildings'), true)
  assert.equal(config.preloadRule['pages/mine/mine'].packages.includes('subpages/mine'), true)
})