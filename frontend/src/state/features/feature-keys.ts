/** Mirror of backend config/features.js. Root switches these on/off per subscription, per restaurant or for everyone. */
export const FEATURE = {
  waiter: 'waiter', kitchen: 'kitchen', support: 'support', notifications: 'notifications',
  adminFloor: 'admin.floor', adminRestaurant: 'admin.restaurant', adminTables: 'admin.tables', adminMenu: 'admin.menu',
  adminCategories: 'admin.categories', adminKitchens: 'admin.kitchens', adminStaff: 'admin.staff', adminDevices: 'admin.devices',
  reportsAnalytics: 'reports.analytics', reportsAnalyticsAdvanced: 'reports.analytics_advanced', reportsHistory: 'reports.history', reportsDeleted: 'reports.deleted', reportsDailyEmail: 'reports.daily_email',
  exportGstr1: 'export.gstr1', exportGstr3b: 'export.gstr3b', exportGstr9: 'export.gstr9', exportRevenue: 'export.revenue',
  backupDownload: 'backup.download', backupRestore: 'backup.restore', backupReset: 'backup.reset',
  kiosk: 'kiosk', parcel: 'parcel', menuTransfer: 'menu.transfer', paymentEdit: 'orders.payment_edit', deleteRecords: 'orders.delete_records', lateBill: 'orders.late_bill', billStyles: 'bills.styles', inventoryCounts: 'inventory.counts', inventoryStock: 'inventory.stock', inventoryAnalytics: 'inventory.analytics', inventoryRecipes: 'inventory.recipes', printHelper: 'print.helper', exportInventory: 'export.inventory',
} as const;

export type FeatureKey = typeof FEATURE[keyof typeof FEATURE];

const some = (...keys: FeatureKey[]): ReadonlyArray<FeatureKey> => keys;

/** The features behind each top-level screen: the screen is shown while ANY of them is on. (Notifications are a bell, not a screen.) */
export const SCREEN_FEATURES = {
  waiter: some(FEATURE.waiter),
  kitchen: some(FEATURE.kitchen),
  support: some(FEATURE.support),
  admin: some(FEATURE.adminFloor, FEATURE.adminRestaurant, FEATURE.adminTables, FEATURE.adminMenu, FEATURE.adminCategories, FEATURE.adminKitchens, FEATURE.adminStaff, FEATURE.adminDevices, FEATURE.billStyles),
  reports: some(FEATURE.reportsAnalytics, FEATURE.reportsHistory, FEATURE.reportsDeleted),
  inventory: some(FEATURE.inventoryStock),
  export: some(FEATURE.exportGstr1, FEATURE.exportGstr3b, FEATURE.exportGstr9, FEATURE.exportRevenue),
  backup: some(FEATURE.backupDownload, FEATURE.backupRestore, FEATURE.backupReset),
} as const;
