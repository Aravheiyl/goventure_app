import {
  apiCustomTourAction,
  apiGenerateTripItinerary,
  apiListCustomTours,
  apiListTrips,
  apiSaveTrip,
  CustomTripDay,
  SaveTripParams,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

/** Client-only: generates a starter day-by-day itinerary from trip preferences. */
export async function generateTripItinerary(params: {
  destination: string;
  dateFrom: string;
  dateTo: string;
  travelStyle: string;
  accommodation: string;
  interests: string[];
}): Promise<CustomTripDay[]> {
  const token = await getStoredToken();
  const { itinerary } = await apiGenerateTripItinerary(token, params);
  return itinerary;
}

/** Client-only: save a draft, or submit for admin review. */
export async function saveTrip(params: SaveTripParams) {
  const token = await getStoredToken();
  return apiSaveTrip(token, params);
}

/** Client-only: lists this client's own personalized trip requests. */
export async function listMyTrips() {
  const token = await getStoredToken();
  const { trips } = await apiListTrips(token);
  return trips;
}

/** Admin-only: the full custom-trip review queue. */
export async function listCustomTours() {
  const token = await getStoredToken();
  return apiListCustomTours(token);
}

/** Admin-only: start_review / approve / deny. */
export async function customTourAction(params: { action: 'start_review' | 'approve' | 'deny'; tripId: number; reason?: string }) {
  const token = await getStoredToken();
  return apiCustomTourAction(token, params);
}
