import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { gradientFor } from '@/components/admin/gradients';
import { Brand, BrandFonts } from '@/constants/brand';
import { ApiBooking, BookingPayStatus, BookingStatus } from '@/services/api';
import { getBooking, updateBookingStatus } from '@/services/bookings';
import { initialsFor } from '@/utils/format';

const PAYMENT_STYLES: Record<BookingPayStatus, { bg: string; fg: string }> = {
  'Fully Paid': { bg: '#d1e7dd', fg: '#0a5c36' },
  'Partially Paid': { bg: '#fde8cc', fg: '#7c4700' },
  Pending: { bg: '#fff3cd', fg: '#856404' },
};

const STATUS_STYLES: Record<BookingStatus, { bg: string; fg: string }> = {
  pending: { bg: '#fff3cd', fg: '#856404' },
  confirmed: { bg: '#d1e7dd', fg: '#0a5c36' },
  completed: { bg: '#cff4fc', fg: '#055160' },
  cancelled: { bg: '#f8d7da', fg: '#842029' },
};

// Plain 'YYYY-MM-DD' dates have no time component, so parsing them directly
// would read as UTC midnight and can display a day off in timezones behind
// UTC — appending a local midnight time avoids that.
function formatIsoDate(iso: string): string {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function BookingDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = Number(id);

  const [booking, setBooking] = useState<ApiBooking | null>(null);
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [changingStatus, setChangingStatus] = useState(false);
  const [paidAmountInput, setPaidAmountInput] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);
  const [commissionInput, setCommissionInput] = useState('');
  const [savingCommission, setSavingCommission] = useState(false);
  const [cancelBoxOpen, setCancelBoxOpen] = useState(false);
  const [cancelReasonInput, setCancelReasonInput] = useState('');

  const load = useCallback(() => {
    getBooking(bookingId)
      .then((bk) => {
        setBooking(bk);
        setNote(bk.note ?? '');
        setPaidAmountInput(String(bk.paidAmount));
        setCommissionInput(bk.adminCommissionAmount !== null ? String(bk.adminCommissionAmount) : '');
      })
      .catch(() => setBooking(null))
      .finally(() => setLoading(false));
  }, [bookingId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const changeStatus = async (status: BookingStatus) => {
    setChangingStatus(true);
    try {
      const updated = await updateBookingStatus(bookingId, { status });
      setBooking(updated);
    } catch (e) {
      Alert.alert('Could not update booking', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setChangingStatus(false);
    }
  };

  const saveNote = async () => {
    setSavingNote(true);
    try {
      const updated = await updateBookingStatus(bookingId, { note });
      setBooking(updated);
      Alert.alert('Saved', 'Note updated.');
    } catch (e) {
      Alert.alert('Could not save note', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSavingNote(false);
    }
  };

  const savePayment = async () => {
    const amount = Number(paidAmountInput);
    if (!paidAmountInput.trim() || Number.isNaN(amount) || amount < 0) {
      Alert.alert('Invalid amount', 'Please enter a valid paid amount.');
      return;
    }
    setSavingPayment(true);
    try {
      const updated = await updateBookingStatus(bookingId, { paidAmount: Math.round(amount) });
      setBooking(updated);
      setPaidAmountInput(String(updated.paidAmount));
      Alert.alert('Saved', 'Payment recorded.');
    } catch (e) {
      Alert.alert('Could not save payment', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSavingPayment(false);
    }
  };

  const saveCommission = async () => {
    const trimmed = commissionInput.trim();
    const amount = trimmed ? Number(trimmed) : null;
    if (trimmed && (Number.isNaN(amount) || (amount ?? 0) < 0)) {
      Alert.alert('Invalid amount', 'Please enter a valid commission amount.');
      return;
    }
    setSavingCommission(true);
    try {
      const updated = await updateBookingStatus(bookingId, { commissionAmount: amount });
      setBooking(updated);
      setCommissionInput(updated.adminCommissionAmount !== null ? String(updated.adminCommissionAmount) : '');
      Alert.alert('Saved', 'Commission updated.');
    } catch (e) {
      Alert.alert('Could not save commission', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSavingCommission(false);
    }
  };

  const submitCancel = async () => {
    setChangingStatus(true);
    try {
      const updated = await updateBookingStatus(bookingId, { status: 'cancelled', reason: cancelReasonInput.trim() });
      setBooking(updated);
      setCancelBoxOpen(false);
      setCancelReasonInput('');
    } catch (e) {
      Alert.alert('Could not cancel booking', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setChangingStatus(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.notFound}>
        <ActivityIndicator color={Brand.teal} />
      </SafeAreaView>
    );
  }

  if (!booking) {
    return (
      <SafeAreaView style={styles.notFound}>
        <Text style={styles.notFoundText}>Booking not found.</Text>
      </SafeAreaView>
    );
  }

  const [from, to] = gradientFor(booking.id);
  const statusStyle = STATUS_STYLES[booking.status];
  const paymentStyle = PAYMENT_STYLES[booking.payStatus];

  return (
    <View style={styles.root}>
      <LinearGradient colors={[from, to]} style={styles.banner}>
        <SafeAreaView edges={['top']}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={20} color={Brand.white} />
          </Pressable>
        </SafeAreaView>
        <Ionicons name="airplane" size={70} color="rgba(255,255,255,0.2)" style={styles.bannerIcon} />
        <Text style={styles.bannerLabel}>{booking.destination}</Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>Booking Info</Text>
        <View style={styles.infoGrid}>
          <InfoCell label="Reference" value={booking.bookingCode} />
          <InfoCell
            label="Booking Status"
            valueNode={
              <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
                <Text style={[styles.badgeText, { color: statusStyle.fg }]}>{booking.status}</Text>
              </View>
            }
          />
          <InfoCell
            label="Travel Dates"
            value={
              booking.returnDate
                ? `${formatIsoDate(booking.departureDate)} – ${formatIsoDate(booking.returnDate)}`
                : formatIsoDate(booking.departureDate)
            }
          />
          <InfoCell label="Travelers" value={`${booking.adults + booking.children} pax`} />
          <InfoCell label="Total Price" value={`₱${booking.estTotal.toLocaleString()}`} />
          <InfoCell
            label="Payment Status"
            valueNode={
              <View style={[styles.badge, { backgroundColor: paymentStyle.bg }]}>
                <Text style={[styles.badgeText, { color: paymentStyle.fg }]}>{booking.payStatus}</Text>
              </View>
            }
          />
        </View>

        <Text style={styles.sectionTitle}>Payment</Text>
        <View style={styles.paymentSection}>
          <View style={styles.paymentTotalsRow}>
            <View>
              <Text style={styles.paymentAmountLabel}>Total</Text>
              <Text style={styles.paymentAmountValue}>₱{booking.estTotal.toLocaleString()}</Text>
            </View>
            <View>
              <Text style={styles.paymentAmountLabel}>Paid</Text>
              <Text style={styles.paymentAmountValue}>₱{booking.paidAmount.toLocaleString()}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.paymentAmountLabel}>Balance</Text>
              <Text
                style={[
                  styles.paymentAmountValue,
                  { color: booking.estTotal - booking.paidAmount > 0 ? Brand.coral : Brand.teal },
                ]}>
                ₱{Math.max(0, booking.estTotal - booking.paidAmount).toLocaleString()}
              </Text>
            </View>
          </View>

          <Text style={styles.paymentFieldLabel}>Amount Paid So Far (₱)</Text>
          <View style={styles.paymentInputRow}>
            <TextInput
              style={styles.paymentInput}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={Brand.muted}
              value={paidAmountInput}
              onChangeText={setPaidAmountInput}
            />
            <Pressable style={styles.savePaymentButton} onPress={savePayment} disabled={savingPayment}>
              {savingPayment ? (
                <ActivityIndicator color={Brand.white} size="small" />
              ) : (
                <Text style={styles.actionButtonText}>Save</Text>
              )}
            </Pressable>
          </View>
        </View>

        {!!booking.travelers && booking.travelers.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Travelers</Text>
            <View style={styles.travelersCard}>
              {booking.travelers.map((tr, i) => (
                <View key={i} style={[styles.travelerRow, i === booking.travelers!.length - 1 && { borderBottomWidth: 0 }]}>
                  <Text style={styles.travelerName}>
                    {tr.name} <Text style={styles.travelerType}>({tr.type})</Text>
                  </Text>
                  <Text style={styles.travelerIdStatus}>
                    Valid ID: {tr.hasValidId ? tr.validIdType || 'Provided' : 'not provided'}
                  </Text>
                </View>
              ))}
            </View>
          </>
        )}

        <Text style={styles.sectionTitle}>Client Information</Text>
        <View style={styles.clientSection}>
          <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.clientAvatar}>
            <Text style={styles.clientAvatarText}>{initialsFor(booking.userName)}</Text>
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.clientName}>{booking.userName}</Text>
            <Text style={styles.clientEmail}>{booking.userEmail}</Text>
          </View>
          <Pressable
            style={styles.viewClientButton}
            onPress={() => router.push(`/admin/accounts/${booking.userId}?type=client` as never)}>
            <Ionicons name="person-outline" size={13} color={Brand.teal2} />
            <Text style={styles.viewClientButtonText}>View Client</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Commission</Text>
        <View style={styles.commissionCard}>
          {booking.bookingType === 'charter' ? (
            <>
              <View style={styles.commissionModeRow}>
                <Ionicons name="airplane-outline" size={14} color={Brand.teal2} />
                <Text style={styles.commissionModeText}>Charter flight / cruise</Text>
              </View>
              <View style={styles.commissionAutoBox}>
                <Text style={styles.commissionAutoText}>
                  ₱{booking.commission.toLocaleString()} ({booking.adults + booking.children} pax × ₱2,000)
                </Text>
              </View>
            </>
          ) : (
            <>
              <View style={styles.commissionModeRow}>
                <Ionicons name="pricetag-outline" size={14} color={Brand.coral2} />
                <Text style={styles.commissionModeText}>Personalized tour</Text>
              </View>
              <View style={styles.commissionInputRow}>
                <TextInput
                  style={styles.paymentInput}
                  keyboardType="numeric"
                  placeholder="Enter commission amount"
                  placeholderTextColor={Brand.muted}
                  value={commissionInput}
                  onChangeText={setCommissionInput}
                />
                <Pressable style={styles.savePaymentButton} onPress={saveCommission} disabled={savingCommission}>
                  {savingCommission ? (
                    <ActivityIndicator color={Brand.white} size="small" />
                  ) : (
                    <Text style={styles.actionButtonText}>Save</Text>
                  )}
                </Pressable>
              </View>
            </>
          )}
          <Text style={styles.commissionHint}>
            Charter flight and cruise tours earn a fixed ₱2,000 per passenger, calculated automatically. Personalized tours
            use the amount you set here — this feeds directly into the dashboard&apos;s Commission Profit analytics.
          </Text>
        </View>

        <Text style={styles.noteLabel}>Note:</Text>
        <TextInput
          style={styles.noteInput}
          multiline
          placeholder="Add a note for this booking…"
          placeholderTextColor={Brand.muted}
          value={note}
          onChangeText={setNote}
        />
        <Pressable style={styles.saveNoteButton} onPress={saveNote} disabled={savingNote}>
          {savingNote ? (
            <ActivityIndicator color={Brand.white} size="small" />
          ) : (
            <Text style={styles.actionButtonText}>Save Note</Text>
          )}
        </Pressable>

        <View style={styles.actionRow}>
          {booking.status === 'pending' && (
            <Pressable
              style={[styles.actionButton, styles.confirmButton]}
              disabled={changingStatus}
              onPress={() => changeStatus('confirmed')}>
              <Ionicons name="checkmark" size={15} color={Brand.white} />
              <Text style={styles.actionButtonText}>Confirm</Text>
            </Pressable>
          )}
          {booking.status === 'confirmed' && (
            <Pressable
              style={[styles.actionButton, styles.confirmButton]}
              disabled={changingStatus}
              onPress={() => changeStatus('completed')}>
              <Ionicons name="checkmark-done" size={15} color={Brand.white} />
              <Text style={styles.actionButtonText}>Mark Completed</Text>
            </Pressable>
          )}
          <Pressable
            style={[styles.actionButton, styles.messageButton]}
            onPress={() => router.push('/admin/messages' as never)}>
            <Ionicons name="mail-outline" size={15} color={Brand.navy} />
            <Text style={[styles.actionButtonText, { color: Brand.navy }]}>Message</Text>
          </Pressable>
          {(booking.status === 'pending' || booking.status === 'confirmed') && !cancelBoxOpen && (
            <Pressable
              style={[styles.actionButton, styles.cancelButton]}
              disabled={changingStatus}
              onPress={() => setCancelBoxOpen(true)}>
              <Ionicons name="close" size={15} color={Brand.white} />
              <Text style={styles.actionButtonText}>Cancel Booking</Text>
            </Pressable>
          )}
        </View>

        {cancelBoxOpen && (
          <View style={styles.cancelBox}>
            <Text style={styles.cancelBoxLabel}>Reason (optional — sent to the client)</Text>
            <TextInput
              style={styles.noteInput}
              multiline
              placeholder="Let the client know why this booking was cancelled…"
              placeholderTextColor={Brand.muted}
              value={cancelReasonInput}
              onChangeText={setCancelReasonInput}
            />
            <View style={styles.cancelBoxActions}>
              <Pressable style={[styles.actionButton, styles.messageButton]} onPress={() => setCancelBoxOpen(false)}>
                <Text style={[styles.actionButtonText, { color: Brand.navy }]}>Back</Text>
              </Pressable>
              <Pressable style={[styles.actionButton, styles.cancelButton]} disabled={changingStatus} onPress={submitCancel}>
                {changingStatus ? (
                  <ActivityIndicator color={Brand.white} size="small" />
                ) : (
                  <Text style={styles.actionButtonText}>Confirm Cancel</Text>
                )}
              </Pressable>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function InfoCell({
  label,
  value,
  valueNode,
}: {
  label: string;
  value?: string;
  valueNode?: React.ReactNode;
}) {
  return (
    <View style={styles.infoCell}>
      <Text style={styles.infoCellLabel}>{label}</Text>
      {valueNode ?? <Text style={styles.infoCellValue}>{value}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.tealLight,
  },
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    fontFamily: BrandFonts.body,
    color: Brand.muted,
  },
  banner: {
    height: 170,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  backButton: {
    marginTop: 6,
    marginLeft: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerIcon: {
    position: 'absolute',
    right: 16,
    top: 30,
  },
  bannerLabel: {
    fontFamily: BrandFonts.heading,
    fontSize: 19,
    color: Brand.white,
    paddingHorizontal: 18,
    paddingBottom: 14,
  },
  content: {
    padding: 18,
    gap: 8,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: Brand.muted,
    marginTop: 8,
    marginBottom: 4,
  },
  infoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  infoCell: {
    width: '48%',
    backgroundColor: Brand.tealLight,
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    padding: 10,
    gap: 3,
  },
  infoCellLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    color: Brand.muted,
  },
  infoCellValue: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
  },
  badgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    textTransform: 'capitalize',
  },
  clientSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 12,
    marginBottom: 8,
  },
  clientAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientAvatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 14,
    color: Brand.white,
  },
  clientName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 14,
    color: Brand.navy,
  },
  clientEmail: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
  },
  viewClientButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderColor: Brand.teal,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  viewClientButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.teal2,
  },
  travelersCard: {
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  travelerRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  travelerName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
  },
  travelerType: {
    fontFamily: BrandFonts.body,
    fontWeight: 'normal',
    color: Brand.muted,
  },
  travelerIdStatus: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 2,
  },
  commissionCard: {
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 12,
    marginBottom: 8,
    gap: 8,
  },
  commissionModeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  commissionModeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  commissionAutoBox: {
    backgroundColor: Brand.tealLight,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  commissionAutoText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
  },
  commissionInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  commissionHint: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    lineHeight: 15,
  },
  cancelBox: {
    backgroundColor: '#fff5f5',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,107,107,0.3)',
    padding: 12,
    marginTop: 8,
    gap: 8,
  },
  cancelBoxLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  cancelBoxActions: {
    flexDirection: 'row',
    gap: 8,
  },
  paymentSection: {
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 12,
    marginBottom: 8,
    gap: 4,
  },
  paymentTotalsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingBottom: 10,
    marginBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  paymentAmountLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  paymentAmountValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
    marginTop: 1,
  },
  paymentFieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  paymentInputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  paymentInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  savePaymentButton: {
    backgroundColor: Brand.teal,
    borderRadius: 9,
    paddingHorizontal: 18,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 72,
  },
  noteLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
  },
  noteInput: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    padding: 12,
    minHeight: 80,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
    backgroundColor: Brand.white,
    textAlignVertical: 'top',
  },
  saveNoteButton: {
    alignSelf: 'flex-end',
    marginTop: 8,
    backgroundColor: Brand.navy,
    borderRadius: 9,
    paddingHorizontal: 16,
    paddingVertical: 9,
    minWidth: 90,
    alignItems: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  confirmButton: {
    backgroundColor: Brand.teal,
  },
  messageButton: {
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
  },
  cancelButton: {
    backgroundColor: Brand.coral,
  },
  actionButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
});
