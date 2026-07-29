// Points at the goventure-api PHP backend, which now reads/writes the same
// goventure_db database as the goventure website (see goventure-api's
// config/database.php for the column-mapping notes). Uses the dev machine's
// LAN IP so physical devices and emulators on the same Wi-Fi can reach it —
// update this if that IP changes.
const API_BASE_URL = 'http://192.168.1.11/goventure-api/api';

export type AuthUser = {
  id: number;
  name: string;
  fname: string;
  mname: string | null;
  surname: string;
  email: string;
  role: 'client' | 'admin';
  contactNumber: string | null;  
  address: string | null;
  emergencyContactName: string | null;
  emergencyContactNumber: string | null;
  dateOfBirth: string | null;
  country: string | null;
  profilePictureUrl: string | null;
  createdAt: string;
};

export type AuthResponse = {
  token: string;
  user: AuthUser;
};

export type ProfileUpdate = {
  fname: string;
  mname?: string;
  surname: string;
  email: string;
  contactNumber?: string;
  address?: string;
  emergencyContactName?: string;
  emergencyContactNumber?: string;
  dateOfBirth?: string;
  country?: string;
  currentPassword?: string;
  newPassword?: string;
};

export type ConversationStatus = 'open' | 'closed';

export type Conversation = {
  id: number;
  bookingReference: string;
  destination: string;
  status: ConversationStatus;
  createdAt: string;
  updatedAt: string;
  // Only present on the list endpoint, not get-or-create/messages/archive.
  clientName?: string;
  clientEmail?: string;
  lastMessage?: string | null;
  lastMessageAt?: string | null;
  unreadCount?: number;
};

export type ChatMessage = {
  id: number;
  conversationId: number;
  senderRole: 'client' | 'admin';
  text: string;
  createdAt: string;
};

// Mirrors the website's `notifications` table (helpers/notifications.php):
// category is a fixed enum, type is a free-form event name within it.
export type NotificationCategory = 'booking' | 'payment' | 'document' | 'message' | 'security' | 'reminder' | 'system';
export type NotificationPriority = 'critical' | 'high' | 'medium' | 'low';

export type AppNotification = {
  id: number;
  category: NotificationCategory;
  type: string;
  title: string;
  body: string | null;
  priority: NotificationPriority;
  actionUrl: string | null;
  bookingId: number | null;
  read: boolean;
  createdAt: string;
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as T;
}

