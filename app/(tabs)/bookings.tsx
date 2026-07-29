import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { gradientFor } from '@/components/admin/gradients';
import { ClientShell } from '@/components/client/client-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import {
  ApiBooking,
  BookingStatus,
  PayableInstallment,
  PaymentScheduleResponse,
  ReuploadablePayment,
  ScheduleInstallmentStatus,
  TourReviewAspects,
} from '@/services/api';
import { listBookings } from '@/services/bookings';
import { getOrCreateConversation } from '@/services/messages';
import { getPaymentSchedule, listPayModeNames, reuploadPayment, submitFinalPayment } from '@/services/payments';
import { submitTourReview } from '@/services/tours';
import { formatDate } from '@/utils/format';
import { ensureMediaLibraryPermission } from '@/utils/media-permissions';

const REVIEW_ASPECTS: { key: keyof TourReviewAspects; label: string }[] = [
  { key: 'service', label: 'Service' },
  { key: 'itinerary', label: 'Itinerary' },
  { key: 'accommodation', label: 'Accommodation' },
  { key: 'valueForMoney', label: 'Value for Money' },
];

const DEFAULT_ASPECT_RATINGS: TourReviewAspects = {
  service: 5,
  itinerary: 5,
  accommodation: 5,
  valueForMoney: 5,
};

// Matches admin's own STATUS_STYLES (app/admin/calendar.tsx) so the same
// status always reads the same color on both sides of the app.
const STATUS_STYLES: Record<BookingStatus, { bg: string; fg: string }> = {
  pending: { bg: '#fff3cd', fg: '#856404' },
  confirmed: { bg: '#d1e7dd', fg: '#0a5c36' },
  completed: { bg: '#cff4fc', fg: '#055160' },
  cancelled: { bg: '#f8d7da', fg: '#842029' },
};

const PAY_STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  'Fully Paid': { bg: '#d1e7dd', fg: '#0a5c36' },
  'Partially Paid': { bg: '#fde8cc', fg: '#7c4700' },
  Pending: { bg: '#fff3cd', fg: '#856404' },
};

const SCHEDULE_STATUS_STYLES: Record<ScheduleInstallmentStatus, { bg: string; fg: string }> = {
  paid: { bg: '#d1e7dd', fg: '#0a5c36' },
  pending: { bg: '#fff3cd', fg: '#856404' },
  overdue: { bg: '#f8d7da', fg: '#842029' },
  waived: { bg: '#e2e3e5', fg: '#41464b' },
};

// `payments.status` is a free-form string set by the website's admin verify/reject
// flow ('fully paid' | 'partially paid' | 'pending' | 'rejected'), distinct from
// payment_schedule's own status enum above.
const LEDGER_STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  'fully paid': { bg: '#d1e7dd', fg: '#0a5c36' },
  'partially paid': { bg: '#d1e7dd', fg: '#0a5c36' },
  pending: { bg: '#fff3cd', fg: '#856404' },
  rejected: { bg: '#f8d7da', fg: '#842029' },
};
const DEFAULT_LEDGER_STATUS_STYLE = { bg: '#e2e3e5', fg: '#41464b' };

type TabKey = 'all' | 'upcoming' | 'completed' | 'cancelled';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
];

const VALID_TABS: TabKey[] = ['all', 'upcoming', 'completed', 'cancelled'];

/** Client tabs only distinguish upcoming/completed/cancelled — pending and
 * confirmed bookings are both just "on the calendar" from a traveler's POV. */
function clientBucket(status: BookingStatus): 'upcoming' | 'completed' | 'cancelled' {
  if (status === 'completed') return 'completed';
  if (status === 'cancelled') return 'cancelled';
  return 'upcoming';
}

function formatGuests(adults: number, children: number): string {
  const parts = [`${adults} Adult${adults !== 1 ? 's' : ''}`];
  if (children > 0) parts.push(`${children} Child${children !== 1 ? 'ren' : ''}`);
  return parts.join(', ');
}

// Plain 'YYYY-MM-DD' dates have no time component, so parsing them directly
// would read as UTC midnight and can display a day off in timezones behind
// UTC — appending a local midnight time avoids that.
function formatIsoDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatDateRange(departureDate: string, returnDate: string | null): string {
  return returnDate ? `${formatIsoDate(departureDate)} – ${formatIsoDate(returnDate)}` : formatIsoDate(departureDate);
}

