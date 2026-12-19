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
        <input class="input" v-model="form.doorNo" placeholder="请输入门牌号" maxlength="20" />
      </view>

      <view class="field">
        <text class="label required">面积(m²)</text>
        <input class="input" type="digit" v-model="form.area" placeholder="请输入面积" maxlength="12" />
      </view>

      <view class="field">
        <text class="label required">装修方式</text>
        <picker mode="selector" :range="decorOptions" :value="decorIndex" @change="onDecorChange">
          <view class="picker" :class="{ placeholder: !form.decorStatus }">
            {{ form.decorStatus || '请选择装修状态' }}
            <text class="picker-arrow">▾</text>
          </view>
        </picker>
      </view>

      <view class="field">
        <text class="label required">现状</text>
        <input
          class="input input-muted"
          v-model="form.situation"
          placeholder="根据装修方式默认带出"
          maxlength="40"
        />
      </view>

      <view v-if="showCompetitorField" class="field">
        <text class="label required">竞品公司</text>
        <picker mode="selector" :range="competitorOptions" :value="competitorIndex" @change="onCompetitorChange">
          <view class="picker" :class="{ placeholder: !form.competitor }">
            {{ form.competitor || '请选择竞品公司' }}
            <text class="picker-arrow">▾</text>
          </view>
        </picker>
      </view>
    </view>

    <button class="submit-btn" :loading="submitting" :disabled="submitting" @click="onSubmit">确定</button>
  </view>
  <view v-else class="empty">未找到该楼盘</view>
</template>

<script>
import { mpAdminPlatformApi, mpEstateBuildingApi, mpMeApi } from '../../apis/mp'
import {
  SWEEP_COMPETITOR_OPTIONS,
  SWEEP_DECOR_OPTIONS,
  SWEEP_LAYOUT_OPTIONS
} from '../../utils/admin-platform-seed.mjs'
import {
  appendBuildingSweep,
  formatSweepFilledAt,
  situationForDecor,
  sweepsForBuilding,
  updateBuildingSweep
} from '../../utils/admin-platform-sweeps.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'
import { syncAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'
import {
  fetchEstateBuildingById,
  findEstateBuilding,
  normalizeEstateBuildingRow
} from '../../utils/estate-buildings.mjs'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'
const SWEEP_DECOR_DECORATED = 'X (已装修)'

export default {
  data() {
    return {
      building: null,
      employee: {},
      layoutOptions: SWEEP_LAYOUT_OPTIONS,
      decorOptions: SWEEP_DECOR_OPTIONS,
      competitorOptions: SWEEP_COMPETITOR_OPTIONS,
      layoutIndex: -1,
      decorIndex: -1,
      competitorIndex: -1,
      editSweepId: '',
      submitting: false,
      form: {
        customerName: '',
        layout: '',
        doorNo: '',
        area: '',
        decorStatus: '',
        situation: '',
        competitor: ''
      }
    }
  },
  computed: {
    showCompetitorField() {
      return this.form.decorStatus === SWEEP_DECOR_DECORATED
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
    if (this.editSweepId) {
      uni.setNavigationBarTitle({ title: '编辑扫楼' })
      this.prefillFromEdit()
    }
  },
  methods: {
    prefillFromEdit() {
      if (!this.building || !this.editSweepId) return
      const row = sweepsForBuilding(this.building).find((item) => String(item.id) === this.editSweepId)
      if (!row) {
        uni.showToast({ title: '扫楼记录不存在', icon: 'none' })
        return
      }
      this.form = {
        customerName: row.customerName || '',
        layout: row.layout || '',
        doorNo: row.doorNo || '',
        area: row.area || '',
        decorStatus: row.decorStatus || '',
        situation: row.situation || situationForDecor(row.decorStatus) || '',
        competitor: row.competitor || ''
      }
      this.layoutIndex = this.layoutOptions.indexOf(this.form.layout)
      this.decorIndex = this.decorOptions.indexOf(this.form.decorStatus)
      this.competitorIndex = this.competitorOptions.indexOf(this.form.competitor)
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
      this.form.situation = situationForDecor(value)
      if (value !== SWEEP_DECOR_DECORATED) {
        this.form.competitor = ''
        this.competitorIndex = -1
      }
    },
    onCompetitorChange(e) {
      const index = Number(e.detail.value)
      this.competitorIndex = index
      this.form.competitor = this.competitorOptions[index] || ''
    },
    async onSubmit() {
      const customerName = String(this.form.customerName || '').trim()
      if (!customerName) {
        uni.showToast({ title: '请输入客户姓名', icon: 'none' })
        return
      }
      if (!this.form.layout || !String(this.form.doorNo).trim() || !String(this.form.area).trim()) {
        uni.showToast({ title: '请完整填写户型、门牌号、面积', icon: 'none' })
        return
      }
      if (!this.form.decorStatus) {
        uni.showToast({ title: '请选择装修方式', icon: 'none' })
        return
      }
      if (this.form.decorStatus === SWEEP_DECOR_DECORATED && !this.form.competitor) {
        uni.showToast({ title: '请选择竞品公司', icon: 'none' })
        return
      }
      if (this.submitting) return
      this.submitting = true
      const payload = {
        customerName,
        layout: this.form.layout,
        doorNo: String(this.form.doorNo).trim(),
        area: String(this.form.area).trim(),
        decorStatus: this.form.decorStatus,
        situation: String(this.form.situation || situationForDecor(this.form.decorStatus)).trim(),
        competitor: this.form.decorStatus === SWEEP_DECOR_DECORATED ? this.form.competitor : '',
        filledAt: formatSweepFilledAt()
      }
      let saved = false
      if (this.editSweepId) {
        ;({ saved } = updateBuildingSweep(this.building, this.editSweepId, payload))
      } else {
        const filler =
          String(this.employee.name || this.employee.login_account || '').trim() || '张三'
        ;({ saved } = appendBuildingSweep(this.building, { ...payload, filler }))
      }
      this.submitting = false
      if (!saved) {
        uni.showToast({ title: '保存失败', icon: 'none' })
        return
      }
      await syncAdminPlatformBundle(
        () => mpAdminPlatformApi.getBundle(),
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      uni.showToast({
        title: this.editSweepId ? '扫楼记录已更新' : '扫楼记录已添加',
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
.static-value {
  font-size: 16px;
  font-weight: 600;
  color: #222;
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
  border: 1px solid #ebe6e1;
  box-sizing: border-box;
}
.input-muted {
  color: #666;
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