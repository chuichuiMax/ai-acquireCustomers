import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

test('App launches with api host migration', () => {
  const app = readFileSync(resolve(import.meta.dirname, '../App.vue'), 'utf8')
  assert.match(app, /clearSessionIfApiHostChanged/)
})