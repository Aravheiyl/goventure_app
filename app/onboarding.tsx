import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CornerLeaf, FlightRoute, WaveDivider } from '@/components/onboarding/decor';
import { Brand, BrandFonts } from '@/constants/brand';

const SLIDE_COUNT = 4;

const SLIDES = [
  {
    title: 'Explore Beautiful Destinations',
    description:
      'Discover breathtaking local and international destinations carefully selected for unforgettable adventures.',
  },
  {
    title: 'Find Your Perfect Tour',
    description:
      'Browse curated tour packages, compare itineraries, and reserve your next adventure in just a few taps.',
  },
  {
    title: 'Everything in One Place',
    description:
      'Upload travel requirements, monitor payments, receive booking updates, and keep all your travel documents securely organized.',
  },
  {
    title: 'Ready for Your Next Adventure?',
    description: 'Create an account today and experience seamless travel planning with GoVenture.',
  },
];

export default function OnboardingScreen() {
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  const isLastSlide = index === SLIDE_COUNT - 1;

  const goToSlide = (next: number) => {
    scrollRef.current?.scrollTo({ x: next * width, animated: true });
    setIndex(next);
  };

  const onMomentumScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(e.nativeEvent.contentOffset.x / width));
  };

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <SafeAreaView style={styles.topBar} edges={['top']}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Brand.navy} />
        </Pressable>
        {!isLastSlide && (
          <Pressable style={styles.skipButton} onPress={() => router.replace('/login')}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        )}
      </SafeAreaView>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onMomentumScrollEnd}
        style={styles.pager}
        contentContainerStyle={styles.pagerContent}>
        <View style={{ width, flex: 1 }}>
          <Slide index={0} illustration={<IslandIllustration />} />
        </View>
        <View style={{ width, flex: 1 }}>
          <Slide index={1} illustration={<TourIllustration />} />
        </View>
        <View style={{ width, flex: 1 }}>
          <Slide index={2} illustration={<DocumentsIllustration />} />
        </View>
        <View style={{ width, flex: 1 }}>
          <Slide index={3} illustration={<AdventureIllustration />} />
        </View>
      </ScrollView>

      <SafeAreaView style={styles.footer} edges={['bottom']}>
        <View style={styles.dotsRow}>
          {Array.from({ length: SLIDE_COUNT }).map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>

        {isLastSlide ? (
          <View style={styles.finalButtons}>
            <Pressable style={styles.ctaButton} onPress={() => router.replace('/register')}>
              <Text style={styles.ctaText}>Get Started</Text>
              <Ionicons name="arrow-forward" size={18} color={Brand.white} />
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={() => router.replace('/login')}>
              <Text style={styles.secondaryText}>Sign In</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable style={styles.nextButton} onPress={() => goToSlide(index + 1)}>
            <Text style={styles.nextText}>Next</Text>
            <Ionicons name="arrow-forward" size={18} color={Brand.white} />
          </Pressable>
        )}
      </SafeAreaView>
    </View>
  );
}

