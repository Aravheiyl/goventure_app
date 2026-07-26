import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { DOC_BOOKINGS, docProgress } from '@/components/admin/documents-data';
import { Brand, BrandFonts } from '@/constants/brand';

const BOOKING_STATUS_STYLES: Record<string, { bg: string; fg: string }> = {
  pending: { bg: '#fff3cd', fg: '#856404' },
  confirmed: { bg: '#d1e7dd', fg: '#0a5c36' },
  completed: { bg: '#cff4fc', fg: '#055160' },
  cancelled: { bg: '#f8d7da', fg: '#842029' },
};

export default function AdminDocumentsScreen() {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOC_BOOKINGS;
    return DOC_BOOKINGS.filter(
      (bk) =>
        bk.clientName.toLowerCase().includes(q) || bk.destination.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <AdminShell
      activeNav="documents"
      title="Documents"
      subtitle="Manage document requirements, review client uploads, and upload agency documents."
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

      {filtered.map((bk) => {
        const progress = docProgress(bk);
        const statusStyle = BOOKING_STATUS_STYLES[bk.bookingStatus];
        return (
          <Pressable
            key={bk.id}
            style={styles.card}
            onPress={() => router.push(`/admin/documents/${bk.id}` as never)}>
            <View style={styles.cardTop}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{bk.initials}</Text>
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.name} numberOfLines={1}>
                    {bk.clientName}
                  </Text>
                  <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
                    <Text style={[styles.badgeText, { color: statusStyle.fg }]}>
                      {bk.bookingStatus}
                    </Text>
                  </View>
                </View>
                <Text style={styles.email} numberOfLines={1}>
                  {bk.clientEmail}
                </Text>
                <Text style={styles.dest}>📍 {bk.destination}</Text>
                <View style={styles.metaRow}>
                  <Text style={styles.metaText}>📅 {bk.eta}</Text>
                  <Text style={styles.metaText}>👤 {bk.pax} pax</Text>
                </View>
              </View>
            </View>
            <View style={styles.cardFooter}>
              <View style={styles.progressRow}>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${progress.pct}%` }]} />
                </View>
                <Text style={styles.progressLabel}>
                  {progress.submitted}/{progress.total} docs
                </Text>
              </View>
              <Text style={styles.progressLabel}>{progress.approved} approved</Text>
            </View>
          </Pressable>
        );
      })}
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
  filterButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: 'transparent',
    overflow: 'hidden',
  },
  cardTop: {
    flexDirection: 'row',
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
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: Brand.tealLight,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressTrack: {
    width: 70,
    height: 6,
    borderRadius: 3,
    backgroundColor: Brand.border,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
    backgroundColor: Brand.teal,
  },
  progressLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.muted,
  },
});
