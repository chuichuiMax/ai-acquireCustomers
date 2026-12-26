import { mpEstatePersonShareApi } from '../apis/mp'
import { errorMessage } from './request'

function shareTokenFromResult(data) {
  return String(data?.share_token || data?.shareToken || '').trim()
}

/** 为对外分享生成案例同源预约 token（需登录） */
export async function ensureEstatePersonShareToken(
  component,
  payload,
  { tokenField = '_estateShareToken', keyField = '_estateShareTokenKey' } = {}
) {
  const key = JSON.stringify(payload)
  if (component[keyField] === key && component[tokenField]) {
    return component[tokenField]
  }
  if (component._estateShareTokenLoading) {
    return component[tokenField] || ''
  }
  component._estateShareTokenLoading = true
  try {
    const data = await mpEstatePersonShareApi.create(payload)
    const token = shareTokenFromResult(data)
    if (!token) throw new Error('分享预约标识生成失败')
    component[tokenField] = token
    component[keyField] = key
    return token
  } catch (error) {
    uni.showToast({ title: errorMessage(error) || '分享准备失败', icon: 'none' })
    return ''
  } finally {
    component._estateShareTokenLoading = false
  }
}

export async function ensureEncyclopediaMaterialBookingToken(
  component,
  { kind, title, encyclopediaShareId, sharer },
  cachePrefix
) {
  const contactName = String(sharer?.name || '').trim()
  const contactPhone = String(sharer?.phone || '').trim()
  return ensureEstatePersonShareToken(
    component,
    {
      kind,
      title: String(title || '').trim(),
      encyclopedia_share_id: String(encyclopediaShareId || '').trim(),
      contact_name: contactName,
      contact_phone: contactPhone
    },
    {
      tokenField: `_${cachePrefix}BookingToken`,
      keyField: `_${cachePrefix}BookingKey`
    }
  )
}