<template>
  <view v-if="building" class="page">
    <view class="form-card">
      <view class="field">
        <text class="label">楼盘名称</text>
        <text class="static-value">{{ building.name }}</text>
      </view>

      <view class="field">
        <text class="label required">产品类型</text>
        <view class="picker-value" :class="{ placeholder: !productType }" @click="openTypeSheet">
          <text class="picker-text">{{ productType || '请选择产品类型' }}</text>
          <text class="picker-arrow">▾</text>
        </view>
      </view>

      <view class="field">
        <text class="label required">上传（文件/图片）</text>
        <view class="upload-row">
          <view v-for="(slot, index) in fileSlots" :key="index" class="upload-slot">
            <image
              v-if="slot.kind === 'image'"
              class="slot-img"
              :src="slot.path"
              mode="aspectFill"
            />
            <view v-else class="slot-doc">
              <text class="slot-doc-letter">{{ slot.extLabel }}</text>
            </view>
            <view class="slot-remove" @click.stop="removeSlot(index)">×</view>
          </view>
          <view v-if="fileSlots.length < maxFiles" class="upload-slot slot-add" @click="pickFiles">
            <text class="slot-plus">+</text>
          </view>
        </view>
        <text class="field-hint">支持 Word、Excel、PDF、CAD 及常见图片，单次最多 {{ maxFiles }} 个</text>
      </view>

      <view class="field">
        <text class="label">产品描述</text>
        <textarea
          class="textarea"
          v-model="remark"
          placeholder="请输入产品描述，非必填"
          maxlength="500"
          :auto-height="true"
        />
      </view>
    </view>

    <button class="submit-btn" :loading="submitting" :disabled="submitting" @click="onSubmit">
      确定
    </button>

    <view v-if="typeSheetOpen" class="sheet-mask" @click="closeTypeSheet">
      <view class="sheet" @click.stop>
        <view class="sheet-handle" />
        <text class="sheet-title">请选择产品类型</text>
        <text class="sheet-desc">共 {{ productTypes.length }} 类产品，与前期产品页筛选一致</text>
        <view
          v-for="item in productTypes"
          :key="item"
          class="sheet-option"
          @click="selectProductType(item)"
        >
          {{ item }}
        </view>
        <view class="sheet-cancel" @click="closeTypeSheet">取消</view>
      </view>
    </view>
  </view>
  <view v-else class="empty">未找到该楼盘</view>
</template>

<script>
import { mpMeApi, mpAdminPlatformApi, mpEstateBuildingApi } from '../../apis/mp'
import {
  pushAdminPlatformBundle,
  syncAdminPlatformBundle
} from '../../utils/admin-platform-pc-bundle.mjs'
import { loadBuildingsCached } from '../../utils/admin-platform-store.mjs'
import {
  plansForBuilding,
  savePlansForBuilding
} from '../../utils/admin-platform-plans.mjs'
import {
  EARLY_STAGE_PRODUCT_TYPES
} from '../../utils/early-stage-product.mjs'
import {
  MAX_PLAN_UPLOAD_FILES,
  planKindFromFileName,
  newPlanRowId,
  planRecordsFromUploads
} from '../../utils/plan-files.mjs'
import { errorMessage } from '../../utils/request'
import { employeeFromMe } from '../../utils/internal-access-policy.mjs'
import { earlyStagePlanActorFromMe } from '../../utils/early-stage-plan-access.mjs'
import {
  fetchEstateBuildingById,
  findEstateBuilding,
  normalizeEstateBuildingRow
} from '../../utils/estate-buildings.mjs'
import { openCaseSystemPage } from '../../utils/share-entry.mjs'

function runAfterActionSheet(callback) {
  if (typeof callback !== 'function') return
  let delayMs = 200
  try {
    const platform = String(uni.getSystemInfoSync().platform || '').toLowerCase()
    if (platform === 'ios') delayMs = 380
  } catch (_) {}
  setTimeout(callback, delayMs)
}

