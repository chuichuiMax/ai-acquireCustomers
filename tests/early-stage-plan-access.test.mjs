import assert from 'node:assert/strict'
import test from 'node:test'

import {
  canDeleteEarlyStagePlan,
  earlyStagePlanActorFromMe,
  isEarlyStagePlanAdmin
} from '../utils/early-stage-plan-access.mjs'

test('isEarlyStagePlanAdmin accepts platform roles', () => {
  assert.equal(isEarlyStagePlanAdmin({ user_role: 'admin' }), true)
  assert.equal(isEarlyStagePlanAdmin({ user_role: 'superadmin' }), true)
  assert.equal(isEarlyStagePlanAdmin({ employee: { role: '管理员' } }), true)
  assert.equal(isEarlyStagePlanAdmin({ user_role: 'user' }), false)
})

test('canDeleteEarlyStagePlan allows admin or uploader only', () => {
  const admin = { user_role: 'admin' }
  const uploader = {
    user_uid: 'u-1',
    employee: { id: 'e-1', name: '张三', employee_code: 'H001', login_account: '19900001111' }
  }
  const other = {
    user_uid: 'u-2',
    employee: { id: 'e-2', name: '李四', employee_code: 'H002' }
  }
  const plan = {
    uploader: '张三',
    uploaderUid: 'u-1',
    uploaderEmployeeId: 'e-1'
  }
  assert.equal(canDeleteEarlyStagePlan(plan, admin), true)
  assert.equal(canDeleteEarlyStagePlan(plan, uploader), true)
  assert.equal(canDeleteEarlyStagePlan(plan, other), false)
  assert.equal(
    canDeleteEarlyStagePlan({ uploader: '张三' }, { employee: { name: '张三' } }),
    true
  )
})

test('earlyStagePlanActorFromMe maps uid and employee fields', () => {
  const actor = earlyStagePlanActorFromMe({
    user_uid: 'uid-9',
    employee: { id: 'emp-3', name: '王五', employee_code: 'H003', login_account: '18800000000' }
  })
  assert.equal(actor.uid, 'uid-9')
  assert.equal(actor.employeeId, 'emp-3')
  assert.equal(actor.name, '王五')
})