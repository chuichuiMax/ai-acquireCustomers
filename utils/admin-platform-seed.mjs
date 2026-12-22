/** 与 PC `web/src/data/adminPlatformSeed.js` 同源种子，便于与后台楼盘管理 / 鸿扬百科演示数据对齐 */

const buildingRow = (partial) => ({
  designUnits: 0,
  buildingUnits: 0,
  completedUnits: 0,
  developer: '长沙润湘置业开发有限公司',
  propertyCompany: '暂无资料',
  pricePerSqm: '8500',
  enabled: true,
  source: 'ERP',
  province: '湖南省',
  city: '长沙市',
  district: '雨花区',
  attr: '重点楼盘',
  type: '毛坯',
  propertyKind: '住宅',
  saleStatus: '在售',
  handover: '',
  areaRange: '建面130-150㎡',
  layout: '3,4居',
  ...partial,
  unitCount: partial.unitCount ?? partial.designUnits ?? 0
})

export const BUILDING_SEED = [
  buildingRow({
    id: 5,
    code: 'L43010420702',
    name: '望发望江',
    alias: '',
    district: '天心区',
    address: '天心区书院路与水厂路交汇处',
    company: '长沙河西店',
    creator: '王工',
    propertyKind: '商业',
    pricePerSqm: '5800',
    handover: '20261127交房时间',
    designUnits: 5,
    buildingUnits: 5,
    completedUnits: 5,
    unitCount: 5
  }),
  buildingRow({
    id: 2,
    code: 'L43010220709',
    name: '中海·寰宇未来',
    alias: '',
    district: '雨花区',
    address: '岳麓区望岳街道杜鹃路万达广场旁',
    type: '毛坯',
    propertyKind: '住宅',
    pricePerSqm: '5800',
    company: '长沙河西店',
    creator: '赵六',
    developer: '中海地产集团有限公司',
    designUnits: 5,
    buildingUnits: 5,
    completedUnits: 5,
    unitCount: 5
  }),
  buildingRow({
    id: 1,
    code: 'L43011120712',
    name: '建发玖洲和玺',
    alias: '玖洲和玺',
    district: '雨花区',
    address: '东塘街道平阳南路与长托路交汇处东南',
    company: '长沙芙蓉店',
    creator: '张三',
    designUnits: 5,
    buildingUnits: 5,
    completedUnits: 5,
    unitCount: 5
  }),
  buildingRow({
    id: 4,
    code: 'L43010320701',
    name: '洋湖天序',
    district: '岳麓区',
    address: '洋湖大道与连山路交汇处',
    attr: '普通楼盘',
    company: '长沙洋湖店',
    creator: '李四',
    designUnits: 6,
    buildingUnits: 6,
    completedUnits: 6,
    unitCount: 6
  }),
  buildingRow({
    id: 3,
    code: 'L43010220705',
    name: '龙湖春江曜园',
    alias: '春江曜园',
    source: 'AI',
    district: '天心区',
    address: '湘江中路与殷家冲路交汇处',
    type: '精装',
    company: '长沙芙蓉店',
    designUnits: 14,
    buildingUnits: 14,
    completedUnits: 14,
    unitCount: 14
  })
]

/** 与 PC `BUILDING_PROFILE_DEFAULT` 一致 */
export const BUILDING_PROFILE_DEFAULT = {
  propertyCategory: '普通住宅',
  buildingCategory: '板楼',
  propertyYears: '普通住宅为70年',
  ringRoad: '二至三环',
  developer: '长沙润湘置业开发有限公司',
  landArea: '50723.67m²',
  floorArea: '106519.71m²',
  households: '846户',
  plotRatio: '2.1',
  buildingCount: '19栋',
  propertyCompany: '暂无资料',
  propertyFee: '暂无资料',
  parkingSpaces: '794个',
  parkingNote: '车位配比：0.85',
  floorStatus: '13栋高层，6栋小高层'
}

const unitRow = (partial) => ({
  status: '在售',
  mediaTags: ['平面图', '毛坯', '效果', '平面'],
  ...partial
})

/** 与 PC `adminPlatformSeed.js` · 中铁岭南府等 UUID 楼盘户型同源 */
export const LINGNAN_BUILDING_ID = 'fede4cb1-ca9f-4fe1-88cf-fd926f667e9f'
const lingnanPlan = (file) => `/public/estate-units/${LINGNAN_BUILDING_ID}/${file}.png`

