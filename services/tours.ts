import {
  apiCreateTour,
  apiCreateTourReview,
  apiGetTourDetail,
  apiListAdminClients,
  apiListTours,
  apiUpdateTour,
  TourFormParams,
  TourReviewAspects,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

export async function listTours() {
  const { tours } = await apiListTours();
  return tours;
}

export function getTourDetail(tourId: number) {
  return apiGetTourDetail(tourId);
}

export async function submitTourReview(params: {
  tourId: number;
  bookingReference?: string;
  rating: number;
  aspects: TourReviewAspects;
  text: string;
  photoUris: string[];
}) {
  const token = await getStoredToken();
  const { review } = await apiCreateTourReview(token, params);
  return review;
}

/** Admin-only: publishes a new tour package with its full itinerary/inclusions/discounts/dates. */
export async function createTour(params: TourFormParams) {
  const token = await getStoredToken();
  const { tour } = await apiCreateTour(token, params);
  return tour;
}

/** Admin-only: updates an existing tour package, fully replacing its itinerary/inclusions/discounts/dates. */
export async function updateTour(tourId: number, params: TourFormParams) {
  const token = await getStoredToken();
  const { tour } = await apiUpdateTour(token, tourId, params);
  return tour;
}

/** Admin-only: lists active clients for the "custom tour" client picker. */
export async function listAdminClients(search?: string) {
  const token = await getStoredToken();
  const { clients } = await apiListAdminClients(token, search);
  return clients;
}
