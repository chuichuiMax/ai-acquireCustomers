import assert from 'node:assert/strict'
import test from 'node:test'

import { mergeBundles } from '../utils/admin-platform-pc-bundle.mjs'

test('mergeBundles unions plans from local and remote', () => {
  const remote = {
    plans: [{ id: 1, estate: 'A盘', fileName: 'old.pdf', uploadedAt: '2026.01.01 10:00:00' }]
  }
  const local = {
    plans: [
      {
        id: 99,
        estate: 'B盘',
        buildingId: 'b-new',
        fileName: 'new.pdf',
        uploadedAt: '2026.12.23 22:00:00',
        state: '上传成功'
      }
    ]
  }
  const merged = mergeBundles(local, remote)
  const ids = (merged.plans || []).map((row) => row.id).sort()
  assert.deepEqual(ids, [1, 99])
})