export const BUILDING_MASTER_PLANS = {
  [LINGNAN_BUILDING_ID]: `/public/estate-units/${LINGNAN_BUILDING_ID}/master.png`
}

export const BUILDING_UNIT_SEED = [
  unitRow({
    id: 'ln-1',
    buildingId: LINGNAN_BUILDING_ID,
    rooms: 4,
    label: '四居',
    title: '望山II',
    layout: '四室两厅两卫',
    area: '140㎡（建面）',
    image: lingnanPlan('1')
  }),
  unitRow({
    id: 'ln-2',
    buildingId: LINGNAN_BUILDING_ID,
    rooms: 4,
    label: '四居',
    title: '望山I',
    layout: '四室两厅两卫',
    area: '134㎡（建面）',
    image: lingnanPlan('2')
  }),
  unitRow({
    id: 'ln-3',
    buildingId: LINGNAN_BUILDING_ID,
    rooms: 3,
    label: '三居',
    title: '入画II',
    layout: '三室两厅两卫',
    area: '112㎡（建面）',
    image: lingnanPlan('3')
  }),
  unitRow({
    id: 'ln-4',
    buildingId: LINGNAN_BUILDING_ID,
    rooms: 3,
    label: '三居',
    title: '入画II 空间分布',
    layout: '三室两厅两卫',
    area: '112㎡（建面）',
    image: lingnanPlan('4')
  }),
  unitRow({
    id: 'ln-5',
    buildingId: LINGNAN_BUILDING_ID,
    rooms: 4,
    label: '四居',
    title: '望山II D户型平面',
    layout: '四室两厅两卫',
    area: '140㎡（建面）',
    image: lingnanPlan('5')
  }),
  unitRow({
    id: 'ln-6',
    buildingId: LINGNAN_BUILDING_ID,
    rooms: 3,
    label: '三居',
    title: '入画II 平面图',
    layout: '三室两厅两卫',
    area: '112㎡（建面）',
    image: lingnanPlan('6')
  }),
  unitRow({
    id: 1,
    buildingId: 0,
    rooms: 1,
    label: '一居',
    title: '建面30㎡户型',
    layout: '1室1厅1卫',
    area: '30.00㎡（建面）'
  }),
  unitRow({
    id: 2,
    buildingId: 0,
    rooms: 2,
    label: '二居',
    title: '建面86㎡户型',
    layout: '2室2厅1卫',
    area: '86.00㎡（建面）'
  }),
  unitRow({
    id: 3,
    buildingId: 0,
    rooms: 3,
    label: '三居',
    title: '建面120㎡户型',
    layout: '3室2厅2卫',
    area: '120.00㎡（建面）'
  }),
  unitRow({
    id: 4,
    buildingId: 0,
    rooms: 4,
    label: '四居',
    title: '建面143㎡户型',
    layout: '4室2厅2卫',
    area: '143.00㎡（建面）'
  }),
  unitRow({
    id: 5,
    buildingId: 0,
    rooms: 2,
    label: '二居',
    title: '建面96㎡户型',
    layout: '2室2厅1卫',
    area: '96.00㎡（建面）'
  }),
  unitRow({
    id: 6,
    buildingId: 0,
    rooms: 3,
    label: '三居',
    title: '建面180㎡户型',
    layout: '4室2厅2卫',
    area: '180.00㎡（建面）'
  })
]

/** buildingId 2 = 中海·寰宇未来；0 = 其他楼盘回退演示 */
/** 与 PC `adminPlatformSeed.js` 扫楼选项一致 */
export const SWEEP_LAYOUT_OPTIONS = [
  '1房1厅',
  '2房一厅',
  '3房2厅',
  '3房两厅',
  '4房2厅',
  '4房两厅',
  '公寓',
  '别墅',
  '复式',
  '其他'
]

export const SWEEP_DECOR_DECORATED = 'X (已装修)'

export const SWEEP_DECOR_OPTIONS = [
  '√ (已选鸿扬)',
  '跟进中（有资源）',
  '跟进中（无资源）',
  SWEEP_DECOR_DECORATED
]