export function apiRegister(name: string, email: string, password: string) {
  return request<AuthResponse>('/register.php', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function apiLogin(email: string, password: string) {
  return request<AuthResponse>('/login.php', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

/** Forgot-password step 1: sends a 6-digit OTP to the email if it belongs to an active account. */
export function apiForgotPasswordSendOtp(email: string) {
  return request<{ message: string }>('/forgot-password-send-otp.php', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

/** Forgot-password step 2: verifies the OTP, returns a resetToken for step 3. */
export function apiForgotPasswordVerifyOtp(email: string, otp: string) {
  return request<{ resetToken: string }>('/forgot-password-verify-otp.php', {
    method: 'POST',
    body: JSON.stringify({ email, otp }),
  });
}

/** Forgot-password step 3: sets the new password using the resetToken from step 2. */
export function apiForgotPasswordReset(email: string, resetToken: string, newPassword: string) {
  return request<{ message: string }>('/forgot-password-reset.php', {
    method: 'POST',
    body: JSON.stringify({ email, resetToken, newPassword }),
  });
}

export function apiFetchMe(token: string) {
  return request<{ user: AuthUser }>('/me.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiUpdateProfile(token: string, update: ProfileUpdate) {
  return request<{ user: AuthUser }>('/update-profile.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(update),
  });
}

export async function apiUploadAvatar(token: string, fileUri: string) {
  const filename = fileUri.split('/').pop() || 'avatar.jpg';
  const extMatch = /\.(\w+)$/.exec(filename);
  const ext = (extMatch?.[1] || 'jpg').toLowerCase();
  const mimeByExt: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

  const form = new FormData();
  // React Native's fetch accepts this {uri, name, type} shape for file fields.
  form.append('avatar', { uri: fileUri, name: filename, type: mimeByExt[ext] || 'image/jpeg' } as unknown as Blob);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/upload-avatar.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { user: AuthUser };
}

export function apiGetOrCreateConversation(token: string, bookingReference: string, destination: string) {
  return request<{ conversation: Conversation }>('/conversation-get-or-create.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ bookingReference, destination }),
  });
}

export function apiListConversations(token: string, status?: ConversationStatus) {
  const query = status ? `?status=${status}` : '';
  return request<{ conversations: Conversation[] }>(`/conversation-list.php${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiGetMessages(token: string, conversationId: number) {
  return request<{ conversation: Conversation; messages: ChatMessage[] }>(
    `/conversation-messages.php?conversationId=${conversationId}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
}

export function apiSendMessage(token: string, conversationId: number, text: string) {
  return request<{ message: ChatMessage }>('/conversation-send.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ conversationId, text }),
  });
}

export function apiArchiveConversation(token: string, conversationId: number, closed: boolean) {
  return request<{ conversation: Conversation }>('/conversation-archive.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ conversationId, closed }),
  });
}

export function apiListNotifications(token: string) {
  return request<{ notifications: AppNotification[]; unreadCount: number }>('/notification-list.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiMarkNotificationRead(token: string, notificationId: number) {
  return request<{ success: boolean }>('/notification-mark-read.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ notificationId }),
  });
}

export function apiMarkAllNotificationsRead(token: string) {
  return request<{ success: boolean }>('/notification-mark-read.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ all: true }),
  });
}

export function apiCreateNotification(token: string, title: string, body?: string, targetEmail?: string) {
  return request<{ success: boolean }>('/notification-create.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title, body, targetEmail }),
  });
}

export type TourFormat = 'charter_flight' | 'cruise' | 'land_tour' | 'custom';
export type TourStatus = 'active' | 'draft' | 'inactive';

export type ApiTour = {
  id: number;
  destination: string;
  subTitle: string | null;
  description: string | null;
  duration: string;
  durationDays: number | null;
  durationNights: number | null;
  adultPaxCost: number;
  childPaxCost: number;
  /** The first entry of `categories` — kept for existing badge/filter UI. */
  tourType: string;
  /** Full multi-select category list (up to 9 fixed options). */
  categories: string[];
  tourFormat: TourFormat;
  airline: string | null;
  clientId: number | null;
  clientName: string | null;
  flightType: string;
  status: TourStatus;
  isActive: boolean;
  bookingCount: number;
  includes: string[];
  coverImageUrl: string | null;
  /** Up to 3 "Additional Photos" gallery images. */
  galleryImageUrls: string[];
  /** Null when the tour has zero reviews yet — never faked as a default number. */
  rating: number | null;
  reviewCount: number;
  // Raw pricing inputs for the booking wizard's live quotation — see
  // priceTraveler()/computeBookingQuote() in utils/booking-pricing.ts, which
  // mirrors the server's config/tour-pricing.php formula exactly.
  toddlerPaxCost: number;
  childDiscountAmount: number;
  childDiscountType: 'percent' | 'fixed';
  infantDiscountType: 'percent' | 'fixed';
  infantDiscountValue: number;
  /** Flat down payment amount for a partial plan; null means the 50% default fallback applies. */
  downpayment: number | null;
};

export type TourStop = {
  id: number;
  name: string;
  lat: number | null;
  lng: number | null;
};

export type TourActivity = {
  id: number;
  text: string;
  stopId: number | null;
};

export type TourItineraryItem = {
  day: string;
  title: string | null;
  meta: string | null;
  startTime: string | null;
  endTime: string | null;
  location: string | null;
  meals: string[];
  hotel: string | null;
  body: string;
  photoUrl: string | null;
  stops: TourStop[];
  activities: TourActivity[];
};

export type TourDiscount = {
  id: number;
  name: string;
  type: 'percent' | 'fixed';
  value: number;
};

export type TourDepartureDate = {
  id: number;
  departureDate: string;
  returnDate: string | null;
  /** Null means this date books at the tour's normal adultPaxCost. */
  priceOverride: number | null;
  /** Added on top of the base rate for every traveler on this date. */
  additionalCost: number;
  /** True per-date override of the adult base rate (travel_dates.adult_price) — null means no override, distinct from additionalCost. */
  adultPriceOverride: number | null;
  capacity: number;
  isAvailable: boolean;
};

export type TourAdditionalFee = {
  name: string;
  amount: number;
};

export type TourReviewAspects = {
  service: number;
  itinerary: number;
  accommodation: number;
  valueForMoney: number;
};

export type TourReview = {
  id: number;
  reviewerName: string;
  rating: number;
  aspects: TourReviewAspects;
  text: string;
  photos: string[];
  createdAt: string;
};

export type TourDetail = {
  tour: ApiTour;
  itinerary: TourItineraryItem[];
  inclusions: string[];
  exclusions: string[];
  reviews: TourReview[];
  discounts: TourDiscount[];
  departureDates: TourDepartureDate[];
  additionalFees: TourAdditionalFee[];
};

export function apiListTours() {
  return request<{ tours: ApiTour[] }>('/tour-list.php');
}

export function apiGetTourDetail(tourId: number) {
  return request<TourDetail>(`/tour-detail.php?id=${tourId}`);
}

export async function apiCreateTourReview(
  token: string,
  params: {
    tourId: number;
    bookingReference?: string;
    rating: number;
    aspects: TourReviewAspects;
    text: string;
    photoUris: string[];
  },
): Promise<{ review: TourReview }> {
  const mimeByExt: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

  const form = new FormData();
  form.append('tourId', String(params.tourId));
  if (params.bookingReference) form.append('bookingReference', params.bookingReference);
  form.append('rating', String(params.rating));
  form.append('aspectService', String(params.aspects.service));
  form.append('aspectItinerary', String(params.aspects.itinerary));
  form.append('aspectAccommodation', String(params.aspects.accommodation));
  form.append('aspectValueForMoney', String(params.aspects.valueForMoney));
  form.append('text', params.text);
  params.photoUris.forEach((uri, i) => {
    const filename = uri.split('/').pop() || `photo${i}.jpg`;
    const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'jpg').toLowerCase();
    // React Native's fetch accepts this {uri, name, type} shape for file fields.
    form.append('photos[]', { uri, name: filename, type: mimeByExt[ext] || 'image/jpeg' } as unknown as Blob);
  });

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/tour-review-create.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { review: TourReview };
}

export type NewTourStop = {
  name: string;
  lat: number | null;
  lng: number | null;
};

export type NewTourActivity = {
  text: string;
  /** 0-based index into this same day's `stops` array, or null if unlinked. */
  stopIndex: number | null;
};

export type NewTourItineraryDay = {
  dayLabel: string;
  title: string;
  startTime: string;
  endTime: string;
  meals: string[];
  hotel: string;
  body: string;
  /** A local file URI for this day's photo. Remote http(s) URLs are skipped on upload. */
  dayPhotoUri?: string;
  stops: NewTourStop[];
  activities: NewTourActivity[];
};

export type NewTourDiscount = {
  name: string;
  type: 'percent' | 'fixed';
  value: number;
};

export type NewTourAdditionalFee = {
  name: string;
  amount: number;
};

/** A real, independently priced departure window — adultPrice is not an
 * "override" of anything, it IS the price for this range. */
export type NewTourDateRange = {
  departureDate: string;
  capacity: number;
  adultPrice: number;
  additionalCost: number;
  isAvailable: boolean;
};

export type TourFormParams = {
  destination: string;
  subTitle?: string;
  description?: string;
  airline?: string;
  tourFormat: TourFormat;
  /** Required when tourFormat === 'custom'. */
  clientId?: number;
  status: TourStatus;
  categories: string[];
  durationDays: number;
  durationNights: number;
  dateRanges: NewTourDateRange[];
  infantDiscountType: 'percent' | 'fixed';
  infantDiscountValue: number;
  childDiscountType: 'percent' | 'fixed';
  childDiscountAmount: number;
  /** Blank/undefined stores NULL server-side — no client-side 50% precompute. */
  downpayment?: number;
  additionalFees: NewTourAdditionalFee[];
  discounts: NewTourDiscount[];
  itinerary: NewTourItineraryDay[];
  inclusions: string[];
  exclusions: string[];
  /** A local file URI to upload. Remote http(s) URLs (an unchanged existing
   * cover image) are skipped — there is nothing new to upload. */
  coverImageUri?: string;
  /** Up to 3 local file URIs for the "Additional Photos" gallery. */
  galleryImageUris?: string[];
};

function appendImageIfLocal(form: FormData, field: string, uri: string | undefined) {
  if (!uri || uri.startsWith('http')) return;
  const mimeByExt: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  const filename = uri.split('/').pop() || `${field}.jpg`;
  const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'jpg').toLowerCase();
  form.append(field, { uri, name: filename, type: mimeByExt[ext] || 'image/jpeg' } as unknown as Blob);
}

