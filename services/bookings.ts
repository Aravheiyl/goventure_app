import {
  apiCreateBooking,
  apiGetBooking,
  apiGetBookingCalendar,
  apiGetBookingPrefill,
  apiListBookings,
  apiUpdateBookingStatus,
  BookingStatus,
  NewBookingParams,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

/** Client-only. Everything the booking wizard needs before the client fills anything in. */
export async function getBookingPrefill() {
  const token = await getStoredToken();
  return apiGetBookingPrefill(token);
}

export async function createBooking(params: NewBookingParams) {
  const token = await getStoredToken();
  const { booking } = await apiCreateBooking(token, params);
  return booking;
}

/** Client: only their own bookings. Admin: every booking. */
export async function listBookings() {
  const token = await getStoredToken();
  const { bookings } = await apiListBookings(token);
  return bookings;
}

export async function getBooking(bookingId: number) {
  const token = await getStoredToken();
  const { booking } = await apiGetBooking(token, bookingId);
  return booking;
}

/** Admin-only: bookings for one calendar month, grouped by eta-derived day, with a summary and popular tours. */
export async function getBookingCalendar(month: number, year: number) {
  const token = await getStoredToken();
  return apiGetBookingCalendar(token, month, year);
}

/** Admin-only: update a booking's status, its internal note, and/or record a payment.
 * pay_status is always derived server-side from paidAmount vs. the booking's total. */
export async function updateBookingStatus(
  bookingId: number,
  params: { status?: BookingStatus; note?: string; paidAmount?: number; reason?: string; commissionAmount?: number | null },
) {
  const token = await getStoredToken();
  const { booking } = await apiUpdateBookingStatus(token, { bookingId, ...params });
  return booking;
}
