import assert from 'node:assert/strict'
import test from 'node:test'

import {
  advisorFromMe,
  advisorFromShareParams,
  appendAdvisorShareQuery
} from '../utils/estate-share-advisor.mjs'

test('advisor share query carries role and branch', () => {
  const path = appendAdvisorShareQuery('/share?kind=pm', {
    sharerName: '张三',
    sharerPhone: '13510874227',
    sharerRole: '家装顾问',
    sharerBranch: '长沙芙蓉店'
  })
  assert.match(path, /sharerName=%E5%BC%A0%E4%B8%89/)
  assert.match(path, /sharerBranch=%E9%95%BF%E6%B2%99%E8%8A%99%E8%93%89%E5%BA%97/)
  assert.match(path, /sharerRole/)
})

test('advisorFromMe maps branch fields from employee profile', () => {
  const advisor = advisorFromMe({
    employee: {
      name: '张三',
      login_account: '13510874227',
      role: '家装顾问',
      current_branch: '长沙芙蓉店'
    }
  })
  assert.equal(advisor.branch, '长沙芙蓉店')
  assert.equal(advisor.phone, '13510874227')
  assert.equal(advisorFromShareParams(advisor).name, '张三')
})