function buildTourFormData(params: TourFormParams): FormData {
  const form = new FormData();
  form.append('destination', params.destination);
  if (params.subTitle) form.append('subTitle', params.subTitle);
  if (params.description) form.append('description', params.description);
  if (params.airline) form.append('airline', params.airline);
  form.append('tourFormat', params.tourFormat);
  if (params.clientId) form.append('clientId', String(params.clientId));
  form.append('status', params.status);
  form.append('categories', JSON.stringify(params.categories));
  form.append('durationDays', String(params.durationDays));
  form.append('durationNights', String(params.durationNights));
  form.append('dateRanges', JSON.stringify(params.dateRanges));
  form.append('infantDiscountType', params.infantDiscountType);
  form.append('infantDiscountValue', String(params.infantDiscountValue));
  form.append('childDiscountType', params.childDiscountType);
  form.append('childDiscountAmount', String(params.childDiscountAmount));
  if (params.downpayment !== undefined && params.downpayment !== null) {
    form.append('downpayment', String(params.downpayment));
  }
  form.append('additionalFees', JSON.stringify(params.additionalFees));
  form.append('discounts', JSON.stringify(params.discounts));
  form.append(
    'itinerary',
    JSON.stringify(
      params.itinerary.map(({ dayPhotoUri, ...day }) => day),
    ),
  );
  form.append('inclusions', JSON.stringify(params.inclusions));
  form.append('exclusions', JSON.stringify(params.exclusions));

  appendImageIfLocal(form, 'coverImage', params.coverImageUri);
  (params.galleryImageUris ?? []).slice(0, 3).forEach((uri, i) => appendImageIfLocal(form, `galleryImage_${i}`, uri));
  params.itinerary.forEach((day, i) => appendImageIfLocal(form, `dayPhoto_${i}`, day.dayPhotoUri));

  return form;
}

export async function apiCreateTour(token: string, params: TourFormParams): Promise<{ tour: ApiTour }> {
  const form = buildTourFormData(params);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/tour-create.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { tour: ApiTour };
}

export async function apiUpdateTour(
  token: string,
  tourId: number,
  params: TourFormParams,
): Promise<{ tour: ApiTour }> {
  const form = buildTourFormData(params);
  form.append('tourId', String(tourId));

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/tour-update.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { tour: ApiTour };
}

export type AdminClientOption = {
  id: number;
  name: string;
  email: string;
};

/** Admin-only: lists active clients for the "custom tour" client picker. */
export async function apiListAdminClients(token: string, search?: string): Promise<{ clients: AdminClientOption[] }> {
  const query = search ? `?search=${encodeURIComponent(search)}` : '';
  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/admin-clients-list.php${query}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { clients: AdminClientOption[] };
}

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type BookingPayStatus = 'Pending' | 'Partially Paid' | 'Fully Paid';

export type BookingTraveler = {
  name: string;
  type: string;
  validIdType: string | null;
  hasValidId: boolean;
  validIdExpiry: string | null;
};

export type ApiBooking = {
  id: number;
  bookingCode: string;
  userId: number;
  userName: string;
  userEmail: string;
  tourId: number;
  destination: string;
  tourType: string;
  duration: string;
  tourDepartureDateId: number | null;
  departureDate: string;
  returnDate: string | null;
  adults: number;
  children: number;
  estTotal: number;
  paidAmount: number;
  payMode: string;
  payReference: string | null;
  payStatus: BookingPayStatus;
  status: BookingStatus;
  note: string | null;
  cancelReason: string | null;
  /** The tour's real tour_type enum (charter_flight/cruise/land_tour/custom) — distinct from `tourType` above, which is actually the category label. */
  tourFormat: TourFormat;
  /** 'charter' (fixed ₱2,000/traveler commission) or 'personalized' (admin sets a flat amount) — derived from tourFormat the first time commission is saved on this booking. */
  bookingType: 'charter' | 'personalized';
  /** Only meaningful when bookingType is 'personalized'; null otherwise. */
  adminCommissionAmount: number | null;
  /** The actual commission for this booking — fixed pax×2000 for charter, or adminCommissionAmount for personalized. Always computed live server-side. */
  commission: number;
  createdAt: string;
  updatedAt: string;
  /** Only present when fetched via booking-list.php?id=. */
  travelers?: BookingTraveler[];
  /** Derived by matching tour_reviews.booking_reference against this booking's own code. */
  hasReview: boolean;
  reviewRating: number | null;
  reviewAspects: TourReviewAspects | null;
  reviewText: string | null;
  reviewPhotos: string[];
};

// ── Booking wizard prefill (mirrors be_bookings.php's GET-mode data prep) ──

export type BookingPrefillProfile = {
  fname: string;
  mname: string;
  surname: string;
  contactNumber: string;
  gender: string;
  dateOfBirth: string | null;
  nationality: string;
  passportNum: string | null;
  passportExpiry: string | null;
  validIdType: string | null;
  validIdExpiry: string | null;
};

export type SavedTraveler = {
  id: number;
  label: string;
  travelerType: string;
  fname: string;
  mname: string | null;
  surname: string;
  gender: string | null;
  birthDate: string | null;
  nationality: string | null;
  passportNum: string | null;
  passportExpiry: string | null;
  validIdType: string | null;
  validIdExpiry: string | null;
  /** A file already exists on file for them — the actual file itself is never exposed client-side. */
  hasValidId: boolean;
  hasPassportScan: boolean;
};

export type BookingPrefillResponse = {
  profile: BookingPrefillProfile;
  /** True only if passport + valid ID are BOTH present and unexpired — a partially-filled or expired profile counts as not on file. */
  passportOnFile: boolean;
  passportExpiringSoon: boolean;
  savedTravelers: SavedTraveler[];
  validIdTypes: string[];
  paymentMethods: PaymentMethodOption[];
};

