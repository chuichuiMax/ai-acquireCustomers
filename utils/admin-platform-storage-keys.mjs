/** 与 PC `adminPlatformStore` localStorage key 一致（独立文件，避免与 store/bundle 循环引用） */
export const ADMIN_PLATFORM_STORAGE_KEYS = Object.freeze({
  buildings: 'cs-admin-platform-buildings-v2',
  wiki: 'cs-admin-platform-wiki-v1',
  wikiFavorites: 'cs-admin-platform-wiki-fav-v1',
  wikiFiles: 'cs-admin-platform-wiki-files-v1',
  buildingNews: 'cs-admin-platform-building-news-v1',
  buildingNewsMedia: 'cs-admin-platform-building-news-media-v1',
  plans: 'cs-admin-platform-plans-v1',
  buildingSweeps: 'cs-admin-platform-building-sweeps-v1',
  buildingSweepBlocks: 'cs-admin-platform-building-sweep-blocks-v1',
  unitGalleries: 'cs-admin-platform-unit-galleries-v1',
  unitGalleryImages: 'cs-admin-platform-unit-gallery-images-v1',
  unitGalleryLinks: 'cs-admin-platform-unit-gallery-links-v1',
  deletedRowIds: 'cs-admin-platform-deleted-row-ids-v1',
  platformSettings: 'cs-admin-platform-settings-v1'
})