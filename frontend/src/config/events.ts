/** Socket.IO event names (backend contract). */
export const EVENTS = {
  newOrder: 'new_order',
  orderUpdated: 'order_updated',
  orderAdditions: 'order_additions',
  orderDelivered: 'order_delivered',
  orderClosed: 'order_closed',
  orderItemCancelled: 'order_item_cancelled',
  orderRoundCancelled: 'order_round_cancelled',
  tablesUpdated: 'tables_updated',
  tablesMoved: 'tables_moved',
  printJob: 'print_job',
  menuUpdated: 'menu_updated',
  inventoryUpdated: 'inventory_updated',
  categoriesUpdated: 'categories_updated',
  settingsUpdated: 'settings_updated',
  featuresUpdated: 'features_updated',
  notificationsUpdated: 'notifications_updated',
  kitchensUpdated: 'kitchens_updated',
  billRequested: 'bill_requested',
  /** Leak Guard: something the owner asked to be told about happened (sent to admins only). */
  leakAlert: 'leak_alert',
} as const;

export type EventName = typeof EVENTS[keyof typeof EVENTS];

export const CLIENT_EVENTS = { joinStaff: 'join_staff', leaveStaff: 'leave_staff' } as const;

/** Window events used to cross layer boundaries without importing UI from api/. */
export const WINDOW_EVENTS = {
  deviceLost: 'pos-device-lost',
  staffRequired: 'pos-staff-required',
  rootAuthLost: 'root-auth-lost',
  forbidden: 'pos-forbidden',
  featureDisabled: 'pos-feature-disabled',
  subscriptionEnded: 'pos-subscription-ended',
  /** The server wants a fresh admin PIN for a locked area (its grant expired or the server restarted). */
  adminPinRequired: 'pos-admin-pin-required',
} as const;
