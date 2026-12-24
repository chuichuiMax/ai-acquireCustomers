import assert from 'node:assert/strict'
import test from 'node:test'
import { formatDoorNo, formatProjectTitle, maskDoorNoText } from '../utils/door-no-mask.mjs'

test('maskDoorNoText keeps building number visible', () => {
  assert.equal(maskDoorNoText('金辉楚樾云著5栋1901室'), '金辉楚樾云著5栋***室')
  assert.equal(maskDoorNoText('1栋202室·236㎡'), '1栋***室·236㎡')
  assert.equal(formatDoorNo('5栋808'), '5栋***')
  assert.equal(maskDoorNoText('保利天瑞P35-102栋'), '保利天瑞P35-102栋')
  assert.equal(maskDoorNoText('中建桃李九章12-1301'), '中建桃李九章12-***')
})

test('formatProjectTitle only masks door segment (viewable shown in UI)', () => {
  assert.equal(
    formatProjectTitle('保利天瑞5栋1901室', { viewable: true, maskEnabled: true }),
    '保利天瑞5栋***室'
  )
  assert.equal(formatProjectTitle('保利天瑞5栋1901室', { viewable: false, maskEnabled: true }), '保利天瑞5栋***室')
})

test('formatDoorNo respects platform mask and viewer permission', () => {
  const raw = '新芙蓉之都1栋303室'
  assert.equal(formatDoorNo(raw, { maskEnabled: false }), raw)
  assert.equal(formatDoorNo(raw, { maskEnabled: true, canViewPlain: true }), raw)
  assert.equal(formatDoorNo(raw, { maskEnabled: true, canViewPlain: false }), '新芙蓉之都1栋***室')
  assert.equal(formatDoorNo('  '), '')
})