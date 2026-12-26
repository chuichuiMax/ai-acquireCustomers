<template>
  <view v-if="internalAccessGranted" class="page">
    <view class="building-head">
      <text class="building-name">{{ buildingName }}</text>
      <text v-if="building" class="building-households">{{ householdSummary }}</text>
    </view>

    <view class="phase-tabs">
      <text
        v-for="phase in phases"
        :key="phase"
        class="phase-tab"
        :class="{ active: activePhase === phase }"
        @click="switchPhase(phase)"
      >{{ phase }}({{ phaseCounts[phase] || 0 }})</text>
    </view>

    <view class="list-meta">
      <text>共 {{ projects.length }} 个项目 · 点击电话可拨号</text>
      <text class="meta-phase">{{ activePhase }}({{ phaseCounts[activePhase] || 0 }})</text>
    </view>

    <scroll-view scroll-y class="list-scroll" :show-scrollbar="false">
      <view v-if="loading" class="state">正在加载项目…</view>
      <view v-else-if="loadError" class="state error">
        <text>{{ loadError }}</text>
        <text class="retry" @click="loadProjects">重试</text>
      </view>
      <view v-else-if="!projects.length" class="state">暂无{{ activePhase }}项目</view>
      <view v-else>
        <view
          v-for="card in projects"
          :key="card.id"
          class="project-card"
        >
          <view class="card-title-row">
            <text class="card-dot" />
            <text class="card-title">{{ projectTitleDisplay(card) }}</text>
            <text v-if="card.cityShowroom" class="city-showroom-tag">城市实景样板间</text>
            <text v-if="card.viewable" class="viewable-tag">可带看</text>
          </view>
          <view class="divider" />

          <view class="staff-row" @click="openDesigner(card.designer)">
            <view class="staff-main">
              <text class="staff-role">设计师</text>
              <text class="staff-line">{{ staffSubtitle(card.designer) }}</text>
            </view>
            <view v-if="dialPhone(card.designer)" class="phone-pill" @click.stop="callPerson(card.designer)">
              <text class="phone-icon">📞</text>
              <text class="phone-num">{{ maskPhone(card.designer.phone) }}</text>
            </view>
          </view>

          <view v-if="card.showManager" class="staff-row" @click="callPerson(card.manager)">
            <view class="staff-main">
              <text class="staff-role">项目经理</text>
              <text class="staff-line">{{ staffSubtitle(card.manager) }}</text>
            </view>
            <view v-if="dialPhone(card.manager)" class="phone-pill" @click.stop="callPerson(card.manager)">
              <text class="phone-icon">📞</text>
              <text class="phone-num">{{ maskPhone(card.manager.phone) }}</text>
            </view>
          </view>

          <view class="card-actions">
            <button class="btn primary" @click="openDesignerWorks(card)">设计师作品</button>
            <button
              v-if="card.showManager"
              class="btn outline"
              @click="openManagerQual(card)"
            >项目经理资质</button>
          </view>
        </view>
      </view>
    </scroll-view>
  </view>
</template>

<script>
import { mpAdminPlatformApi, mpEstateBuildingApi, mpMeApi } from '../../apis/mp'
import { internalPageMixin } from '../../utils/internal-access'
import { errorMessage } from '../../utils/request'
import {
  ESTATE_PROJECT_PHASES,
  estateHouseholdSummaryText,
  estatePhaseCounts,
  formatEstateStaffSubtitle,
  maskEstatePhone
} from '../../utils/estate-construction.mjs'
import { findEstateBuilding, normalizeEstateBuildingRow } from '../../utils/estate-buildings.mjs'
import { loadBuildingsCached, loadPlatformSettings } from '../../utils/admin-platform-store.mjs'
import { formatProjectTitle } from '../../utils/door-no-mask.js'
import {
  canPlatformPermission,
  DOOR_MASK_CONFIG_PERMISSION
} from '../../utils/platform-permissions.js'
import { syncAdminPlatformBundle } from '../../utils/admin-platform-pc-bundle.mjs'

const BUILDING_ROW_CACHE_KEY = 'estate_mp_row_cache'

