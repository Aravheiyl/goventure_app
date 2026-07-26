import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { gradientFor } from '@/components/admin/gradients';
import { Brand, BrandFonts } from '@/constants/brand';
import { ApiBooking, BookingStatus } from '@/services/api';
import { listBookings } from '@/services/bookings';
import { initialsFor } from '@/utils/format';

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

export default function AdminBookingsScreen() {
  const [query, setQuery] = useState('');
  const [bookings, setBookings] = useState<ApiBooking[] | null>(null);

  const load = useCallback(() => {
    listBookings()
      .then(setBookings)
      .catch(() => setBookings([]));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const all = bookings ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return all;
    return all.filter((bk) => bk.userName.toLowerCase().includes(q) || bk.destination.toLowerCase().includes(q));
  }, [query, bookings]);

  return (
    <AdminShell
      activeNav="bookings"
      title="Bookings"
      subtitle="Manage bookings, track reservations, and update booking status."
      variant="compact">
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search client or destination…"
          placeholderTextColor={Brand.muted}
          value={query}
          onChangeText={setQuery}
        />
        <Pressable style={styles.filterButton}>
          <Ionicons name="filter-outline" size={16} color={Brand.navy} />
        </Pressable>
      </View>
      <Text style={styles.countLabel}>
        {filtered.length} booking{filtered.length !== 1 ? 's' : ''}
      </Text>

      {bookings === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
      ) : (
        filtered.map((bk) => {
          const [from, to] = gradientFor(bk.id);
          const statusStyle = STATUS_STYLES[bk.status];
          return (
            <Pressable
              key={bk.id}
              style={styles.card}
              onPress={() => router.push(`/admin/bookings/${bk.id}` as never)}>
              <LinearGradient colors={[from, to]} style={styles.cardIcon}>
                <Ionicons name="airplane" size={20} color="rgba(255,255,255,0.9)" />
              </LinearGradient>
              <View style={styles.cardBody}>
                <View style={styles.cardTopRow}>
                  <View style={styles.cardClientRow}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{initialsFor(bk.userName)}</Text>
                    </View>
                    <Text style={styles.clientName} numberOfLines={1}>
                      {bk.userName}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
                    <Text style={[styles.badgeText, { color: statusStyle.fg }]}>{bk.status}</Text>
                  </View>
                </View>
                <Text style={styles.destination}>{bk.destination}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>📅 {formatIsoDate(bk.departureDate)}</Text>
                  <Text style={styles.metaText}>👥 {bk.adults + bk.children} pax</Text>
                </View>
                <Text style={styles.priceText}>₱{bk.estTotal.toLocaleString()}</Text>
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
    gap: 8,
  },
  searchInput: {
    flex: 1,
    backgroundColor: Brand.tealLight,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  filterButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: Brand.tealLight,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    marginTop: -8,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  cardIcon: {
    width: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
    padding: 12,
    gap: 4,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  cardClientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
    color: Brand.white,
  },
  clientName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
    flexShrink: 1,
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
  destination: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13.5,
    color: Brand.navy,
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
  priceText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.coral,
    marginTop: 2,
  },
});