export function apiGetBookingPrefill(token: string) {
  return request<BookingPrefillResponse>('/booking-prefill.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ── Booking creation (mirrors be_bookings.php's create_booking action) ──

export type NewBookingTraveler = {
  type: 'adult' | 'child' | 'infant';
  fname: string;
  mname?: string;
  surname: string;
  gender: string;
  birthDate?: string | null;
  nationality?: string;
  passportNum?: string;
  passportExpiry?: string;
  validIdType?: string;
  validIdExpiry?: string;
  /** Set when this guest was filled in from a saved travel companion. */
  savedTravelerId?: number | null;
  /** "Save this traveler for next time" checkbox. */
  saveTraveler?: boolean;
  validIdFileUri?: string | null;
  passportScanFileUri?: string | null;
};

export type NewBookingParams = {
  tourId: number;
  travelDateId: number;
  organizerTraveling: boolean;
  adults: number;
  children: number;
  infants: number;
  payMode: string;
  payReference: string;
  specialRequest?: string;
  paymentType: 'full' | 'partial';
  fname: string;
  mname?: string;
  surname: string;
  contact?: string;
  gender: string;
  birthDate?: string | null;
  nationality?: string;
  passportNum?: string;
  passportExpiry?: string;
  validIdType?: string;
  validIdExpiry?: string;
  validIdFileUri?: string | null;
  passportScanFileUri?: string | null;
  otherTravelers: NewBookingTraveler[];
  paymentProofUri?: string | null;
};

function fileFieldFor(uri: string): { uri: string; name: string; type: string } {
  const filename = uri.split('/').pop() || 'upload.jpg';
  const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'jpg').toLowerCase();
  const mimeByExt: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' };
  return { uri, name: filename, type: mimeByExt[ext] || 'image/jpeg' };
}

export async function apiCreateBooking(token: string, params: NewBookingParams) {
  const form = new FormData();
  form.append('tourId', String(params.tourId));
  form.append('travelDateId', String(params.travelDateId));
  form.append('organizerTraveling', params.organizerTraveling ? '1' : '0');
  form.append('adults', String(params.adults));
  form.append('children', String(params.children));
  form.append('infants', String(params.infants));
  form.append('payMode', params.payMode);
  form.append('payReference', params.payReference);
  if (params.specialRequest) form.append('specialRequest', params.specialRequest);
  form.append('paymentType', params.paymentType);

  form.append('fname', params.fname);
  if (params.mname) form.append('mname', params.mname);
  form.append('surname', params.surname);
  if (params.contact) form.append('contact', params.contact);

  if (params.organizerTraveling) {
    form.append('gender', params.gender);
    if (params.birthDate) form.append('birthDate', params.birthDate);
    if (params.nationality) form.append('nationality', params.nationality);
    if (params.passportNum) form.append('passportNum', params.passportNum);
    if (params.passportExpiry) form.append('passportExpiry', params.passportExpiry);
    if (params.validIdType) form.append('validIdType', params.validIdType);
    if (params.validIdExpiry) form.append('validIdExpiry', params.validIdExpiry);
    if (params.validIdFileUri) form.append('validIdFile', fileFieldFor(params.validIdFileUri) as unknown as Blob);
    if (params.passportScanFileUri) form.append('passportScanFile', fileFieldFor(params.passportScanFileUri) as unknown as Blob);
  }

  const otherTravelersJson = params.otherTravelers.map((t) => ({
    type: t.type,
    fname: t.fname,
    mname: t.mname ?? '',
    surname: t.surname,
    gender: t.gender,
    birthDate: t.birthDate ?? '',
    nationality: t.nationality ?? '',
    passportNum: t.passportNum ?? '',
    passportExpiry: t.passportExpiry ?? '',
    validIdType: t.validIdType ?? '',
    validIdExpiry: t.validIdExpiry ?? '',
    savedTravelerId: t.savedTravelerId ?? null,
    saveTraveler: !!t.saveTraveler,
  }));
  form.append('otherTravelers', JSON.stringify(otherTravelersJson));

  params.otherTravelers.forEach((t, i) => {
    if (t.validIdFileUri) form.append(`guestValidId_${i}`, fileFieldFor(t.validIdFileUri) as unknown as Blob);
    if (t.passportScanFileUri) form.append(`guestPassportScan_${i}`, fileFieldFor(t.passportScanFileUri) as unknown as Blob);
  });

  if (params.paymentProofUri) form.append('paymentProof', fileFieldFor(params.paymentProofUri) as unknown as Blob);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/booking-create.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { booking: ApiBooking };
}

