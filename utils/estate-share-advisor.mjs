import { employeeFromMe } from './internal-access-policy.mjs'

const DEFAULT_ADVISOR_ROLE = '家装顾问'

export function advisorBranchFromEmployee(employee = {}) {
  return String(
    employee.current_branch ||
      employee.currentBranch ||
      employee.current_department ||
      employee.currentDepartment ||
      employee.branch ||
      employee.department_name ||
      employee.department ||
      ''
  ).trim()
}

export function advisorFromMe(me) {
  const employee = employeeFromMe(me) || {}
  return normalizeAdvisor({
    name: employee.name || me?.username || '',
    phone: employee.login_account || employee.phone || employee.phone_number || '',
    role: employee.role || employee.title || DEFAULT_ADVISOR_ROLE,
    branch: advisorBranchFromEmployee(employee)
  })
}

export function advisorFromShareParams(params = {}) {
  return normalizeAdvisor({
    name: params.sharerName,
    phone: params.sharerPhone,
    role: params.sharerRole,
    branch: params.sharerBranch
  })
}

export function normalizeAdvisor(raw = {}) {
  const name = String(raw.name || '').trim()
  const phone = String(raw.phone || '').trim()
  const role = String(raw.role || '').trim() || DEFAULT_ADVISOR_ROLE
  const branch = String(raw.branch || '').trim()
  return { name, phone, role, branch }
}

export function appendAdvisorShareQuery(path, params = {}) {
  const advisor = normalizeAdvisor({
    name: params.sharerName,
    phone: params.sharerPhone,
    role: params.sharerRole,
    branch: params.sharerBranch
  })
  let next = path
  if (advisor.name) next += `&sharerName=${encodeURIComponent(advisor.name)}`
  if (advisor.phone) next += `&sharerPhone=${encodeURIComponent(advisor.phone)}`
  if (advisor.role) next += `&sharerRole=${encodeURIComponent(advisor.role)}`
  if (advisor.branch) next += `&sharerBranch=${encodeURIComponent(advisor.branch)}`
  return next
}

export function hasAdvisorIdentity(advisor = {}) {
  return Boolean(String(advisor.name || '').trim() || String(advisor.phone || '').trim())
}