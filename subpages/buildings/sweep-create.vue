<template>
  <view v-if="building" class="page">
    <view class="form-card">
      <view class="field">
        <text class="label">楼盘名称</text>
        <text class="static-value">{{ building.name }}</text>
      </view>

      <view class="field">
        <text class="label required">客户姓名</text>
        <input class="input" v-model="form.customerName" placeholder="请输入客户姓名" maxlength="40" />
      </view>

      <view class="field">
        <text class="label required">户型</text>
        <picker mode="selector" :range="layoutOptions" :value="layoutIndex" @change="onLayoutChange">
          <view class="picker" :class="{ placeholder: !form.layout }">
            {{ form.layout || '请选择户型' }}
            <text class="picker-arrow">▾</text>
          </view>
        </picker>
      </view>

      <view class="field">
        <text class="label required">门牌号</text>
        <text v-if="doorNoLocked" class="static-door">{{ form.doorNo }}</text>
        <input
          v-else
          class="input"
          v-model="form.doorNo"
          placeholder="请输入门牌号"
          maxlength="20"
        />
      </view>

      <view class="field">
        <text class="label required">面积(m²)</text>
        <input class="input" type="digit" v-model="form.area" placeholder="请输入面积" maxlength="12" />
      </view>

      <view class="field">
        <text class="label required">装修方式</text>
        <picker mode="selector" :range="decorOptions" :value="decorIndex" @change="onDecorChange">
          <view class="picker" :class="{ placeholder: !form.decorStatus }">
            {{ form.decorStatus || '请选择装修方式' }}
            <text class="picker-arrow">▾</text>
          </view>
        </picker>
        <text class="field-hint">选择「已装修」后需继续选择现状；「未装修」无需下一级选择</text>
      </view>

      <view v-if="showSituationField" class="field">
        <text class="label required">现状</text>
        <picker
          mode="selector"
          :range="situationOptions"
          :value="situationIndex"
          @change="onSituationChange"
        >
          <view class="picker" :class="{ placeholder: !form.situation }">
            {{ form.situation || '请选择现状' }}
            <text class="picker-arrow">▾</text>
          </view>
        </picker>
        <text v-if="form.situation === '其他'" class="field-hint">选择「其他」后需填写名称</text>
      </view>

      <view v-if="showSituationOtherField" class="field">
        <text class="label required">现状名称</text>
        <input
          class="input"
          v-model="form.situationOther"
          placeholder="请输入名称"
          maxlength="40"
        />
      </view>
    </view>

    <button class="submit-btn" :loading="submitting" :disabled="submitting" @click="onSubmit">确定</button>
  </view>
  <view v-else class="empty">未找到该楼盘</view>
</template>

