import assert from 'node:assert/strict'
import test from 'node:test'

import { planFileEntries } from '../utils/admin-platform-plans.mjs'

test('planFileEntries returns files array and falls back to fileUrl', () => {
  assert.deepEqual(
    planFileEntries({
      fileName: 'a.pdf、b.docx',
      files: [
        { name: 'a.pdf', url: '/public/a.pdf' },
        { name: 'b.docx', url: '/public/b.docx' }
      ]
    }),
    [
      { name: 'a.pdf', url: '/public/a.pdf' },
      { name: 'b.docx', url: '/public/b.docx' }
    ]
  )
  assert.deepEqual(planFileEntries({ fileName: 'legacy.pdf', fileUrl: '/public/legacy.pdf' }), [
    { name: 'legacy.pdf', url: '/public/legacy.pdf' }
  ])
})