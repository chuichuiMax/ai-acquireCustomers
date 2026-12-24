<template>
  <view class="redirect-page" />
</template>

<script>
/** 兼容旧入口与开发者工具缓存；立即进入生产页，不参与 tab */
export default {
  onLoad() {
    uni.reLaunch({ url: '/pages/generate/generate' })
  }
}
</script>

<style scoped>
.redirect-page {
  min-height: 100vh;
  background: #fff;
}
</style>