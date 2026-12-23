import assert from 'node:assert/strict'
import test from 'node:test'
import {
  normalizeFloorPlanUnit,
  resolveAdminPublicAsset,
  unitBedroomLabel,
  unitCardTitle,
  unitsForBuilding
} from '../utils/admin-platform-buildings.mjs'

test('unitsForBuilding prefers API floorPlans over generic seed', () => {
  const building = {
    id: 'estate-1',
    name: '邦泰观宸',
    floorPlans: [
      {
        id: 'fp-1',
        rooms: 0,
        label: '户型',
        title: '142平中户户型',
        layout: '142平中户户型',
        image: '/public/estate-huxing/estate-1/01.jpg'
      },
      {
        id: 'fp-2',
        title: '178平户型',
        image: '/public/estate-huxing/estate-1/02.jpg'
      }
    ]
  }
  const units = unitsForBuilding(building)
  assert.equal(units.length, 2)
  assert.equal(units[0].title, '142平中户户型')
  assert.equal(units[1].title, '178平户型')
  assert.ok(units[0].image.includes('/public/estate-huxing/'))
})

test('unitCardTitle formats area line like 建面30㎡户型', () => {
  assert.equal(unitCardTitle({ area: '30㎡ (建面)', title: '户型图' }), '建面30㎡户型')
  assert.equal(unitCardTitle({ title: '142平中户户型', area: '' }), '142平中户户型')
})

test('unitBedroomLabel hides generic 户型 label', () => {
  assert.equal(unitBedroomLabel({ label: '四居' }), '四居')
  assert.equal(unitBedroomLabel({ label: '户型' }), '')
})

test('normalizeFloorPlanUnit maps rooms to bedroom labels when API label is generic', () => {
  const unit = normalizeFloorPlanUnit({ rooms: 3, label: '户型', title: '120平户型' }, 'x')
  assert.equal(unit.label, '三居')
})

test('resolveAdminPublicAsset accepts absolute MinIO URLs under /public/', () => {
  const url = resolveAdminPublicAsset('https://cdn.example.com/public/estate-huxing/a.jpg', 'https://ai.hi-run.net')
  assert.equal(url, 'https://ai.hi-run.net/public/estate-huxing/a.jpg')
})