/** 仅「已装修」需选择竞品公司 */
export function sweepDecorRequiresCompetitor(decorStatus) {
  return String(decorStatus || '').trim() === SWEEP_DECOR_DECORATED
}

export const SWEEP_COMPETITOR_OPTIONS = ['点石', '名匠', '千思', '创意', '丽尔曼顿', '其他']

export const SWEEP_DEFAULT_SITUATION = {
  '√ (已选鸿扬)': '鸿扬',
  '跟进中（有资源）': '未装修',
  '跟进中（无资源）': '未装修',
  'X (已装修)': '竞品名称'
}

export const BUILDING_SWEEP_BLOCK_SEED = [
  {
    id: 'bsb-1',
    buildingId: 2,
    estate: '中海·寰宇未来',
    buildingNo: '1栋',
    unitNo: '1单元',
    floorCount: 21,
    unitsPerFloor: 4,
    floorCountDisplay: '21楼层',
    unitsPerFloorDisplay: '4',
    remark: '5楼以下是商铺',
    createdBy: '张三',
    createdAt: '2026.12.22 15:34:48',
    filledAt: '2026.12.22 15:34:48'
  },
  {
    id: 'bsb-2',
    buildingId: 2,
    estate: '中海·寰宇未来',
    buildingNo: '1栋',
    unitNo: '2单元',
    floorCount: 21,
    unitsPerFloor: 4,
    floorCountDisplay: '21楼层',
    unitsPerFloorDisplay: '4',
    remark: '5楼以下是商铺',
    createdBy: '张三',
    createdAt: '2026.12.22 15:34:48',
    filledAt: '2026.12.22 15:34:48'
  },
  {
    id: 'bsb-3',
    buildingId: 2,
    estate: '中海·寰宇未来',
    buildingNo: '1栋',
    unitNo: '3单元',
    floorCount: 21,
    unitsPerFloor: 4,
    floorCountDisplay: '21楼层',
    unitsPerFloorDisplay: '4',
    remark: '5楼以下是商铺',
    createdBy: '张三',
    createdAt: '2026.12.22 15:34:48',
    filledAt: '2026.12.22 15:34:48'
  }
]

/** 房源动态记录（无演示种子，由业务录入） */
export const BUILDING_SWEEP_SEED = []

/** 与 PC `PRODUCT_PLAN_SEED` 同源 */
export const PRODUCT_PLAN_SEED = [
  {
    id: 1,
    buildingId: 4,
    estate: '洋湖天序',
    province: '湖南省',
    city: '长沙市',
    district: '岳麓区',
    layout: '4居',
    fileName: '长沙洋湖天序2栋303.PPT',
    state: '上传成功',
    uploader: '张三',
    uploadedAt: '2026-11-24 11:12:12'
  },
  {
    id: 2,
    buildingId: 2,
    estate: '中海·寰宇未来',
    province: '湖南省',
    city: '长沙市',
    district: '雨花区',
    layout: '三居',
    fileName: '长沙·中海寰宇未来.PPT',
    state: '上传成功',
    uploader: '张三',
    uploadedAt: '2026-11-22 09:30:00'
  },
  {
    id: 3,
    buildingId: 0,
    estate: '',
    province: '湖南省',
    city: '长沙市',
    district: '—',
    layout: '—',
    fileName: '楼盘整体产品方案.PPT',
    state: '上传成功',
    uploader: '张三',
    uploadedAt: '2026-11-24 11:12:12'
  }
]

export const BUILDING_NEWS_SEED = [
  {
    id: 1,
    buildingId: 2,
    author: '张三·长沙芙蓉店·家装顾问',
    publishedAt: '2026-11-06 14:20:20',
    content: '',
    state: '已发布',
    hasMedia: true
  },
  {
    id: 2,
    buildingId: 2,
    author: '张三·长沙芙蓉店·家装顾问',
    publishedAt: '2026-10-06 14:20:20',
    content: '',
    state: '已发布',
    hasMedia: true
  },
  {
    id: 101,
    buildingId: 0,
    author: '李四·长沙河西店·设计顾问',
    publishedAt: '2026-11-05 10:08:15',
    content: '样板间开放，欢迎预约参观。',
    state: '已发布',
    hasMedia: true
  }
]

