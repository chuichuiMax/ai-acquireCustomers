<template>
  <view v-if="visible" class="advisor-card">
    <text class="advisor-role">{{ displayRole }}</text>
    <view class="advisor-divider" />
    <view class="advisor-name-row">
      <text class="advisor-name">{{ advisorInfo.name || '—' }}</text>
      <text v-if="advisorInfo.branch" class="advisor-branch">{{ advisorInfo.branch }}</text>
    </view>
    <view v-if="advisorInfo.phone" class="advisor-contact-row">
      <text class="contact-label">联系方式</text>
      <view class="contact-actions">
        <text class="contact-phone" @click="callPhone">{{ advisorInfo.phone }}</text>
        <button class="call-btn" @click="callPhone">拨打</button>
      </view>
    </view>
  </view>
</template>

<script>
import { hasAdvisorIdentity, normalizeAdvisor } from '../utils/estate-share-advisor.mjs'

export default {
  props: {
    advisor: { type: Object, default: () => ({}) }
  },
  emits: ['call'],
  computed: {
    advisorInfo() {
      return normalizeAdvisor(this.advisor)
    },
    visible() {
      return hasAdvisorIdentity(this.advisorInfo)
    },
    displayRole() {
      return this.advisorInfo.role || '家装顾问'
    }
  },
  methods: {
    callPhone() {
      if (!this.advisorInfo.phone) return
      this.$emit('call', this.advisorInfo.phone)
    }
  }
}
</script>

<style scoped>
.advisor-card {
  margin: 0 12px 12px;
  padding: 14px 16px 16px;
  border-radius: 12px;
  background: #fff;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06);
}
.advisor-role {
  display: block;
  font-size: 16px;
  font-weight: 700;
  color: #222;
}
.advisor-divider {
  height: 1px;
  margin: 10px 0 12px;
  background: #ece8e4;
}
.advisor-name-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.advisor-name {
  font-size: 15px;
  color: #333;
}
.advisor-branch {
  flex-shrink: 0;
  font-size: 14px;
  color: #666;
  text-align: right;
}
.advisor-contact-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 14px;
  gap: 10px;
}
.contact-label {
  font-size: 14px;
  color: #888;
  flex-shrink: 0;
}
.contact-actions {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  min-width: 0;
}
.contact-phone {
  font-size: 15px;
  color: #5b7cff;
  font-weight: 500;
}
.call-btn {
  flex-shrink: 0;
  margin: 0;
  padding: 0 14px;
  height: 32px;
  line-height: 32px;
  font-size: 13px;
  color: #5b7cff;
  background: #fff;
  border: 1px solid #5b7cff;
  border-radius: 16px;
}
.call-btn::after {
  border: none;
}
</style>