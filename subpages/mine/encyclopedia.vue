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

    <view class="library-workspace">
      <scroll-view scroll-y class="gallery-content" :show-scrollbar="false">
        <view v-if="loading" class="state">正在加载…</view>
        <view v-else-if="loadError" class="state error">
          <text>{{ loadError }}</text>
          <text class="retry" @click="loadFiles">重试</text>
        </view>
        <view v-else-if="!displayFiles.length" class="state">暂无匹配文档</view>
        <case-gallery-folder-grid
          v-else
          :folders="displayFiles"
          :resolve-cover="fileCoverUrl"
          @select="openFile"
        />

        <view class="hint">
          <text class="hint-dot">ⓘ</text>
          <text class="hint-text">列表与 PC「资料文件」同源；上传请在 PC 鸿扬百科操作。点击文档查看目录并分享给客户。</text>
        </view>
      </scroll-view>
    </view>
  </view>
</template>

<script>
import CaseGalleryFolderGrid from '../../components/case-gallery-folder-grid.vue'
import { mpEncyclopediaApi } from '../../apis/mp'
import { internalPageMixin } from '../../utils/internal-access'
import {
  encyclopediaImageDisplayUrl,
  fetchEncyclopediaFiles,
  filterWikiFilesByKeyword,
  normalizeWikiFile,
  wikiFileCoverUrl
} from '../../utils/encyclopedia-files.mjs'
import { mediaUrl, publicMediaUrl } from '../../utils/request'

const FILE_CACHE_KEY = 'encyclopedia_mp_file_cache'

export default {
  components: { CaseGalleryFolderGrid },
  mixins: [internalPageMixin],
  data() {
    return {
      keyword: '',
      files: [],
      loading: false,
      loadError: ''
    }
  },
  computed: {
    displayFiles() {
      return filterWikiFilesByKeyword(this.files, this.keyword).map((row) => ({
        ...row,
        name: row.name || '未命名'
      }))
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
    fileCoverUrl(file) {
      const raw = wikiFileCoverUrl(file)
      if (!raw) return ''
      return encyclopediaImageDisplayUrl(raw, publicMediaUrl, mediaUrl)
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
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  background: #f4f4f4;
  box-sizing: border-box;
}
.search-wrap {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 12px 14px 0;
  background: #fff;
  border-radius: 8px;
  padding: 10px 14px;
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
.library-workspace {
  flex: 1;
  min-height: 0;
  margin-top: 10px;
}
.gallery-content {
  height: calc(100vh - 70px);
  box-sizing: border-box;
  padding: 6px 14px 24px;
}
.state {
  text-align: center;
  padding: 48px 12px;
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
.hint {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  margin-top: 8px;
  padding: 0 4px 12px;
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