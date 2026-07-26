import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { gradientFor } from '@/components/admin/gradients';
import { ClientShell } from '@/components/client/client-shell';
import { CLIENT_NAME } from '@/components/client/sample-data';
import { Brand, BrandFonts } from '@/constants/brand';
import { useAuth } from '@/contexts/auth-context';
import { ApiTour, ClientDashboardResponse } from '@/services/api';
import { getClientDashboard } from '@/services/dashboard';
import { listFavoriteTourIds, toggleFavorite } from '@/services/favorites';

const SUBTITLES = [
  'Ready for your next adventure?',
  "Let's plan your next unforgettable trip.",
  'Every journey begins with a single booking.',
  'Adventure starts with great planning.',
];

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 18) return 'Good Afternoon';
  return 'Good Evening';
}

function getDailySubtitle() {
  const dayIndex = Math.floor(Date.now() / 86400000);
  return SUBTITLES[dayIndex % SUBTITLES.length];
}

// Live Days/Hours/Mins/Secs countdown, matching the website's dashboard
// widget — ticks every second via setInterval rather than a static "X days
// to go" string. `targetISO` is a full datetime ("2026-08-05T08:00:00").
function useLiveCountdown(targetISO: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!targetISO) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [targetISO]);

  const pad = (n: number) => String(n).padStart(2, '0');
  if (!targetISO) return { days: '00', hours: '00', mins: '00', secs: '00' };

  const diff = Math.max(0, new Date(targetISO).getTime() - now);
  return {
    days: pad(Math.floor(diff / 86400000)),
    hours: pad(Math.floor((diff % 86400000) / 3600000)),
    mins: pad(Math.floor((diff % 3600000) / 60000)),
    secs: pad(Math.floor((diff % 60000) / 1000)),
  };
}

