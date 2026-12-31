export const ROUTES = {
  root: '/root',
  pair: '/pair',
  kioskPrefix: '/kiosk',
  readyPrefix: '/ready',
} as const;

export const readyPath = (token: string): string => `${ROUTES.readyPrefix}/${token}`;
export const kioskPath = (token: string): string => `${ROUTES.kioskPrefix}/${token}`;
