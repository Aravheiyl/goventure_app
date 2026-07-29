import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * The 9 toggleable/reorderable dashboard chart panels — mirrors the
 * website's Customize Dashboard modal exactly (its `data-panel-key` set).
 * Stat cards, Recent Bookings, and Recent Activities are always shown and
 * aren't part of this set, matching the website.
 *
 * Key spellings intentionally match the backend's `panelInsights` object
 * keys (see dashboard-admin.php's generatePanelInsights()) so a panel's
 * insight callout can be looked up with the same key, no translation table.
 */
export type DashboardPanelKey =
  | 'bookingTrends'
  | 'destinations'
  | 'heatmap'
  | 'peakHours'
  | 'revenue'
  | 'bookingStatus'
  | 'bookingsMap'
  | 'reviews'
  | 'revenueVsCommission';

export const DASHBOARD_PANEL_LABELS: Record<DashboardPanelKey, string> = {
  bookingTrends: 'Booking Trends',
  destinations: 'Destination Popularity',
  heatmap: 'Bookings Heatmap',
  peakHours: 'Peak Booking Hours',
  revenue: 'Revenue Breakdown',
  bookingStatus: 'Booking Status',
  bookingsMap: 'Bookings by Destination',
  reviews: 'Reviews',
  revenueVsCommission: 'Revenue vs Commission Profit',
};

export const DEFAULT_PANEL_ORDER: DashboardPanelKey[] = [
  'bookingTrends',
  'destinations',
  'heatmap',
  'peakHours',
  'revenue',
  'bookingStatus',
  'bookingsMap',
  'reviews',
  'revenueVsCommission',
];

export type DashboardPanelPrefs = { order: DashboardPanelKey[]; hidden: DashboardPanelKey[] };

const STORAGE_KEY = 'gv_dashboard_panel_prefs';
const DEFAULT_PREFS: DashboardPanelPrefs = { order: DEFAULT_PANEL_ORDER, hidden: [] };
const VALID_KEYS = new Set<string>(DEFAULT_PANEL_ORDER);

function sanitize(prefs: { order?: unknown; hidden?: unknown } | null): DashboardPanelPrefs {
  const rawOrder = Array.isArray(prefs?.order) ? (prefs!.order as unknown[]) : [];
  const order = rawOrder.filter((k): k is DashboardPanelKey => typeof k === 'string' && VALID_KEYS.has(k));
  // Any panel key missing from a stored order (e.g. added after an app update) is appended at the end, so it isn't silently lost.
  const missing = DEFAULT_PANEL_ORDER.filter((k) => !order.includes(k));

  const rawHidden = Array.isArray(prefs?.hidden) ? (prefs!.hidden as unknown[]) : [];
  const hidden = rawHidden.filter((k): k is DashboardPanelKey => typeof k === 'string' && VALID_KEYS.has(k));

  return { order: [...order, ...missing], hidden };
}

/** Mirrors the website's `localStorage` prefs 1:1 as a device-local, non-backend preference (no API endpoint — same architecture as the site). */
export async function loadDashboardPanelPrefs(): Promise<DashboardPanelPrefs> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return sanitize(JSON.parse(raw));
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function saveDashboardPanelPrefs(prefs: DashboardPanelPrefs): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
}

export async function resetDashboardPanelPrefs(): Promise<DashboardPanelPrefs> {
  await AsyncStorage.removeItem(STORAGE_KEY);
  return DEFAULT_PREFS;
}