export default function ClientHomeScreen() {
  const { user } = useAuth();
  const greeting = getGreeting();
  const firstName = (user?.name ?? CLIENT_NAME).split(' ')[0];

  const [dashboard, setDashboard] = useState<ClientDashboardResponse | null>(null);
  // "My Favorites": tours the client has hearted (here or from the Tours tab).
  // Kept separately from dashboard.favorites so the heart icon updates
  // instantly on tap, before the next refetch.
  const [favoriteIds, setFavoriteIds] = useState<Set<number>>(new Set());

  const load = useCallback(() => {
    listFavoriteTourIds()
      .then((ids) => setFavoriteIds(new Set(ids)))
      .catch(() => {});
    getClientDashboard()
      .then(setDashboard)
      .catch(() => {});
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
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
      // Refetch so "My Favorites" (a real top-3 list, not just a filter)
      // gains/loses this tour immediately.
      getClientDashboard()
        .then(setDashboard)
        .catch(() => {});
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

  const countdown = useLiveCountdown(dashboard?.upcomingTrip.hasTrip ? dashboard.upcomingTrip.countdownTo : null);

  return (
    <ClientShell activeNav="home" title={`${greeting},\n${firstName} 👋`} subtitle={getDailySubtitle()}>
      {dashboard === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 32 }} />
      ) : (
        <>
          <View style={styles.statGrid}>
            <StatCard
              icon="airplane-outline"
              label="Upcoming Trips"
              value={String(dashboard.stats.upcomingTours)}
              onPress={() => router.push('/(tabs)/bookings?tab=upcoming' as never)}
            />
            <StatCard
              icon="briefcase-outline"
              label="Total Bookings"
              value={String(dashboard.stats.totalBookings)}
              onPress={() => router.push('/(tabs)/bookings?tab=all' as never)}
            />
            <StatCard
              icon="location-outline"
              label="Places Visited"
              value={String(dashboard.stats.placesVisited)}
              onPress={() => router.push('/(tabs)/bookings?tab=completed' as never)}
            />
            <StatCard
              icon="card-outline"
              label="Pending Payments"
              value={`₱${dashboard.stats.pendingPayments.toLocaleString()}`}
              onPress={() => router.push('/(tabs)/bookings?tab=all' as never)}
            />
          </View>

          <Text style={styles.sectionTitle}>Your Upcoming Trip</Text>
          {dashboard.upcomingTrip.hasTrip ? (
            <Pressable
              style={styles.tripCard}
              onPress={() => router.push(`/(tabs)/tours/${dashboard.upcomingTrip.tourId}` as never)}>
              <LinearGradient colors={['#0D3B66', '#184D82', '#236DA5']} style={StyleSheet.absoluteFill} />
              <Ionicons name="airplane" size={90} color="rgba(255,255,255,0.08)" style={styles.tripIcon} />
              <Text style={styles.tripDest}>{dashboard.upcomingTrip.destination}</Text>
              <View style={styles.tripMetaRow}>
                <Ionicons name="calendar-outline" size={13} color="rgba(255,255,255,0.85)" />
                <Text style={styles.tripMetaText}>
                  {dashboard.upcomingTrip.dateStart}
                  {dashboard.upcomingTrip.dateEnd && dashboard.upcomingTrip.dateEnd !== dashboard.upcomingTrip.dateStart
                    ? ` – ${dashboard.upcomingTrip.dateEnd}`
                    : ''}
                </Text>
              </View>
              <View style={styles.tripMetaRow}>
                <Ionicons name="people-outline" size={13} color="rgba(255,255,255,0.85)" />
                <Text style={styles.tripMetaText}>
                  {dashboard.upcomingTrip.guests} Traveler{dashboard.upcomingTrip.guests !== 1 ? 's' : ''}
                </Text>
              </View>
              {!!dashboard.upcomingTrip.location && (
                <View style={styles.tripMetaRow}>
                  <Ionicons name="bed-outline" size={13} color="rgba(255,255,255,0.85)" />
                  <Text style={styles.tripMetaText}>{dashboard.upcomingTrip.location}</Text>
                </View>
              )}

              <View style={styles.countdownGrid}>
                <CountdownBox value={countdown.days} label="Days" />
                <CountdownBox value={countdown.hours} label="Hours" />
                <CountdownBox value={countdown.mins} label="Mins" />
                <CountdownBox value={countdown.secs} label="Secs" />
              </View>

              <View style={styles.tripFooter}>
                <Text style={styles.tripFooterText}>View booking details</Text>
                <Ionicons name="chevron-forward" size={14} color={Brand.white} />
              </View>
            </Pressable>
          ) : (
            <View style={styles.emptyTripCard}>
              <Ionicons name="airplane-outline" size={26} color={Brand.muted} />
              <Text style={styles.emptyTripTitle}>No upcoming trips</Text>
              <Text style={styles.emptyTripSub}>Book a tour to start your next adventure!</Text>
              <Pressable style={styles.browseButton} onPress={() => router.push('/(tabs)/tours' as never)}>
                <Text style={styles.browseButtonText}>Browse Tours</Text>
              </Pressable>
            </View>
          )}

          {dashboard.favorites.length > 0 && (
            <>
              <Text style={styles.sectionTitle}>My Favorites</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tourRow}>
                {dashboard.favorites.map((tour) => (
                  <TourCard key={tour.id} tour={tour} favorited onToggleFavorite={() => handleToggleFavorite(tour.id)} />
                ))}
              </ScrollView>
            </>
          )}

          <View style={styles.sectionHeadRow}>
            <Text style={styles.sectionTitle}>Recommended For You</Text>
            <Pressable onPress={() => router.push('/(tabs)/tours' as never)}>
              <Text style={styles.seeAllText}>See All</Text>
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tourRow}>
            {dashboard.recommendedTours.map((tour) => (
              <TourCard
                key={tour.id}
                tour={tour}
                favorited={favoriteIds.has(tour.id)}
                onToggleFavorite={() => handleToggleFavorite(tour.id)}
              />
            ))}
          </ScrollView>
        </>
      )}
    </ClientShell>
  );
}

