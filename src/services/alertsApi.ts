// mock only until the backend has alerts (TODO(backend), see alertTypes)

import type { AlertsApi } from './alertTypes';
import { mockAlertsApi } from './mock/alertsMock';

export * from './alertTypes';

export const alertsApi: AlertsApi = mockAlertsApi;

/** the bell and the lists hear about read changes made anywhere */
const EVENT = 'glyfa:alerts-changed';
export const announceAlertsChanged = () => window.dispatchEvent(new Event(EVENT));
export function onAlertsChanged(listener: () => void) {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