export function apiListBookings(token: string) {
  return request<{ bookings: ApiBooking[] }>('/booking-list.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiGetBooking(token: string, bookingId: number) {
  return request<{ booking: ApiBooking }>(`/booking-list.php?id=${bookingId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiUpdateBookingStatus(
  token: string,
  params: { bookingId: number; status?: BookingStatus; note?: string; paidAmount?: number; reason?: string; commissionAmount?: number | null },
) {
  return request<{ booking: ApiBooking }>('/booking-status-update.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(params),
  });
}

export type CalendarBookingEntry = {
  bookingId: number;
  tourCode: string | null;
  destination: string;
  clientName: string;
  status: BookingStatus;
  pax: number;
  totalPaid: number;
  /** Free-text arrival timestamp (e.g. "Jul 10 2026 08:00") — the same field
   * the website's calendar groups by, which can differ by a day from the
   * tour's nominal departure date for red-eye/overnight flights. */
  eta: string;
  etd: string | null;
};

export type BookingCalendarSummary = {
  totalBookings: number;
  totalGuests: number;
  totalSales: number;
  pending: number;
  confirmed: number;
  cancelled: number;
};

export type BookingCalendarPopularTour = {
  destination: string;
  pax: number;
};

export type BookingCalendarResponse = {
  /** Keyed by "YYYY-MM-DD" (derived from each booking's eta). */
  days: Record<string, CalendarBookingEntry[]>;
  summary: BookingCalendarSummary;
  popularTours: BookingCalendarPopularTour[];
  destinations: string[];
};

/** Admin-only. `month` is 1-12. */
export function apiGetBookingCalendar(token: string, month: number, year: number) {
  return request<BookingCalendarResponse>(`/booking-calendar.php?m=${month}&y=${year}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiListFavorites(token: string) {
  return request<{ tourIds: number[] }>('/favorite-list.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiToggleFavorite(token: string, tourId: number) {
  return request<{ favorited: boolean }>('/favorite-toggle.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ tourId }),
  });
}

// ── Admin dashboard (mirrors the website's be_dashboard.php slicer bar 1:1) ──

export type DashboardDateRange = 'this_month' | 'last_month' | 'this_year' | 'last_7_days' | 'last_30_days' | 'all_time';

export type AdminDashboardFilters = {
  dateRange?: DashboardDateRange;
  destination?: string;
  tourId?: number;
  bookingStatus?: string;
  paymentStatus?: string;
};

export type DashboardStatKey = 'successfulBookings' | 'totalSales' | 'pendingBookings' | 'pendingPayments' | 'commission';

export type DashboardStat = {
  value: number | string;
  trend: string;
  trendPositive: boolean;
};

export type DashboardStatDetailRow = {
  ref: string;
  name?: string | null;
  destination: string;
  date: string;
  dateRaw: number;
  status: string;
  amount: string;
  amountRaw: number | null;
};

export type DashboardDestination = {
  name: string;
  bookings: number;
  trend: string;
  trendShort: string;
  trendPositive: boolean;
  rating: number | null;
};

export type DashboardBreakdownSlice = {
  name: string;
  value: number;
  pct: number;
};

export type DashboardRecentBooking = {
  ref: string;
  name: string;
  tour: string;
  date: string;
  amount: string;
  status: string;
  timeAgo: string;
  initials: string;
};

export type DashboardActivityType = 'booking' | 'payment' | 'client' | 'review';

export type DashboardActivity = {
  type: DashboardActivityType;
  message: string;
  timeAgo: string;
};

export type CommissionSummary = {
  total: number;
  totalLabel: string;
  trend: string;
  trendPositive: boolean;
  charterTotal: number;
  personalizedTotal: number;
  bookingCount: number;
  avgPerBooking: number;
  highestBooking: number;
  basedOn: string;
};

export type DashboardCountryRow = {
  code: string;
  name: string;
  bookings: number;
  revenue: number;
};

export type DashboardReview = {
  reviewer: string;
  destination: string;
  text: string;
  date: string;
  photo: string | null;
};

export type DashboardReviewsData = {
  labels: string[];
  counts: number[];
  total: number;
  average: number;
  byRating: Record<'1' | '2' | '3' | '4' | '5', DashboardReview[]>;
};

export type DashboardCommissionTableRow = {
  bookingId: number;
  ref: string;
  customer: string;
  destination: string;
  package: string;
  bookingAmount: string;
  bookingAmountRaw: number;
  bookingType: string;
  commissionRate: string;
  commission: string;
  commissionRaw: number;
  paymentStatus: string;
  bookingDate: string;
  bookingDateRaw: number;
  pax: number;
  bookingStatus: string;
};

export type DashboardRevenueVsCommission = {
  labels: string[];
  revenue: number[];
  commission: number[];
  netProfit: number[];
  granularity: 'daily' | 'monthly';
};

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

export type AdminDashboardResponse = {
  stats: Record<DashboardStatKey, DashboardStat>;
  bookingTrends: { labels: string[]; bookings: number[]; granularity: 'daily' | 'monthly' };
  destinations: DashboardDestination[];
  peakHours: { labels: string[]; bookings: number[] };
  bookingHeatmap: { dayLabels: string[]; matrix: number[][]; max: number };
  bookingsByCountry: DashboardCountryRow[];
  reviewsData: DashboardReviewsData;
  revenueBreakdown: DashboardBreakdownSlice[];
  revenueTotal: number;
  revenueTotalLabel: string;
  bookingStatusRows: DashboardBreakdownSlice[];
  bookingStatusTotal: number;
  recentBookings: DashboardRecentBooking[];
  recentActivities: DashboardActivity[];
  statDetails: Record<DashboardStatKey, DashboardStatDetailRow[]>;
  commissionSummary: CommissionSummary;
  commissionTrend: { labels: string[]; values: number[]; granularity: 'daily' | 'monthly' };
  commissionByPackage: DashboardBreakdownSlice[];
  commissionByDestination: DashboardBreakdownSlice[];
  commissionTable: DashboardCommissionTableRow[];
  revenueVsCommission: DashboardRevenueVsCommission;
  panelInsights: Partial<Record<DashboardPanelKey, string>>;
  /** True for admin_staff accounts with the 'staff' sub-role — mirrors the website hiding money figures (sales, commission, revenue) from staff. */
  moneyRestricted: boolean;
  filters: { date_range: DashboardDateRange; destination: string; tour_id: number; booking_status: string; payment_status: string };
  filterOptions: {
    destinations: string[];
    tours: { id: number; label: string }[];
    bookingStatuses: string[];
    paymentStatuses: string[];
  };
};

export function apiGetAdminDashboard(token: string, filters: AdminDashboardFilters = {}) {
  const params = new URLSearchParams();
  if (filters.dateRange) params.set('date_range', filters.dateRange);
  if (filters.destination) params.set('destination', filters.destination);
  if (filters.tourId) params.set('tour_id', String(filters.tourId));
  if (filters.bookingStatus) params.set('booking_status', filters.bookingStatus);
  if (filters.paymentStatus) params.set('payment_status', filters.paymentStatus);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request<AdminDashboardResponse>(`/dashboard-admin.php${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ── Admin: Export Analytics Report (mirrors the dashboard's "Export Analytics Report" modal) ──

export type DashboardExportReportType =
  | 'dashboard_summary'
  | 'booking_report'
  | 'revenue_report'
  | 'commission_report'
  | 'customer_report'
  | 'destination_analytics';

export type DashboardExportFormat = 'pdf' | 'xlsx' | 'csv';

export interface DashboardExportParams {
  reportType: DashboardExportReportType;
  format: DashboardExportFormat;
  dateRange: DashboardDateRange;
  destination?: string;
  tourId?: number;
  bookingStatus?: string;
  paymentStatus?: string;
  includeCharts: boolean;
  includeRawData: boolean;
}

/** Downloading happens via expo-file-system's File.downloadFileAsync, which can't easily attach
 * custom headers on every platform — so the token rides along as a query param, same as paymentsExportUrl. */
export function dashboardExportUrl(token: string, params: DashboardExportParams): string {
  const query = new URLSearchParams({
    reportType: params.reportType,
    format: params.format,
    dateRange: params.dateRange,
    includeCharts: String(params.includeCharts),
    includeRawData: String(params.includeRawData),
    token,
  });
  if (params.destination) query.set('destination', params.destination);
  if (params.tourId) query.set('tourId', String(params.tourId));
  if (params.bookingStatus) query.set('bookingStatus', params.bookingStatus);
  if (params.paymentStatus) query.set('paymentStatus', params.paymentStatus);
  return `${API_BASE_URL}/dashboard-export.php?${query.toString()}`;
}

// ── Client dashboard (mirrors the website's client/be_dashboard.php) ──

export type ClientDashboardStatKey = 'upcomingTours' | 'totalBookings' | 'placesVisited' | 'pendingPayments';

export type ClientDashboardResponse = {
  stats: Record<ClientDashboardStatKey, number>;
  statDetails: Record<ClientDashboardStatKey, DashboardStatDetailRow[]>;
  favorites: ApiTour[];
  recommendedTours: ApiTour[];
  upcomingTrip: {
    hasTrip: boolean;
    bookingId: number | null;
    tourId: number | null;
    destination: string | null;
    location: string | null;
    dateStart: string | null;
    dateEnd: string | null;
    guests: number;
    countdownTo: string | null;
  };
};

export function apiGetClientDashboard(token: string) {
  return request<ClientDashboardResponse>('/dashboard-client.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ── Admin payments (mirrors the website's admin/be_payments.php) ──

export type PaymentTab = 'all' | 'pending' | 'partial' | 'overdue' | 'rejected';

export type AdminPayment = {
  paymentId: number;
  bookingId: number;
  tourCode: string;
  clientName: string;
  clientEmail: string;
  destination: string;
  payAmount: number;
  /** 0 once fully paid; otherwise equal to payAmount (this payment's own unsettled amount). */
  balance: number;
  payMode: string;
  status: string;
  paymentDate: string;
  hasProof: boolean;
};

export type PaymentStatsSummary = {
  totalSales: number;
  paidCount: number;
  pendingCount: number;
  overdueCount: number;
};

export type PaymentMethodOption = {
  id: number;
  methodName: 'GCash' | 'Maya' | 'Bank Transfer';
  accountName: string;
  accountNumber: string | null;
  qrImageUrl: string | null;
};

export type PaymentsListResponse = {
  stats: PaymentStatsSummary;
  payments: AdminPayment[];
  paymentMethods: PaymentMethodOption[];
};

export function apiListPayments(token: string, tab: PaymentTab = 'all') {
  return request<PaymentsListResponse>(`/payments-list.php?tab=${tab}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function apiCreatePaymentMethod(
  token: string,
  params: { methodName: 'GCash' | 'Maya' | 'Bank Transfer'; accountName: string; accountNumber?: string; qrImageUri: string },
) {
  const filename = params.qrImageUri.split('/').pop() || 'qr.jpg';
  const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'jpg').toLowerCase();
  const mimeByExt: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

  const form = new FormData();
  form.append('methodName', params.methodName);
  form.append('accountName', params.accountName);
  if (params.accountNumber) form.append('accountNumber', params.accountNumber);
  // React Native's fetch accepts this {uri, name, type} shape for file fields.
  form.append('qrImage', { uri: params.qrImageUri, name: filename, type: mimeByExt[ext] || 'image/jpeg' } as unknown as Blob);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/payment-method-create.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { method: PaymentMethodOption };
}

export function apiDeletePaymentMethod(token: string, methodId: number) {
  return request<{ success: boolean }>('/payment-method-delete.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ methodId }),
  });
}

export function apiVerifyPayment(token: string, paymentId: number) {
  return request<{ success: boolean; status: string }>('/payment-verify.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ paymentId }),
  });
}

export function apiRejectPayment(token: string, paymentId: number, rejectionReason?: string) {
  return request<{ success: boolean }>('/payment-reject.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ paymentId, rejectionReason }),
  });
}

/** An <Image> source can't attach an Authorization header, so the token rides along as a query param. */
export function paymentProofUrl(token: string, paymentId: number): string {
  return `${API_BASE_URL}/payment-proof.php?id=${paymentId}&token=${encodeURIComponent(token)}`;
}

// ── Admin: Export Payments Report (mirrors fe_payments.php's "Export Payments Report" modal) ──

export type PaymentsExportFormat = 'pdf' | 'xlsx' | 'csv';
export type PaymentsExportDateRange = 'this_month' | 'last_month' | 'this_year' | 'last_7_days' | 'last_30_days' | 'all_time';
export type PaymentsExportStatus = 'all' | 'fully_paid' | 'partial' | 'pending' | 'overdue' | 'rejected';

export interface PaymentsExportParams {
  format: PaymentsExportFormat;
  dateRange: PaymentsExportDateRange;
  status: PaymentsExportStatus;
  includeCharts: boolean;
  includeRawData: boolean;
}

/** Downloading the file happens via expo-file-system's File.downloadFileAsync, which can't easily attach
 * custom headers on every platform — so the token rides along as a query param, same as paymentProofUrl. */
export function paymentsExportUrl(token: string, params: PaymentsExportParams): string {
  const query = new URLSearchParams({
    format: params.format,
    dateRange: params.dateRange,
    status: params.status,
    includeCharts: String(params.includeCharts),
    includeRawData: String(params.includeRawData),
    token,
  });
  return `${API_BASE_URL}/payments-export.php?${query.toString()}`;
}

// ── Client payment schedule (mirrors be_bookings.php's installment view + be_payment_final.php / be_payment_reupload.php) ──

export type ScheduleInstallmentStatus = 'pending' | 'paid' | 'overdue' | 'waived';

export type ScheduleInstallment = {
  scheduleId: number;
  installmentNo: number;
  label: string;
  amount: number;
  dueDate: string;
  status: ScheduleInstallmentStatus;
  paymentId: number | null;
};

export type SchedulePayment = {
  paymentId: number;
  payAmount: number;
  payMode: string;
  status: string;
  rejectionReason: string | null;
  hasProof: boolean;
  dueDate: string;
  paymentDate: string;
};

/** payment-schedule.php returns a trimmed projection here, not a full ScheduleInstallment. */
export type PayableInstallment = {
  scheduleId: number;
  label: string;
  amount: number;
  dueDate: string;
};

/** payment-schedule.php returns a trimmed projection here, not a full SchedulePayment. */
export type ReuploadablePayment = {
  paymentId: number;
  payAmount: number;
  payMode: string;
  dueDate: string;
  rejectionReason: string | null;
};

export type PaymentScheduleResponse = {
  schedule: ScheduleInstallment[];
  payments: SchedulePayment[];
  payableInstallment: PayableInstallment | null;
  reuploadablePayment: ReuploadablePayment | null;
};

export function apiGetPaymentSchedule(token: string, bookingId: number) {
  return request<PaymentScheduleResponse>(`/payment-schedule.php?bookingId=${bookingId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiListPaymentMethodOptions(token: string) {
  return request<{ methods: PaymentMethodOption[] }>('/payment-methods-list.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export async function apiSubmitFinalPayment(token: string, scheduleId: number, payMode: string, fileUri: string) {
  const filename = fileUri.split('/').pop() || 'proof.jpg';
  const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'jpg').toLowerCase();
  const mimeByExt: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' };

  const form = new FormData();
  form.append('scheduleId', String(scheduleId));
  form.append('payMode', payMode);
  form.append('proof', { uri: fileUri, name: filename, type: mimeByExt[ext] || 'image/jpeg' } as unknown as Blob);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/payment-final-submit.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { success: boolean; paymentId: number };
}

export async function apiReuploadPayment(token: string, paymentId: number, fileUri: string) {
  const filename = fileUri.split('/').pop() || 'proof.jpg';
  const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'jpg').toLowerCase();
  const mimeByExt: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', pdf: 'application/pdf' };

  const form = new FormData();
  form.append('paymentId', String(paymentId));
  form.append('proof', { uri: fileUri, name: filename, type: mimeByExt[ext] || 'image/jpeg' } as unknown as Blob);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/payment-reupload.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { success: boolean; paymentId: number };
}

// ── Document Repository (mirrors the website's admin/client be_documents.php) ──

export type DocSubmissionStatus = 'pending' | 'uploaded' | 'under_review' | 'approved' | 'reupload_requested' | 'rejected';
export type DocRequestPriority = 'urgent' | 'high' | 'normal';

export type DocSubmission = {
  subId: number;
  fileName: string | null;
  fileMime: string | null;
  fileSize: number;
  status: DocSubmissionStatus;
  adminComment: string | null;
  uploadedBy: 'client' | 'admin';
  uploadedAt: string;
  reuploadReason: string | null;
};

export type ClientDocument = {
  reqId: number;
  docName: string;
  docDescription: string | null;
  instructions: string | null;
  requestReason: string | null;
  requestDeadline: string | null;
  requestPriority: DocRequestPriority;
  requestNotes: string | null;
  sourceType: 'system' | 'manual';
  submission: DocSubmission | null;
};

export type GeneratedDocStatus = 'draft' | 'under_review' | 'approved' | 'sent' | 'downloaded' | 'archived';

export type GeneratedDocument = {
  genId: number;
  docType: string;
  label: string;
  refNumber: string;
  version: number;
  status: GeneratedDocStatus;
  isCurrent: boolean;
  fileUrl: string | null;
  editableFields: Record<string, string> | null;
  generatedAt: string;
  approvedAt: string | null;
};

export type DocumentGroup = {
  docType: string;
  label: string;
  current: GeneratedDocument | null;
  versionCount: number;
  /** Full version history — admin only, always [] for a client-scoped response. */
  versions: GeneratedDocument[];
};

export type DocumentTrackerItem = {
  key: string;
  label: string;
  ready: boolean;
  status: string;
};

export type DocumentTracker = {
  items: DocumentTrackerItem[];
  ready: number;
  total: number;
  pct: number;
};

export type VoucherEligibility = {
  eligible: boolean;
  reasons: string[];
};

export type AdminNote = {
  noteId: number;
  text: string;
  adminName: string;
  createdAt: string;
};

export type DocumentOverview = {
  booking: {
    id: number;
    tourCode: string;
    destination: string;
    clientName: string;
    clientEmail: string;
    bookingStatus: string;
  };
  clientDocuments: ClientDocument[];
  bookingDocuments: DocumentGroup[];
  travelDocuments: DocumentGroup[];
  voucherEligibility: VoucherEligibility;
  tracker: DocumentTracker;
  adminNotes: AdminNote[];
};

export function apiGetDocumentOverview(token: string, bookingId: number) {
  return request<DocumentOverview>(`/document-overview.php?bookingId=${bookingId}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiRequestDocument(
  token: string,
  params: {
    bookingId: number;
    docName: string;
    docDescription?: string;
    requestReason?: string;
    requestDeadline?: string;
    requestPriority?: DocRequestPriority;
    requestNotes?: string;
  },
) {
  return request<{ success: boolean; reqId: number }>('/document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'request_document', ...params }),
  });
}

export function apiDeleteDocumentRequirement(token: string, reqId: number) {
  return request<{ success: boolean }>('/document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'delete_requirement', reqId }),
  });
}

export function apiReviewDocumentSubmission(
  token: string,
  params: { subId: number; status: 'under_review' | 'approved' | 'rejected' | 'reupload_requested'; adminComment?: string },
) {
  return request<{ success: boolean }>('/document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'update_status', ...params }),
  });
}