function TourCard({
  tour,
  favorited,
  onToggleFavorite,
}: {
  tour: ApiTour;
  favorited: boolean;
  onToggleFavorite: () => void;
}) {
  const [from, to] = gradientFor(tour.id);
  return (
    <Pressable style={styles.tourCard} onPress={() => router.push(`/(tabs)/tours/${tour.id}` as never)}>
      <LinearGradient colors={[from, to]} style={styles.tourCardImage}>
        <Ionicons name="airplane" size={26} color="rgba(255,255,255,0.35)" />
        <Pressable
          style={styles.tourCardHeart}
          hitSlop={6}
          onPress={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}>
          <Ionicons name={favorited ? 'heart' : 'heart-outline'} size={13} color={Brand.coral} />
        </Pressable>
      </LinearGradient>
      <View style={styles.tourCardBody}>
        <Text style={styles.tourCardDest} numberOfLines={1}>
          {tour.destination}
        </Text>
        <View style={styles.tourCardRatingRow}>
          {tour.rating !== null ? (
            <>
              <Text style={styles.tourCardStars}>★★★★★</Text>
              <Text style={styles.tourCardRatingVal}>{tour.rating.toFixed(1)}</Text>
            </>
          ) : (
            <Text style={styles.tourCardRatingVal}>New</Text>
          )}
        </View>
        <Text style={styles.tourCardPrice}>
          from <Text style={styles.tourCardPriceVal}>₱{tour.adultPaxCost.toLocaleString()}</Text>
        </Text>
      </View>
    </Pressable>
  );
}

function CountdownBox({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.cdBox}>
      <Text style={styles.cdNum}>{value}</Text>
      <Text style={styles.cdLabel}>{label}</Text>
    </View>
  );
}

function StatCard({
  icon,
  label,
  value,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  onPress?: () => void;
}) {
  return (
    <Pressable style={styles.statCard} onPress={onPress} disabled={!onPress}>
      <View style={styles.statIconWrap}>
        <Ionicons name={icon} size={20} color={Brand.navy} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statValueRow}>
        <Text style={styles.statValue}>{value}</Text>
        {!!onPress && <Ionicons name="chevron-forward" size={13} color={Brand.muted} />}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    width: '47%',
    backgroundColor: Brand.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    borderLeftWidth: 3,
    borderLeftColor: Brand.navy,
    gap: 4,
    shadowColor: Brand.teal,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  statIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 19,
    color: Brand.navy,
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
  },
  sectionHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: -4,
  },
  seeAllText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.coral,
  },
  tripCard: {
    borderRadius: 18,
    overflow: 'hidden',
    padding: 16,
    gap: 4,
  },
  tripIcon: {
    position: 'absolute',
    right: 4,
    bottom: -8,
  },
  countdownGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  cdBox: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    borderRadius: 10,
    paddingVertical: 8,
  },
  cdNum: {
    fontFamily: BrandFonts.heading,
    fontSize: 18,
    color: Brand.white,
    lineHeight: 21,
  },
  cdLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 8.5,
    color: 'rgba(255,255,255,0.75)',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 2,
  },
  tripDest: {
    fontFamily: BrandFonts.heading,
    fontSize: 19,
    color: Brand.white,
    marginBottom: 2,
  },
  tripMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tripMetaText: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
  },
  tripFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.2)',
  },
  tripFooterText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.white,
  },
  emptyTripCard: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    gap: 4,
  },
  emptyTripTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.navy,
    marginTop: 4,
  },
  emptyTripSub: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    textAlign: 'center',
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
  tourRow: {
    gap: 12,
  },
  tourCard: {
    width: 150,
    backgroundColor: Brand.white,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Brand.border,
  },
  tourCardImage: {
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tourCardHeart: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tourCardBody: {
    padding: 10,
    gap: 3,
  },
  tourCardDest: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  tourCardRatingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  tourCardStars: {
    fontSize: 9,
    color: Brand.gold,
  },
  tourCardRatingVal: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    color: Brand.navy,
  },
  tourCardPrice: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
  },
  tourCardPriceVal: {
    fontFamily: BrandFonts.heading,
    fontSize: 12,
    color: Brand.coral,
  },
});
