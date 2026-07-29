import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BookingWizardModal } from '@/components/client/booking-wizard';
import { Brand, BrandFonts } from '@/constants/brand';
import { TourDetail } from '@/services/api';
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
                      {open && (
                        <>
                          {!!item.photoUrl && (
                            <Image source={{ uri: item.photoUrl }} style={styles.dayPhoto} contentFit="cover" />
                          )}
                          {!!item.body && <Text style={styles.timelineBody}>{item.body}</Text>}
                          {item.activities.length > 0 && (
                            <View style={styles.dayListBlock}>
                              {item.activities.map((a) => {
                                const linkedStop = item.stops.find((s) => s.id === a.stopId);
                                return (
                                  <View key={a.id} style={styles.dayListRow}>
                                    <Ionicons name="checkmark-circle-outline" size={13} color={Brand.teal2} />
                                    <Text style={styles.dayListText}>
                                      {a.text}
                                      {linkedStop ? ` — ${linkedStop.name}` : ''}
                                    </Text>
                                  </View>
                                );
                              })}
                            </View>
                          )}
                          {item.stops.length > 0 && (
                            <View style={styles.dayListBlock}>
                              {item.stops.map((s) => (
                                <View key={s.id} style={styles.dayListRow}>
                                  <Ionicons name="location-outline" size={13} color={Brand.coral2} />
                                  <Text style={styles.dayListText}>{s.name}</Text>
                                </View>
                              ))}
                            </View>
                          )}
                          {(item.meals.length > 0 || !!item.hotel) && (
                            <View style={styles.dayMetaTagRow}>
                              {item.meals.map((meal) => (
                                <View key={meal} style={styles.dayMetaTag}>
                                  <Text style={styles.dayMetaTagText}>{meal}</Text>
                                </View>
                              ))}
                              {!!item.hotel && (
                                <View style={styles.dayMetaTag}>
                                  <Ionicons name="bed-outline" size={10} color={Brand.teal2} />
                                  <Text style={styles.dayMetaTagText}>{item.hotel}</Text>
                                </View>
                              )}
                            </View>
                          )}
                        </>
                      )}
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
            <Pressable style={styles.ctaButton} onPress={() => setBookModalVisible(true)}>
              <Text style={styles.ctaButtonText}>Book Now</Text>
            </Pressable>
          </LinearGradient>
        </View>
      </ScrollView>

      <BookingWizardModal
        visible={bookModalVisible}
        tour={tour}
        departureDates={departureDates}
        discounts={detail.discounts}
        additionalFees={detail.additionalFees}
        onClose={() => setBookModalVisible(false)}
        onBooked={() => {
          setBookModalVisible(false);
          router.replace('/(tabs)/bookings' as never);
        }}
      />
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
  dayPhoto: {
    width: '100%',
    height: 110,
    borderRadius: 8,
    marginTop: 6,
  },
  dayListBlock: {
    marginTop: 6,
    gap: 4,
  },
  dayListRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  dayListText: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    lineHeight: 16,
    color: Brand.navy,
  },
  dayMetaTagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  dayMetaTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.tealLight,
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dayMetaTagText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 9.5,
    color: Brand.teal2,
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
});
