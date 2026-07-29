import {
  AdminDashboardFilters,
  apiGetAdminDashboard,
  apiGetClientDashboard,
  DashboardExportParams,
  dashboardExportUrl,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

/** Admin-only. Mirrors the website's dashboard slicer bar (date range, destination, tour, booking/payment status). */
export async function getAdminDashboard(filters: AdminDashboardFilters = {}) {
  const token = await getStoredToken();
  return apiGetAdminDashboard(token, filters);
}

/** Admin-only. Resolves the current token into a downloadable Analytics Report file URL. */
export async function getDashboardExportUrl(params: DashboardExportParams) {
  const token = await getStoredToken();
  return dashboardExportUrl(token, params);
}

/** Client-only. Stat cards + drill-downs, favorites, recommended tours, and the next upcoming trip. */
export async function getClientDashboard() {
  const token = await getStoredToken();
  return apiGetClientDashboard(token);
}
