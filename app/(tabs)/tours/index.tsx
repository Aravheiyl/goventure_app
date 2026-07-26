import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { gradientFor } from '@/components/admin/gradients';
import { ClientShell } from '@/components/client/client-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { ApiTour } from '@/services/api';
import { listFavoriteTourIds, toggleFavorite } from '@/services/favorites';
import { listTours } from '@/services/tours';

const CATEGORY_FILTERS = ['All', 'Adventure', 'Beach', 'Cultural', 'Family'];

// Mirrors the website's filter panel: price slider ("up to ₱X"), ratings
// pills, sort pills, and includes checkboxes — sized to this app's sample
// tour prices (₱8,500–₱18,900) and per-tour rating/includes data.
const PRICE_TIERS: { label: string; max: number }[] = [
  { label: 'Any Price', max: Infinity },
  { label: 'Under ₱10,000', max: 10000 },
  { label: 'Under ₱15,000', max: 15000 },
  { label: 'Under ₱20,000', max: 20000 },
];

const RATING_TIERS: { label: string; min: number }[] = [
  { label: 'Any Rating', min: 0 },
  { label: '4.5 & up', min: 4.5 },
  { label: '4.0 & up', min: 4.0 },
  { label: '3.0 & up', min: 3.0 },
];

const INCLUDES_OPTIONS = ['Tour guide', 'Transport', 'Buffet Meal'];

type SortKey = 'popular' | 'lowest' | 'highest';

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: 'popular', label: 'Most Popular' },
  { key: 'lowest', label: 'Price: Low to High' },
  { key: 'highest', label: 'Price: High to Low' },
];

export default function ClientToursScreen() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [priceMax, setPriceMax] = useState(Infinity);
  const [ratingMin, setRatingMin] = useState(0);
  const [includes, setIncludes] = useState<string[]>([]);
  const [sortKey, setSortKey] = useState<SortKey>('popular');
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());
  const [tours, setTours] = useState<ApiTour[] | null>(null);

  useFocusEffect(
    useCallback(() => {
      listFavoriteTourIds()
        .then((ids) => setFavoriteIds(new Set(ids)))
        .catch(() => {});
      listTours()
        .then(setTours)
        .catch(() => setTours([]));
    }, []),
  );

  const handleToggleFavorite = async (tourId: number) => {
    const wasFavorited = favoriteIds.has(tourId);
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (wasFavorited) next.delete(tourId);
      else next.add(tourId);
      return next;
    });
    try {
      await toggleFavorite(tourId);
    } catch {
      // Revert on failure so the UI never claims a state the server rejected.
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (wasFavorited) next.add(tourId);
        else next.delete(tourId);
        return next;
      });
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (tours ?? []).filter((t) => {
      if (!t.isActive) return false;
      if (category !== 'All' && t.tourType !== category) return false;
      if (q && !t.destination.toLowerCase().includes(q) && !(t.subTitle ?? '').toLowerCase().includes(q)) return false;
      if (t.adultPaxCost > priceMax) return false;
      if ((t.rating ?? 0) < ratingMin) return false;
      if (includes.length > 0 && !includes.every((inc) => t.includes.includes(inc))) return false;
      return true;
    });
    return list.sort((a, b) => {
      if (sortKey === 'lowest') return a.adultPaxCost - b.adultPaxCost;
      if (sortKey === 'highest') return b.adultPaxCost - a.adultPaxCost;
      return b.bookingCount - a.bookingCount;
    });
  }, [tours, query, category, priceMax, ratingMin, includes, sortKey]);

  const activeFilterCount =
    (priceMax !== Infinity ? 1 : 0) +
    (ratingMin !== 0 ? 1 : 0) +
    (includes.length > 0 ? 1 : 0) +
    (sortKey !== 'popular' ? 1 : 0);

  return (
    <ClientShell
      activeNav="tours"
      title="Explore Tours"
      subtitle="Find your next unforgettable adventure."
      variant="compact">
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search destination…"
          placeholderTextColor={Brand.muted}
          value={query}
          onChangeText={setQuery}
        />
        <Pressable style={styles.filterButton} onPress={() => setFiltersVisible(true)}>
          <Ionicons name="options-outline" size={18} color={Brand.navy} />
          {activeFilterCount > 0 && (
            <View style={styles.filterBadge}>
              <Text style={styles.filterBadgeText}>{activeFilterCount}</Text>
            </View>
          )}
        </Pressable>
      </View>

      <View style={styles.categoryRow}>
        {CATEGORY_FILTERS.map((c) => (
          <Pressable
            key={c}
            style={[styles.categoryPill, category === c && styles.categoryPillActive]}
            onPress={() => setCategory(c)}>
            <Text style={[styles.categoryPillText, category === c && styles.categoryPillTextActive]}>{c}</Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.countLabel}>
        {filtered.length} tour{filtered.length !== 1 ? 's' : ''} available
      </Text>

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
                onPress={() => router.push(`/(tabs)/tours/${tour.id}` as never)}>
                <LinearGradient colors={[from, to]} style={styles.cardImage}>
                  <Ionicons name="airplane" size={30} color="rgba(255,255,255,0.3)" />
                  <View style={styles.typeBadge}>
                    <Text style={styles.typeBadgeText}>{tour.tourType}</Text>
                  </View>
                  <Pressable
                    style={styles.heartButton}
                    hitSlop={6}
                    onPress={(e) => {
                      e.stopPropagation();
                      handleToggleFavorite(tour.id);
                    }}>
                    <Ionicons
                      name={favoriteIds.has(tour.id) ? 'heart' : 'heart-outline'}
                      size={15}
                      color={Brand.coral}
                    />
                  </Pressable>
                </LinearGradient>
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
                      onPress={() => router.push(`/(tabs)/tours/${tour.id}` as never)}>
                      <Text style={styles.detailsButtonText}>View Details</Text>
                    </Pressable>
                  </View>
                </View>
              </Pressable>
            );
          })}
          {filtered.length === 0 && (
            <Text style={styles.emptyText}>No tours match your search.</Text>
          )}
        </View>
      )}

      <FiltersModal
        visible={filtersVisible}
        priceMax={priceMax}
        ratingMin={ratingMin}
        includes={includes}
        sortKey={sortKey}
        onApply={(next) => {
          setPriceMax(next.priceMax);
          setRatingMin(next.ratingMin);
          setIncludes(next.includes);
          setSortKey(next.sortKey);
          setFiltersVisible(false);
        }}
        onClose={() => setFiltersVisible(false)}
      />
    </ClientShell>
  );
}

