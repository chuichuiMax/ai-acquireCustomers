<template>
  <view class="redirect-page" />
</template>

<script>
/** 兼容旧路径 / 开发者工具缓存，实际页面在分包 subpages/generate/manage */
export default {
  onLoad() {
    uni.redirectTo({ url: '/subpages/generate/manage' })
  }
}
</script>

<style scoped>
.redirect-page {
  min-height: 100vh;
  background: #fff;
}
</style>