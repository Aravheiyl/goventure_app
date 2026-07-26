import { DocRequirement } from '@/components/admin/documents-data';

export const CLIENT_NAME = 'Juan Dela Cruz';
export const CLIENT_EMAIL = 'juan.delacruz@email.com';

export type ClientBookingStatus = 'upcoming' | 'completed' | 'cancelled';
export type ClientPayStatus = 'Fully Paid' | 'Partially Paid' | 'Pending';

export type ReviewAspectRatings = {
  service: number;
  itinerary: number;
  accommodation: number;
  valueForMoney: number;
};

export type ClientBooking = {
  id: string;
  tourId: number;
  destination: string;
  dates: string;
  departureISO?: string;
  guests: string;
  estTotal: number;
  paidAmount: number;
  status: ClientBookingStatus;
  payMode: string;
  payStatus: ClientPayStatus;
  createdAt: string;
  hasReview: boolean;
  reviewRating?: number;
  reviewAspects?: ReviewAspectRatings;
  reviewText?: string;
  reviewPhotos?: string[];
};

// Seed bookings for the signed-in demo client (Juan Dela Cruz). New bookings
// made through the "Book Now" flow are unshifted onto this array so the
// Bookings tab reflects them the next time it mounts.
export const CLIENT_BOOKINGS: ClientBooking[] = [
  {
    id: 'GV-2026-00198',
    tourId: 5,
    destination: 'Cebu Island Hop',
    dates: 'Jul 28 – Jul 31, 2026',
    departureISO: '2026-07-28',
    guests: '1 Adult',
    estTotal: 13200,
    paidAmount: 0,
    status: 'upcoming',
    payMode: 'Maya',
    payStatus: 'Pending',
    createdAt: 'Jul 10, 2026',
    hasReview: false,
  },
  {
    id: 'GV-2026-00231',
    tourId: 3,
    destination: 'Palawan Explorer',
    dates: 'Aug 5 – Aug 10, 2026',
    departureISO: '2026-08-05',
    guests: '2 Adults',
    estTotal: 37800,
    paidAmount: 18900,
    status: 'upcoming',
    payMode: 'GCash',
    payStatus: 'Partially Paid',
    createdAt: 'Jul 2, 2026',
    hasReview: false,
  },
  {
    id: 'GV-2026-00104',
    tourId: 2,
    destination: 'Boracay Getaway',
    dates: 'Mar 12 – Mar 15, 2026',
    guests: '2 Adults, 1 Child',
    estTotal: 34100,
    paidAmount: 34100,
    status: 'completed',
    payMode: 'Bank Transfer',
    payStatus: 'Fully Paid',
    createdAt: 'Feb 20, 2026',
    hasReview: true,
    reviewRating: 5,
    reviewAspects: { service: 5, itinerary: 5, accommodation: 4, valueForMoney: 5 },
    reviewText: 'Amazing trip! The beaches were stunning and our guide was incredibly helpful throughout the whole stay.',
  },
  {
    id: 'GV-2025-00076',
    tourId: 1,
    destination: 'Bali Adventure',
    dates: 'Dec 10 – Dec 14, 2025',
    guests: '2 Adults',
    estTotal: 29000,
    paidAmount: 29000,
    status: 'completed',
    payMode: 'GCash',
    payStatus: 'Fully Paid',
    createdAt: 'Nov 28, 2025',
    hasReview: false,
  },
  {
    id: 'GV-2026-00087',
    tourId: 4,
    destination: 'Baguio Highlands',
    dates: 'Jan 18 – Jan 20, 2026',
    guests: '2 Adults',
    estTotal: 17000,
    paidAmount: 5000,
    status: 'cancelled',
    payMode: 'GCash',
    payStatus: 'Partially Paid',
    createdAt: 'Jan 3, 2026',
    hasReview: false,
  },
];

export function addClientBooking(booking: ClientBooking) {
  CLIENT_BOOKINGS.unshift(booking);
}

