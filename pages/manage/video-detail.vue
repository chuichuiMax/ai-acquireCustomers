<template>
  <view class="redirect-page" />
</template>

<script>
/** 兼容旧路径，转发至分包并保留 job_id */
export default {
  onLoad(options) {
    const jobId = options && options.job_id != null ? String(options.job_id) : ''
    const suffix = jobId ? `?job_id=${encodeURIComponent(jobId)}` : ''
    uni.redirectTo({ url: `/subpages/generate/video-detail${suffix}` })
  }
}
</script>

<style scoped>
.redirect-page {
  min-height: 100vh;
  background: #fff;
}
</style>