function extLabelFromName(name = '') {
  const match = String(name).match(/\.([a-zA-Z0-9]+)$/)
  return match ? match[1].toUpperCase().slice(0, 4) : 'DOC'
}

export default {
  data() {
    return {
      building: null,
      productType: '',
      remark: '',
      fileSlots: [],
      typeSheetOpen: false,
      submitting: false,
      productTypes: EARLY_STAGE_PRODUCT_TYPES,
      maxFiles: MAX_PLAN_UPLOAD_FILES
    }
  },
  async onLoad(options) {
    const id = options && options.id != null ? String(options.id) : ''
    await syncAdminPlatformBundle(
      () => mpAdminPlatformApi.getBundle(),
      (bundle) => mpAdminPlatformApi.putBundle(bundle)
    )
    await this.resolveBuilding(id)
  },
  methods: {
    async resolveBuilding(id) {
      if (!id) {
        this.building = null
        return
      }
      this.building = findEstateBuilding(
        loadBuildingsCached().map(normalizeEstateBuildingRow),
        id
      )
      try {
        const fresh = await fetchEstateBuildingById((buildingId) => mpEstateBuildingApi.get(buildingId), id)
        if (fresh) this.building = fresh
      } catch {
        if (!this.building) this.building = null
      }
    },
    openTypeSheet() {
      this.typeSheetOpen = true
    },
    closeTypeSheet() {
      this.typeSheetOpen = false
    },
    selectProductType(value) {
      this.productType = value
      this.closeTypeSheet()
    },
    removeSlot(index) {
      const slots = [...this.fileSlots]
      slots.splice(index, 1)
      this.fileSlots = slots
    },
    mergePickedFiles(tempFiles = []) {
      const remain = this.maxFiles - this.fileSlots.length
      if (remain <= 0) return
      const next = [...this.fileSlots]
      for (const file of tempFiles.slice(0, remain)) {
        const name = String(file.name || '').trim() || '未命名文件'
        const path = file.path || file.tempFilePath || ''
        if (!path) continue
        const kind = planKindFromFileName(name)
        next.push({
          name,
          path,
          kind,
          extLabel: extLabelFromName(name)
        })
      }
      this.fileSlots = next
    },
    pickFiles() {
      const remain = this.maxFiles - this.fileSlots.length
      if (remain <= 0) return
      uni.showActionSheet({
        itemList: ['图片或视频', 'PDF / Word / Excel / PPT'],
        success: (sheet) => {
          runAfterActionSheet(() => {
            if (sheet.tapIndex === 0) this.pickImageOrVideo(remain)
            else if (sheet.tapIndex === 1) this.pickOfficeFiles(remain)
          })
        }
      })
    },
    pickImageOrVideo(remain) {
      const onFiles = (list) => {
        if (!list.length) return
        const offset = this.fileSlots.length
        const tempFiles = list.map((file, index) => {
          const path = file.tempFilePath || file.path || ''
          const isVideo = file.fileType === 'video'
          const ext = isVideo ? 'mp4' : 'jpg'
          const name = `${isVideo ? '视频' : '图片'}${offset + index + 1}.${ext}`
          return { name, path, tempFilePath: path }
        })
        this.mergePickedFiles(tempFiles)
      }
      const failChooseMedia = (err) => {
        const msg = String((err && err.errMsg) || '')
        if (/cancel/i.test(msg)) return
        this.pickImagesFallback(remain, onFiles)
      }
      if (typeof uni.chooseMedia !== 'function') {
        this.pickImagesFallback(remain, onFiles)
        return
      }
      openCaseSystemPage(
        'chooseMedia',
        {
          count: remain,
          mediaType: ['image', 'video'],
          sourceType: ['album', 'camera'],
          sizeType: ['compressed', 'original'],
          maxDuration: 120,
          success: (res) => onFiles(res.tempFiles || []),
          fail: failChooseMedia
        },
        this
      )
    },
    pickOfficeFiles(remain) {
      if (typeof uni.chooseMessageFile !== 'function') {
        uni.showToast({ title: '当前环境不支持选文档', icon: 'none' })
        return
      }
      openCaseSystemPage(
        'chooseMessageFile',
        {
          count: remain,
          type: 'file',
          extension: ['pdf', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx', 'dwg', 'dxf'],
          success: (res) => this.mergePickedFiles(res.tempFiles || []),
          fail: (err) => {
            const msg = String((err && err.errMsg) || '')
            if (/cancel/i.test(msg)) return
            uni.showToast({ title: '无法选择文件', icon: 'none' })
          }
        },
        this
      )
    },
    pickImagesFallback(remain, onFiles) {
      const handle = onFiles || ((list) => {
        const offset = this.fileSlots.length
        const tempFiles = list.map((file, index) => {
          const path = file.tempFilePath || file.path || ''
          return {
            name: `图片${offset + index + 1}.jpg`,
            path,
            tempFilePath: path
          }
        })
        this.mergePickedFiles(tempFiles)
      })
      openCaseSystemPage(
        'chooseImage',
        {
          count: remain,
          sizeType: ['compressed', 'original'],
          sourceType: ['album', 'camera'],
          success: (res) => {
            const paths = res.tempFilePaths || []
            handle(
              paths.map((path) => ({
                tempFilePath: path,
                path,
                fileType: 'image'
              }))
            )
          },
          fail: (err) => {
            const msg = String((err && err.errMsg) || '')
            if (/cancel/i.test(msg)) return
            uni.showToast({ title: '无法打开相册，请检查微信相册权限', icon: 'none' })
          }
        },
        this
      )
    },
    formatUploadedAt(date = new Date()) {
      return date.toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '.')
    },
    async onSubmit() {
      if (!String(this.productType || '').trim()) {
        uni.showToast({ title: '请选择产品类型', icon: 'none' })
        return
      }
      const picked = [...this.fileSlots]
      if (!picked.length) {
        uni.showToast({ title: '请上传文件或图片', icon: 'none' })
        return
      }
      if (this.submitting) return
      this.submitting = true
      try {
        let me = null
        let employee = null
        try {
          me = await mpMeApi.get({ silentAuth: true })
          employee = employeeFromMe(me)
        } catch {
          /* ignore */
        }
        const actor = earlyStagePlanActorFromMe(me)
        const uploaded = []
        for (const slot of picked) {
          const res = await mpEstateBuildingApi.uploadPlanFile(slot.path)
          const url = (res && (res.url || res.image_url)) || ''
          if (!url) throw new Error('文件未写入公有存储，请升级服务端后重试')
          uploaded.push({
            name: (res && res.name) || slot.name,
            url,
            kind: slot.kind
          })
        }
        await syncAdminPlatformBundle(
          () => mpAdminPlatformApi.getBundle(),
          (bundle) => mpAdminPlatformApi.putBundle(bundle)
        )
        const b = this.building
        const estatePlans = plansForBuilding(b)
        const uploader =
          (employee && (employee.name || employee.workCode)) || '当前用户'
        const newRows = planRecordsFromUploads(uploaded, {
          rowIdFactory: (index) => newPlanRowId(index),
          estate: b.name,
          buildingId: b.id,
          province: b.province,
          city: b.city,
          district: b.district,
          productType: this.productType,
          remark: this.remark,
          uploader,
          uploaderUid: actor.uid,
          uploaderEmployeeId: actor.employeeId,
          uploadedAt: this.formatUploadedAt()
        })
        const saved = savePlansForBuilding(b.id, b.name, [...newRows, ...estatePlans])
        if (!saved) throw new Error('方案未能写入本地，请清理缓存后重试')
        await pushAdminPlatformBundle((bundle) => mpAdminPlatformApi.putBundle(bundle))
        uni.showToast({
          title: newRows.length > 1 ? `已上传 ${newRows.length} 个文件` : '上传成功',
          icon: 'success'
        })
        setTimeout(() => uni.navigateBack(), 400)
      } catch (err) {
        console.error(err)
        uni.showToast({
          title: errorMessage(err) || (err && err.message) || '上传失败，请检查网络后重试',
          icon: 'none',
          duration: 3000
        })
      } finally {
        this.submitting = false
      }
    }
  }
}
</script>

