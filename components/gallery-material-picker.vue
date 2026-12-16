<template>
  <view v-if="visible" class="picker-layer">
    <view class="layer-head">
      <text class="back" @click="back">‹</text>
      <text class="title">选择图片</text>
      <text class="close" @click="emitClose">关闭</text>
    </view>

    <view v-if="loadError" class="state">
      <text>{{ loadError }}</text>
      <text class="retry" @click="loadGalleries">重新加载</text>
    </view>

    <template v-else>
      <view v-if="caseFolderPickActive" class="layer-case-pick">
        <text class="breadcrumb">{{ breadcrumb }}</text>
        <case-gallery-picker-workspace
          :building-query="buildingQuery"
          :style-filter="styleFilter"
          :folders="visibleChildFolders"
          @update:buildingQuery="buildingQuery = $event"
          @update:styleFilter="onStyleFilter"
          @select="enterFolder"
        />
      </view>

      <scroll-view
        v-else
        class="layer-body"
        scroll-y
        :lower-threshold="80"
        @scrolltolower="loadMoreItems"
      >
        <text class="breadcrumb">{{ breadcrumb }}</text>

        <view v-if="!activeFolder" class="folder-grid">
          <view
            v-for="folder in rootFolders"
            :key="folder.id"
            class="folder-card"
            @click="enterFolder(folder)"
          >
            <view class="folder-icon"><view /></view>
            <text>{{ folder.name || '未分类' }}</text>
            <text class="folder-scope" :class="{ enterprise: folder.visibility === 'enterprise' }">
              {{ folder.visibility === 'enterprise' ? '企业' : '个人' }}
            </text>
          </view>
        </view>

        <template v-else>
          <view v-if="visibleChildFolders.length" class="folder-grid nested">
            <view
              v-for="folder in visibleChildFolders"
              :key="folder.id"
              class="folder-card"
              @click="enterFolder(folder)"
            >
              <view class="folder-icon"><view /></view>
              <text>{{ folder.name || '未分类' }}</text>
            </view>
          </view>

          <text v-if="multi" class="picker-hint">可多选，最多 {{ maxCount }} 张 · 已选 {{ draft.length }}/{{ maxCount }}</text>

          <view v-if="itemsLoading && !items.length" class="state">正在加载图片…</view>
          <view v-else-if="itemsError && !items.length" class="state">
            <text>图库加载失败</text>
            <text class="retry" @click="retryItems">重新加载</text>
          </view>
          <view v-else-if="!visibleItems.length && !visibleChildFolders.length" class="state">
            该图库暂无图片或子图库
          </view>
          <view v-else-if="visibleItems.length" class="picker-grid">
            <view
              v-for="item in visibleItems"
              :key="item.id"
              class="picker-image"
              :class="{ selected: isSelected(item.id) }"
              @click="toggleItem(item)"
            >
              <image :src="thumbOf(item)" mode="aspectFill" lazy-load />
              <text>{{ isSelected(item.id) ? '✓' : '' }}</text>
            </view>
          </view>
          <view v-if="itemsLoadingMore" class="load-more">正在加载更多…</view>
          <view v-else-if="itemsError && items.length" class="load-more load-more-error">
            <text>加载更多失败</text>
            <text class="retry" @click="retryItems">重试</text>
          </view>
        </template>
      </scroll-view>
    </template>

    <button
      v-if="multi"
      class="picker-confirm"
      :disabled="!draft.length"
      @click="confirm"
    >确定({{ draft.length }})</button>
  </view>
</template>

<script>
import CaseGalleryPickerWorkspace from './case-gallery-picker-workspace.vue'
import { mpContentApi } from '../apis/mp'
import {
  filterCaseGalleryChildren,
  filterCaseGalleryItems,
  findCaseGalleryRoot,
  isEnterpriseCaseGallery
} from '../utils/case-gallery.mjs'
import {
  childFolders,
  mergeGalleryItems,
  normalizeImageSourceFolders
} from '../utils/image-design-logic.mjs'
import { galleryStyle } from '../utils/materials-logic.mjs'
import { errorMessage, galleryThumbUrl, mediaUrl, thumbUrl } from '../utils/request'