export default function ClientBookingsScreen() {
  const { tab: tabParam } = useLocalSearchParams<{ tab?: string }>();
  const initialTab = VALID_TABS.includes(tabParam as TabKey) ? (tabParam as TabKey) : 'all';
  const [tab, setTab] = useState<TabKey>(initialTab);
  const [bookings, setBookings] = useState<ApiBooking[] | null>(null);
  const [messagingId, setMessagingId] = useState<number | null>(null);
  const [detailsBooking, setDetailsBooking] = useState<ApiBooking | null>(null);
  const [reviewBooking, setReviewBooking] = useState<ApiBooking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewAspects, setReviewAspects] = useState<TourReviewAspects>(DEFAULT_ASPECT_RATINGS);
  const [reviewText, setReviewText] = useState('');
  const [reviewPhotos, setReviewPhotos] = useState<string[]>([]);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [paymentSchedule, setPaymentSchedule] = useState<PaymentScheduleResponse | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [payModalInstallment, setPayModalInstallment] = useState<PayableInstallment | null>(null);
  const [payModeOptions, setPayModeOptions] = useState<string[]>([]);
  const [selectedPayMode, setSelectedPayMode] = useState('');
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [reuploadingPaymentId, setReuploadingPaymentId] = useState<number | null>(null);

  const load = useCallback(() => {
    listBookings()
      .then(setBookings)
      .catch(() => setBookings([]));
  }, []);

  const refreshSchedule = (bookingId: number) => {
    getPaymentSchedule(bookingId)
      .then(setPaymentSchedule)
      .catch(() => {});
  };

  const openDetails = (bk: ApiBooking) => {
    setDetailsBooking(bk);
    setPaymentSchedule(null);
    setScheduleLoading(true);
    getPaymentSchedule(bk.id)
      .then(setPaymentSchedule)
      .catch(() => setPaymentSchedule(null))
      .finally(() => setScheduleLoading(false));
  };

  const openPayModal = (installment: PayableInstallment) => {
    setSelectedPayMode(payModeOptions[0] ?? '');
    setPayModalInstallment(installment);
  };

  const submitPayBalance = async () => {
    if (!payModalInstallment || !detailsBooking) return;
    if (!selectedPayMode) {
      Alert.alert('Payment method required', 'Please select a payment method.');
      return;
    }
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to upload proof of payment.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;

    setSubmittingPayment(true);
    try {
      await submitFinalPayment(payModalInstallment.scheduleId, selectedPayMode, result.assets[0].uri);
      setPayModalInstallment(null);
      refreshSchedule(detailsBooking.id);
      load();
      Alert.alert('Submitted', 'Your payment proof has been submitted for review.');
    } catch (e) {
      Alert.alert('Could not submit payment', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSubmittingPayment(false);
    }
  };

  const handleReuploadProof = async (payment: ReuploadablePayment) => {
    if (!detailsBooking) return;
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to upload proof of payment.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;

    setReuploadingPaymentId(payment.paymentId);
    try {
      await reuploadPayment(payment.paymentId, result.assets[0].uri);
      refreshSchedule(detailsBooking.id);
      load();
      Alert.alert('Submitted', 'Your new proof of payment has been submitted for review.');
    } catch (e) {
      Alert.alert('Could not submit payment', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setReuploadingPaymentId(null);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
      listPayModeNames()
        .then(setPayModeOptions)
        .catch(() => {});
    }, [load]),
  );

  const filtered = useMemo(() => {
    const all = bookings ?? [];
    if (tab === 'all') return all;
    return all.filter((b) => clientBucket(b.status) === tab);
  }, [tab, bookings]);

  const handleMessage = async (bookingId: number, bookingCode: string, destination: string) => {
    if (messagingId) return;
    setMessagingId(bookingId);
    try {
      const conversation = await getOrCreateConversation(bookingCode, destination);
      router.push(`/(tabs)/messages/${conversation.id}` as never);
    } catch (e) {
      Alert.alert('Could not open conversation', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setMessagingId(null);
    }
  };

  const openReviewModal = (bk: ApiBooking) => {
    setReviewRating(5);
    setReviewAspects(DEFAULT_ASPECT_RATINGS);
    setReviewText('');
    setReviewPhotos([]);
    setReviewBooking(bk);
  };

  const pickReviewPhotos = async () => {
    const remaining = 5 - reviewPhotos.length;
    if (remaining <= 0) return;
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to add photos.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
    });
    if (result.canceled) return;
    const uris = result.assets.map((a) => a.uri).slice(0, remaining);
    setReviewPhotos((prev) => [...prev, ...uris]);
  };

  const removeReviewPhoto = (index: number) => {
    setReviewPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const submitReview = async () => {
    if (!reviewBooking) return;
    if (!reviewText.trim()) {
      Alert.alert('Share a few words', 'Please write a short comment about your trip.');
      return;
    }
    const review = { rating: reviewRating, aspects: reviewAspects, text: reviewText.trim(), photos: reviewPhotos };
    setSubmittingReview(true);
    try {
      await submitTourReview({
        tourId: reviewBooking.tourId,
        bookingReference: reviewBooking.bookingCode,
        rating: review.rating,
        aspects: review.aspects,
        text: review.text,
        photoUris: review.photos,
      });
      setReviewBooking(null);
      Alert.alert('Thank you!', 'Your review has been submitted.');
      load();
    } catch (e) {
      Alert.alert('Could not submit review', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <ClientShell
      activeNav="bookings"
      title="My Bookings"
      subtitle="Track your trips, payments and travel history."
      variant="compact">
      <View style={styles.tabRow}>
        {TABS.map((t) => (
          <Pressable key={t.key} style={styles.tabItem} onPress={() => setTab(t.key)}>
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
            {tab === t.key && <View style={styles.tabUnderline} />}
          </Pressable>
        ))}
      </View>

      <Text style={styles.countLabel}>
        {filtered.length} booking{filtered.length !== 1 ? 's' : ''}
      </Text>

      {bookings === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
      ) : filtered.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="briefcase-outline" size={26} color={Brand.muted} />
          <Text style={styles.emptyText}>No bookings in this category yet.</Text>
          <Pressable style={styles.browseButton} onPress={() => router.push('/(tabs)/tours' as never)}>
            <Text style={styles.browseButtonText}>Browse Tours</Text>
          </Pressable>
        </View>
      ) : (
        filtered.map((bk) => {
          const [from, to] = gradientFor(bk.tourId);
          const statusStyle = STATUS_STYLES[bk.status];
          const payStyle = PAY_STATUS_STYLES[bk.payStatus];
          const balance = Math.max(0, bk.estTotal - bk.paidAmount);
          return (
            <Pressable
              key={bk.id}
              style={styles.card}
              onPress={() => router.push(`/(tabs)/tours/${bk.tourId}` as never)}>
              <View style={styles.cardTopRow}>
                <LinearGradient colors={[from, to]} style={styles.cardIcon}>
                  <Ionicons name="airplane" size={18} color="rgba(255,255,255,0.9)" />
                </LinearGradient>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.destination} numberOfLines={1}>
                    {bk.destination}
                  </Text>
                  <Text style={styles.bookingId}>{bk.bookingCode}</Text>
                </View>
                <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
                  <Text style={[styles.badgeText, { color: statusStyle.fg }]}>{bk.status}</Text>
                </View>
              </View>

              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={13} color={Brand.muted} />
                <Text style={styles.metaText}>{formatDateRange(bk.departureDate, bk.returnDate)}</Text>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="people-outline" size={13} color={Brand.muted} />
                <Text style={styles.metaText}>{formatGuests(bk.adults, bk.children)}</Text>
              </View>

              <View style={styles.paymentRow}>
                <View>
                  <Text style={styles.amountLabel}>Paid</Text>
                  <Text style={styles.amountValue}>₱{bk.paidAmount.toLocaleString()}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.amountLabel}>Balance</Text>
                  <Text style={[styles.amountValue, { color: balance > 0 ? Brand.coral : Brand.teal }]}>
                    ₱{balance.toLocaleString()}
                  </Text>
                </View>
              </View>

              <View style={styles.payBadgeRow}>
                <View style={[styles.payBadge, { backgroundColor: payStyle.bg }]}>
                  <Text style={[styles.payBadgeText, { color: payStyle.fg }]}>{bk.payStatus}</Text>
                </View>
                {bk.status === 'completed' && bk.hasReview && (
                  <View style={styles.reviewedBadge}>
                    <Ionicons name="star" size={11} color={Brand.gold} />
                    <Text style={styles.reviewedBadgeText}>You rated {bk.reviewRating}/5</Text>
                  </View>
                )}
              </View>

              <View style={styles.actionsRow}>
                <Pressable style={styles.actionButton} onPress={() => openDetails(bk)}>
                  <Ionicons name="document-text-outline" size={13} color={Brand.navy} />
                  <Text style={styles.actionButtonText}>Details</Text>
                </Pressable>
                <Pressable
                  style={styles.actionButton}
                  disabled={messagingId === bk.id}
                  onPress={() => handleMessage(bk.id, bk.bookingCode, bk.destination)}>
                  {messagingId === bk.id ? (
                    <ActivityIndicator size="small" color={Brand.navy} />
                  ) : (
                    <>
                      <Ionicons name="chatbubble-outline" size={13} color={Brand.navy} />
                      <Text style={styles.actionButtonText}>Message</Text>
                    </>
                  )}
                </Pressable>
                {bk.status === 'completed' && !bk.hasReview && (
                  <Pressable style={styles.reviewButton} onPress={() => openReviewModal(bk)}>
                    <Ionicons name="star-outline" size={13} color={Brand.white} />
                    <Text style={styles.reviewButtonText}>Review</Text>
                  </Pressable>
                )}
              </View>
            </Pressable>
          );
        })
      )}

      <BookingDetailsModal
        booking={detailsBooking}
        paymentSchedule={paymentSchedule}
        scheduleLoading={scheduleLoading}
        reuploadingPaymentId={reuploadingPaymentId}
        onClose={() => setDetailsBooking(null)}
        onMessage={(bk) => {
          setDetailsBooking(null);
          handleMessage(bk.id, bk.bookingCode, bk.destination);
        }}
        onReview={(bk) => {
          setDetailsBooking(null);
          openReviewModal(bk);
        }}
        onPayBalance={openPayModal}
        onReuploadProof={handleReuploadProof}
      />

      <PayBalanceModal
        installment={payModalInstallment}
        payModeOptions={payModeOptions}
        payMode={selectedPayMode}
        submitting={submittingPayment}
        onChangePayMode={setSelectedPayMode}
        onCancel={() => setPayModalInstallment(null)}
        onSubmit={submitPayBalance}
      />

      <ReviewModal
        booking={reviewBooking}
        rating={reviewRating}
        aspectRatings={reviewAspects}
        text={reviewText}
        photos={reviewPhotos}
        submitting={submittingReview}
        onChangeRating={setReviewRating}
        onChangeAspectRating={(key, value) => setReviewAspects((prev) => ({ ...prev, [key]: value }))}
        onChangeText={setReviewText}
        onAddPhotos={pickReviewPhotos}
        onRemovePhoto={removeReviewPhoto}
        onCancel={() => setReviewBooking(null)}
        onSubmit={submitReview}
      />
    </ClientShell>
  );
}

