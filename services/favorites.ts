import { apiListFavorites, apiToggleFavorite } from '@/services/api';
import { getStoredToken } from '@/services/auth';

export async function listFavoriteTourIds() {
  const token = await getStoredToken();
  const { tourIds } = await apiListFavorites(token);
  return tourIds;
}

/** Toggles a tour's favorited state and returns whether it's now favorited. */
export async function toggleFavorite(tourId: number) {
  const token = await getStoredToken();
  const { favorited } = await apiToggleFavorite(token, tourId);
  return favorited;
}