<script>
import { mpAdminPlatformApi, mpEstateBuildingApi, mpMeApi } from '../../apis/mp'
import { SWEEP_LAYOUT_OPTIONS } from '../../utils/admin-platform-seed.mjs'
import { defaultDoorNoForGridCell } from '../../utils/building-sweep-grid.mjs'
import {
  SWEEP_DECOR_SIMPLE_OPTIONS,
  SWEEP_DECOR_SIMPLE_UNDECORATED,
  SWEEP_SITUATION_OPTIONS,
  rowToSweepForm,
  sweepFormShowsSituation,
  sweepSituationForSave,
  validateSweepFormFields
} from '../../utils/building-sweep-form.mjs'
import {
  formatSweepFilledAt,
  sweepsForBuilding,
  upsertBuildingSweep
} from '../../utils/admin-platform-sweeps.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'
import { exportAdminPlatformBundle, syncAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'
import {
  fetchEstateBuildingById,
  findEstateBuilding,
  normalizeEstateBuildingRow
} from '../../utils/estate-buildings.mjs'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'
export default {
  data() {
    return {
      building: null,
      employee: {},
      layoutOptions: SWEEP_LAYOUT_OPTIONS,
      decorOptions: SWEEP_DECOR_SIMPLE_OPTIONS,
      situationOptions: SWEEP_SITUATION_OPTIONS,
      layoutIndex: -1,
      decorIndex: -1,
      situationIndex: -1,
      editSweepId: '',
      gridBlockId: '',
      gridFloor: '',
      gridSlot: '',
      submitting: false,
      form: {
        customerName: '',
        layout: '',
        doorNo: '',
        area: '',
        decorStatus: SWEEP_DECOR_SIMPLE_UNDECORATED,
        situation: '',
        situationOther: '',
        competitor: ''
      }
    }
  },
  computed: {
    doorNoLocked() {
      return this.gridBlockId !== ''
    },
    showSituationField() {
      return sweepFormShowsSituation(this.form.decorStatus)
    },
    showSituationOtherField() {
      return this.showSituationField && this.form.situation === '其他'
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
    this.editSweepId = options && options.sweepId != null ? String(options.sweepId) : ''
    this.gridBlockId = options && options.blockId != null ? String(options.blockId) : ''
    this.gridFloor = options && options.floor != null ? String(options.floor) : ''
    this.gridSlot = options && options.slot != null ? String(options.slot) : ''
    if (this.editSweepId) {
      uni.setNavigationBarTitle({ title: '编辑房源动态' })
      this.prefillFromEdit()
    } else if (this.gridBlockId !== '' && this.gridFloor !== '' && this.gridSlot !== '') {
      this.form.doorNo = defaultDoorNoForGridCell(Number(this.gridFloor), Number(this.gridSlot))
      this.syncPickerIndices()
    }
  },
  methods: {
    syncPickerIndices() {
      this.layoutIndex = this.layoutOptions.indexOf(this.form.layout)
      this.decorIndex = this.decorOptions.indexOf(this.form.decorStatus)
      this.situationIndex = this.situationOptions.indexOf(this.form.situation)
    },
    prefillFromEdit() {
      if (!this.building || !this.editSweepId) return
      const row = sweepsForBuilding(this.building).find((item) => String(item.id) === this.editSweepId)
      if (!row) {
        uni.showToast({ title: '房源动态记录不存在', icon: 'none' })
        return
      }
      this.form = { ...rowToSweepForm(row), competitor: '' }
      this.syncPickerIndices()
    },
    onLayoutChange(e) {
      const index = Number(e.detail.value)
      this.layoutIndex = index
      this.form.layout = this.layoutOptions[index] || ''
    },
    onDecorChange(e) {
      const index = Number(e.detail.value)
      this.decorIndex = index
      const value = this.decorOptions[index] || ''
      this.form.decorStatus = value
      if (!sweepFormShowsSituation(value)) {
        this.form.situation = ''
        this.form.situationOther = ''
        this.situationIndex = -1
      }
    },
    onSituationChange(e) {
      const index = Number(e.detail.value)
      this.situationIndex = index
      const value = this.situationOptions[index] || ''
      this.form.situation = value
      if (value !== '其他') {
        this.form.situationOther = ''
      }
    },
    async onSubmit() {
      const validationError = validateSweepFormFields(this.form)
      if (validationError) {
        uni.showToast({ title: validationError, icon: 'none' })
        return
      }
      if (this.submitting) return
      this.submitting = true
      const payload = {
        customerName: String(this.form.customerName || '').trim(),
        layout: this.form.layout,
        doorNo: String(this.form.doorNo).trim(),
        area: String(this.form.area).trim(),
        decorStatus: this.form.decorStatus,
        situation: sweepSituationForSave(this.form),
        competitor: '',
        filledAt: formatSweepFilledAt()
      }
      const filler = String(this.employee.name || this.employee.login_account || '').trim() || '张三'
      const grid =
        this.gridBlockId !== ''
          ? {
              sweepId: this.editSweepId || undefined,
              blockId: this.gridBlockId,
              floor: Number(this.gridFloor),
              slot: Number(this.gridSlot)
            }
          : { sweepId: this.editSweepId || undefined }
      const { saved } = upsertBuildingSweep(this.building, { ...payload, filler }, grid)
      this.submitting = false
      if (!saved) {
        uni.showToast({ title: '保存失败', icon: 'none' })
        return
      }
      await syncAdminPlatformBundle(
        () => mpAdminPlatformApi.getBundle(),
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      try {
        await mpAdminPlatformApi.putBundle(exportAdminPlatformBundle())
      } catch {
        /* 下次同步 */
      }
      uni.showToast({
        title: this.editSweepId ? '房源动态已更新' : '房源动态已添加',
        icon: 'success'
      })
      setTimeout(() => uni.navigateBack(), 400)
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 12px 12px 32px;
  box-sizing: border-box;
}
.form-card {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.field {
  margin-bottom: 16px;
}
.label {
  display: block;
  font-size: 13px;
  color: #666;
  margin-bottom: 8px;
}
.label.required::before {
  content: '* ';
  color: #be2d22;
}
.static-value,
.static-door {
  font-size: 16px;
  font-weight: 600;
  color: #222;
}
.static-door {
  display: block;
  padding: 10px 12px;
  background: #faf8f6;
  border-radius: 8px;
  font-weight: 500;
}
.input,
.picker {
  width: 100%;
  min-height: 44px;
  padding: 10px 12px;
  font-size: 14px;
  color: #333;
  background: #faf8f6;
  border-radius: 8px;
  box-sizing: border-box;
}
.picker {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.picker.placeholder {
  color: #bbb;
}
.picker-arrow {
  font-size: 12px;
  color: #ccc;
  margin-left: 8px;
}
.field-hint {
  display: block;
  margin-top: 6px;
  font-size: 12px;
  color: #999;
  line-height: 1.4;
}
.submit-btn {
  margin-top: 20px;
  background: #be2d22;
  color: #fff;
  border: none;
  border-radius: 10px;
  font-size: 16px;
  font-weight: 600;
  height: 48px;
  line-height: 48px;
}
.submit-btn::after {
  border: none;
}
.empty {
  padding: 48px 16px;
  text-align: center;
  color: #888;
}
</style>