import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PAY_MODE_OPTIONS } from '@/components/client/sample-data';
import { DepartureDateCalendar } from '@/components/shared/departure-date-calendar';
import { Brand, BrandFonts } from '@/constants/brand';
import { TourDetail } from '@/services/api';
import { createBooking } from '@/services/bookings';
import { getTourDetail } from '@/services/tours';
import { timeAgo } from '@/utils/format';

function tagIconFor(tourType: string): keyof typeof Ionicons.glyphMap {
  const key = tourType.toLowerCase();
  if (key.includes('adventure')) return 'flash-outline';
  if (key.includes('beach')) return 'sunny-outline';
  if (key.includes('cultural')) return 'color-palette-outline';
  if (key.includes('family')) return 'people-outline';
  return 'pricetag-outline';
}

export default function ClientTourDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const tourId = Number(id);

  const [detail, setDetail] = useState<TourDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [openDay, setOpenDay] = useState(0);

  const [bookModalVisible, setBookModalVisible] = useState(false);
  const [selectedDeparture, setSelectedDeparture] = useState<string | null>(null);
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [payMode, setPayMode] = useState<(typeof PAY_MODE_OPTIONS)[number]>(PAY_MODE_OPTIONS[0]);
  const [payReference, setPayReference] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      getTourDetail(tourId)
        .then(setDetail)
        .catch(() => setDetail(null))
        .finally(() => setLoading(false));
    }, [tourId]),
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.notFound}>
        <ActivityIndicator color={Brand.teal} />
      </SafeAreaView>
    );
  }

  if (!detail) {
    return (
      <SafeAreaView style={styles.notFound}>
        <Text style={styles.notFoundText}>Tour not found.</Text>
      </SafeAreaView>
    );
  }

  const { tour, itinerary, inclusions, exclusions, reviews, departureDates } = detail;

  const selectedEntry = departureDates.find((d) => d.departureDate === selectedDeparture) ?? null;
  const effectiveAdultPrice = selectedEntry?.priceOverride ?? tour.adultPaxCost;

  const openBookModal = () => {
    setSelectedDeparture(departureDates[0]?.departureDate ?? null);
    setAdults(1);
    setChildren(0);
    setPayMode(PAY_MODE_OPTIONS[0]);
    setPayReference('');
    setBookModalVisible(true);
  };

  const submitBooking = async () => {
    if (!selectedEntry) {
      Alert.alert('Pick a departure date', 'Please select a date from the calendar.');
      return;
    }
    if (!payReference.trim()) {
      Alert.alert('Payment reference required', 'Please enter your payment reference number.');
      return;
    }
    setSubmitting(true);
    try {
      await createBooking({
        tourId: tour.id,
        tourDepartureDateId: selectedEntry.id,
        adults,
        children,
        payMode,
        payReference: payReference.trim(),
      });
      setBookModalVisible(false);
      Alert.alert(
        'Booking submitted!',
        `Your trip to ${tour.destination} has been requested. We'll confirm once your payment is verified.`,
        [{ text: 'View My Bookings', onPress: () => router.replace('/(tabs)/bookings' as never) }],
      );
    } catch (e) {
      Alert.alert('Could not submit booking', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <LinearGradient
            colors={[Brand.teal, Brand.navy]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <Ionicons name="image-outline" size={110} color="rgba(255,255,255,0.1)" style={styles.heroWatermark} />
          <LinearGradient
            colors={['rgba(13,59,102,0.05)', 'rgba(13,59,102,0.55)', 'rgba(13,59,102,0.92)']}
            style={StyleSheet.absoluteFill}
          />

          <SafeAreaView edges={['top']} style={styles.heroTopBar}>
            <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={6}>
              <Ionicons name="arrow-back" size={18} color={Brand.white} />
            </Pressable>
          </SafeAreaView>

          <View style={styles.heroContent}>
            <View style={styles.heroTagPill}>
              <Ionicons name={tagIconFor(tour.tourType)} size={11} color={Brand.white} />
              <Text style={styles.heroTagText}>{tour.tourType}</Text>
            </View>
            <Text style={styles.heroDest}>{tour.destination}</Text>
            {!!tour.subTitle && <Text style={styles.heroTagline}>{tour.subTitle}</Text>}
            <View style={styles.heroMetaRow}>
              <View style={styles.heroMetaChip}>
                <Text style={styles.heroMetaStar}>★</Text>
                <Text style={styles.heroMetaText}>
                  {tour.rating !== null ? `${tour.rating.toFixed(1)} (${tour.reviewCount})` : 'New'}
                </Text>
              </View>
              <View style={styles.heroMetaChip}>
                <Ionicons name="time-outline" size={11} color={Brand.white} />
                <Text style={styles.heroMetaText}>{tour.duration}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.ticketWrap}>
          <View style={styles.ticketMain}>
            <Text style={styles.ticketLabel}>From</Text>
            <Text style={styles.ticketPrice}>₱{tour.adultPaxCost.toLocaleString()}</Text>
            <Text style={styles.ticketSub}>per person</Text>
          </View>
          <View style={styles.ticketStub}>
            <Text style={styles.ticketStubText}>BEST{'\n'}DEAL</Text>
          </View>
        </View>

        <View style={styles.content}>
          <Panel icon="information-circle-outline" title="About This Experience">
            <Text style={styles.aboutText}>
              Discover the cultural and natural beauty of this amazing destination with our
              immersive full-day adventure. Wander through iconic landmarks, experience authentic
              local hospitality along the way, and create unforgettable memories that last a
              lifetime.
            </Text>
            <View style={styles.tagsRow}>
              <View style={styles.tag}>
                <Ionicons name={tagIconFor(tour.tourType)} size={12} color={Brand.teal2} />
                <Text style={styles.tagText}>{tour.tourType}</Text>
              </View>
              <View style={styles.tag}>
                <Ionicons name="airplane-outline" size={12} color={Brand.teal2} />
                <Text style={styles.tagText}>{tour.flightType}</Text>
              </View>
              <View style={styles.tag}>
                <Ionicons name="time-outline" size={12} color={Brand.teal2} />
                <Text style={styles.tagText}>{tour.duration}</Text>
              </View>
            </View>
          </Panel>

          <Panel icon="map-outline" title="Tour Itinerary">
            <View style={styles.timeline}>
              {itinerary.map((item, i) => {
                const open = openDay === i;
                const last = i === itinerary.length - 1;
                return (
                  <View key={item.day} style={styles.timelineRow}>
                    <View style={styles.timelineRail}>
                      <View style={styles.timelineDot} />
                      {!last && <View style={styles.timelineLine} />}
                    </View>
                    <Pressable
                      style={[styles.timelineCard, last && { marginBottom: 0 }]}
                      onPress={() => setOpenDay(open ? -1 : i)}>
                      <View style={styles.timelineHead}>
                        <View style={styles.dayBadge}>
                          <Text style={styles.dayBadgeText}>{item.day.toUpperCase()}</Text>
                        </View>
                        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={14} color={Brand.muted} />
                      </View>
                      {!!item.meta && <Text style={styles.timelineMeta}>{item.meta}</Text>}
                      {open && <Text style={styles.timelineBody}>{item.body}</Text>}
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </Panel>

          <Panel icon="checkmark-circle-outline" title="Inclusions" tint="teal">
            {inclusions.map((item) => (
              <View key={item} style={styles.listRow}>
                <Ionicons name="checkmark" size={13} color={Brand.teal2} />
                <Text style={styles.listText}>{item}</Text>
              </View>
            ))}
          </Panel>

          <Panel icon="close-circle-outline" title="Exclusions" tint="coral">
            {exclusions.map((item) => (
              <View key={item} style={styles.listRow}>
                <Ionicons name="close" size={13} color={Brand.coral2} />
                <Text style={styles.listText}>{item}</Text>
              </View>
            ))}
          </Panel>

          <Panel
            icon="chatbubble-ellipses-outline"
            title={
              tour.rating !== null
                ? `Guest Reviews · ★ ${tour.rating.toFixed(1)} (${tour.reviewCount})`
                : 'Guest Reviews'
            }>
            {reviews.length === 0 ? (
              <Text style={styles.noReviewsText}>No reviews yet. Be the first to share your experience!</Text>
            ) : (
              reviews.map((r) => (
                <View key={r.id} style={styles.reviewItem}>
                  <View style={styles.reviewRow}>
                    <View style={styles.reviewAvatar}>
                      <Text style={styles.reviewAvatarText}>{r.reviewerName.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.reviewName} numberOfLines={1}>
                        {r.reviewerName}
                      </Text>
                      <Text style={styles.reviewStars}>{'★'.repeat(r.rating)}</Text>
                    </View>
                    <Text style={styles.reviewTime}>{timeAgo(r.createdAt)}</Text>
                  </View>
                  <Text style={styles.reviewText}>&quot;{r.text}&quot;</Text>
                  {r.photos.length > 0 && (
                    <View style={styles.reviewPhotoRow}>
                      {r.photos.map((uri) => (
                        <Image key={uri} source={{ uri }} style={styles.reviewPhoto} contentFit="cover" />
                      ))}
                    </View>
                  )}
                </View>
              ))
            )}
          </Panel>

          <View style={styles.trustRow}>
            <TrustItem icon="shield-checkmark-outline" title="Free Cancellation" sub="Up to 24 hrs" />
            <TrustItem icon="flash-outline" title="Instant Confirm" sub="Book securely" />
            <TrustItem icon="star-outline" title="Top Rated" sub={`${tour.bookingCount}+ travelers`} />
          </View>

          <LinearGradient
            colors={['rgba(46,196,182,0.16)', 'rgba(255,107,107,0.12)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.ctaBanner}>
            <View style={styles.ctaIconWrap}>
              <Ionicons name="airplane" size={20} color={Brand.white} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.ctaTitle}>Ready for {tour.destination}?</Text>
              <Text style={styles.ctaSub}>
                From ₱{tour.adultPaxCost.toLocaleString()} / person · taxes included
              </Text>
            </View>
            <Pressable style={styles.ctaButton} onPress={openBookModal}>
              <Text style={styles.ctaButtonText}>Book Now</Text>
            </Pressable>
          </LinearGradient>
        </View>
      </ScrollView>

      <Modal visible={bookModalVisible} transparent animationType="fade" onRequestClose={() => setBookModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setBookModalVisible(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Book {tour.destination}</Text>
                <Pressable onPress={() => setBookModalVisible(false)} hitSlop={6}>
                  <Ionicons name="close" size={18} color={Brand.muted} />
                </Pressable>
              </View>

              <Text style={styles.fieldLabel}>Departure Date</Text>
              {departureDates.length === 0 ? (
                <Text style={styles.noDatesText}>
                  No departure dates have been scheduled for this tour yet. Please check back soon.
                </Text>
              ) : (
                <DepartureDateCalendar
                  mode="select"
                  basePrice={tour.adultPaxCost}
                  dates={departureDates.map((d) => ({ departureDate: d.departureDate, priceOverride: d.priceOverride }))}
                  selectedDate={selectedDeparture}
                  onSelect={setSelectedDeparture}
                />
              )}

              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Adults</Text>
                  <Stepper value={adults} onChange={(v) => setAdults(Math.max(1, v))} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Children</Text>
                  <Stepper value={children} onChange={(v) => setChildren(Math.max(0, v))} />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Payment Method</Text>
              <View style={styles.typeRow}>
                {PAY_MODE_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    style={[styles.typeOpt, payMode === opt && styles.typeOptSel]}
                    onPress={() => setPayMode(opt)}>
                    <Text style={[styles.typeOptText, payMode === opt && styles.typeOptTextSel]}>{opt}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Payment Reference Number</Text>
              <TextInput
                style={styles.modalInput}
                placeholder="e.g. GC-2026-88213"
                placeholderTextColor={Brand.muted}
                value={payReference}
                onChangeText={setPayReference}
              />

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Estimated Total</Text>
                <Text style={styles.totalValue}>
                  ₱{(effectiveAdultPrice * adults + tour.childPaxCost * children).toLocaleString()}
                </Text>
              </View>

              <View style={styles.modalFooter}>
                <Pressable style={styles.btnCancel} onPress={() => setBookModalVisible(false)} disabled={submitting}>
                  <Text style={styles.btnCancelText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.btnSubmit} onPress={submitBooking} disabled={submitting}>
                  {submitting ? (
                    <ActivityIndicator color={Brand.white} size="small" />
                  ) : (
                    <Text style={styles.btnSubmitText}>Confirm Booking</Text>
                  )}
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function Panel({
  icon,
  title,
  tint,
  children,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  tint?: 'teal' | 'coral';
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.panel, tint === 'teal' && styles.panelTealTint, tint === 'coral' && styles.panelCoralTint]}>
      <View style={styles.panelHeader}>
        <View style={[styles.panelIconBadge, tint === 'coral' && styles.panelIconBadgeCoral]}>
          <Ionicons name={icon} size={13} color={tint === 'coral' ? Brand.coral2 : Brand.teal2} />
        </View>
        <Text style={styles.panelTitle}>{title}</Text>
      </View>
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(value - 1)} hitSlop={6}>
        <Ionicons name="remove" size={14} color={Brand.navy} />
      </Pressable>
      <Text style={styles.stepperValue}>{value}</Text>
      <Pressable style={styles.stepperBtn} onPress={() => onChange(value + 1)} hitSlop={6}>
        <Ionicons name="add" size={14} color={Brand.navy} />
      </Pressable>
    </View>
  );
}

function TrustItem({
  icon,
  title,
  sub,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  sub: string;
}) {
  return (
    <View style={styles.trustItem}>
      <View style={styles.trustIconWrap}>
        <Ionicons name={icon} size={15} color={Brand.teal2} />
      </View>
      <Text style={styles.trustTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.trustSub} numberOfLines={1}>
        {sub}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f0f4f8',
  },
  scrollContent: {
    paddingBottom: 32,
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
  hero: {
    minHeight: 230,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  heroWatermark: {
    position: 'absolute',
    right: -10,
    top: '30%',
  },
  heroTopBar: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  backButton: {
    marginTop: 6,
    marginLeft: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.32)',
  },
  heroContent: {
    paddingHorizontal: 18,
    paddingBottom: 34,
    paddingTop: 10,
    gap: 5,
  },
  heroTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 2,
  },
  heroTagText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.white,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  heroDest: {
    fontFamily: BrandFonts.headingExtraBold,
    fontSize: 25,
    color: Brand.white,
  },
  heroTagline: {
    fontFamily: BrandFonts.headingItalic,
    fontSize: 13,
    color: 'rgba(255,255,255,0.85)',
  },
  heroMetaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  heroMetaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  heroMetaStar: {
    fontSize: 11,
    color: Brand.gold,
  },
  heroMetaText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.white,
  },
  ticketWrap: {
    flexDirection: 'row',
    alignSelf: 'flex-end',
    marginRight: 18,
    marginTop: -30,
    marginBottom: 14,
    transform: [{ rotate: '-3deg' }],
    shadowColor: Brand.navy,
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  ticketMain: {
    backgroundColor: Brand.white,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    minWidth: 108,
    borderRightWidth: 2,
    borderRightColor: 'rgba(13,59,102,0.15)',
    borderStyle: 'dashed',
  },
  ticketLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
  },
  ticketPrice: {
    fontFamily: BrandFonts.headingExtraBold,
    fontSize: 18,
    color: Brand.navy,
  },
  ticketSub: {
    fontFamily: BrandFonts.body,
    fontSize: 9,
    color: Brand.muted,
    marginTop: -2,
  },
  ticketStub: {
    backgroundColor: Brand.teal2,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  ticketStubText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 8,
    lineHeight: 11,
    color: Brand.white,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  content: {
    paddingHorizontal: 18,
    gap: 14,
  },
  panel: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    shadowColor: Brand.navy,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  panelTealTint: {
    backgroundColor: Brand.tealLight,
  },
  panelCoralTint: {
    backgroundColor: Brand.coralLight,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(13,59,102,0.08)',
    paddingBottom: 9,
  },
  panelIconBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(46,196,182,0.14)',
  },
  panelIconBadgeCoral: {
    backgroundColor: 'rgba(255,107,107,0.14)',
  },
  panelTitle: {
    flex: 1,
    fontFamily: BrandFonts.heading,
    fontSize: 14.5,
    color: Brand.navy,
  },
  panelBody: {
    gap: 8,
  },
  aboutText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    lineHeight: 19,
    color: Brand.muted,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Brand.sand,
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  tagText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10.5,
    color: Brand.navy,
  },
  timeline: {
    gap: 0,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 10,
  },
  timelineRail: {
    width: 12,
    alignItems: 'center',
  },
  timelineDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: Brand.teal,
    borderWidth: 2,
    borderColor: Brand.white,
    marginTop: 4,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: '#e0e6ec',
    marginTop: 2,
  },
  timelineCard: {
    flex: 1,
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    padding: 11,
    marginBottom: 10,
    gap: 3,
  },
  timelineHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dayBadge: {
    backgroundColor: Brand.teal,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  dayBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
    color: Brand.white,
    letterSpacing: 0.3,
  },
  timelineMeta: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10.5,
    color: Brand.muted,
  },
  timelineBody: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Brand.muted,
    marginTop: 3,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  listText: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 12,
    lineHeight: 17,
    color: Brand.navy,
  },
  noReviewsText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
    paddingVertical: 8,
  },
  reviewItem: {
    backgroundColor: Brand.tealLight,
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  reviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  reviewAvatar: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewAvatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.white,
  },
  reviewName: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.navy,
  },
  reviewStars: {
    fontSize: 10,
    color: Brand.gold,
  },
  reviewTime: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
  },
  reviewText: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    lineHeight: 17,
    color: Brand.muted,
    fontStyle: 'italic',
  },
  reviewPhotoRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  reviewPhoto: {
    width: 56,
    height: 56,
    borderRadius: 8,
  },
  trustRow: {
    flexDirection: 'row',
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 12,
  },
  trustItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  trustIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.tealLight,
    marginBottom: 2,
  },
  trustTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textAlign: 'center',
  },
  trustSub: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    textAlign: 'center',
  },
  ctaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    padding: 14,
  },
  ctaIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-30deg' }],
  },
  ctaTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
  },
  ctaSub: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  ctaButton: {
    backgroundColor: Brand.coral,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  ctaButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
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
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
    flexShrink: 1,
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
  noDatesText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    lineHeight: 18,
    color: Brand.muted,
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  stepperBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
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
  modalInput: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  totalLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.muted,
  },
  totalValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 18,
    color: Brand.navy,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  btnCancel: {
    flex: 1,
    backgroundColor: '#f4f6f8',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnCancelText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.muted,
  },
  btnSubmit: {
    flex: 2,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnSubmitText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
});
