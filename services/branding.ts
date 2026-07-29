import {
  apiGetBranding,
  apiRemoveBrandingLogo,
  apiUpdateBranding,
  apiUploadBrandingLogo,
  CompanyBrandingUpdate,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

/** Admin-only (both admin and staff sub-roles). */
export async function getBranding() {
  const token = await getStoredToken();
  const { branding } = await apiGetBranding(token);
  return branding;
}

/** Admin-only (both admin and staff sub-roles). */
export async function updateBranding(update: CompanyBrandingUpdate) {
  const token = await getStoredToken();
  const { branding } = await apiUpdateBranding(token, update);
  return branding;
}

/** Admin-only (both admin and staff sub-roles). */
export async function uploadBrandingLogo(fileUri: string) {
  const token = await getStoredToken();
  const { branding } = await apiUploadBrandingLogo(token, fileUri);
  return branding;
}

/** Admin-only (both admin and staff sub-roles). */
export async function removeBrandingLogo() {
  const token = await getStoredToken();
  const { branding } = await apiRemoveBrandingLogo(token);
  return branding;
}
