import test from 'node:test'
import assert from 'node:assert/strict'
import {
  formatSweepBlockListTitle,
  formatSweepBlockMetaLine,
  formatSweepBlockRemarkLine,
  validateSweepBlockInput
} from '../utils/building-sweep-blocks.mjs'
import {
  defaultDoorNoForGridCell,
  findSweepForGridCell,
  gridCellDisplayDoor,
  gridCellDoorLabel,
  sweepGridCellIsRed
} from '../utils/building-sweep-grid.mjs'

test('grid cell turns red for 鸿扬 or 已装修', () => {
  assert.equal(sweepGridCellIsRed('√ (已选鸿扬)'), true)
  assert.equal(sweepGridCellIsRed('X (已装修)'), true)
  assert.equal(sweepGridCellIsRed('跟进中（有资源）'), false)
})

test('validateSweepBlockInput rejects duplicate building and unit', () => {
  const existing = [{ id: 'bsb-1', buildingNo: '1栋', unitNo: '2单元' }]
  const err = validateSweepBlockInput(
    { buildingNo: '1', unitNo: '2', floorCount: 31, unitsPerFloor: 4 },
    existing
  )
  assert.match(err, /已存在相同楼栋与单元/)
})

test('formatSweepBlockListTitle matches prototype', () => {
  const title = formatSweepBlockListTitle({
    buildingNo: '1栋',
    unitNo: '1单元',
    floorCount: 21,
    floorCountDisplay: '21层',
    unitsPerFloor: 4
  })
  assert.equal(title, '1栋1单元')
  assert.equal(
    formatSweepBlockListTitle({ buildingNo: '1', unitNo: '' }),
    '1栋'
  )
  assert.equal(
    formatSweepBlockMetaLine({
      buildingNo: '1栋',
      unitNo: '1单元',
      floorCount: 21,
      floorCountDisplay: '21层',
      unitsPerFloor: 4
    }),
    '21楼层·单层4户'
  )
  assert.equal(formatSweepBlockRemarkLine({ remark: '5楼以下是商铺' }), '')
  assert.equal(formatSweepBlockRemarkLine({ remark: '临街朝南' }), '备注：临街朝南')
})

test('defaultDoorNoForGridCell and gridCellDisplayDoor', () => {
  assert.equal(defaultDoorNoForGridCell(1, 0), '101')
  assert.equal(defaultDoorNoForGridCell(1, 1), '102')
  assert.equal(defaultDoorNoForGridCell(2, 3), '204')
  assert.equal(gridCellDisplayDoor(null, 1, 2), '103')
  assert.equal(gridCellDisplayDoor({ doorNo: '888' }, 1, 2), '888')
})

test('findSweepForGridCell matches block floor slot', () => {
  const rows = [{ id: 1, blockId: 'bsb-1', floor: 1, slot: 0, doorNo: '111' }]
  const hit = findSweepForGridCell(rows, 'bsb-1', 1, 0)
  assert.equal(gridCellDoorLabel(hit), '111')
})