/** Records the client's rating/comment for a completed booking. */
export function submitBookingReview(
  bookingId: string,
  review: { rating: number; aspects: ReviewAspectRatings; text: string; photos: string[] },
) {
  const booking = CLIENT_BOOKINGS.find((b) => b.id === bookingId);
  if (!booking) return;
  booking.hasReview = true;
  booking.reviewRating = review.rating;
  booking.reviewAspects = review.aspects;
  booking.reviewText = review.text;
  booking.reviewPhotos = review.photos;
}

export function nextBookingCode(): string {
  const year = new Date().getFullYear();
  const seq = String(1000 + CLIENT_BOOKINGS.length + 1).slice(-5);
  return `GV-${year}-${seq}`;
}

export const DEPARTURE_DATE_OPTIONS = [
  'Aug 5 – Aug 10, 2026',
  'Aug 19 – Aug 24, 2026',
  'Sep 2 – Sep 7, 2026',
];

export const PAY_MODE_OPTIONS = ['GCash', 'Maya', 'Bank Transfer'] as const;

export type ClientProfile = {
  name: string;
  email: string;
  initials: string;
  contactNumber: string;
  address: string;
  emergencyContactName: string;
  emergencyContactNumber: string;
  memberSince: string;
};

export const CLIENT_PROFILE: ClientProfile = {
  name: CLIENT_NAME,
  email: CLIENT_EMAIL,
  initials: 'JD',
  contactNumber: '0917 555 2048',
  address: 'Marikina City, Metro Manila',
  emergencyContactName: 'Maria Dela Cruz',
  emergencyContactNumber: '0918 222 7734',
  memberSince: 'January 12, 2026',
};

// Document requirements for the client's own upcoming bookings — reuses the
// same DocRequirement shape as the admin documents feature.
export type ClientDocBooking = {
  bookingId: string;
  destination: string;
  requirements: DocRequirement[];
};

export const CLIENT_DOCUMENTS: ClientDocBooking[] = [
  {
    bookingId: 'GV-2026-00198',
    destination: 'Cebu Island Hop',
    requirements: [
      { id: 101, docType: 'client', name: 'Valid ID', description: 'Government-issued ID', status: 'pending' },
      { id: 102, docType: 'client', name: 'Proof of Payment', description: 'Screenshot or receipt of your payment', status: 'pending' },
      { id: 103, docType: 'agency', name: 'Tour Confirmation', description: 'Auto-generated once your booking is confirmed', status: 'pending', generated: true },
    ],
  },
  {
    bookingId: 'GV-2026-00231',
    destination: 'Palawan Explorer',
    requirements: [
      { id: 111, docType: 'client', name: 'Passport Copy', description: 'Clear photo of passport bio page', status: 'approved', uploadedAt: 'Jul 3, 2026' },
      { id: 112, docType: 'client', name: 'Travel Insurance', description: 'Proof of valid travel insurance', status: 'under_review', uploadedAt: 'Jul 8, 2026' },
      { id: 113, docType: 'client', name: 'Emergency Contact Form', description: '', status: 'rejected', uploadedAt: 'Jul 6, 2026' },
      { id: 114, docType: 'agency', name: 'Flight Itinerary', description: 'Auto-generated from booking', status: 'approved', uploadedAt: 'Jul 2, 2026', generated: true },
      { id: 115, docType: 'agency', name: 'Hotel Voucher', description: 'Manually uploaded confirmation', status: 'pending' },
    ],
  },
  {
    bookingId: 'GV-2026-00104',
    destination: 'Boracay Getaway',
    requirements: [
      { id: 121, docType: 'client', name: 'Passport Copy', description: '', status: 'approved', uploadedAt: 'Feb 22, 2026' },
      { id: 122, docType: 'agency', name: 'Flight Itinerary', description: '', status: 'approved', uploadedAt: 'Feb 21, 2026', generated: true },
    ],
  },
];
