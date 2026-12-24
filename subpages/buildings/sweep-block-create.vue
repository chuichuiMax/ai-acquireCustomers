<template>
  <view v-if="building" class="page">
    <view class="sheet">
      <view class="sheet-head">
        <text class="sheet-title">新增楼栋</text>
        <text class="sheet-close" @click="onCancel">×</text>
      </view>
      <scroll-view scroll-y class="form-scroll" :show-scrollbar="false" :enable-flex="true">
        <view class="form-body">
          <view class="field">
            <text class="label">楼盘名称</text>
            <text class="static-value">{{ building.name }}</text>
          </view>
          <view class="field">
            <text class="label required">楼栋</text>
            <input
              class="input"
              v-model="form.buildingNo"
              placeholder="请输入楼栋号，如：1栋"
              maxlength="20"
              :adjust-position="true"
              :cursor-spacing="100"
            />
          </view>
          <view class="field">
            <text class="label">单元</text>
            <input
              class="input"
              v-model="form.unitNo"
              placeholder="请输入单元号，如 1单元"
              maxlength="20"
              :adjust-position="true"
              :cursor-spacing="100"
            />
          </view>
          <view class="field">
            <text class="label required">楼层</text>
            <input
              class="input"
              v-model="form.floorCount"
              placeholder="请输入楼层，如 31层"
              maxlength="12"
              :adjust-position="true"
              :cursor-spacing="100"
            />
          </view>
          <view class="field">
            <text class="label required">单层户数</text>
            <input
              class="input"
              v-model="form.unitsPerFloor"
              placeholder="请输入户数，如 4户"
              maxlength="12"
              :adjust-position="true"
              :cursor-spacing="100"
            />
          </view>
          <view class="field field--last">
            <text class="label">备注</text>
            <textarea
              class="textarea"
              v-model="form.remark"
              placeholder="特殊说明"
              maxlength="200"
              :adjust-position="true"
              :cursor-spacing="100"
            />
          </view>
        </view>
      </scroll-view>
      <view class="sheet-footer">
        <view class="btn ghost" @click="onCancel">取消</view>
        <view class="btn primary" :class="{ disabled: submitting }" @click="onSubmit">确定</view>
      </view>
    </view>
  </view>
  <view v-else class="empty">未找到该楼盘</view>
</template>

<script>
import { mpAdminPlatformApi, mpEstateBuildingApi, mpMeApi } from '../../apis/mp'
import { appendBuildingSweepBlock } from '../../utils/building-sweep-blocks.mjs'
import { syncAdminPlatformBundle, exportAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'
import { fetchEstateBuildingById, findEstateBuilding, normalizeEstateBuildingRow } from '../../utils/estate-buildings.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'

export default {
  data() {
    return {
      building: null,
      employee: {},
      submitting: false,
      form: {
        buildingNo: '',
        unitNo: '',
        floorCount: '',
        unitsPerFloor: '',
        remark: ''
      }
    }
  },
  async onLoad(options) {
    const id = options && options.id != null ? String(options.id) : ''
    try {
      const raw = uni.getStorageSync(BUILDING_ROW_CACHE_KEY)
      const cached = typeof raw === 'string' ? JSON.parse(raw) : raw
      if (cached && String(cached.id) === String(id)) this.building = normalizeEstateBuildingRow(cached)
    } catch {
      /* ignore */
    }
    if (!this.building) {
      this.building = findEstateBuilding(loadBuildingsCached().map(normalizeEstateBuildingRow), id)
    }
    if (!this.building && id) {
      try {
        this.building = await fetchEstateBuildingById((buildingId) => mpEstateBuildingApi.get(buildingId), id)
      } catch {
        this.building = null
      }
    }
    try {
      const me = await mpMeApi.get()
      this.employee = (me && me.employee) || {}
    } catch {
      this.employee = {}
    }
  },
  methods: {
    onCancel() {
      uni.navigateBack()
    },
    async onSubmit() {
      if (!this.building || this.submitting) return
      this.submitting = true
      const filler = String(this.employee.name || this.employee.login_account || '').trim() || '张三'
      const { error, saved } = appendBuildingSweepBlock(this.building, this.form, filler)
      if (error) {
        this.submitting = false
        uni.showToast({ title: error, icon: 'none' })
        return
      }
      if (!saved) {
        this.submitting = false
        uni.showToast({ title: '保存失败', icon: 'none' })
        return
      }
      try {
        await syncAdminPlatformBundle(
          () => mpAdminPlatformApi.getBundle(),
          (bundle) => mpAdminPlatformApi.putBundle(bundle)
        )
        await mpAdminPlatformApi.putBundle(exportAdminPlatformBundle())
      } catch {
        /* 下次同步 */
      }
      uni.showToast({ title: '楼栋已添加', icon: 'success' })
      this.submitting = false
      setTimeout(() => uni.navigateBack(), 400)
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: rgba(0, 0, 0, 0.35);
  display: flex;
  align-items: flex-end;
  box-sizing: border-box;
}
.sheet {
  width: 100%;
  max-height: 92vh;
  background: #fff;
  border-radius: 16px 16px 0 0;
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
}
.form-scroll {
  flex: 1;
  max-height: 72vh;
  width: 100%;
}
.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 18px 8px;
}
.sheet-title {
  font-size: 17px;
  font-weight: 600;
  color: #222;
}
.sheet-close {
  font-size: 24px;
  line-height: 1;
  color: #999;
  padding: 0 4px;
}
.form-body {
  padding: 10px 18px 16px;
  box-sizing: border-box;
}
.field {
  margin-bottom: 18px;
}
.field--last {
  margin-bottom: 8px;
}
.label {
  display: block;
  font-size: 14px;
  color: #444;
  margin-bottom: 8px;
}
.label.required::before {
  content: '*';
  color: #e85c4a;
  margin-right: 2px;
}
.static-value {
  display: block;
  font-size: 16px;
  color: #222;
  line-height: 1.5;
  padding: 12px 14px;
  background: #f5f5f5;
  border-radius: 10px;
}
.input,
.textarea {
  width: 100%;
  box-sizing: border-box;
  font-size: 16px;
  color: #222;
  border: 1px solid #e0e0e0;
  border-radius: 10px;
  background: #fafafa;
}
.input {
  height: 48px;
  min-height: 48px;
  line-height: 48px;
  padding: 0 14px;
}
.textarea {
  min-height: 96px;
  padding: 12px 14px;
  line-height: 1.5;
}
.sheet-footer {
  display: flex;
  gap: 12px;
  padding: 12px 18px 4px;
  flex-shrink: 0;
  border-top: 1px solid #f0ebe6;
  background: #fff;
}
.btn {
  flex: 1;
  text-align: center;
  line-height: 44px;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 500;
}
.btn.ghost {
  border: 1px solid #c44;
  color: #c44;
  background: #fff;
}
.btn.primary {
  background: #b33a2e;
  color: #fff;
}
.btn.disabled {
  opacity: 0.6;
}
.empty {
  padding: 48px 16px;
  text-align: center;
  color: #aaa;
}
</style>