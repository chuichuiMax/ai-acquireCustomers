<template>
  <view v-if="visible" class="advisor-card" :class="{ dock }">
    <text class="advisor-role">{{ displayRole }}</text>
    <view class="advisor-divider" />
    <view class="advisor-name-row">
      <text class="advisor-name">{{ advisorInfo.name || '—' }}</text>
      <text v-if="advisorInfo.branch" class="advisor-branch">{{ advisorInfo.branch }}</text>
    </view>
    <view v-if="advisorInfo.phone" class="advisor-contact-row">
      <text class="contact-label">联系方式</text>
      <view class="contact-card">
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
    advisor: { type: Object, default: () => ({}) },
    /** 底部固定区：去掉外侧 margin */
    dock: { type: Boolean, default: false }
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
.advisor-card.dock {
  margin: 0 0 10px;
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
.contact-card {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 6px 6px 12px;
  background: #f7f8fc;
  border: 1px solid #e3e8f6;
  border-radius: 10px;
}
.contact-phone {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  color: #5b7cff;
  font-weight: 500;
}
.call-btn {
  flex-shrink: 0;
  margin: 0;
  padding: 0 14px;
  height: 34px;
  line-height: 34px;
  font-size: 13px;
  color: #5b7cff;
  background: #fff;
  border: 1px solid #5b7cff;
  border-radius: 8px;
}
.call-btn::after {
  border: none;
}
</style>