type FilterValues = { priceMax: number; ratingMin: number; includes: string[]; sortKey: SortKey };

function FiltersModal({
  visible,
  priceMax,
  ratingMin,
  includes,
  sortKey,
  onApply,
  onClose,
}: {
  visible: boolean;
  priceMax: number;
  ratingMin: number;
  includes: string[];
  sortKey: SortKey;
  onApply: (values: FilterValues) => void;
  onClose: () => void;
}) {
  const [draftPrice, setDraftPrice] = useState(priceMax);
  const [draftRating, setDraftRating] = useState(ratingMin);
  const [draftIncludes, setDraftIncludes] = useState(includes);
  const [draftSort, setDraftSort] = useState(sortKey);

  useEffect(() => {
    if (visible) {
      setDraftPrice(priceMax);
      setDraftRating(ratingMin);
      setDraftIncludes(includes);
      setDraftSort(sortKey);
    }
  }, [visible, priceMax, ratingMin, includes, sortKey]);

  const toggleInclude = (option: string) => {
    setDraftIncludes((prev) => (prev.includes(option) ? prev.filter((o) => o !== option) : [...prev, option]));
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Filters</Text>
              <Pressable
                onPress={() => {
                  setDraftPrice(Infinity);
                  setDraftRating(0);
                  setDraftIncludes([]);
                  setDraftSort('popular');
                }}>
                <Text style={styles.clearText}>Clear All</Text>
              </Pressable>
            </View>

            <Text style={styles.filterSectionTitle}>Price Range</Text>
            <View style={styles.filterPillWrap}>
              {PRICE_TIERS.map((tier) => (
                <Pressable
                  key={tier.label}
                  style={[styles.filterPill, draftPrice === tier.max && styles.filterPillActive]}
                  onPress={() => setDraftPrice(tier.max)}>
                  <Text style={[styles.filterPillText, draftPrice === tier.max && styles.filterPillTextActive]}>
                    {tier.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.filterSectionTitle}>Ratings</Text>
            <View style={styles.filterPillWrap}>
              {RATING_TIERS.map((tier) => (
                <Pressable
                  key={tier.label}
                  style={[styles.filterPill, draftRating === tier.min && styles.filterPillActive]}
                  onPress={() => setDraftRating(tier.min)}>
                  {tier.min > 0 && <Ionicons name="star" size={11} color={Brand.gold} style={{ marginRight: 3 }} />}
                  <Text style={[styles.filterPillText, draftRating === tier.min && styles.filterPillTextActive]}>
                    {tier.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.filterSectionTitle}>Sort By</Text>
            <View style={styles.filterPillWrap}>
              {SORT_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.key}
                  style={[styles.filterPill, draftSort === opt.key && styles.filterPillActive]}
                  onPress={() => setDraftSort(opt.key)}>
                  <Text style={[styles.filterPillText, draftSort === opt.key && styles.filterPillTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.filterSectionTitle}>Includes</Text>
            <View style={styles.includesList}>
              {INCLUDES_OPTIONS.map((option) => {
                const checked = draftIncludes.includes(option);
                return (
                  <Pressable key={option} style={styles.includeRow} onPress={() => toggleInclude(option)}>
                    <View style={[styles.includeBox, checked && styles.includeBoxChecked]}>
                      {checked && <Ionicons name="checkmark" size={11} color={Brand.white} />}
                    </View>
                    <Text style={styles.includeLabel}>{option}</Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              style={styles.applyButton}
              onPress={() =>
                onApply({ priceMax: draftPrice, ratingMin: draftRating, includes: draftIncludes, sortKey: draftSort })
              }>
              <Text style={styles.applyButtonText}>Apply Filters</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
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
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: -5,
    right: -5,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.coral,
    borderWidth: 1.5,
    borderColor: Brand.white,
  },
  filterBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 8.5,
    color: Brand.white,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: -8,
  },
  categoryPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
  },
  categoryPillActive: {
    backgroundColor: Brand.navy,
    borderColor: Brand.navy,
  },
  categoryPillText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  categoryPillTextActive: {
    color: Brand.white,
  },
  countLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    marginTop: -8,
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
    left: 8,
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
  heartButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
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
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
    paddingVertical: 20,
    width: '100%',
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
    marginBottom: 14,
  },
  modalTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
  },
  clearText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.muted,
  },
  filterSectionTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 4,
  },
  filterPillWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Brand.sand,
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
  includesList: {
    gap: 10,
    marginBottom: 16,
  },
  includeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  includeBox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  includeBoxChecked: {
    backgroundColor: Brand.teal,
    borderColor: Brand.teal,
  },
  includeLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.navy,
  },
  applyButton: {
    marginTop: 4,
    backgroundColor: Brand.navy,
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
  },
  applyButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
});
