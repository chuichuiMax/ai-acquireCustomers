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

/** 下载 / 存相册时使用的默认文件名（优先视频名称） */
export function aerialVideoDownloadFileName(row) {
  const fromTitle = String(row?.title || '').trim()
  const fromFile = String(row?.fileName || '').trim()
  let base = fromTitle || fromFile.replace(/\.[^.]+$/i, '') || '航拍视频'
  base = base
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
  if (!base) base = '航拍视频'
  base = base.slice(0, 60)
  let ext = '.mp4'
  const label = aerialVideoFormatLabel(row).toLowerCase()
  if (_VIDEO_EXT.has(label)) ext = `.${label}`
  else if (fromFile.includes('.')) {
    const e = fromFile.split('.').pop().toLowerCase()
    if (_VIDEO_EXT.has(e)) ext = `.${e}`
  }
  return `${base}${ext}`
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
  const fileName = aerialVideoDownloadFileName(row)
  const targetPath = userDataVideoPath(fileName)
  return new Promise((resolve, reject) => {
    uni.downloadFile({
      url,
      filePath: targetPath || undefined,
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