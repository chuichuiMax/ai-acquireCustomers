import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

test('designer and pm share via estate-public-share visitor page, not internal profile pages', () => {
  const designer = readFileSync(resolve(import.meta.dirname, '../subpages/buildings/designer-profile.vue'), 'utf8')
  const pm = readFileSync(resolve(import.meta.dirname, '../subpages/buildings/pm-qualification.vue'), 'utf8')
  const visitor = readFileSync(resolve(import.meta.dirname, '../subpages/buildings/estate-public-share.vue'), 'utf8')

  assert.match(designer, /buildDesignerWechatSharePayload/)
  assert.match(designer, /onShareAppMessage/)
  assert.match(designer, /open-type="share"/)
  assert.doesNotMatch(designer, /buildDesignerMpSharePath/)

  assert.match(pm, /buildPmWechatSharePayload/)
  assert.match(pm, /onShareAppMessage/)
  assert.match(visitor, /case-share-content/)
  assert.match(visitor, /buildDesignerMpPublicSharePath|buildPmQualificationMpPublicSharePath/)
  assert.match(visitor, /预约免费参观工地/)
  assert.match(visitor, /openDesignerCaseDetail/)
  assert.match(visitor, /storeDesignerShareCases/)
  assert.match(visitor, /mpVisitorApi\.submitBooking/)
})