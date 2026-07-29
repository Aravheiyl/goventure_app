import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { ApiBooking } from '@/services/api';
import { listBookings } from '@/services/bookings';

const BOOKING_STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  pending: { bg: '#fff3cd', fg: '#856404' },
  confirmed: { bg: '#d1e7dd', fg: '#0a5c36' },
  completed: { bg: '#cff4fc', fg: '#055160' },
  cancelled: { bg: '#f8d7da', fg: '#842029' },
};

export default function AdminDocumentsScreen() {
  const [bookings, setBookings] = useState<ApiBooking[] | null>(null);
  const [query, setQuery] = useState('');

  useFocusEffect(
    useCallback(() => {
      listBookings()
        .then(setBookings)
        .catch(() => setBookings([]));
    }, []),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = bookings ?? [];
    if (!q) return list;
    return list.filter((bk) => bk.userName.toLowerCase().includes(q) || bk.destination.toLowerCase().includes(q));
  }, [bookings, query]);

  return (
    <AdminShell
      activeNav="documents"
      title="Documents"
      subtitle="Open a booking to manage its Client, Booking, and Travel Documents in one place."
      variant="compact">
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search client or destination…"
          placeholderTextColor={Brand.muted}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      {bookings === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 32 }} />
      ) : filtered.length === 0 ? (
        <Text style={styles.emptyText}>No bookings found.</Text>
      ) : (
        filtered.map((bk) => {
          const statusStyle = BOOKING_STATUS_STYLES[bk.status] ?? BOOKING_STATUS_STYLES.pending;
          const initials = bk.userName
            .split(' ')
            .filter(Boolean)
            .map((p) => p[0])
            .slice(0, 2)
            .join('')
            .toUpperCase();
          return (
            <Pressable key={bk.id} style={styles.card} onPress={() => router.push(`/admin/documents/${bk.id}` as never)}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{initials}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.name} numberOfLines={1}>
                      {bk.userName}
                    </Text>
                    <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
                      <Text style={[styles.badgeText, { color: statusStyle.fg }]}>{bk.status}</Text>
                    </View>
                  </View>
                  <Text style={styles.email} numberOfLines={1}>
                    {bk.userEmail}
                  </Text>
                  <Text style={styles.dest}>📍 {bk.destination}</Text>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaText}>🎫 {bk.bookingCode}</Text>
                    <Text style={styles.metaText}>
                      👤 {bk.adults + bk.children} pax
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={16} color={Brand.muted} />
              </View>
            </Pressable>
          );
        })
      )}
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  searchRow: {
    flexDirection: 'row',
  },
  searchInput: {
    flex: 1,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
    paddingVertical: 24,
  },
  card: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 14,
    color: Brand.navy,
  },
  nameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  name: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.navy,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  badgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9,
    textTransform: 'capitalize',
  },
  email: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginBottom: 4,
  },
  dest: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
    marginBottom: 3,
  },
  metaRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metaText: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
  },
});