export function apiAddBookingNote(token: string, bookingId: number, noteText: string) {
  return request<{ success: boolean; noteId: number }>('/document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'add_note', bookingId, noteText }),
  });
}

/**
 * `fileName`/`mimeType` should be passed explicitly when the URI comes from
 * expo-document-picker — a content:// URI's path often has no reliable
 * extension to parse, unlike expo-image-picker's file:// URIs.
 */
export async function apiSubmitDocument(
  token: string,
  reqId: number,
  fileUri: string,
  fileName?: string,
  mimeType?: string,
) {
  const filename = fileName || fileUri.split('/').pop() || 'document.jpg';
  const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'jpg').toLowerCase();
  const mimeByExt: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    pdf: 'application/pdf',
    doc: 'application/msword',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };

  const form = new FormData();
  form.append('reqId', String(reqId));
  form.append('document', { uri: fileUri, name: filename, type: mimeType || mimeByExt[ext] || 'image/jpeg' } as unknown as Blob);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/document-submit.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { success: boolean; subId: number };
}

/** A view/download link can't attach an Authorization header, so the token rides along as a query param. */
export function documentServeUrl(token: string, subId: number): string {
  return `${API_BASE_URL}/document-serve.php?subId=${subId}&token=${encodeURIComponent(token)}`;
}

