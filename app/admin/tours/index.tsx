import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { gradientFor } from '@/components/admin/gradients';
import { TourWizard } from '@/components/admin/tour-wizard';
import { Brand, BrandFonts } from '@/constants/brand';
import { ApiTour } from '@/services/api';
import { listTours } from '@/services/tours';

export default function AdminToursScreen() {
  const [query, setQuery] = useState('');
  const [tours, setTours] = useState<ApiTour[] | null>(null);
  const [wizardVisible, setWizardVisible] = useState(false);

  const load = useCallback(() => {
    listTours()
      .then(setTours)
      .catch(() => setTours([]));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return tours ?? [];
    return (tours ?? []).filter(
      (t) => t.destination.toLowerCase().includes(q) || (t.subTitle ?? '').toLowerCase().includes(q),
    );
  }, [query, tours]);

  return (
    <AdminShell
      activeNav="tours"
      title="Tour Packages"
      subtitle="Manage tour packages and update pricing and availability."
      variant="compact">
      <View style={styles.actionBar}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search tour package…"
          placeholderTextColor={Brand.muted}
          value={query}
          onChangeText={setQuery}
        />
        <Pressable style={styles.addButton} onPress={() => setWizardVisible(true)}>
          <Ionicons name="add" size={16} color={Brand.white} />
          <Text style={styles.addButtonText}>Add New</Text>
        </Pressable>
      </View>

      {tours === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
      ) : (
        <View style={styles.grid}>
          {filtered.map((tour) => {
            const [from, to] = gradientFor(tour.id);
            return (
              <Pressable
                key={tour.id}
                style={styles.card}
                onPress={() => router.push(`/admin/tours/${tour.id}` as never)}>
                {tour.coverImageUrl ? (
                  <Image source={{ uri: tour.coverImageUrl }} style={styles.cardImage} contentFit="cover" />
                ) : (
                  <LinearGradient colors={[from, to]} style={styles.cardImage}>
                    <Ionicons name="airplane" size={30} color="rgba(255,255,255,0.3)" />
                  </LinearGradient>
                )}
                {!!tour.tourType && (
                  <View style={styles.typeBadge}>
                    <Text style={styles.typeBadgeText}>{tour.tourType}</Text>
                  </View>
                )}
                {tour.status !== 'active' && (
                  <View style={styles.inactiveBadge}>
                    <Text style={styles.inactiveBadgeText}>{tour.status === 'draft' ? 'Draft' : 'Inactive'}</Text>
                  </View>
                )}
                <View style={styles.cardBody}>
                  <Text style={styles.cardDest} numberOfLines={1}>
                    {tour.destination}
                  </Text>
                  <Text style={styles.cardSub} numberOfLines={2}>
                    {tour.subTitle}
                  </Text>
                  <View style={styles.ratingRow}>
                    {tour.rating !== null ? (
                      <>
                        <Text style={styles.stars}>★★★★★</Text>
                        <Text style={styles.ratingVal}>{tour.rating.toFixed(1)}</Text>
                        <Text style={styles.ratingCount}>({tour.reviewCount})</Text>
                      </>
                    ) : (
                      <Text style={styles.ratingCount}>No reviews yet</Text>
                    )}
                  </View>
                  <Text style={styles.priceLabel}>
                    from <Text style={styles.priceValue}>₱{tour.adultPaxCost.toLocaleString()}</Text>{' '}
                    / person
                  </Text>
                  <View style={styles.cardFooter}>
                    <Text style={styles.durationText} numberOfLines={1}>
                      {tour.duration}
                    </Text>
                    <Pressable
                      style={styles.detailsButton}
                      onPress={() => router.push(`/admin/tours/${tour.id}` as never)}>
                      <Text style={styles.detailsButtonText}>View Details</Text>
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}

      <TourWizard
        visible={wizardVisible}
        onClose={() => setWizardVisible(false)}
        onSaved={() => {
          setWizardVisible(false);
          load();
        }}
      />
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  actionBar: {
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
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  addButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.white,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '47%',
    backgroundColor: Brand.white,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Brand.border,
  },
  cardImage: {
    height: 100,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: Brand.coral,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  typeBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9,
    color: Brand.white,
  },
  inactiveBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: 'rgba(255,107,107,0.9)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  inactiveBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9,
    color: Brand.white,
  },
  cardBody: {
    padding: 11,
    gap: 3,
  },
  cardDest: {
    fontFamily: BrandFonts.heading,
    fontSize: 13.5,
    color: Brand.navy,
  },
  cardSub: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    lineHeight: 14,
    minHeight: 28,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  stars: {
    fontSize: 10,
    color: Brand.gold,
  },
  ratingVal: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  ratingCount: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
  },
  priceLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  priceValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 13,
    color: Brand.coral,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    gap: 6,
  },
  durationText: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    flexShrink: 1,
  },
  detailsButton: {
    backgroundColor: Brand.coral,
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  detailsButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.white,
  },
});