function Slide({ index, illustration }: { index: number; illustration: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const { title, description } = SLIDES[index];

  return (
    <View style={styles.slide}>
      <CornerLeaf style={styles.leafTopLeft} rotate="-14deg" size={100} opacity={0.22} />
      <CornerLeaf style={styles.leafBottomRight} rotate="166deg" mirror size={110} opacity={0.2} />
      <WaveDivider width={width} height={64} style={{ opacity: 0.35 }} />

      <View style={styles.slideContent}>
        <View style={styles.illoStage}>{illustration}</View>
        <View style={styles.textBlock}>
          <Text style={styles.slideTitle}>{title}</Text>
          <Text style={styles.slideDescription}>{description}</Text>
        </View>
      </View>
    </View>
  );
}

/* ── Slide 1: Explore Beautiful Destinations ─────────────────── */
function IslandIllustration() {
  return (
    <View style={styles.illoWrap}>
      <FlightRoute style={styles.islandRoute} width={120} height={70} color={Brand.white} />

      <View style={styles.photoCard}>
        <Image
          source={require('@/assets/images/brand/hero-beach.jpg')}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
        <LinearGradient
          colors={['rgba(13,59,102,0.02)', 'rgba(13,59,102,0.32)']}
          style={StyleSheet.absoluteFill}
        />
        <Svg width={70} height={40} style={styles.planeTrail} viewBox="0 0 70 40">
          <Path
            d="M4,34 Q34,4 66,12"
            stroke={Brand.white}
            strokeWidth={1.4}
            strokeDasharray="1,6"
            fill="none"
            opacity={0.85}
          />
        </Svg>
        <Ionicons
          name="airplane"
          size={17}
          color={Brand.white}
          style={[styles.planeIcon, { transform: [{ rotate: '58deg' }] }]}
        />
      </View>

      <View style={[styles.floatBadge, styles.floatPin]}>
        <Ionicons name="location" size={16} color={Brand.coral} />
      </View>
      <View style={[styles.floatBadge, styles.floatLuggage]}>
        <Ionicons name="briefcase" size={16} color={Brand.navy} />
      </View>
      <View style={[styles.floatBadge, styles.floatCamera]}>
        <Ionicons name="camera" size={16} color={Brand.teal2} />
      </View>
    </View>
  );
}

/* ── Slide 2: Find Your Perfect Tour ─────────────────────────── */
function TourIllustration() {
  return (
    <View style={styles.illoWrap}>
      <View style={styles.phoneFrame}>
        <View style={styles.phoneNotch} />
        <View style={styles.phoneScreen}>
          <View style={styles.tourSearchBar}>
            <Ionicons name="search" size={13} color={Brand.muted} />
            <Text style={styles.tourSearchText}>Search tours…</Text>
          </View>
          <View style={styles.tourCardRow}>
            <View style={[styles.tourCard, { backgroundColor: Brand.teal }]}>
              <MaterialCommunityIcons
                name="palm-tree"
                size={22}
                color="rgba(255,255,255,0.4)"
                style={styles.tourCardWatermark}
              />
              <Text style={styles.tourCardLabel}>Bali</Text>
            </View>
            <View style={[styles.tourCard, { backgroundColor: Brand.navy }]}>
              <MaterialCommunityIcons
                name="terrain"
                size={22}
                color="rgba(255,255,255,0.4)"
                style={styles.tourCardWatermark}
              />
              <Text style={styles.tourCardLabel}>Alps</Text>
            </View>
          </View>
          <View style={styles.tourItineraryRow}>
            <Ionicons name="map-outline" size={14} color={Brand.navy} />
            <Text style={styles.tourItineraryText}>Full itinerary included</Text>
          </View>
        </View>
      </View>

      <FloatingPill
        style={styles.badgeBestSeller}
        rotate="-7deg"
        bg={Brand.coral}
        icon="checkmark-circle"
        label="Best Seller"
      />
      <FloatingPill
        style={styles.badgeTopRated}
        rotate="5deg"
        bg={Brand.gold}
        icon="star"
        label="Top Rated"
      />
      <FloatingPill
        style={styles.badgeLimited}
        rotate="-4deg"
        bg={Brand.coral2}
        icon="flame"
        label="Limited Slots"
      />

      <View style={[styles.floatBadge, styles.chipTemple]}>
        <MaterialCommunityIcons name="temple-buddhist-outline" size={15} color={Brand.navy} />
      </View>
      <View style={[styles.floatBadge, styles.chipHotel]}>
        <Ionicons name="bed-outline" size={15} color={Brand.navy} />
      </View>
    </View>
  );
}

function FloatingPill({
  style,
  rotate,
  bg,
  icon,
  label,
}: {
  style?: object;
  rotate: string;
  bg: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}) {
  return (
    <View style={[styles.pillBadge, { backgroundColor: bg, transform: [{ rotate }] }, style]}>
      <Ionicons name={icon} size={11} color={Brand.white} />
      <Text style={styles.pillBadgeText}>{label}</Text>
    </View>
  );
}

/* ── Slide 3: Everything in One Place ────────────────────────── */
const DOC_ROWS: { label: string; icon: keyof typeof Ionicons.glyphMap; done: boolean }[] = [
  { label: 'Passport', icon: 'document-text-outline', done: true },
  { label: 'Visa', icon: 'globe-outline', done: true },
  { label: 'Flight Ticket', icon: 'airplane-outline', done: true },
  { label: 'Travel Insurance', icon: 'shield-checkmark-outline', done: false },
  { label: 'Payment Receipt', icon: 'receipt-outline', done: false },
];

function DocumentsIllustration() {
  return (
    <View style={styles.illoWrap}>
      <View style={styles.docCard}>
        <View style={styles.docCardHeader}>
          <Text style={styles.docCardTitle}>Travel Documents</Text>
          <Ionicons name="cloud-done-outline" size={16} color={Brand.teal} />
        </View>
        {DOC_ROWS.map((row) => (
          <View key={row.label} style={styles.docRow}>
            <View style={styles.docRowLeft}>
              <Ionicons name={row.icon} size={15} color={Brand.navy} />
              <Text style={styles.docRowLabel}>{row.label}</Text>
            </View>
            {row.done ? (
              <Ionicons name="checkmark-circle" size={17} color={Brand.teal} />
            ) : (
              <Ionicons name="cloud-upload-outline" size={17} color={Brand.muted} />
            )}
          </View>
        ))}
        <View style={styles.docUploadPill}>
          <Ionicons name="add" size={13} color={Brand.white} />
          <Text style={styles.docUploadText}>Upload Document</Text>
        </View>
      </View>

      <View style={[styles.floatBadge, styles.chipCloud]}>
        <Ionicons name="cloud-outline" size={17} color={Brand.teal2} />
      </View>
      <View style={[styles.floatBadge, styles.chipShield]}>
        <Ionicons name="shield-checkmark" size={17} color={Brand.navy} />
      </View>
    </View>
  );
}

/* ── Slide 4: Ready for Your Next Adventure ──────────────────── */
function AdventureIllustration() {
  return (
    <View style={styles.illoWrap}>
      <View style={styles.sunGlow} />

      <Ionicons
        name="airplane"
        size={40}
        color={Brand.coral}
        style={[styles.adventurePlane, { transform: [{ rotate: '-40deg' }] }]}
      />
      <Svg width={90} height={70} style={styles.adventurePlaneTrail} viewBox="0 0 90 70">
        <Path
          d="M4,66 Q40,40 78,8"
          stroke={Brand.coral}
          strokeWidth={1.6}
          strokeDasharray="1,7"
          fill="none"
          opacity={0.6}
        />
      </Svg>

      <View style={styles.travelerRow}>
        <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.travelerAvatar}>
          <Ionicons name="person" size={22} color={Brand.white} />
        </LinearGradient>
        <LinearGradient
          colors={[Brand.coral, Brand.coral2]}
          style={[styles.travelerAvatar, { marginLeft: -14 }]}>
          <Ionicons name="person" size={22} color={Brand.white} />
        </LinearGradient>
      </View>

      <View style={styles.luggageBlock}>
        <Ionicons name="briefcase" size={30} color={Brand.navy} />
      </View>

      <View style={[styles.floatBadge, styles.chipPassport]}>
        <Ionicons name="document-text" size={15} color={Brand.teal2} />
      </View>
      <View style={[styles.floatBadge, styles.chipGlobe]}>
        <Ionicons name="earth" size={17} color={Brand.navy} />
      </View>
      <View style={[styles.floatBadge, styles.chipTicket]}>
        <Ionicons name="ticket" size={15} color={Brand.coral} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.bg,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 8,
    zIndex: 2,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Brand.navy,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  skipButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  skipText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13.5,
    color: Brand.muted,
  },
  pager: {
    flex: 1,
  },
  pagerContent: {
    flexGrow: 1,
  },
  slide: {
    flex: 1,
  },
  leafTopLeft: {
    top: -10,
    left: -18,
  },
  leafBottomRight: {
    bottom: -10,
    right: -18,
  },
  slideContent: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 8,
    justifyContent: 'center',
    gap: 22,
  },
  illoStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  illoWrap: {
    width: 250,
    height: 250,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textBlock: {
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 8,
  },
  slideTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 24,
    lineHeight: 30,
    color: Brand.navy,
    textAlign: 'center',
  },
  slideDescription: {
    fontFamily: BrandFonts.body,
    fontSize: 13.5,
    lineHeight: 20,
    color: Brand.muted,
    textAlign: 'center',
    maxWidth: 300,
  },
  floatBadge: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Brand.navy,
    shadowOpacity: 0.16,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 3,
  },

  /* Slide 1 */
  islandRoute: {
    position: 'absolute',
    top: -18,
    right: 6,
  },
  photoCard: {
    width: 210,
    height: 230,
    borderRadius: 28,
    overflow: 'hidden',
    shadowColor: Brand.navy,
    shadowOpacity: 0.2,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  planeTrail: {
    position: 'absolute',
    top: 16,
    left: 16,
  },
  planeIcon: {
    position: 'absolute',
    top: 10,
    left: 78,
  },
  floatPin: {
    bottom: 8,
    left: -6,
  },
  floatLuggage: {
    bottom: -10,
    right: 30,
  },
  floatCamera: {
    bottom: 24,
    right: -10,
  },

  /* Slide 2 */
  phoneFrame: {
    width: 168,
    borderRadius: 26,
    backgroundColor: Brand.navy,
    padding: 7,
    shadowColor: Brand.navy,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  phoneNotch: {
    alignSelf: 'center',
    width: 46,
    height: 11,
    borderRadius: 6,
    backgroundColor: Brand.navy2,
    marginBottom: 5,
  },
  phoneScreen: {
    backgroundColor: Brand.bg,
    borderRadius: 18,
    padding: 12,
    gap: 10,
  },
  tourSearchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Brand.sand,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  tourSearchText: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  tourCardRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tourCard: {
    flex: 1,
    height: 58,
    borderRadius: 12,
    padding: 8,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  tourCardWatermark: {
    position: 'absolute',
    right: 8,
    top: 8,
  },
  tourCardLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.white,
  },
  tourItineraryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tourItineraryText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10,
    color: Brand.navy,
  },
  pillBadge: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 14,
    shadowColor: Brand.navy,
    shadowOpacity: 0.16,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  pillBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
    color: Brand.white,
  },
  badgeBestSeller: {
    top: 4,
    left: -14,
  },
  badgeTopRated: {
    top: 60,
    right: -18,
  },
  badgeLimited: {
    bottom: 10,
    left: -10,
  },
  chipTemple: {
    top: 26,
    right: -6,
  },
  chipHotel: {
    bottom: 30,
    right: -12,
  },

  /* Slide 3 */
  docCard: {
    width: 226,
    backgroundColor: Brand.white,
    borderRadius: 20,
    padding: 14,
    gap: 8,
    shadowColor: Brand.navy,
    shadowOpacity: 0.14,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 5,
  },
  docCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 2,
  },
  docCardTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  docRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  docRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  docRowLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11,
    color: Brand.navy,
  },
  docUploadPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingVertical: 8,
    marginTop: 4,
  },
  docUploadText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.white,
  },
  chipCloud: {
    top: 4,
    right: -6,
  },
  chipShield: {
    bottom: 12,
    left: -8,
  },

  /* Slide 4 */
  sunGlow: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255,107,107,0.14)',
  },
  adventurePlane: {
    position: 'absolute',
    top: 6,
    right: 18,
  },
  adventurePlaneTrail: {
    position: 'absolute',
    top: 14,
    right: 24,
  },
  travelerRow: {
    flexDirection: 'row',
    marginBottom: -10,
  },
  travelerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 3,
    borderColor: Brand.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  luggageBlock: {
    width: 64,
    height: 52,
    borderRadius: 14,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    shadowColor: Brand.navy,
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  chipPassport: {
    bottom: 30,
    left: 4,
  },
  chipGlobe: {
    bottom: 4,
    right: 24,
  },
  chipTicket: {
    top: 70,
    left: -6,
  },

  footer: {
    paddingHorizontal: 24,
    paddingTop: 8,
    gap: 14,
    zIndex: 2,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: Brand.sand,
  },
  dotActive: {
    width: 18,
    backgroundColor: Brand.coral,
  },
  nextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Brand.coral,
    borderRadius: 24,
    paddingVertical: 15,
    shadowColor: Brand.coral,
    shadowOpacity: 0.3,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  nextText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 15,
    color: Brand.white,
  },
  finalButtons: {
    gap: 12,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Brand.coral,
    borderRadius: 24,
    paddingVertical: 16,
    shadowColor: Brand.coral,
    shadowOpacity: 0.32,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  ctaText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 16,
    color: Brand.white,
  },
  secondaryButton: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    paddingVertical: 14,
    borderWidth: 1.5,
    borderColor: Brand.navy,
  },
  secondaryText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 14,
    color: Brand.navy,
  },
});
