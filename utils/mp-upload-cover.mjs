/**
 * 解析 `POST /api/mp/content/uploads/cover` 响应（与 generate / 我的素材页一致）
 */
export function coverFilePathFromUpload(upload) {
  const body = upload && upload.data != null && upload.asset == null ? upload.data : upload
  const asset = body && body.asset
  if (asset) {
    return (
      asset.file_url ||
      asset.image_url ||
      asset.url ||
      asset.path ||
      (asset.id ? `/api/mp/content/covers/${asset.id}/file` : '')
    )
  }
  return (body && (body.file_url || body.image_url || body.url || body.path)) || ''
}

export async function uploadCoverFilePath(uploadCoverApi, filePath, category = 'uncategorized', folder = 'uploads', scope = 'private') {
  const data = await uploadCoverApi(filePath, category, folder, scope)
  const path = coverFilePathFromUpload(data)
  if (!path) {
    throw new Error('上传失败')
  }
  return path
}