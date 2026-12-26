import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const estatePublicShare = readFileSync(
  new URL('../subpages/buildings/estate-public-share.vue', import.meta.url),
  'utf8'
)
const encyclopediaShare = readFileSync(
  new URL('../subpages/mine/encyclopedia-share.vue', import.meta.url),
  'utf8'
)

test('estate public share pins advisor card and booking in bottom dock', () => {
  assert.match(estatePublicShare, /share-bottom-dock[\s\S]*estate-share-advisor-card[\s\S]*dock[\s\S]*预约免费参观工地/)
  assert.doesNotMatch(estatePublicShare, /advisor-in-scroll/)
})

test('encyclopedia share pins advisor card and booking in bottom dock', () => {
  assert.match(encyclopediaShare, /share-bottom-dock[\s\S]*showAdvisorCard[\s\S]*预约免费参观工地/)
  assert.doesNotMatch(encyclopediaShare, /advisor-in-scroll/)
})