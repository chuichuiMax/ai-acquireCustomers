export function aerialVideosFromBuilding(building) {
  const profile = building && building.detailProfile
  const rows = profile && profile.aerialVideos
  if (!Array.isArray(rows)) return []
  return rows
    .filter((row) => row && row.id != null && String(row.id).trim())
    .slice()
    .sort((a, b) => String(b.uploadedAt || '').localeCompare(String(a.uploadedAt || '')))
}

export function formatAerialVideoSize(bytes) {
  const n = Number(bytes)
  if (!Number.isFinite(n) || n <= 0) return ''
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

export function formatAerialDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const mm = String(Math.floor(total / 60)).padStart(2, '0')
  const ss = String(total % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

export function aerialVideoFormatLabel(row) {
  const name = String(row?.fileName || '').trim()
  const ext = name.includes('.') ? name.split('.').pop() : ''
  if (ext) return ext.toUpperCase()
  return 'MP4'
}

const _VIDEO_EXT = new Set(['mp4', 'mov', 'webm', 'm4v'])

/** 微信 wx.downloadFile 单次上限（官方 200MB） */
export const MP_DOWNLOAD_FILE_MAX_BYTES = 200 * 1024 * 1024

export function aerialVideoExceedsMpDownloadLimit(row) {
  const n = Number(row?.sizeBytes)
  return Number.isFinite(n) && n > MP_DOWNLOAD_FILE_MAX_BYTES
}

export function mpDownloadTimeoutMs(sizeBytes) {
  const n = Number(sizeBytes) || 0
  if (n <= 0) return 120000
  const minRate = 2 * 1024 * 1024
  const estimated = Math.ceil((n / minRate) * 1000) + 30000
  return Math.min(30 * 60 * 1000, Math.max(120000, estimated))
}

function sanitizeDownloadFileName(name) {
  return String(name || '')
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/^\.+/, '')
    .slice(0, 200)
}

/** 下载 / 存相册时使用的文件名（优先接口 fileName，如 358fb5c77cb81149ea34d1045c1ca331.mp4） */
export function aerialVideoDownloadFileName(row) {
  const fromFile = sanitizeDownloadFileName(row?.fileName)
  if (fromFile) {
    if (/\.[a-z0-9]{2,8}$/i.test(fromFile)) return fromFile
    const label = aerialVideoFormatLabel(row).toLowerCase()
    const ext = _VIDEO_EXT.has(label) ? label : 'mp4'
    return `${fromFile}.${ext}`
  }
  const fromTitle = sanitizeDownloadFileName(row?.title)
  let base = fromTitle || '航拍视频'
  const label = aerialVideoFormatLabel(row).toLowerCase()
  const ext = _VIDEO_EXT.has(label) ? label : 'mp4'
  return `${base}.${ext}`
}

function userDataVideoPath(fileName) {
  if (typeof wx === 'undefined' || !wx.env || !wx.env.USER_DATA_PATH) return ''
  return `${wx.env.USER_DATA_PATH}/${fileName}`
}

/**
 * 下载航拍视频并以默认文件名落盘，再尝试写入相册。
 * @returns {Promise<{ mode: 'album' | 'local', fileName: string }>}
 */
export function saveAerialVideoToDevice(playUrl, row) {
  const url = String(playUrl || '').trim()
  if (!url) return Promise.reject(new Error('empty_url'))
  if (aerialVideoExceedsMpDownloadLimit(row)) {
    return Promise.reject(new Error('exceed_mp_limit'))
  }
  const fileName = aerialVideoDownloadFileName(row)
  const targetPath = userDataVideoPath(fileName)
  const timeout = mpDownloadTimeoutMs(row?.sizeBytes)
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      filePath: targetPath || undefined,
      timeout,
      success: (res) => {
        if (res.statusCode !== 200) {
          reject(new Error('download_failed'))
          return
        }
        const done = (localPath) => {
          const path = localPath || res.filePath || res.tempFilePath
          if (!path) {
            reject(new Error('download_failed'))
            return
          }
          uni.saveVideoToPhotosAlbum({
            filePath: path,
            success: () => resolve({ mode: 'album', fileName }),
            fail: () => resolve({ mode: 'local', fileName, path })
          })
        }
        const temp = res.filePath || res.tempFilePath
        if (targetPath && temp && temp !== targetPath) {
          uni.getFileSystemManager().saveFile({
            tempFilePath: temp,
            filePath: targetPath,
            success: (r) => done(r.savedFilePath || targetPath),
            fail: () => done(temp)
          })
          return
        }
        done(temp)
      },
      fail: () => reject(new Error('download_failed'))
    })
  })
}