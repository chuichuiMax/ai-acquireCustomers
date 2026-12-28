<template>
  <view class="file-list-card">
    <view
      v-for="(row, index) in files"
      :key="row.id"
      class="file-row"
      :class="{ last: index === files.length - 1 }"
      @click="$emit('select', row)"
    >
      <view class="file-main">
        <text class="file-title">{{ row.name || '未命名' }}</text>
        <text v-if="subtitle(row)" class="file-meta">{{ subtitle(row) }}</text>
      </view>
      <text class="file-chevron">›</text>
    </view>
  </view>
</template>

<script>
import { wikiGalleryImages } from '../utils/encyclopedia-files.mjs'

export default {
  props: {
    files: { type: Array, default: () => [] }
  },
  methods: {
    subtitle(row) {
      if (!row || typeof row !== 'object') return ''
      if (row.type === 'gallery') {
        const n = wikiGalleryImages(row).length
        const desc = String(row.outline?.description || '').trim()
        if (desc) {
          const short = desc.length > 28 ? `${desc.slice(0, 28)}…` : desc
          return n > 0 ? `${short} · 共 ${n} 项` : short
        }
        return n > 0 ? `共 ${n} 项素材` : ''
      }
      const typeLabel =
        row.type === 'word' ? 'Word' : row.type === 'pdf' ? 'PDF' : row.type === 'gallery' ? '图库' : ''
      const parts = row.outline?.parts?.length || row.outline?.sheets?.length || 0
      if (typeLabel && parts) return `${typeLabel} · ${parts} 页`
      return typeLabel || ''
    }
  }
}
</script>

<style scoped>
.file-list-card {
  margin-top: 8px;
  background: #fff;
  border-radius: 12px;
  padding: 4px 0;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

.file-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border-bottom: 1px solid #f0ebe6;
}

.file-row.last {
  border-bottom: none;
}

.file-main {
  flex: 1;
  min-width: 0;
  padding-right: 8px;
}

.file-title {
  display: block;
  font-size: 15px;
  font-weight: 600;
  color: #222;
  line-height: 1.4;
  word-break: break-all;
}

.file-meta {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  color: #888;
  line-height: 1.4;
}

.file-chevron {
  font-size: 18px;
  color: #c8c8c8;
  flex-shrink: 0;
}
</style>