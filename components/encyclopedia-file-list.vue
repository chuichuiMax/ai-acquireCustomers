<template>
  <view class="file-list">
    <view
      v-for="item in files"
      :key="item.id || item.name"
      class="file-row"
      @click="$emit('select', item)"
    >
      <image v-if="iconOf(item)" class="file-icon" :src="iconOf(item)" mode="aspectFit" />
      <view class="file-body">
        <text class="file-name">{{ item.name || '未命名' }}</text>
        <text class="file-meta">{{ metaOf(item) }}</text>
      </view>
      <text class="file-chevron">›</text>
    </view>
  </view>
</template>

<script>
import {
  ENCYCLOPEDIA_DOC_ICON_SRC,
  encyclopediaDocumentLabel,
  wikiFileCoverUrl
} from '../utils/encyclopedia-files.mjs'

export default {
  name: 'EncyclopediaFileList',
  props: {
    files: {
      type: Array,
      default: () => []
    }
  },
  emits: ['select'],
  methods: {
    iconOf(item) {
      const type = String((item && item.type) || '').toLowerCase()
      if (type === 'gallery') return wikiFileCoverUrl(item) || ''
      return ENCYCLOPEDIA_DOC_ICON_SRC[type] || ''
    },
    metaOf(item) {
      const type = String((item && item.type) || '').toLowerCase()
      if (type === 'gallery') return '图库'
      return encyclopediaDocumentLabel(type) || '文档'
    }
  }
}
</script>

<style scoped>
.file-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: #fff;
  border-radius: 10px;
}
.file-icon {
  width: 36px;
  height: 36px;
  flex-shrink: 0;
}
.file-body {
  flex: 1;
  min-width: 0;
  padding-right: 8px;
}
.file-name {
  display: block;
  overflow: hidden;
  color: #2b2422;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.file-meta {
  display: block;
  margin-top: 2px;
  color: #8a817c;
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
