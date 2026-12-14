import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const mpApiSource = fs.readFileSync(new URL('../apis/mp.js', import.meta.url), 'utf8')

test('mpEncyclopediaApi uses only /api/mp/encyclopedia (no PC JWT fallback)', () => {
  assert.match(mpApiSource, /\/api\/mp\/encyclopedia\/files/)
  assert.match(mpApiSource, /\/api\/mp\/encyclopedia\/shares/)
  assert.match(mpApiSource, /silentAuth:\s*true/)
  assert.doesNotMatch(mpApiSource, /\/api\/encyclopedia\/files/)
  assert.match(mpApiSource, /\/api\/encyclopedia\/shares\//)
})
