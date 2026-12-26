import { employeeFromMe } from './internal-access-policy.mjs'

export function earlyStagePlanActorFromMe(me) {
  const employee = employeeFromMe(me) || {}
  const uid = String(me?.user_uid || me?.uid || me?.user?.uid || '').trim()
  return {
    uid,
    employeeId: String(employee.id || '').trim(),
    name: String(employee.name || me?.username || '').trim(),
    workCode: String(employee.employee_code || '').trim(),
    loginAccount: String(employee.login_account || '').trim()
  }
}

/** 与 PC `userStore.isAdmin` 同源：平台角色 admin / superadmin */
export function isEarlyStagePlanAdmin(me) {
  if (!me || typeof me !== 'object') return false
  const role = String(me.user_role || me.user?.role || '').trim().toLowerCase()
  if (role === 'admin' || role === 'superadmin') return true
  const employeeRole = String(employeeFromMe(me)?.role || '').trim()
  return employeeRole === '管理员'
}

export function canDeleteEarlyStagePlan(plan = {}, me) {
  if (isEarlyStagePlanAdmin(me)) return true
  const actor = earlyStagePlanActorFromMe(me)
  if (!actor.uid && !actor.employeeId && !actor.name) return false
  const planUid = String(plan.uploaderUid || plan.uploader_uid || '').trim()
  if (planUid && actor.uid && planUid === actor.uid) return true
  const planEmp = String(plan.uploaderEmployeeId || plan.uploader_employee_id || '').trim()
  if (planEmp && actor.employeeId && planEmp === actor.employeeId) return true
  const who = String(plan.uploader || '').trim()
  if (!who) return false
  return (
    (actor.name && who === actor.name) ||
    (actor.workCode && who === actor.workCode) ||
    (actor.loginAccount && who === actor.loginAccount)
  )
}