function BookingDetailsModal({
  booking,
  paymentSchedule,
  scheduleLoading,
  reuploadingPaymentId,
  onClose,
  onMessage,
  onReview,
  onPayBalance,
  onReuploadProof,
}: {
  booking: ApiBooking | null;
  paymentSchedule: PaymentScheduleResponse | null;
  scheduleLoading: boolean;
  reuploadingPaymentId: number | null;
  onClose: () => void;
  onMessage: (bk: ApiBooking) => void;
  onReview: (bk: ApiBooking) => void;
  onPayBalance: (installment: PayableInstallment) => void;
  onReuploadProof: (payment: ReuploadablePayment) => void;
}) {
  if (!booking) return null;
  const statusStyle = STATUS_STYLES[booking.status];
  const payStyle = PAY_STATUS_STYLES[booking.payStatus];
  const balance = Math.max(0, booking.estTotal - booking.paidAmount);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                {booking.destination}
              </Text>
              <Pressable onPress={onClose} hitSlop={6}>
                <Ionicons name="close" size={18} color={Brand.muted} />
              </Pressable>
            </View>

            <View style={styles.detailsBadgeRow}>
              <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
                <Text style={[styles.badgeText, { color: statusStyle.fg }]}>{booking.status}</Text>
              </View>
              <View style={[styles.payBadge, { backgroundColor: payStyle.bg }]}>
                <Text style={[styles.payBadgeText, { color: payStyle.fg }]}>{booking.payStatus}</Text>
              </View>
            </View>

            <DetailRow icon="pricetag-outline" label="Booking Reference" value={booking.bookingCode} />
            <DetailRow
              icon="calendar-outline"
              label="Travel Dates"
              value={formatDateRange(booking.departureDate, booking.returnDate)}
            />
            <DetailRow icon="people-outline" label="Guests" value={formatGuests(booking.adults, booking.children)} />
            <DetailRow icon="map-outline" label="Tour Type" value={`${booking.tourType} · ${booking.duration}`} />
            <DetailRow icon="card-outline" label="Payment Method" value={booking.payMode} />
            <DetailRow icon="time-outline" label="Booked On" value={formatDate(booking.createdAt)} />

            <View style={styles.detailsTotalsRow}>
              <View>
                <Text style={styles.amountLabel}>Total</Text>
                <Text style={styles.amountValue}>₱{booking.estTotal.toLocaleString()}</Text>
              </View>
              <View>
                <Text style={styles.amountLabel}>Paid</Text>
                <Text style={styles.amountValue}>₱{booking.paidAmount.toLocaleString()}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={styles.amountLabel}>Balance</Text>
                <Text style={[styles.amountValue, { color: balance > 0 ? Brand.coral : Brand.teal }]}>
                  ₱{balance.toLocaleString()}
                </Text>
              </View>
            </View>

            {scheduleLoading && <ActivityIndicator color={Brand.teal} style={styles.scheduleLoading} />}

            {!!(paymentSchedule && (paymentSchedule.schedule.length || paymentSchedule.payments.length)) && (
              <View style={styles.scheduleBox}>
                {!!paymentSchedule.schedule.length && <Text style={styles.fieldLabel}>Payment Schedule</Text>}
                {paymentSchedule.schedule.map((inst) => (
                  <View key={inst.scheduleId} style={styles.scheduleRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.scheduleLabel} numberOfLines={1}>
                        {inst.label}
                      </Text>
                      <Text style={styles.scheduleDue}>Due {formatIsoDate(inst.dueDate)}</Text>
                    </View>
                    <Text style={styles.scheduleAmount}>₱{inst.amount.toLocaleString()}</Text>
                    <View style={[styles.scheduleStatusBadge, { backgroundColor: SCHEDULE_STATUS_STYLES[inst.status].bg }]}>
                      <Text style={[styles.scheduleStatusText, { color: SCHEDULE_STATUS_STYLES[inst.status].fg }]}>
                        {inst.status}
                      </Text>
                    </View>
                  </View>
                ))}

                {!!paymentSchedule.payments.length && (
                  <View style={styles.ledgerBox}>
                    <Text style={styles.ledgerTitle}>Payment History</Text>
                    {paymentSchedule.payments.map((p) => (
                      <View key={p.paymentId} style={styles.ledgerRow}>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={styles.ledgerMode}>{p.payMode}</Text>
                          <Text style={styles.ledgerDate}>{formatDate(p.paymentDate)}</Text>
                        </View>
                        <Text style={styles.ledgerAmount}>₱{p.payAmount.toLocaleString()}</Text>
                        <View
                          style={[
                            styles.scheduleStatusBadge,
                            { backgroundColor: (LEDGER_STATUS_STYLES[p.status] ?? DEFAULT_LEDGER_STATUS_STYLE).bg },
                          ]}>
                          <Text
                            style={[
                              styles.scheduleStatusText,
                              { color: (LEDGER_STATUS_STYLES[p.status] ?? DEFAULT_LEDGER_STATUS_STYLE).fg },
                            ]}>
                            {p.status}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                {paymentSchedule.reuploadablePayment ? (
                  <View style={styles.rejectedBox}>
                    <View style={styles.rejectedTitleRow}>
                      <Ionicons name="alert-circle" size={14} color={Brand.coral} />
                      <Text style={styles.rejectedTitle}>Payment Rejected</Text>
                    </View>
                    {!!paymentSchedule.reuploadablePayment.rejectionReason && (
                      <Text style={styles.rejectedReason}>{paymentSchedule.reuploadablePayment.rejectionReason}</Text>
                    )}
                    <Pressable
                      style={styles.payActionButton}
                      disabled={reuploadingPaymentId === paymentSchedule.reuploadablePayment.paymentId}
                      onPress={() => onReuploadProof(paymentSchedule.reuploadablePayment!)}>
                      {reuploadingPaymentId === paymentSchedule.reuploadablePayment.paymentId ? (
                        <ActivityIndicator color={Brand.white} size="small" />
                      ) : (
                        <>
                          <Ionicons name="cloud-upload-outline" size={13} color={Brand.white} />
                          <Text style={styles.payActionButtonText}>Re-upload Proof</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                ) : (
                  paymentSchedule.payableInstallment && (
                    <Pressable style={styles.payActionButton} onPress={() => onPayBalance(paymentSchedule.payableInstallment!)}>
                      <Ionicons name="wallet-outline" size={13} color={Brand.white} />
                      <Text style={styles.payActionButtonText}>
                        Pay {paymentSchedule.payableInstallment.label} · ₱
                        {paymentSchedule.payableInstallment.amount.toLocaleString()}
                      </Text>
                    </Pressable>
                  )
                )}
              </View>
            )}

            {booking.hasReview && (
              <View style={styles.yourReviewBox}>
                <Text style={styles.yourReviewLabel}>Your Review</Text>
                <Text style={styles.yourReviewStars}>{'★'.repeat(booking.reviewRating ?? 0)}</Text>
                {!!booking.reviewAspects && (
                  <View style={styles.yourReviewAspectRow}>
                    {REVIEW_ASPECTS.map((aspect) => (
                      <Text key={aspect.key} style={styles.yourReviewAspectText}>
                        {aspect.label} {booking.reviewAspects![aspect.key]}★
                      </Text>
                    ))}
                  </View>
                )}
                {!!booking.reviewText && <Text style={styles.yourReviewText}>&quot;{booking.reviewText}&quot;</Text>}
                {!!booking.reviewPhotos?.length && (
                  <View style={styles.photoRow}>
                    {booking.reviewPhotos.map((uri, i) => (
                      <Image key={uri + i} source={{ uri }} style={styles.photoThumb} contentFit="cover" />
                    ))}
                  </View>
                )}
              </View>
            )}

            <View style={styles.modalFooter}>
              <Pressable style={styles.btnCancel} onPress={() => onMessage(booking)}>
                <Ionicons name="chatbubble-outline" size={13} color={Brand.muted} />
                <Text style={styles.btnCancelText}>Message</Text>
              </Pressable>
              {booking.status === 'completed' && !booking.hasReview ? (
                <Pressable style={styles.btnSubmit} onPress={() => onReview(booking)}>
                  <Ionicons name="star-outline" size={13} color={Brand.white} />
                  <Text style={styles.btnSubmitText}>Leave a Review</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={styles.btnSubmit}
                  onPress={() => {
                    onClose();
                    router.push(`/(tabs)/tours/${booking.tourId}` as never);
                  }}>
                  <Ionicons name="airplane-outline" size={13} color={Brand.white} />
                  <Text style={styles.btnSubmitText}>View Tour</Text>
                </Pressable>
              )}
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PayBalanceModal({
  installment,
  payModeOptions,
  payMode,
  submitting,
  onChangePayMode,
  onCancel,
  onSubmit,
}: {
  installment: PayableInstallment | null;
  payModeOptions: string[];
  payMode: string;
  submitting: boolean;
  onChangePayMode: (mode: string) => void;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  if (!installment) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.modalBackdrop} onPress={onCancel}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle} numberOfLines={1}>
              Pay {installment.label}
            </Text>
            <Pressable onPress={onCancel} hitSlop={6}>
              <Ionicons name="close" size={18} color={Brand.muted} />
            </Pressable>
          </View>

          <Text style={styles.payAmountDue}>₱{installment.amount.toLocaleString()}</Text>
          <Text style={styles.photoHint}>Due {formatIsoDate(installment.dueDate)}</Text>

          <Text style={styles.fieldLabel}>Payment Method</Text>
          <View style={styles.typeRow}>
            {payModeOptions.map((opt) => (
              <Pressable
                key={opt}
                style={[styles.typeOpt, payMode === opt && styles.typeOptSel]}
                onPress={() => onChangePayMode(opt)}>
                <Text style={[styles.typeOptText, payMode === opt && styles.typeOptTextSel]}>{opt}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.photoHint}>You&apos;ll be asked to choose your proof-of-payment screenshot next.</Text>

          <View style={styles.modalFooter}>
            <Pressable style={styles.btnCancel} onPress={onCancel} disabled={submitting}>
              <Text style={styles.btnCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.btnSubmit} onPress={onSubmit} disabled={submitting}>
              {submitting ? (
                <ActivityIndicator color={Brand.white} size="small" />
              ) : (
                <>
                  <Ionicons name="image-outline" size={13} color={Brand.white} />
                  <Text style={styles.btnSubmitText}>Choose Proof & Submit</Text>
                </>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailRowLeft}>
        <Ionicons name={icon} size={14} color={Brand.teal2} />
        <Text style={styles.detailLabel}>{label}</Text>
      </View>
      <Text style={styles.detailValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function ReviewModal({
  booking,
  rating,
  aspectRatings,
  text,
  photos,
  submitting,
  onChangeRating,
  onChangeAspectRating,
  onChangeText,
  onAddPhotos,
  onRemovePhoto,
  onCancel,
  onSubmit,
}: {
  booking: ApiBooking | null;
  rating: number;
  aspectRatings: TourReviewAspects;
  text: string;
  photos: string[];
  submitting: boolean;
  onChangeRating: (rating: number) => void;
  onChangeAspectRating: (key: keyof TourReviewAspects, value: number) => void;
  onChangeText: (text: string) => void;
  onAddPhotos: () => void;
  onRemovePhoto: (index: number) => void;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  if (!booking) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.modalBackdrop} onPress={onCancel}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                Write a Review
              </Text>
              <Pressable onPress={onCancel} hitSlop={6}>
                <Ionicons name="close" size={18} color={Brand.muted} />
              </Pressable>
            </View>

            <View style={styles.reviewTripCard}>
              <LinearGradient colors={gradientFor(booking.tourId)} style={styles.reviewTripImage}>
                <Ionicons name="image-outline" size={20} color="rgba(255,255,255,0.7)" />
              </LinearGradient>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.reviewTripName} numberOfLines={1}>
                  {booking.destination}
                </Text>
                <View style={styles.reviewTripMetaRow}>
                  <Ionicons name="location-outline" size={11} color={Brand.muted} />
                  <Text style={styles.reviewTripMetaText} numberOfLines={1}>
                    {booking.tourType} · {booking.duration}
                  </Text>
                </View>
                <View style={styles.reviewTripMetaRow}>
                  <Ionicons name="calendar-outline" size={11} color={Brand.muted} />
                  <Text style={styles.reviewTripMetaText} numberOfLines={1}>
                    {formatDateRange(booking.departureDate, booking.returnDate)}
                  </Text>
                </View>
              </View>
            </View>

            <Text style={styles.fieldLabel}>How would you rate this overall experience?</Text>
            <View style={styles.starPickerRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Pressable key={n} onPress={() => onChangeRating(n)} hitSlop={4}>
                  <Ionicons
                    name={n <= rating ? 'star' : 'star-outline'}
                    size={30}
                    color={Brand.gold}
                    style={styles.starPickerIcon}
                  />
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Rate the Following Aspects</Text>
            <View style={styles.aspectList}>
              {REVIEW_ASPECTS.map((aspect) => (
                <View key={aspect.key} style={styles.aspectRow}>
                  <View style={styles.aspectLeft}>
                    <Ionicons name="checkmark-circle" size={14} color={Brand.teal2} />
                    <Text style={styles.aspectLabel}>{aspect.label}</Text>
                  </View>
                  <View style={styles.aspectStars}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Pressable key={n} onPress={() => onChangeAspectRating(aspect.key, n)} hitSlop={3}>
                        <Ionicons
                          name={n <= aspectRatings[aspect.key] ? 'star' : 'star-outline'}
                          size={15}
                          color={Brand.gold}
                        />
                      </Pressable>
                    ))}
                  </View>
                </View>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Share Your Experience</Text>
            <TextInput
              style={styles.reviewInput}
              placeholder="Share your thoughts about the tour..."
              placeholderTextColor={Brand.muted}
              value={text}
              onChangeText={(t) => onChangeText(t.slice(0, 500))}
              maxLength={500}
              multiline
            />
            <Text style={styles.charCounter}>{text.length}/500</Text>

            <Text style={styles.fieldLabel}>Upload Photos (Optional)</Text>
            <Text style={styles.photoHint}>Add up to 5 photos to accompany your review.</Text>
            <View style={styles.photoRow}>
              {photos.map((uri, i) => (
                <View key={uri + i} style={styles.photoThumbWrap}>
                  <Image source={{ uri }} style={styles.photoThumb} contentFit="cover" />
                  <Pressable style={styles.photoRemove} onPress={() => onRemovePhoto(i)} hitSlop={6}>
                    <Ionicons name="close" size={11} color={Brand.white} />
                  </Pressable>
                </View>
              ))}
              {photos.length < 5 && (
                <Pressable style={styles.photoAddBtn} onPress={onAddPhotos}>
                  <Ionicons name="camera-outline" size={18} color={Brand.teal2} />
                  <Text style={styles.photoAddText}>Add</Text>
                </Pressable>
              )}
            </View>

            <View style={styles.modalFooter}>
              <Pressable style={styles.btnCancel} onPress={onCancel} disabled={submitting}>
                <Text style={styles.btnCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.btnSubmit} onPress={onSubmit} disabled={submitting}>
                {submitting ? (
                  <ActivityIndicator color={Brand.white} size="small" />
                ) : (
                  <Text style={styles.btnSubmitText}>Submit Review</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderBottomWidth: 2,
    borderBottomColor: Brand.border,
  },
  tabItem: {
    paddingHorizontal: 4,
    paddingVertical: 10,
    marginRight: 18,
  },
  tabText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.muted,
  },
  tabTextActive: {
    color: Brand.coral,
  },
  tabUnderline: {
    height: 2,
    backgroundColor: Brand.coral,
    marginTop: 8,
    marginBottom: -10,
  },
  countLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    marginTop: -8,
  },
  emptyBox: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    gap: 4,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  browseButton: {
    marginTop: 10,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  browseButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.white,
  },
  card: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Brand.border,
    padding: 14,
    gap: 8,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destination: {
    fontFamily: BrandFonts.heading,
    fontSize: 14.5,
    color: Brand.navy,
  },
  bookingId: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
  },
  badgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
    textTransform: 'capitalize',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  metaText: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
  },
  paymentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  amountLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  amountValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
    marginTop: 1,
  },
  payBadgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  payBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  payBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
  },
  reviewedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.goldLight,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  reviewedBadgeText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
    color: Brand.gold2,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 7,
    paddingVertical: 7,
  },
  actionButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  reviewButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: Brand.gold,
    borderRadius: 7,
    paddingVertical: 7,
  },
  reviewButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '86%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
    flexShrink: 1,
    marginRight: 10,
  },
  detailsBadgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  detailRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  detailLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12,
    color: Brand.muted,
  },
  detailValue: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
    flexShrink: 1,
    textAlign: 'right',
  },
  detailsTotalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  yourReviewBox: {
    backgroundColor: Brand.tealLight,
    borderRadius: 10,
    padding: 12,
    marginTop: 14,
    gap: 4,
  },
  yourReviewLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  yourReviewStars: {
    fontSize: 13,
    color: Brand.gold,
  },
  yourReviewAspectRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  yourReviewAspectText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10.5,
    color: Brand.navy,
  },
  yourReviewText: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.muted,
    fontStyle: 'italic',
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 10,
    marginBottom: 6,
  },
  reviewTripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Brand.tealLight,
    borderRadius: 12,
    padding: 10,
    marginBottom: 6,
  },
  reviewTripImage: {
    width: 46,
    height: 46,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewTripName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.navy,
  },
  reviewTripMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 1,
  },
  reviewTripMetaText: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    flexShrink: 1,
  },
  starPickerRow: {
    flexDirection: 'row',
    gap: 6,
  },
  starPickerIcon: {
    marginRight: 2,
  },
  aspectList: {
    gap: 10,
  },
  aspectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  aspectLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  aspectLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.navy,
  },
  aspectStars: {
    flexDirection: 'row',
    gap: 3,
  },
  charCounter: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    textAlign: 'right',
    marginTop: 4,
  },
  photoHint: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: -4,
    marginBottom: 8,
  },
  photoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  photoThumbWrap: {
    position: 'relative',
  },
  photoThumb: {
    width: 60,
    height: 60,
    borderRadius: 10,
    backgroundColor: Brand.tealLight,
  },
  photoRemove: {
    position: 'absolute',
    top: -5,
    right: -5,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Brand.coral,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: Brand.white,
  },
  photoAddBtn: {
    width: 60,
    height: 60,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoAddText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
    color: Brand.teal2,
    marginTop: 2,
  },
  reviewInput: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 90,
    textAlignVertical: 'top',
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  btnCancel: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#f4f6f8',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingVertical: 11,
  },
  btnCancelText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.muted,
  },
  btnSubmit: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 11,
  },
  btnSubmitText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
  scheduleLoading: {
    marginTop: 14,
  },
  scheduleBox: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  scheduleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  scheduleLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  scheduleDue: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  scheduleAmount: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  scheduleStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  scheduleStatusText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9,
    textTransform: 'capitalize',
  },
  ledgerBox: {
    marginTop: 6,
  },
  ledgerTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 10,
    marginBottom: 4,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  ledgerMode: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11.5,
    color: Brand.navy,
  },
  ledgerDate: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    marginTop: 1,
  },
  ledgerAmount: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  rejectedBox: {
    backgroundColor: '#fdeceb',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    gap: 6,
  },
  rejectedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  rejectedTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11.5,
    color: Brand.coral,
  },
  rejectedReason: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: '#7a2a20',
    lineHeight: 16,
  },
  payActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 10,
    marginTop: 10,
  },
  payActionButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.white,
  },
  payAmountDue: {
    fontFamily: BrandFonts.heading,
    fontSize: 24,
    color: Brand.navy,
    marginTop: 2,
  },
  typeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  typeOpt: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  typeOptSel: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  typeOptText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.muted,
  },
  typeOptTextSel: {
    color: Brand.teal2,
  },
});
