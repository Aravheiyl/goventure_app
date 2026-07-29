import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { CustomTrip, CustomTripStatus } from '@/services/api';
import { customTourAction, listCustomTours } from '@/services/customTrips';

const STATUS_META: Record<CustomTripStatus, { label: string; bg: string; fg: string }> = {
  draft: { label: 'Draft', bg: '#e5e7eb', fg: '#6b7280' },
  quotation_requested: { label: 'Quotation Requested', bg: '#dbeafe', fg: '#1d4ed8' },
  under_review: { label: 'Under Review', bg: '#fef3c7', fg: '#b45309' },
  quotation_sent: { label: 'Quotation Sent', bg: '#dbeafe', fg: '#1d4ed8' },
  customer_approved: { label: 'Customer Approved', bg: '#d1fae5', fg: '#065f46' },
  payment_pending: { label: 'Payment Pending', bg: '#fde8cc', fg: '#7c4700' },
  confirmed: { label: 'Confirmed', bg: '#d1fae5', fg: '#065f46' },
  declined: { label: 'Declined', bg: '#fee2e2', fg: '#b91c1c' },
};

const FILTER_TABS: { key: CustomTripStatus | 'all'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'quotation_requested', label: 'New' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'customer_approved', label: 'Approved' },
  { key: 'declined', label: 'Declined' },
];

