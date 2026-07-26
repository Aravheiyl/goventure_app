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

export type NotificationType = 'message' | 'admin_broadcast';

export type AppNotification = {
  id: number;
  type: NotificationType;
  title: string;
  body: string | null;
  conversationId: number | null;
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
  adultPaxCost: number;
  childPaxCost: number;
  tourType: string;
  tourFormat: TourFormat;
  flightType: string;
  status: TourStatus;
  isActive: boolean;
  bookingCount: number;
  includes: string[];
  coverImageUrl: string | null;
  /** Null when the tour has zero reviews yet — never faked as a default number. */
  rating: number | null;
  reviewCount: number;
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

export type NewTourItineraryDay = {
  dayLabel: string;
  title: string;
  startTime: string;
  endTime: string;
  location: string;
  meals: string[];
  hotel: string;
  body: string;
};

export type NewTourDiscount = {
  name: string;
  type: 'percent' | 'fixed';
  value: number;
};

export type NewTourDepartureDate = {
  departureDate: string;
  returnDate: string;
  priceOverride?: number;
};

export type TourFormParams = {
  destination: string;
  subTitle?: string;
  description?: string;
  duration: string;
  adultPrice: number;
  childPrice?: number;
  tourType: string;
  tourFormat: TourFormat;
  flightType: string;
  status: TourStatus;
  includesTags: string[];
  itinerary: NewTourItineraryDay[];
  inclusions: string[];
  exclusions: string[];
  discounts: NewTourDiscount[];
  departureDates: NewTourDepartureDate[];
  /** A local file URI to upload. Remote http(s) URLs (an unchanged existing
   * cover image) are skipped — there is nothing new to upload. */
  coverImageUri?: string;
};

function buildTourFormData(params: TourFormParams): FormData {
  const mimeByExt: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

  const form = new FormData();
  form.append('destination', params.destination);
  if (params.subTitle) form.append('subTitle', params.subTitle);
  if (params.description) form.append('description', params.description);
  form.append('duration', params.duration);
  form.append('adultPrice', String(params.adultPrice));
  form.append('childPrice', String(params.childPrice ?? 0));
  form.append('tourType', params.tourType);
  form.append('tourFormat', params.tourFormat);
  form.append('flightType', params.flightType);
  form.append('status', params.status);
  if (params.includesTags.length > 0) form.append('includesTags', params.includesTags.join(','));
  form.append('itinerary', JSON.stringify(params.itinerary));
  form.append('inclusions', JSON.stringify(params.inclusions));
  form.append('exclusions', JSON.stringify(params.exclusions));
  form.append('discounts', JSON.stringify(params.discounts));
  form.append('departureDates', JSON.stringify(params.departureDates));
  if (params.coverImageUri && !params.coverImageUri.startsWith('http')) {
    const filename = params.coverImageUri.split('/').pop() || 'cover.jpg';
    const ext = (/\.(\w+)$/.exec(filename)?.[1] || 'jpg').toLowerCase();
    form.append('coverImage', {
      uri: params.coverImageUri,
      name: filename,
      type: mimeByExt[ext] || 'image/jpeg',
    } as unknown as Blob);
  }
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

export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';
export type BookingPayStatus = 'Pending' | 'Partially Paid' | 'Fully Paid';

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
  createdAt: string;
  updatedAt: string;
  /** Derived by matching tour_reviews.booking_reference against this booking's own code. */
  hasReview: boolean;
  reviewRating: number | null;
  reviewAspects: TourReviewAspects | null;
  reviewText: string | null;
  reviewPhotos: string[];
};

export function apiCreateBooking(
  token: string,
  params: {
    tourId: number;
    tourDepartureDateId: number;
    adults: number;
    children?: number;
    payMode: string;
    payReference?: string;
  },
) {
  return request<{ booking: ApiBooking }>('/booking-create.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(params),
  });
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
  params: { bookingId: number; status?: BookingStatus; note?: string; paidAmount?: number },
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

export type DashboardStatKey = 'successfulBookings' | 'totalSales' | 'pendingBookings' | 'pendingPayments';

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

export type AdminDashboardResponse = {
  stats: Record<DashboardStatKey, DashboardStat>;
  bookingTrends: { labels: string[]; bookings: number[]; granularity: 'daily' | 'monthly' };
  destinations: DashboardDestination[];
  peakHours: { labels: string[]; bookings: number[] };
  bookingHeatmap: { dayLabels: string[]; matrix: number[][]; max: number };
  revenueBreakdown: DashboardBreakdownSlice[];
  revenueTotal: number;
  revenueTotalLabel: string;
  bookingStatusRows: DashboardBreakdownSlice[];
  bookingStatusTotal: number;
  recentBookings: DashboardRecentBooking[];
  recentActivities: DashboardActivity[];
  statDetails: Record<'successfulBookings' | 'totalSales' | 'pendingBookings' | 'pendingPayments', DashboardStatDetailRow[]>;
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

export function apiRejectPayment(token: string, paymentId: number) {
  return request<{ success: boolean }>('/payment-reject.php', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ paymentId }),
  });
}

/** An <Image> source can't attach an Authorization header, so the token rides along as a query param. */
export function paymentProofUrl(token: string, paymentId: number): string {
  return `${API_BASE_URL}/payment-proof.php?id=${paymentId}&token=${encodeURIComponent(token)}`;
}
