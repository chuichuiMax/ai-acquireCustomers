/** 楼盘动态文案 / 发布人格式，与 PC BuildingDetailView 对齐 */

export function newsAuthorInitial(author = '') {
  const part = String(author || '')
    .split(/[·\s]/)
    .map((s) => s.trim())
    .filter(Boolean)[0]
  return part ? part.slice(0, 1) : '鸿'
}

export function formatNewsPublishedAt(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export function composeNewsAuthor(building = {}, employee = {}) {
  const name = String(employee.name || employee.login_account || '张三').trim() || '张三'
  const store =
    String(building.company || employee.store_name || employee.dept_name || '长沙芙蓉店').trim() ||
    '长沙芙蓉店'
  return `${name}·${store}·家装顾问`
}

export function composePublisherPreview(building = {}, employee = {}) {
  const name = String(employee.name || employee.login_account || '张三').trim() || '张三'
  const store =
    String(building.company || employee.store_name || employee.dept_name || '长沙芙蓉店').trim() ||
    '长沙芙蓉店'
  return `${name}（${store}）`
}

export function readImageAsDataUrl(filePath) {
  return new Promise((resolve, reject) => {
    if (!filePath) {
      reject(new Error('empty path'))
      return
    }
    if (String(filePath).startsWith('data:')) {
      resolve(filePath)
      return
    }
    try {
      const fsm = uni.getFileSystemManager()
      fsm.readFile({
        filePath,
        encoding: 'base64',
        success: (res) => {
          const lower = String(filePath).toLowerCase()
          const mime = lower.includes('.png') ? 'image/png' : 'image/jpeg'
          resolve(`data:${mime};base64,${res.data}`)
        },
        fail: reject
      })
    } catch (err) {
      reject(err)
    }
  })
}

export function compressImagePath(filePath) {
  return new Promise((resolve) => {
    uni.compressImage({
      src: filePath,
      quality: 72,
      success: (res) => resolve(res.tempFilePath || filePath),
      fail: () => resolve(filePath)
    })
  })
}