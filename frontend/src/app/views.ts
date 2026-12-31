import { ComponentType, LazyExoticComponent, lazy } from 'react';
import type { Role } from 'config/constants';
import { FeatureKey, SCREEN_FEATURES } from 'state/features/feature-keys';

export interface ViewDef {
  key: string;
  label: string;
  roles: ReadonlyArray<Role>;
  /** Requires the admin PIN when the admin lock is enabled. */
  adminLocked?: boolean;
  /** The screen is shown while ANY of these features is on (root can switch them off). */
  features: ReadonlyArray<FeatureKey>;
  Component: ComponentType | LazyExoticComponent<ComponentType>;
}

/** One loader per screen. A screen is only downloaded when first opened, so `preloadViews` fetches them early (see below). */
const LOADERS: Record<string, () => Promise<{ default: ComponentType }>> = {
  waiter: () => import('features/waiter/components/WaiterView'),
  admin: () => import('features/admin/components/AdminView'),
  kitchen: () => import('features/kitchen/components/KitchenView'),
  pass: () => import('features/pass/PassView'),
  reports: () => import('features/reports/components/ReportsView'),
  inventory: () => import('features/inventory/components/InventoryView'),
  export: () => import('features/export/components/ExportView'),
  backup: () => import('features/backup/components/BackupView'),
  bugreport: () => import('features/support/components/BugReportView'),
};
const Waiter = lazy(LOADERS.waiter);
const Admin = lazy(LOADERS.admin);
const Kitchen = lazy(LOADERS.kitchen);
const Pass = lazy(LOADERS.pass);
const Reports = lazy(LOADERS.reports);
const Inventory = lazy(LOADERS.inventory);
const Export = lazy(LOADERS.export);
const Backup = lazy(LOADERS.backup);
const Support = lazy(LOADERS.bugreport);

/** Adding a screen = one feature folder + one line here (+ its key in state/features/feature-keys.ts and the backend registry). */
export const VIEWS: ReadonlyArray<ViewDef> = [
  { key: 'waiter', label: 'Waiter', roles: ['admin', 'supervisor', 'waiter'], features: SCREEN_FEATURES.waiter, Component: Waiter },
  { key: 'kitchen', label: 'Kitchen', roles: ['admin', 'kitchen'], features: SCREEN_FEATURES.kitchen, Component: Kitchen },
  { key: 'pass', label: 'Pass', roles: ['admin', 'kitchen'], features: SCREEN_FEATURES.kitchen, Component: Pass },
  { key: 'admin', label: 'Admin', roles: ['admin'], adminLocked: true, features: SCREEN_FEATURES.admin, Component: Admin },
  { key: 'reports', label: 'Reports', roles: ['admin'], features: SCREEN_FEATURES.reports, Component: Reports },
  { key: 'inventory', label: 'Inventory', roles: ['admin', 'supervisor', 'waiter', 'kitchen'], features: SCREEN_FEATURES.inventory, Component: Inventory },
  { key: 'export', label: 'Export', roles: ['admin'], adminLocked: true, features: SCREEN_FEATURES.export, Component: Export },
  { key: 'backup', label: 'Backup', roles: ['admin'], adminLocked: true, features: SCREEN_FEATURES.backup, Component: Backup },
  { key: 'bugreport', label: 'Ticket', roles: ['admin', 'supervisor', 'waiter', 'kitchen'], features: SCREEN_FEATURES.support, Component: Support },
];

export const viewsForRole = (role: Role): ViewDef[] => VIEWS.filter(v => v.roles.includes(role));

/**
 * Downloads every screen this role can open while the internet works, so none of them first needs the internet later.
 * Code only, no data. A failure is ignored: the screen will simply load when it is opened.
 */
export const preloadViews = (role: Role): Promise<unknown> => Promise.allSettled(viewsForRole(role).map(v => LOADERS[v.key]()));