export default {
  mixins: [internalPageMixin],
  data() {
    return {
      buildingId: '',
      building: null,
      phases: ESTATE_PROJECT_PHASES,
      activePhase: '在建',
      projects: [],
      loading: false,
      loadError: '',
      doorMaskEnabled: true
    }
  },
  computed: {
    buildingName() {
      return (this.building && this.building.name) || '施工信息'
    },
    householdSummary() {
      return estateHouseholdSummaryText(this.building || {})
    },
    phaseCounts() {
      return estatePhaseCounts(this.building || {})
    },
    canDoorMaskConfig() {
      return canPlatformPermission(DOOR_MASK_CONFIG_PERMISSION)
    }
  },
  async onLoad(options) {
    this.buildingId = options && options.id ? String(options.id) : ''
    const phase = options && options.phase
    if (phase && ESTATE_PROJECT_PHASES.includes(phase)) {
      this.activePhase = phase
    }
    this.hydrateBuilding()
    if (!(await this.ensureInternalAccess())) return
    this.loadDoorMaskSettings()
    await this.loadProjects()
  },
  async onShow() {
    if (!this.internalAccessGranted) return
    this.loadDoorMaskSettings()
    try {
      await syncAdminPlatformBundle(
        () => mpAdminPlatformApi.getBundle(),
        (bundle) => mpAdminPlatformApi.putBundle(bundle)
      )
      await mpMeApi.get({ silentAuth: true })
    } catch {
      /* ignore */
    }
  },
  methods: {
    loadDoorMaskSettings() {
      const settings = loadPlatformSettings()
      this.doorMaskEnabled = settings.doorMaskEnabled !== false
    },
    projectTitleDisplay(card) {
      const raw = String((card && (card.title || card.address)) || '').trim()
      return formatProjectTitle(raw, {
        maskEnabled: this.doorMaskEnabled,
        canViewPlain: this.canDoorMaskConfig
      })
    },
    hydrateBuilding() {
      try {
        const raw = uni.getStorageSync(BUILDING_ROW_CACHE_KEY)
        const cached = typeof raw === 'string' ? JSON.parse(raw) : raw
        if (cached && String(cached.id) === this.buildingId) {
          this.building = normalizeEstateBuildingRow(cached)
        }
      } catch {
        /* ignore */
      }
      if (!this.building) {
        const fromStore = findEstateBuilding(loadBuildingsCached(), this.buildingId)
        if (fromStore) this.building = normalizeEstateBuildingRow(fromStore)
      }
      if (this.building) {
        uni.setNavigationBarTitle({ title: '施工信息' })
      }
    },
    async ensureBuildingRow() {
      if (this.building) return this.building
      try {
        const data = await mpEstateBuildingApi.get(this.buildingId)
        this.building = normalizeEstateBuildingRow(data?.building || data)
        return this.building
      } catch {
        return null
      }
    },
    switchPhase(phase) {
      if (this.activePhase === phase) return
      this.activePhase = phase
      this.loadProjects()
    },
    staffSubtitle(person) {
      return formatEstateStaffSubtitle(person || {})
    },
    maskPhone(phone) {
      return maskEstatePhone(phone)
    },
    dialPhone(person) {
      return String((person && person.phone) || '').replace(/\D/g, '').length >= 7
    },
    callPerson(person) {
      const phone = String((person && person.phone) || '').replace(/\s/g, '')
      if (!phone) return
      uni.makePhoneCall({ phoneNumber: phone })
    },
    openDesigner(person) {
      if (!person || !person.designerApiName) return
      this.openDesignerWorks({ designer: person })
    },
    openDesignerWorks(card) {
      const person = card && card.designer
      if (!person || !person.designerApiName) {
        uni.showToast({ title: '未找到设计师姓名', icon: 'none' })
        return
      }
      const name = encodeURIComponent(person.designerApiName)
      const store = encodeURIComponent(person.designerApiStore || person.store || '')
      uni.navigateTo({
        url: `/subpages/buildings/designer-profile?name=${name}&store=${store}`
      })
    },
    openManagerQual(card) {
      const manager = card && card.manager
      const employeeId = manager && manager.employeeId
      if (!employeeId) {
        uni.showToast({ title: '暂无项目经理资质', icon: 'none' })
        return
      }
      const title = encodeURIComponent(manager.name || '项目经理')
      uni.navigateTo({
        url: `/subpages/buildings/pm-qualification?employeeId=${encodeURIComponent(employeeId)}&title=${title}`
      })
    },
    async loadProjects() {
      if (!this.buildingId) {
        this.loadError = '楼盘不存在'
        return
      }
      this.loading = true
      this.loadError = ''
      await this.ensureBuildingRow()
      try {
        const data = await mpEstateBuildingApi.listProjects(this.buildingId, { phase: this.activePhase })
        this.projects = Array.isArray(data?.projects) ? data.projects : []
      } catch (err) {
        this.projects = []
        const status = err && (err.statusCode || err.status)
        if (status === 404) {
          this.loadError = '生产环境尚未发布施工信息接口，请联系运维更新 api 服务'
        } else {
          this.loadError = (err && err.message) || errorMessage(err) || '加载失败'
        }
      } finally {
        this.loading = false
      }
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 12px 12px calc(12px + env(safe-area-inset-bottom));
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
}
.building-head {
  margin-bottom: 10px;
}
.building-name {
  display: block;
  font-size: 16px;
  font-weight: 600;
  color: #222;
}
.building-households {
  display: block;
  margin-top: 6px;
  font-size: 13px;
  color: #888;
  line-height: 1.4;
}
.phase-tabs {
  display: flex;
  gap: 18px;
  margin-bottom: 10px;
  padding: 0 4px;
}
.phase-tab {
  font-size: 15px;
  color: #888;
  padding-bottom: 6px;
  border-bottom: 2px solid transparent;
}
.phase-tab.active {
  color: #be2d22;
  font-weight: 600;
  border-bottom-color: #be2d22;
}
.list-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: #999;
  margin-bottom: 10px;
  padding: 0 2px;
}
.meta-phase {
  color: #bbb;
}
.list-scroll {
  flex: 1;
  max-height: calc(100vh - 130px);
}
.state {
  padding: 40px 0;
  text-align: center;
  color: #888;
  font-size: 14px;
}
.state.error {
  color: #be2d22;
}
.retry {
  display: block;
  margin-top: 10px;
  font-size: 13px;
}
.project-card {
  background: #fff;
  border-radius: 12px;
  padding: 14px 14px 12px;
  margin-bottom: 12px;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.05);
}
.card-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.card-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #be2d22;
  flex-shrink: 0;
}
.card-title {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  font-weight: 600;
  color: #222;
  line-height: 1.45;
}
.city-showroom-tag {
  flex-shrink: 0;
  height: 28px;
  padding: 0 10px;
  line-height: 28px;
  font-size: 12px;
  font-weight: 500;
  color: #1677ff;
  background: #fff;
  border: 1px solid #91caff;
  border-radius: 4px;
  box-sizing: border-box;
}
.viewable-tag {
  flex-shrink: 0;
  height: 28px;
  padding: 0 10px;
  line-height: 28px;
  font-size: 12px;
  font-weight: 500;
  color: #be2d22;
  background: #fff;
  border: 1px solid #e8c4c0;
  border-radius: 4px;
  box-sizing: border-box;
}
.divider {
  margin: 10px 0 12px;
  border-top: 1px solid #f0ebe6;
}
.staff-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
}
.staff-main {
  flex: 1;
  min-width: 0;
}
.staff-role {
  display: block;
  font-size: 12px;
  color: #999;
  margin-bottom: 4px;
}
.staff-line {
  font-size: 14px;
  color: #333;
}
.phone-pill {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  color: #be2d22;
  font-size: 13px;
}
.phone-icon {
  font-size: 14px;
}
.card-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 10px;
}
.btn {
  margin: 0;
  padding: 0 14px;
  height: 32px;
  line-height: 32px;
  font-size: 13px;
  border-radius: 4px;
}
.btn::after {
  border: none;
}
.btn.primary {
  color: #fff;
  background: linear-gradient(135deg, #d04a3f, #be2d22);
}
.btn.outline {
  background: #fff;
  color: #be2d22;
  border: 1px solid #e8c4c0;
}
</style>