const unitGalleryFolder = (partial) => ({
  buildingId: 0,
  ...partial
})

/** 与 PC 户型图库 localStorage 结构一致；`estate` 用于 API 楼盘名匹配 */
export const UNIT_GALLERY_SEED = [
  unitGalleryFolder({
    id: 'ug-xfz-1',
    estate: '新芙蓉之都',
    buildingNo: '1',
    roomNo: '202',
    area: '236',
    name: '1栋202室-236㎡'
  }),
  unitGalleryFolder({
    id: 'ug-xfz-2',
    estate: '新芙蓉之都',
    buildingNo: '1',
    roomNo: '303',
    area: '236',
    name: '1栋303室-236㎡'
  }),
  unitGalleryFolder({
    id: 'ug-xfz-3',
    estate: '新芙蓉之都',
    buildingNo: '1',
    roomNo: '404',
    area: '236',
    name: '1栋404室-236㎡'
  })
]

export const UNIT_GALLERY_IMAGE_SEED = [
  {
    id: 'ugi-xfz-1a',
    folderId: 'ug-xfz-1',
    buildingId: 0,
    materialType: '毛坯图',
    space: '客厅',
    name: 'IMG_20261011_001.jpg-客厅',
    url: '/subpages/buildings/static/master-plan-demo.png',
    uploadedAt: '2026.10.11',
    uploader: '张三'
  },
  {
    id: 'ugi-xfz-1b',
    folderId: 'ug-xfz-1',
    buildingId: 0,
    materialType: '毛坯图',
    space: '主卧',
    name: 'IMG_20261011_002.jpg-主卧',
    url: '/subpages/buildings/static/master-plan-demo.png',
    uploadedAt: '2026.10.11',
    uploader: '张三'
  }
]

/** 与 PC `WIKI_FILE_SEED` 一致（API 不可用时的演示回退） */
export const WIKI_FILE_SEED = [
  { id: 1, name: '品牌介绍.word', type: 'word', sourceName: '品牌介绍.word', uploader: '张三', uploadedAt: '2026-10-08 09:12:00' },
  { id: 2, name: '管控优势.pdf', type: 'pdf', sourceName: '管控优势.pdf', uploader: '李四', uploadedAt: '2026-10-09 14:20:00' },
  { id: 3, name: '设计优势.word', type: 'word', sourceName: '设计优势.word', uploader: '王工', uploadedAt: '2026-10-11 11:05:00' },
  { id: 4, name: '材料优势.pdf', type: 'pdf', sourceName: '材料优势.pdf', uploader: '张三', uploadedAt: '2026-10-12 16:30:00' },
  { id: 5, name: '工艺优势.word', type: 'word', sourceName: '工艺优势.word', uploader: '张三', uploadedAt: '2026-10-15 10:18:00' },
  { id: 6, name: '售后优势.pdf', type: 'pdf', sourceName: '售后优势.pdf', uploader: '客服中心', uploadedAt: '2026-10-18 08:45:00' }
]

export const WIKI_SEED = [
  {
    id: 1,
    title: '毛坯房验房标准与 18 项清单',
    category: '装修知识',
    tags: ['验房', '毛坯'],
    views: 3826,
    state: '已发布',
    author: '王工',
    updatedAt: '2026-11-06',
    favorite: true,
    summary:
      '毛坯交付是家装的第一道门槛，涵盖入户门、墙面、地面到水电强弱电的 18 个检查点，一线可按本清单逐项打勾。'
  },
  {
    id: 2,
    title: '120㎡三居焕新改造 5 种常见布局',
    category: '设计方案',
    tags: ['户型', '改造'],
    views: 2954,
    state: '已发布',
    author: '李设计师',
    updatedAt: '2026-11-05',
    favorite: false,
    summary: '针对常见 120㎡ 三居室，从动静分区、餐厨一体到收纳动线给出 5 种可落地的平面思路。'
  },
  {
    id: 3,
    title: '全屋定制板材环保等级选型指南',
    category: '材料工艺',
    tags: ['板材', '环保'],
    views: 2108,
    state: '已发布',
    author: '赵六',
    updatedAt: '2026-11-04',
    favorite: false,
    summary: 'E0、E1、ENF 各等级差异与鸿扬选材红线，方便设计师与客户沟通。'
  }
]