<style scoped>
.page {
  min-height: 100vh;
  background: #f4f1ee;
  padding: 12px 12px 32px;
  box-sizing: border-box;
}
.form-card {
  background: #fff;
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 12px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}
.field {
  margin-bottom: 16px;
}
.label {
  display: block;
  font-size: 13px;
  color: #666;
  margin-bottom: 8px;
}
.label.required::before {
  content: '* ';
  color: #be2d22;
}
.static-value {
  font-size: 16px;
  font-weight: 600;
  color: #222;
}
.picker-value {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  padding: 0 12px;
  box-sizing: border-box;
  background: #fff;
  border: 1px solid #be2d22;
  border-radius: 10px;
}
.picker-text {
  flex: 1;
  min-width: 0;
  font-size: 15px;
  line-height: 40px;
  color: #222;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picker-value.placeholder .picker-text {
  color: #b8b0aa;
  font-weight: 400;
}
.picker-arrow {
  flex-shrink: 0;
  margin-left: 8px;
  font-size: 12px;
  line-height: 40px;
  color: #8a817c;
}
.upload-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.upload-slot {
  position: relative;
  width: 88px;
  height: 88px;
  border-radius: 8px;
  border: 1px dashed #d8d0cb;
  background: #faf8f7;
  overflow: hidden;
}
.slot-add {
  display: flex;
  align-items: center;
  justify-content: center;
}
.slot-plus {
  font-size: 28px;
  color: #c45c26;
  line-height: 1;
}
.slot-img {
  width: 100%;
  height: 100%;
}
.slot-doc {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(145deg, #4dabf7 0%, #1971c2 100%);
}
.slot-doc-letter {
  font-size: 14px;
  font-weight: 700;
  color: #fff;
}
.slot-remove {
  position: absolute;
  top: 2px;
  right: 2px;
  width: 20px;
  height: 20px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 14px;
  line-height: 20px;
  text-align: center;
}
.field-hint {
  display: block;
  margin-top: 8px;
  font-size: 12px;
  color: #999;
  line-height: 1.4;
}
.textarea {
  width: 100%;
  min-height: 88px;
  padding: 10px 12px;
  font-size: 15px;
  color: #222;
  background: #f7f4f2;
  border-radius: 8px;
  box-sizing: border-box;
}
.submit-btn {
  width: 100%;
  margin-top: 8px;
  background: #be2d22;
  color: #fff;
  border-radius: 8px;
  font-size: 16px;
  border: none;
}
.empty {
  padding: 48px 16px;
  text-align: center;
  color: #999;
}
.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 100;
  background: rgba(0, 0, 0, 0.48);
  display: flex;
  align-items: flex-end;
}
.sheet {
  width: 100%;
  background: #fff;
  border-radius: 16px 16px 0 0;
  padding: 8px 16px calc(12px + env(safe-area-inset-bottom));
}
.sheet-handle {
  width: 36px;
  height: 4px;
  border-radius: 2px;
  background: #ddd;
  margin: 4px auto 12px;
}
.sheet-title {
  display: block;
  text-align: center;
  font-size: 17px;
  font-weight: 600;
  color: #222;
}
.sheet-desc {
  display: block;
  text-align: center;
  font-size: 12px;
  color: #999;
  margin: 6px 0 12px;
}
.sheet-option {
  padding: 16px 4px;
  font-size: 16px;
  color: #222;
  border-top: 1px solid #f0f0f0;
}
.sheet-cancel {
  margin-top: 8px;
  padding: 14px;
  text-align: center;
  font-size: 16px;
  color: #5c6bc0;
  background: #f3f4f8;
  border-radius: 10px;
}
</style>