export function generatedDocumentServeUrl(token: string, genId: number): string {
  return `${API_BASE_URL}/generated-document-serve.php?genId=${genId}&token=${encodeURIComponent(token)}`;
}

export function apiGenerateDocument(token: string, bookingId: number, docType: 'voucher' | 'flight_itinerary') {
  return request<{ success: boolean; genId: number; message: string }>('/generated-document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'generate', bookingId, docType }),
  });
}

export function apiRegenerateDocument(token: string, genId: number) {
  return request<{ success: boolean; genId: number; message: string }>('/generated-document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'regenerate', genId }),
  });
}

export function apiSubmitDocumentForReview(token: string, genId: number) {
  return request<{ success: boolean; message: string }>('/generated-document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'submit_review', genId }),
  });
}

export function apiApproveGeneratedDocument(token: string, genId: number) {
  return request<{ success: boolean; message: string }>('/generated-document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'approve', genId }),
  });
}

export function apiRejectGeneratedDocument(token: string, genId: number, remarks?: string) {
  return request<{ success: boolean; message: string }>('/generated-document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'reject', genId, remarks }),
  });
}

export function apiSendGeneratedDocument(token: string, genId: number) {
  return request<{ success: boolean; message: string }>('/generated-document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'send', genId }),
  });
}

export function apiResendGeneratedDocument(token: string, genId: number) {
  return request<{ success: boolean; message: string }>('/generated-document-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ action: 'resend', genId }),
  });
}