function formatDisplayDate(iso: string): string {
  if (!iso) return '';
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export default function AdminCustomToursScreen() {
  const [trips, setTrips] = useState<CustomTrip[] | null>(null);
  const [statusCounts, setStatusCounts] = useState<Record<CustomTripStatus, number> | null>(null);
  const [filter, setFilter] = useState<CustomTripStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [denyModalFor, setDenyModalFor] = useState<number | null>(null);
  const [denyReason, setDenyReason] = useState('');

  const load = useCallback(() => {
    listCustomTours()
      .then(({ trips: t, statusCounts: c }) => {
        setTrips(t);
        setStatusCounts(c);
        setSelectedId((prev) => prev ?? t[0]?.id ?? null);
      })
      .catch(() => setTrips([]));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const filteredTrips = (trips ?? []).filter((t) => filter === 'all' || t.status === filter);
  const selectedTrip = (trips ?? []).find((t) => t.id === selectedId) ?? null;

  const runAction = async (action: 'start_review' | 'approve' | 'deny', tripId: number, reason?: string) => {
    setBusy(true);
    try {
      await customTourAction({ action, tripId, reason });
      load();
      if (action === 'deny') {
        setDenyModalFor(null);
        setDenyReason('');
      }
    } catch (e) {
      Alert.alert('Could not update this request', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const confirmApprove = (trip: CustomTrip) => {
    Alert.alert('Approve this trip?', `${trip.destination} will become bookable for ${trip.clientName ?? 'the client'}.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Approve', onPress: () => runAction('approve', trip.id) },
    ]);
  };

  return (
    <AdminShell
      activeNav="custom-tours"
      title="Custom Trip Requests"
      subtitle="Review, approve, or decline personalized trip requests from clients."
      variant="compact">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {FILTER_TABS.map((f) => (
          <Pressable key={f.key} style={[styles.filterPill, filter === f.key && styles.filterPillActive]} onPress={() => setFilter(f.key)}>
            <Text style={[styles.filterPillText, filter === f.key && styles.filterPillTextActive]}>
              {f.label}
              {f.key !== 'all' && statusCounts ? ` (${statusCounts[f.key]})` : ''}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {trips === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 32 }} />
      ) : filteredTrips.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="compass-outline" size={26} color={Brand.muted} />
          <Text style={styles.emptyText}>No custom trip requests in this filter.</Text>
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          {filteredTrips.map((t) => {
            const meta = STATUS_META[t.status];
            const expanded = selectedId === t.id;
            return (
              <View key={t.id} style={styles.tripCard}>
                <Pressable style={styles.tripCardHeader} onPress={() => setSelectedId(expanded ? null : t.id)}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tripCardDest}>{t.destination}</Text>
                    <Text style={styles.tripCardMeta}>
                      {t.clientName} · {formatDisplayDate(t.dateFrom)} – {formatDisplayDate(t.dateTo)} · {t.numTravelers} pax
                    </Text>
                    <Text style={styles.tripCardCode}>{t.requestCode}</Text>
                  </View>
                  <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
                  </View>
                  <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={Brand.muted} />
                </Pressable>

                {expanded && (
                  <View style={styles.tripCardBody}>
                    <DetailRow label="Client Email" value={t.clientEmail ?? '—'} />
                    {!!t.clientPhone && <DetailRow label="Client Phone" value={t.clientPhone} />}
                    <DetailRow label="Budget" value={t.budgetDisplay} />
                    <DetailRow label="Travel Style" value={t.travelStyle} />
                    <DetailRow label="Accommodation" value={t.accommodation} />
                    {t.interests.length > 0 && <DetailRow label="Interests" value={t.interests.join(', ')} />}
                    {!!t.specialNotes && <DetailRow label="Notes" value={t.specialNotes} />}

                    <Text style={styles.itinTitle}>Itinerary ({t.durationLabel})</Text>
                    {t.itinerary.map((day, i) => (
                      <View key={i} style={styles.dayBlock}>
                        <Text style={styles.dayBlockTitle}>
                          Day {day.day}: {day.title}
                        </Text>
                        {day.acts.map((act, ai) => (
                          <Text key={ai} style={styles.actLine}>
                            {act.time} — {act.type}: {act.name}
                          </Text>
                        ))}
                      </View>
                    ))}

                    <View style={styles.actionsRow}>
                      {t.status === 'quotation_requested' && (
                        <Pressable style={styles.actionBtnOutline} onPress={() => runAction('start_review', t.id)} disabled={busy}>
                          <Text style={styles.actionBtnOutlineText}>Start Review</Text>
                        </Pressable>
                      )}
                      {(t.status === 'quotation_requested' || t.status === 'under_review') && (
                        <>
                          <Pressable style={styles.actionBtnApprove} onPress={() => confirmApprove(t)} disabled={busy}>
                            <Ionicons name="checkmark" size={14} color={Brand.white} />
                            <Text style={styles.actionBtnApproveText}>Approve</Text>
                          </Pressable>
                          <Pressable
                            style={styles.actionBtnDeny}
                            onPress={() => {
                              setDenyModalFor(t.id);
                              setDenyReason('');
                            }}
                            disabled={busy}>
                            <Ionicons name="close" size={14} color={Brand.coral2} />
                            <Text style={styles.actionBtnDenyText}>Deny</Text>
                          </Pressable>
                        </>
                      )}
                    </View>

                    {denyModalFor === t.id && (
                      <View style={styles.denyBox}>
                        <Text style={styles.fieldLabel}>Reason (optional — sent to the client as a message)</Text>
                        <TextInput
                          style={styles.denyInput}
                          placeholder="Let the client know what needs to change…"
                          placeholderTextColor={Brand.muted}
                          value={denyReason}
                          onChangeText={setDenyReason}
                          multiline
                        />
                        <View style={styles.denyActionsRow}>
                          <Pressable style={styles.actionBtnOutline} onPress={() => setDenyModalFor(null)}>
                            <Text style={styles.actionBtnOutlineText}>Cancel</Text>
                          </Pressable>
                          <Pressable style={styles.actionBtnDenyConfirm} onPress={() => runAction('deny', t.id, denyReason.trim())} disabled={busy}>
                            {busy ? <ActivityIndicator color={Brand.white} size="small" /> : <Text style={styles.actionBtnApproveText}>Confirm Deny</Text>}
                          </Pressable>
                        </View>
                      </View>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}
    </AdminShell>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={3}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  filterRow: {
    gap: 8,
    paddingBottom: 12,
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
  },
  filterPillActive: {
    backgroundColor: Brand.navy,
    borderColor: Brand.navy,
  },
  filterPillText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  filterPillTextActive: {
    color: Brand.white,
  },
  emptyBox: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
  },
  tripCard: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  tripCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
  },
  tripCardDest: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
  },
  tripCardMeta: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 2,
  },
  tripCardCode: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 9.5,
    color: Brand.teal2,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9,
  },
  tripCardBody: {
    padding: 14,
    paddingTop: 0,
    gap: 4,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  detailLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
  },
  detailValue: {
    flex: 1,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
    textAlign: 'right',
  },
  itinTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.navy,
    marginTop: 10,
    marginBottom: 4,
  },
  dayBlock: {
    marginBottom: 8,
  },
  dayBlockTitle: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
    marginBottom: 2,
  },
  actLine: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    paddingLeft: 6,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  actionBtnOutline: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.navy,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
  },
  actionBtnOutlineText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  actionBtnApprove: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    backgroundColor: Brand.teal,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnApproveText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11.5,
    color: Brand.white,
  },
  actionBtnDeny: {
    flex: 1,
    flexDirection: 'row',
    gap: 4,
    borderWidth: 1.5,
    borderColor: 'rgba(255,107,107,0.4)',
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnDenyText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.coral2,
  },
  actionBtnDenyConfirm: {
    flex: 1,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 10,
    alignItems: 'center',
  },
  denyBox: {
    marginTop: 10,
    backgroundColor: Brand.coralLight,
    borderRadius: 10,
    padding: 12,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 6,
  },
  denyInput: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.navy,
    backgroundColor: Brand.white,
    minHeight: 60,
    textAlignVertical: 'top',
  },
  denyActionsRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
});