export default {
  name: 'GalleryMaterialPicker',
  components: { CaseGalleryPickerWorkspace },
  props: {
    visible: { type: Boolean, default: false },
    /** single | multi */
    mode: { type: String, default: 'multi' },
    maxCount: { type: Number, default: 5 },
    /** 已选素材，进入时回填勾选 */
    initialSelected: { type: Array, default: () => [] }
  },
  emits: ['close', 'confirm'],
  data() {
    return {
      galleries: [],
      loadError: '',
      loadingGalleries: false,
      folderStack: [],
      activeFolder: null,
      items: [],
      itemsPage: 0,
      itemsTotal: 0,
      itemsHasMore: false,
      itemsLoading: false,
      itemsLoadingMore: false,
      itemsError: false,
      draft: [],
      styleFilter: '全部',
      buildingQuery: ''
    }
  },
  computed: {
    multi() {
      return this.mode !== 'single'
    },
    rootFolders() {
      return (this.galleries || []).filter((item) => !item.parent_id)
    },
    breadcrumb() {
      if (!this.folderStack.length) return '全部图库'
      const scope = this.activeFolder?.visibility === 'enterprise' ? '企业' : '个人'
      return `${scope} / ${this.folderStack.map((item) => item.name || '未分类').join(' / ')}`
    },
    caseGalleryRoot() {
      return findCaseGalleryRoot(this.activeFolder, this.galleries)
    },
    caseFolderPickActive() {
      return Boolean(
        this.caseGalleryRoot &&
          this.folderStack.length === 1 &&
          this.activeFolder &&
          isEnterpriseCaseGallery(this.activeFolder)
      )
    },
    childFolderList() {
      if (!this.activeFolder) return []
      return childFolders(this.galleries, this.activeFolder.id)
    },
    visibleChildFolders() {
      if (!this.caseGalleryRoot) return this.childFolderList
      if (this.caseFolderPickActive) {
        return filterCaseGalleryChildren(this.childFolderList, this.styleFilter, this.buildingQuery)
      }
      if (this.styleFilter === '全部') return this.childFolderList
      return filterCaseGalleryChildren(this.childFolderList, this.styleFilter, '')
    },
    visibleItems() {
      if (!this.caseGalleryRoot || this.styleFilter === '全部') return this.items
      return filterCaseGalleryItems(this.items, this.styleFilter)
    }
  },
  watch: {
    visible: {
      immediate: true,
      handler(open) {
        if (open) this.open()
      }
    }
  },
  methods: {
    thumbOf(item) {
      return galleryThumbUrl(item, 720) || thumbUrl(item.file_url || item.url || '', 400) || mediaUrl(item.file_url || '')
    },
    isSelected(id) {
      return this.draft.some((item) => item.id === id)
    },
    async open() {
      this.folderStack = []
      this.activeFolder = null
      this.items = []
      this.itemsPage = 0
      this.itemsHasMore = false
      this.itemsError = false
      this.styleFilter = '全部'
      this.buildingQuery = ''
      this.draft = (this.initialSelected || [])
        .filter((item) => item && item.id && !String(item.id).startsWith('local-'))
        .map((item) => ({ ...item }))
        .slice(0, this.maxCount)
      await this.loadGalleries()
    },
    async loadGalleries() {
      this.loadingGalleries = true
      this.loadError = ''
      try {
        const scopes = ['private', 'enterprise']
        const responses = await Promise.allSettled(scopes.map((scope) => mpContentApi.galleries(scope)))
        let folders = []
        let privateFailed = false
        let enterpriseFailed = false
        responses.forEach((result, index) => {
          if (result.status === 'fulfilled') {
            folders = folders.concat(result.value.galleries || [])
          } else if (scopes[index] === 'private') {
            privateFailed = true
          } else {
            enterpriseFailed = true
          }
        })
        if (!folders.length || privateFailed || enterpriseFailed) {
          try {
            const data = await mpContentApi.galleries()
            folders = data.galleries || []
          } catch (error) {
            if (!folders.length) throw error
          }
        }
        this.galleries = normalizeImageSourceFolders(folders)
        if (!this.galleries.length) this.loadError = '暂无可用图库'
        else if (privateFailed && enterpriseFailed) this.loadError = '素材图库加载失败，请重新加载。'
      } catch (error) {
        this.galleries = []
        this.loadError = errorMessage(error) || '素材图库加载失败，请重新加载。'
      } finally {
        this.loadingGalleries = false
      }
    },
    enterFolder(folder) {
      if (!folder || !folder.id) return
      this.folderStack = [...this.folderStack, folder]
      this.activeFolder = folder
      this.styleFilter = '全部'
      this.buildingQuery = ''
      this.resetItems()
      this.loadItems(true)
    },
    onStyleFilter(style) {
      this.styleFilter = style || '全部'
      const active = this.activeFolder
      if (!active || !this.caseGalleryRoot || this.styleFilter === '全部') return
      if (galleryStyle(active) !== this.styleFilter) {
        this.folderStack = [this.caseGalleryRoot]
        this.activeFolder = this.caseGalleryRoot
        this.resetItems()
        this.loadItems(true)
      }
    },
    resetItems() {
      this.items = []
      this.itemsPage = 0
      this.itemsTotal = 0
      this.itemsHasMore = false
      this.itemsError = false
    },
    async loadItems(reset = false) {
      if (!this.activeFolder || this.itemsLoading || this.itemsLoadingMore) return
      if (!reset && !this.itemsHasMore) return
      const page = reset ? 1 : this.itemsPage + 1
      this.itemsError = false
      if (reset) this.itemsLoading = true
      else this.itemsLoadingMore = true
      try {
        const data = await mpContentApi.galleryItems(this.activeFolder.id, this.activeFolder.visibility || '', {
          page,
          page_size: 30,
          include_descendants: false
        })
        const incoming = data.items || []
        this.items = reset ? mergeGalleryItems([], incoming) : mergeGalleryItems(this.items, incoming)
        this.itemsPage = page
        const pagination = data.pagination || {}
        const rawTotal = data.total !== undefined ? data.total : pagination.total
        this.itemsTotal = Number.isFinite(Number(rawTotal)) ? Number(rawTotal) : this.items.length
        this.itemsHasMore = rawTotal !== undefined ? this.items.length < this.itemsTotal : incoming.length >= 30
      } catch (error) {
        this.itemsError = true
        uni.showToast({ title: errorMessage(error), icon: 'none' })
      } finally {
        this.itemsLoading = false
        this.itemsLoadingMore = false
      }
    },
    loadMoreItems() {
      if (!this.itemsError) this.loadItems(false)
    },
    retryItems() {
      this.itemsError = false
      this.loadItems(!this.items.length)
    },
    toggleItem(item) {
      if (!item || !item.id) return
      if (!this.multi) {
        this.draft = [
          {
            id: item.id,
            name: item.name || item.original_file_name || item.file_name || '素材',
            preview: this.thumbOf(item),
            role: 'reference',
            file_url: item.file_url || '',
            thumbnail_file_url: item.thumbnail_file_url || ''
          }
        ]
        this.confirm()
        return
      }
      if (this.isSelected(item.id)) {
        this.draft = this.draft.filter((row) => row.id !== item.id)
        return
      }
      if (this.draft.length >= this.maxCount) {
        uni.showToast({ title: `最多选择${this.maxCount}张`, icon: 'none' })
        return
      }
      const existing = (this.initialSelected || []).find((row) => row.id === item.id)
      this.draft = [
        ...this.draft,
        existing || {
          id: item.id,
          name: item.name || item.original_file_name || item.file_name || '素材',
          preview: this.thumbOf(item),
          role: 'reference',
          file_url: item.file_url || '',
          thumbnail_file_url: item.thumbnail_file_url || ''
        }
      ]
    },
    back() {
      if (this.folderStack.length > 1) {
        this.folderStack = this.folderStack.slice(0, -1)
        this.activeFolder = this.folderStack[this.folderStack.length - 1]
        this.styleFilter = '全部'
        this.buildingQuery = ''
        this.resetItems()
        this.loadItems(true)
        return
      }
      if (this.folderStack.length === 1) {
        this.folderStack = []
        this.activeFolder = null
        this.styleFilter = '全部'
        this.buildingQuery = ''
        this.resetItems()
        return
      }
      this.emitClose()
    },
    emitClose() {
      this.$emit('close')
    },
    confirm() {
      if (!this.draft.length) {
        uni.showToast({ title: '请先选择图片', icon: 'none' })
        return
      }
      this.$emit('confirm', this.draft.slice(0, this.maxCount))
    }
  }
}
</script>