export async function apiUploadTourMemo(token: string, bookingId: number, fileUri: string) {
  const filename = fileUri.split('/').pop() || 'memo.pdf';

  const form = new FormData();
  form.append('action', 'upload_memo');
  form.append('bookingId', String(bookingId));
  form.append('memoFile', { uri: fileUri, name: filename, type: 'application/pdf' } as unknown as Blob);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/generated-document-action.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { success: boolean; genId: number; message: string };
}

// ── Company Branding / Business Settings (mirrors the website's be_settings.php + helpers/branding.php) ──
// Admin-only, but not money-restricted — both admin and staff sub-roles may edit this, same as the website.

export type CompanyBranding = {
  companyName: string;
  logoUrl: string | null;
  businessAddress: string | null;
  contactNumber: string | null;
  email: string | null;
  website: string | null;
  tinNumber: string | null;
  registrationNumber: string | null;
  updatedAt: string;
};

export type CompanyBrandingUpdate = {
  companyName: string;
  businessAddress?: string;
  contactNumber?: string;
  email?: string;
  website?: string;
  tinNumber?: string;
  registrationNumber?: string;
};

export function apiGetBranding(token: string) {
  return request<{ branding: CompanyBranding }>('/branding-get.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function apiUpdateBranding(token: string, update: CompanyBrandingUpdate) {
  return request<{ branding: CompanyBranding }>('/branding-update.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(update),
  });
}

export async function apiUploadBrandingLogo(token: string, fileUri: string) {
  const filename = fileUri.split('/').pop() || 'logo.png';
  const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'png').toLowerCase();
  const mimeByExt: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    svg: 'image/svg+xml',
  };

  const form = new FormData();
  form.append('logo', { uri: fileUri, name: filename, type: mimeByExt[ext] || 'image/png' } as unknown as Blob);

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/branding-logo-upload.php`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection and try again.');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data as { branding: CompanyBranding };
}

export function apiRemoveBrandingLogo(token: string) {
  return request<{ branding: CompanyBranding }>('/branding-logo-remove.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

// ── Personalized (custom) trip requests ──────────────────────────────────
// Client proposes their own destination/dates/budget/style instead of
// booking a pre-made tour package; on submit it's converted into a real
// (inactive) tour behind the scenes and queued for admin review — mirrors
// the website's be_personalizedtrip.php + be_customtours.php.

export type CustomTripStatus =
  | 'draft'
  | 'quotation_requested'
  | 'under_review'
  | 'quotation_sent'
  | 'customer_approved'
  | 'payment_pending'
  | 'confirmed'
  | 'declined';

export type CustomTripActivity = {
  id?: string;
  time: string;
  type: string;
  name: string;
  desc?: string;
  notes?: string;
};

export type CustomTripDay = {
  day: number;
  date?: string;
  label?: string;
  title: string;
  acts: CustomTripActivity[];
};

export type CustomTrip = {
  id: number;
  tourId: number | null;
  requestCode: string;
  destination: string;
  dateFrom: string;
  dateTo: string;
  numTravelers: number;
  budgetRange: string | null;
  customBudget: string | null;
  budgetDisplay: string;
  travelStyle: string;
  accommodation: string;
  interests: string[];
  specialNotes: string | null;
  itinerary: CustomTripDay[];
  status: CustomTripStatus;
  statusLabel: string;
  durationLabel: string;
  submittedAt: string | null;
  createdAt: string;
  clientName?: string | null;
  clientEmail?: string | null;
  clientPhone?: string | null;
};

export function apiGenerateTripItinerary(
  token: string,
  params: { destination: string; dateFrom: string; dateTo: string; travelStyle: string; accommodation: string; interests: string[] },
) {
  return request<{ itinerary: CustomTripDay[] }>('/trip-generate.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(params),
  });
}

export type SaveTripParams = {
  tripId?: number;
  destination: string;
  dateFrom: string;
  dateTo: string;
  numTravelers: number;
  budgetRange?: string;
  customBudget?: string;
  travelStyle: string;
  accommodation: string;
  interests: string[];
  specialNotes?: string;
  itinerary: CustomTripDay[];
  action: 'save' | 'submit';
};

export function apiSaveTrip(token: string, params: SaveTripParams) {
  return request<{ tripId: number; status: CustomTripStatus }>('/trip-save.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(params),
  });
}

export function apiListTrips(token: string) {
  return request<{ trips: CustomTrip[] }>('/trip-list.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

/** Admin-only. */
export function apiListCustomTours(token: string) {
  return request<{ trips: CustomTrip[]; statusCounts: Record<CustomTripStatus, number> }>('/custom-tours-list.php', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

/** Admin-only: start_review / approve / deny (deny may include an optional reason). */
export function apiCustomTourAction(token: string, params: { action: 'start_review' | 'approve' | 'deny'; tripId: number; reason?: string }) {
  return request<{ success: boolean }>('/custom-tour-action.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(params),
  });
}

// ── Admin: Accounts (clients + admin/staff) ──────────────────────────────

export type AccountType = 'admin' | 'staff' | 'client';

export type AccountSummary = {
  id: number;
  type: AccountType;
  name: string;
  email: string;
  initials: string;
  roleLabel: string;
  pictureUrl: string | null;
};

export type AccountStats = {
  totalUsers: number;
  adminCount: number;
  staffCount: number;
  clientCount: number;
  totalNew: number;
  adminNew: number;
  staffNew: number;
  clientNew: number;
};

export type AccountActivity = {
  message: string;
  timeAgo: string;
};

export type AccountDetail = AccountSummary & {
  address: string;
  contactNumber: string;
  createdAt: string;
  isActive: boolean;
  /** Only ever populated for admin/staff accounts — audit_log is keyed by username, which clients don't have. */
  recentActivity: AccountActivity[];
};

/** Admin-only. */
export function apiListAccounts(token: string, params?: { role?: 'all' | AccountType; search?: string }) {
  const query = new URLSearchParams();
  if (params?.role) query.set('role', params.role);
  if (params?.search) query.set('search', params.search);
  const qs = query.toString();
  return request<{ stats: AccountStats; accounts: AccountSummary[] }>(`/account-list.php${qs ? `?${qs}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

/** Admin-only. */
export function apiGetAccount(token: string, id: number, type: AccountType) {
  return request<{ account: AccountDetail }>(`/account-detail.php?id=${id}&type=${type}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export type NewStaffAccount = {
  fname: string;
  mname?: string;
  surname: string;
  email: string;
  contactNumber?: string;
  address?: string;
  role: 'staff' | 'admin';
  password: string;
  confirmPassword: string;
};

/** Admin-only: creates a new admin/staff account. */
export function apiCreateAccount(token: string, params: NewStaffAccount) {
  return request<{ id: number; username: string }>('/account-create.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(params),
  });
}
