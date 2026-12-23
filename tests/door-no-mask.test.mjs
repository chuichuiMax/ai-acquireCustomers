import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDoorNo, maskDoorNoText } from '../utils/door-no-mask.mjs'

test('maskDoorNoText masks 栋/室 digits', () => {
  assert.equal(maskDoorNoText('金辉楚樾云著5栋1901室'), '金辉楚樾云著*栋***室')
  assert.equal(maskDoorNoText('1栋202室·236㎡'), '*栋***室·236㎡')
  assert.equal(formatDoorNo('5栋808'), '*栋***')
  assert.equal(maskDoorNoText('保利天瑞P35-102栋'), '保利天瑞*栋')
  assert.equal(maskDoorNoText('保利天瑞3栋'), '保利天瑞*栋')
  assert.equal(maskDoorNoText('某项目1802室'), '某项目***室')
})

test('formatDoorNo respects platform mask and viewer permission', () => {
  const raw = '新芙蓉之都1栋303室'
  assert.equal(formatDoorNo(raw, { maskEnabled: false }), raw)
  assert.equal(formatDoorNo(raw, { maskEnabled: true, canViewPlain: true }), raw)
  assert.equal(formatDoorNo(raw, { maskEnabled: true, canViewPlain: false }), '新芙蓉之都*栋***室')
  assert.equal(formatDoorNo('  '), '')
})