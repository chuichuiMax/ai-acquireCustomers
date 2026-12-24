import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

import {
  estateHouseholdLegendDisplay,
  estatePhaseCounts,
  formatEstateStaffSubtitle,
  maskEstatePhaseUnitCount,
  maskEstatePhone,
  pmQualificationImageUrls
} from '../utils/estate-construction.mjs'

test('maskEstatePhone masks mobile numbers', () => {
  assert.equal(maskEstatePhone('13512344227'), '135****4227')
})

test('maskEstatePhaseUnitCount masks positive unit counts only', () => {
  assert.equal(maskEstatePhaseUnitCount(0), '0')
  assert.equal(maskEstatePhaseUnitCount(''), '0')
  assert.equal(maskEstatePhaseUnitCount(9), '**')
  assert.equal(maskEstatePhaseUnitCount(15), '**')
})

test('formatEstateStaffSubtitle joins name and store', () => {
  assert.equal(
    formatEstateStaffSubtitle({ name: '张三', store: '长沙芙蓉店' }),
    '张三·长沙芙蓉店'
  )
})

test('estateHouseholdLegendDisplay shows estate total in plain text', () => {
  assert.equal(estateHouseholdLegendDisplay({ estateHouseholdsDisplay: '350户' }), '350户')
  assert.equal(estateHouseholdLegendDisplay({ estateHouseholdsDisplay: '暂无资料' }), '暂无资料')
})

test('estatePhaseCounts reads building unit fields', () => {
  assert.deepEqual(estatePhaseCounts({ designUnits: 5, buildingUnits: 3, completedUnits: 1 }), {
    设计: 5,
    在建: 3,
    竣工: 1
  })
})

test('mp estate construction APIs use /api/mp paths', () => {
  const src = fs.readFileSync(new URL('../apis/mp.js', import.meta.url), 'utf8')
  assert.match(src, /\/api\/mp\/estate-buildings\/\$\{encodeURIComponent\(buildingId\)\}\/projects/)
  assert.match(src, /\/api\/mp\/estate-buildings\/designer-info/)
  assert.match(src, /\/api\/mp\/employees\/\$\{encodeURIComponent\(employeeId\)\}\/pm-qualification/)
})