/** 楼盘经理姓名点击展示/拨打手机号（列表与详情共用） */

export function showEstateManagerPhone(item) {
  const name = String((item && item.estateManagerName) || '').trim()
  if (!name) return
  const phone = String((item && item.estateManagerPhone) || '').trim()
  if (!/^1[3-9]\d{9}$/.test(phone)) {
    uni.showToast({ title: name + '：未匹配到手机号', icon: 'none' })
    return
  }
  uni.showModal({
    title: '楼盘经理',
    content: `${name}\n${phone}`,
    confirmText: '拨打',
    cancelText: '关闭',
    success(res) {
      if (res.confirm) {
        uni.makePhoneCall({ phoneNumber: phone })
      }
    }
  })
}