<style scoped>
.picker-layer {
  position: fixed;
  inset: 0;
  z-index: 50;
  display: flex;
  flex-direction: column;
  padding-bottom: env(safe-area-inset-bottom);
  background: #f4f1ee;
}
.layer-head {
  position: relative;
  min-height: 58px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-bottom: 1px solid #ece6e1;
  background: #fff;
}
.title {
  color: #201c1a;
  font-size: 18px;
  font-weight: 700;
}
.back,
.close {
  position: absolute;
  top: 0;
  min-height: 58px;
  display: flex;
  align-items: center;
}
.back {
  left: 17px;
  font-size: 37px;
  font-weight: 400;
  color: #201c1a;
}
.close {
  right: 16px;
  color: #766e68;
  font-size: 13px;
}
.layer-body {
  flex: 1;
  min-height: 0;
}
.layer-case-pick {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.breadcrumb {
  display: block;
  flex-shrink: 0;
  padding: 15px 17px 0;
  color: #756d67;
  font-size: 13px;
}
.folder-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 25px 13px;
  padding: 28px 18px 92px;
}
.folder-grid.nested {
  padding-bottom: 12px;
}
.folder-card {
  position: relative;
  min-width: 0;
  color: #38322e;
  font-size: 12px;
  text-align: center;
}
.folder-card text {
  display: block;
  overflow: hidden;
  margin-top: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.folder-scope {
  margin-top: 4px !important;
  color: #8a817c;
  font-size: 11px;
}
.folder-scope.enterprise {
  color: #be2d22;
}
.folder-icon {
  position: relative;
  width: 78px;
  height: 57px;
  margin: 0 auto;
  border-radius: 4px 7px 8px 8px;
  background: #ffc238;
}
.folder-icon view {
  position: absolute;
  top: -8px;
  left: 0;
  width: 37px;
  height: 14px;
  border-radius: 5px 5px 0 0;
  background: #ffc238;
}
.picker-hint {
  display: block;
  padding: 8px 15px;
  color: #756d67;
  font-size: 12px;
}
.picker-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 8px 15px 92px;
}
.picker-image {
  position: relative;
  height: 145px;
  border: 2px solid transparent;
  background: #e5ddd7;
  box-sizing: border-box;
}
.picker-image.selected {
  border-color: #be2d22;
}
.picker-image image {
  width: 100%;
  height: 100%;
  display: block;
}
.picker-image text {
  position: absolute;
  top: 6px;
  right: 6px;
  width: 25px;
  height: 25px;
  box-sizing: border-box;
  border: 2px solid #fff;
  border-radius: 50%;
  color: #fff;
  font-size: 15px;
  line-height: 21px;
  text-align: center;
  background: rgba(0, 0, 0, 0.17);
}
.picker-image.selected text {
  border-color: #be2d22;
  background: #be2d22;
}
.state {
  padding: 74px 22px;
  color: #8b837d;
  font-size: 14px;
  text-align: center;
}
.retry {
  display: inline-block;
  margin-top: 10px;
  color: #be2d22;
  font-size: 14px;
}
.load-more {
  padding: 12px 18px 90px;
  color: #8b837d;
  font-size: 12px;
  text-align: center;
}
.load-more-error {
  display: flex;
  justify-content: center;
  gap: 12px;
}
.picker-confirm {
  position: absolute;
  right: 18px;
  bottom: calc(18px + env(safe-area-inset-bottom));
  left: 18px;
  height: 54px;
  border-radius: 27px;
  color: #fff;
  font-size: 18px;
  line-height: 54px;
  background: #be2d22;
}
.picker-confirm[disabled] {
  opacity: 0.5;
}
.picker-confirm::after {
  border: 0;
}
</style>
