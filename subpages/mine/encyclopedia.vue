<template>
  <view v-if="internalAccessGranted" class="page">
    <view class="search-wrap">
      <text class="search-icon">⌕</text>
      <input
        v-model="keyword"
        class="search-input"
        placeholder="搜索文档名称"
        confirm-type="search"
      />
    </view>

    <view class="type-tabs">
      <text
        v-for="tab in typeFilters"
        :key="tab"
        class="type-tab"
        :class="{ active: activeType === tab }"
        @click="activeType = tab"
      >{{ tab }}</text>
    </view>

    <scroll-view scroll-y class="content" :show-scrollbar="false">
      <view class="panel">
        <view class="panel-head">
          <view class="panel-title"><view class="title-bar" /><text>企业知识库</text></view>
          <text class="panel-count">{{ displayFiles.length }} 份文档</text>
        </view>

        <view v-if="loading" class="state">正在加载…</view>
        <view v-else-if="loadError" class="state error">
          <text>{{ loadError }}</text>
          <text class="retry" @click="loadFiles">重试</text>
        </view>
        <view v-else-if="!displayFiles.length" class="state">暂无匹配文档</view>
        <view v-else class="file-grid">
          <view
            v-for="file in displayFiles"
            :key="String(file.id)"
            class="file-card"
            @click="openFile(file)"
          >
            <view class="file-icon" :class="'file-icon--' + fileIconKind(file)">
              <text class="file-icon-text">{{ fileIconLabel(file) }}</text>
            </view>
            <text class="file-name">{{ file.name }}</text>
            <text v-if="fileSubLabel(file)" class="file-sub">{{ fileSubLabel(file) }}</text>
          </view>
        </view>
      </view>

      <view class="hint">
        <text class="hint-dot">ⓘ</text>
        <text class="hint-text">列表与 PC「资料文件」同源；上传请在 PC 鸿扬百科操作。点击文档查看目录并分享给客户。</text>
      </view>
    </scroll-view>
  </view>
</template>

<script>
import { mpEncyclopediaApi } from '../../apis/mp'
import { internalPageMixin } from '../../utils/internal-access'
import {
  ENCYCLOPEDIA_TYPE_FILTERS,
  fetchEncyclopediaFiles,
  filterWikiFilesByKeyword,
  filterWikiFilesByTab,
  normalizeWikiFile,
  wikiGalleryImages
} from '../../utils/encyclopedia-files.mjs'

const FILE_CACHE_KEY = 'encyclopedia_mp_file_cache'

export default {
  mixins: [internalPageMixin],
  data() {
    return {
      typeFilters: ENCYCLOPEDIA_TYPE_FILTERS,
      activeType: '全部',
      keyword: '',
      files: [],
      loading: false,
      loadError: ''
    }
  },
  computed: {
    displayFiles() {
      let list = filterWikiFilesByTab(this.files, this.activeType)
      list = filterWikiFilesByKeyword(list, this.keyword)
      return list
    }
  },
  async onShow() {
    if (!(await this.ensureInternalAccess())) return
    await this.loadFiles()
  },
  methods: {
    async loadFiles() {
      this.loading = true
      this.loadError = ''
      try {
        this.files = await fetchEncyclopediaFiles(() => mpEncyclopediaApi.listFiles())
      } catch (err) {
        this.loadError = (err && err.message) || '加载失败'
      } finally {
        this.loading = false
      }
    },
    fileIconKind(file) {
      const row = normalizeWikiFile(file)
      if (row.type === 'gallery') return 'gallery'
      return row.type === 'pdf' ? 'pdf' : 'word'
    },
    fileIconLabel(file) {
      const kind = this.fileIconKind(file)
      if (kind === 'pdf') return 'PDF'
      if (kind === 'gallery') return '图'
      return 'W'
    },
    fileSubLabel(file) {
      const row = normalizeWikiFile(file)
      if (row.type === 'gallery') {
        const n = wikiGalleryImages(row).length
        return n ? `${n} 张图片` : '图库'
      }
      return ''
    },
    openFile(file) {
      if (!file) return
      const row = normalizeWikiFile(file)
      try {
        uni.setStorageSync(FILE_CACHE_KEY, JSON.stringify(row))
      } catch {
        /* ignore */
      }
      uni.navigateTo({
        url: `/subpages/mine/encyclopedia-file?id=${encodeURIComponent(row.id)}`
      })
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 12px 12px 24px;
  box-sizing: border-box;
}
.search-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  background: #fff;
  border-radius: 22px;
  padding: 8px 14px;
  margin-bottom: 12px;
}
.search-icon {
  color: #bbb;
  font-size: 16px;
}
.search-input {
  flex: 1;
  font-size: 14px;
  color: #333;
}
.type-tabs {
  display: flex;
  gap: 10px;
  margin-bottom: 12px;
}
.type-tab {
  padding: 6px 16px;
  font-size: 13px;
  color: #666;
  background: #fff;
  border-radius: 18px;
  border: 1px solid #eee8e4;
}
.type-tab.active {
  color: #fff;
  background: #be2d22;
  border-color: #be2d22;
}
.content {
  max-height: calc(100vh - 130px);
}
.panel {
  background: #fff;
  border-radius: 12px;
  padding: 14px 14px 18px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.panel-title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 15px;
  font-weight: 600;
  color: #222;
}
.title-bar {
  width: 3px;
  height: 14px;
  background: #be2d22;
  border-radius: 2px;
}
.panel-count {
  font-size: 12px;
  color: #aaa;
}
.state {
  text-align: center;
  padding: 28px 12px;
  font-size: 14px;
  color: #888;
}
.state.error {
  color: #be2d22;
}
.retry {
  display: block;
  margin-top: 8px;
  color: #be2d22;
  font-size: 13px;
}
.file-grid {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  row-gap: 20px;
}
.file-card {
  width: calc(50% - 8px);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.file-icon {
  width: 56px;
  height: 68px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 8px;
}
.file-icon--word {
  background: linear-gradient(160deg, #4a7fd7 0%, #2b5fab 100%);
}
.file-icon--pdf {
  background: linear-gradient(160deg, #e85c4a 0%, #c62828 100%);
}
.file-icon--gallery {
  background: linear-gradient(160deg, #6b8f71 0%, #4a6b52 100%);
}
.file-icon-text {
  color: #fff;
  font-size: 16px;
  font-weight: 700;
}
.file-name {
  font-size: 12px;
  color: #444;
  line-height: 1.4;
  word-break: break-all;
}
.file-sub {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  color: #999;
}
.hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 14px;
  padding: 0 4px;
}
.hint-dot {
  color: #be2d22;
  font-size: 14px;
  line-height: 1.4;
}
.hint-text {
  flex: 1;
  font-size: 12px;
  color: #999;
  line-height: 1.5;
}
</style>