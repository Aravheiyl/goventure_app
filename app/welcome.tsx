import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, ClipPath, Defs, Image as SvgImage, Path, RadialGradient, Stop } from 'react-native-svg';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { JourneyLoading } from '@/components/auth/journey-loading';
import { OpeningFlight } from '@/components/auth/opening-flight';
import { AnimatedOceanWaves, CloudPuffs } from '@/components/onboarding/decor';
import { Brand, BrandFonts } from '@/constants/brand';

const HERO_VB_W = 100;
const HERO_VB_H = 205;

function buildHeroClipPath(w: number, h: number) {
  const corner = 14;
  const scoopStart = h * 0.82;
  const bottomInset = w * 0.4;
  // A single tall flowing wave (two soft, overlapping gaussian bulges) down the
  // left edge, then a wide scoop at the very bottom where the badge overlaps.
  const c1 = h * 0.22;
  const w1 = h * 0.13;
  const amp1 = w * 0.1;
  const c2 = h * 0.52;
  const w2 = h * 0.16;
  const amp2 = w * 0.22;
  const leftX = (y: number) =>
    amp1 * Math.exp(-(((y - c1) / w1) ** 2)) + amp2 * Math.exp(-(((y - c2) / w2) ** 2));

  // Top edge: one big continuous inward curve across the full width instead of
  // a flat line. Using (1-cos) keeps the curve always dipping in (never trying
  // to bulge outward past the container, which would just get clipped flat).
  const topAmp = h * 0.05;
  const topSpan = w - 2 * corner;
  const topWaves = 1;
  const topY = (xRel: number) =>
    topAmp * (1 - Math.cos((2 * Math.PI * topWaves * xRel) / topSpan));
  const topSteps = 36;

  const steps = 30;
  const scoopEndX = leftX(scoopStart);
  let d = `M${corner},0 `;
  for (let i = 1; i <= topSteps; i++) {
    const xRel = (topSpan / topSteps) * i;
    d += `L${(corner + xRel).toFixed(1)},${topY(xRel).toFixed(1)} `;
  }
  d += `Q${w},0 ${w},${corner} L${w},${h} L${bottomInset},${h} `;
  d += `C${bottomInset * 0.4},${h} 0,${h - (h - scoopStart) * 0.5} ${scoopEndX.toFixed(1)},${scoopStart.toFixed(1)} `;
  for (let i = steps - 1; i >= 0; i--) {
    const y = (scoopStart / steps) * i;
    d += `L${leftX(y).toFixed(1)},${y.toFixed(1)} `;
  }
  d += `Q0,0 ${corner},0 Z`;
  return d;
}

const HERO_CLIP_D = buildHeroClipPath(HERO_VB_W, HERO_VB_H);

const FEATURES = [
  { icon: 'location-outline' as const, label: 'Handpicked\nDestinations' },
  { icon: 'pricetag-outline' as const, label: 'Best Price\nGuarantee' },
  { icon: 'headset-outline' as const, label: '24/7\nSupport' },
];

const AVATAR_COLORS = [Brand.coral, Brand.teal, Brand.navy];

const GET_STARTED_LOADING_MS = 1150;
const EXIT_DURATION = 420;

export default function WelcomeScreen() {
  const { width } = useWindowDimensions();
  const [loading, setLoading] = useState(false);
  const navTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Entrance choreography
  const cloudOpacity = useSharedValue(0);
  const cloudDrift = useSharedValue(0);
  const heroReveal = useSharedValue(0);
  const heroZoom = useSharedValue(1);
  const headlineReveal = useSharedValue(0);
  const cardsReveal = useSharedValue(0);
  const buttonReveal = useSharedValue(0);

  // Idle loops
  const badgeFloat = useSharedValue(0);
  const heartBeat = useSharedValue(1);
  const ctaGlow = useSharedValue(0);
  const sway1 = useSharedValue(0);
  const sway2 = useSharedValue(0);

  // Exit
  const screenExitX = useSharedValue(0);
  const screenExitOpacity = useSharedValue(1);

  useEffect(() => {
    cloudOpacity.value = withDelay(150, withTiming(0.9, { duration: 500 }));
    cloudDrift.value = withRepeat(withTiming(1, { duration: 9000, easing: Easing.inOut(Easing.sin) }), -1, true);

    heroReveal.value = withDelay(650, withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }));
    heroZoom.value = withDelay(
      1250,
      withRepeat(withTiming(1.05, { duration: 15000, easing: Easing.inOut(Easing.sin) }), -1, true),
    );

    headlineReveal.value = withDelay(950, withTiming(1, { duration: 500, easing: Easing.out(Easing.cubic) }));
    cardsReveal.value = withDelay(1220, withTiming(1, { duration: 460, easing: Easing.out(Easing.cubic) }));
    buttonReveal.value = withDelay(1480, withTiming(1, { duration: 400, easing: Easing.out(Easing.cubic) }));

    badgeFloat.value = withDelay(
      1750,
      withRepeat(withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }), -1, true),
    );

    heartBeat.value = withRepeat(
      withSequence(
        withTiming(1.1, { duration: 220, easing: Easing.out(Easing.cubic) }),
        withTiming(0.95, { duration: 180, easing: Easing.in(Easing.cubic) }),
        withTiming(1, { duration: 220, easing: Easing.out(Easing.cubic) }),
        withTiming(1, { duration: 2380 }),
      ),
      -1,
    );

    ctaGlow.value = withRepeat(withTiming(1, { duration: 2000, easing: Easing.inOut(Easing.sin) }), -1, true);

    sway1.value = withRepeat(withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }), -1, true);
    sway2.value = withRepeat(withTiming(1, { duration: 3400, easing: Easing.inOut(Easing.sin) }), -1, true);

    return () => {
      if (navTimeout.current) clearTimeout(navTimeout.current);
      if (exitTimeout.current) clearTimeout(exitTimeout.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGetStarted = () => {
    if (loading) return;
    setLoading(true);
    navTimeout.current = setTimeout(() => {
      screenExitX.value = withTiming(-width, { duration: EXIT_DURATION, easing: Easing.in(Easing.cubic) });
      screenExitOpacity.value = withTiming(0, { duration: EXIT_DURATION });
      exitTimeout.current = setTimeout(() => router.push('/onboarding'), EXIT_DURATION);
    }, GET_STARTED_LOADING_MS);
  };

  const rootExitStyle = useAnimatedStyle(() => ({
    opacity: screenExitOpacity.value,
    transform: [{ translateX: screenExitX.value }],
  }));

  const cloud1Style = useAnimatedStyle(() => ({
    opacity: cloudOpacity.value,
    transform: [{ translateX: cloudDrift.value * 14 }],
  }));
  const cloud2Style = useAnimatedStyle(() => ({
    opacity: cloudOpacity.value,
    transform: [{ translateX: -cloudDrift.value * 10 }],
  }));

  const heroStyle = useAnimatedStyle(() => ({
    opacity: heroReveal.value,
    transform: [
      { translateY: interpolate(heroReveal.value, [0, 1], [18, 0]) },
      { scale: heroZoom.value },
    ],
  }));

  const headlineStyle = useAnimatedStyle(() => ({
    opacity: headlineReveal.value,
    transform: [{ translateY: interpolate(headlineReveal.value, [0, 1], [22, 0]) }],
  }));

  const cardsStyle = useAnimatedStyle(() => ({
    opacity: cardsReveal.value,
    transform: [{ translateY: interpolate(cardsReveal.value, [0, 1], [16, 0]) }],
  }));

  const buttonStyle = useAnimatedStyle(() => ({
    opacity: buttonReveal.value,
    transform: [{ translateY: interpolate(buttonReveal.value, [0, 1], [14, 0]) }],
  }));

  const badgeStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(badgeFloat.value, [0, 1], [0, -3]) }],
  }));

  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartBeat.value }] }));

  const ctaGlowStyle = useAnimatedStyle(() => ({
    shadowOpacity: interpolate(ctaGlow.value, [0, 1], [0.28, 0.5]),
    shadowRadius: interpolate(ctaGlow.value, [0, 1], [14, 22]),
    transform: [{ scale: interpolate(ctaGlow.value, [0, 1], [1, 1.012]) }],
  }));

  const leaf1SwayStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(sway1.value, [0, 1], [-3, 3])}deg` }],
  }));
  const leaf2SwayStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(sway2.value, [0, 1], [3, -3])}deg` }],
  }));

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <Animated.View style={[{ flex: 1 }, rootExitStyle]}>
        <DotGrid style={styles.dotGridTopLeft} />
        <PalmFrond style={styles.palmTopLeft} rotate="-8deg" swayStyle={leaf1SwayStyle} />
        <PalmFrond style={styles.palmTopRight} rotate="8deg" mirror swayStyle={leaf2SwayStyle} />

        <View style={styles.topRightBlob} pointerEvents="none" />

        <Animated.View style={[styles.cloud, styles.cloud1]} pointerEvents="none">
          <Animated.View style={cloud1Style}>
            <CloudPuffs scale={0.85} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[styles.cloud, styles.cloud2]} pointerEvents="none">
          <Animated.View style={cloud2Style}>
            <CloudPuffs scale={0.6} />
          </Animated.View>
        </Animated.View>

        <BottomDecor width={width} />

        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
          <View style={styles.content}>
            <View style={styles.brandRow}>
              <View style={styles.sunGlowWrap} pointerEvents="none">
                <Svg width={220} height={220} viewBox="0 0 220 220">
                  <Defs>
                    <RadialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
                      <Stop offset="0%" stopColor={Brand.gold} stopOpacity={0.28} />
                      <Stop offset="100%" stopColor={Brand.gold} stopOpacity={0} />
                    </RadialGradient>
                  </Defs>
                  <Circle cx={110} cy={110} r={110} fill="url(#sunGlow)" />
                </Svg>
              </View>
              <OpeningFlight
                width={width - 48}
                logoSource={require('@/assets/images/brand/logo.png')}
                logoStyle={styles.logo}
              />
            </View>

            <View style={styles.heroBlock}>
              <Animated.View style={[styles.heroImageWrap, heroStyle]}>
                <Svg
                  width="100%"
                  height="100%"
                  viewBox={`0 0 ${HERO_VB_W} ${HERO_VB_H}`}
                  preserveAspectRatio="none">
                  <Defs>
                    <ClipPath id="heroClip">
                      <Path d={HERO_CLIP_D} />
                    </ClipPath>
                  </Defs>
                  <SvgImage
                    href={require('@/assets/images/brand/hero-beach.jpg')}
                    width={HERO_VB_W}
                    height={HERO_VB_H}
                    preserveAspectRatio="xMidYMid slice"
                    clipPath="url(#heroClip)"
                  />
                </Svg>
              </Animated.View>

              <Pressable style={styles.likeButton}>
                <Animated.View style={heartStyle}>
                  <Ionicons name="heart" size={17} color={Brand.white} />
                </Animated.View>
              </Pressable>

              <View style={styles.heroTextColumn}>
                <Animated.Text style={[styles.heading, headlineStyle]}>
                  Explore{'\n'}the World.{'\n'}
                  <Text style={styles.headingTeal}>Make Memories.</Text>
                </Animated.Text>
                <Svg width={52} height={12} viewBox="0 0 52 12" style={styles.headingSquiggle}>
                  <Path
                    d="M2,6 Q9,1 16,6 T30,6 T44,6"
                    stroke={Brand.teal}
                    strokeWidth={2.4}
                    fill="none"
                    strokeLinecap="round"
                  />
                </Svg>

                <Animated.View style={[styles.badge, badgeStyle, cardsStyle]}>
                  <View style={styles.avatarRow}>
                    {AVATAR_COLORS.map((color, i) => (
                      <View
                        key={color}
                        style={[
                          styles.avatar,
                          { backgroundColor: color, marginLeft: i === 0 ? 0 : -10 },
                        ]}>
                        <Ionicons name="person" size={14} color={Brand.white} />
                      </View>
                    ))}
                  </View>
                  <View>
                    <Text style={styles.badgeTitle}>10K+ Happy Travelers</Text>
                    <Text style={styles.badgeSubtitle}>Joining adventures every day.</Text>
                  </View>
                </Animated.View>
              </View>
            </View>

            <Animated.View style={[styles.subtextRow, cardsStyle]}>
              <View style={styles.compassCircle}>
                <Ionicons name="navigate-outline" size={14} color={Brand.teal2} />
              </View>
              <Text style={styles.subtext}>
                Curated tours, unforgettable experiences, and seamless travel – all in one place.
              </Text>
            </Animated.View>

            <Animated.View style={[styles.featureRow, cardsStyle]}>
              <Svg
                width="100%"
                height={48}
                viewBox="0 0 300 48"
                style={StyleSheet.absoluteFill}
                pointerEvents="none">
                <Path
                  d="M24,24 L276,24"
                  stroke={Brand.teal}
                  strokeWidth={1.5}
                  strokeDasharray="1,7"
                  strokeLinecap="round"
                />
                <Circle cx={100} cy={24} r={3} fill={Brand.teal} />
                <Circle cx={200} cy={24} r={3} fill={Brand.teal} />
              </Svg>
              {FEATURES.map((feature) => (
                <View key={feature.label} style={styles.featureItem}>
                  <View style={styles.featureIconCircle}>
                    <Ionicons name={feature.icon} size={20} color={Brand.navy} />
                  </View>
                  <Text style={styles.featureLabel}>{feature.label}</Text>
                </View>
              ))}
            </Animated.View>

            <Animated.View style={buttonStyle}>
              <Pressable
                disabled={loading}
                onPress={handleGetStarted}
                style={({ pressed }) => [pressed && !loading && styles.ctaButtonPressedWrap]}>
                <Animated.View style={[styles.ctaButton, ctaGlowStyle]}>
                  {loading ? (
                    <JourneyLoading label="Preparing your journey…" endIcon="pin" />
                  ) : (
                    <>
                      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
                        <Path
                          d="M-10,50 L60,-10"
                          stroke={Brand.white}
                          strokeWidth={1}
                          strokeDasharray="1,6"
                          opacity={0.3}
                        />
                      </Svg>
                      <Ionicons
                        name="airplane"
                        size={16}
                        color={Brand.white}
                        style={{ transform: [{ rotate: '-45deg' }] }}
                      />
                      <Text style={styles.ctaText}>Get Started</Text>
                      <Ionicons name="arrow-forward" size={18} color={Brand.white} />
                    </>
                  )}
                </Animated.View>
              </Pressable>
            </Animated.View>

            <Animated.View style={[styles.loginRow, buttonStyle]}>
              <Text style={styles.loginText}>Already have an account? </Text>
              <Pressable onPress={() => router.push('/login')}>
                <Text style={styles.loginLink}>Login</Text>
              </Pressable>
            </Animated.View>
          </View>
        </SafeAreaView>
      </Animated.View>
    </View>
  );
}

function DotGrid({ style }: { style?: object }) {
  return (
    <View style={[styles.dotGrid, style]} pointerEvents="none">
      {Array.from({ length: 9 }).map((_, i) => (
        <View key={i} style={styles.dotGridDot} />
      ))}
    </View>
  );
}

function PalmFrond({
  style,
  rotate = '0deg',
  mirror = false,
  leafColor = Brand.teal,
  veinColor = Brand.teal2,
  swayStyle,
}: {
  style?: object;
  rotate?: string;
  mirror?: boolean;
  leafColor?: string;
  veinColor?: string;
  swayStyle?: object;
}) {
  const count = 7;
  const leaflets = Array.from({ length: count }, (_, i) => -68 + (136 / (count - 1)) * i);
  return (
    <View
      style={[styles.palmWrap, style, { transform: [{ rotate }, { scaleX: mirror ? -1 : 1 }] }]}
      pointerEvents="none">
      <Animated.View style={swayStyle}>
        <Svg width={140} height={170} viewBox="0 0 140 170">
          <Path
            d="M70,170 Q65,120 70,58"
            stroke={veinColor}
            strokeWidth={2.5}
            fill="none"
            strokeLinecap="round"
          />
          {leaflets.map((angle, i) => {
            const t = 1 - Math.abs(angle) / 78;
            const length = 46 + t * 48;
            const w = 6 + t * 6;
            return (
              <Path
                key={i}
                d={`M0,0 Q${w},${-length * 0.5} 0,${-length} Q${-w},${-length * 0.5} 0,0 Z`}
                fill={leafColor}
                stroke={veinColor}
                strokeWidth={1.2}
                transform={`translate(70, 60) rotate(${angle})`}
              />
            );
          })}
          {leaflets.map((angle, i) => {
            const t = 1 - Math.abs(angle) / 78;
            const length = (46 + t * 48) * 0.88;
            return (
              <Path
                key={`vein-${i}`}
                d={`M0,0 L0,${-length}`}
                stroke={Brand.bg}
                strokeWidth={0.8}
                strokeOpacity={0.4}
                transform={`translate(70, 60) rotate(${angle})`}
              />
            );
          })}
        </Svg>
      </Animated.View>
    </View>
  );
}

function BottomDecor({ width }: { width: number }) {
  return (
    <View style={styles.bottomDecorWrap} pointerEvents="none">
      <AnimatedOceanWaves width={width} height={72} />

      <DotGrid style={styles.dotGridBottomLeft} />
      <View style={styles.pinWrap}>
        <Ionicons name="location" size={30} color={Brand.navy} />
        <Ionicons name="location" size={22} color={Brand.white} style={styles.pinInner} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.bg,
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    paddingTop: 6,
    paddingBottom: 58,
    gap: 10,
  },
  dotGrid: {
    position: 'absolute',
    width: 34,
    height: 34,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    zIndex: 1,
  },
  dotGridDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Brand.teal,
    opacity: 0.55,
  },
  dotGridTopLeft: {
    top: 2,
    left: 2,
  },
  dotGridBottomLeft: {
    position: 'absolute',
    bottom: 20,
    left: 20,
  },
  topRightBlob: {
    position: 'absolute',
    top: -40,
    right: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: 'rgba(46,196,182,0.16)',
    zIndex: 0,
  },
  cloud: {
    position: 'absolute',
    zIndex: 1,
  },
  cloud1: {
    top: 118,
    left: '8%',
  },
  cloud2: {
    top: 64,
    right: '10%',
  },
  palmWrap: {
    position: 'absolute',
    width: 140,
    height: 170,
    zIndex: 1,
  },
  palmTopLeft: {
    top: 30,
    left: 16,
  },
  palmTopRight: {
    top: 30,
    right: 16,
  },
  bottomDecorWrap: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 0,
  },
  pinWrap: {
    position: 'absolute',
    top: 18,
    left: '30%',
    width: 30,
    height: 30,
  },
  pinInner: {
    position: 'absolute',
    top: 4,
    left: 4,
  },
  brandRow: {
    alignItems: 'center',
    paddingTop: 12,
  },
  sunGlowWrap: {
    position: 'absolute',
    top: -30,
    alignSelf: 'center',
  },
  logo: {
    width: 150,
    height: 90,
  },
  heroBlock: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  heroImageWrap: {
    position: 'absolute',
    top: 0,
    right: -30,
    width: '64%',
    height: '100%',
    zIndex: 0,
    shadowColor: Brand.navy,
    shadowOpacity: 0.15,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  likeButton: {
    position: 'absolute',
    right: 10,
    bottom: 96,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Brand.coral,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    shadowColor: Brand.coral,
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  heroTextColumn: {
    zIndex: 1,
    paddingRight: 12,
  },
  heading: {
    fontFamily: BrandFonts.headingExtraBold,
    fontSize: 32,
    lineHeight: 38,
    color: Brand.navy,
    maxWidth: '62%',
  },
  headingTeal: {
    color: Brand.teal2,
  },
  headingSquiggle: {
    marginTop: 8,
  },
  badge: {
    marginTop: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Brand.white,
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 14,
    alignSelf: 'flex-start',
    maxWidth: '90%',
    shadowColor: Brand.navy,
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  avatarRow: {
    flexDirection: 'row',
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeTitle: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  badgeSubtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
  },
  subtextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  compassCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Brand.sand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtext: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 14.5,
    lineHeight: 22,
    color: Brand.muted,
  },
  featureRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    position: 'relative',
  },
  featureItem: {
    alignItems: 'center',
    width: '30%',
    gap: 8,
    zIndex: 1,
  },
  featureIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Brand.sand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11.5,
    lineHeight: 15,
    color: Brand.navy,
    textAlign: 'center',
  },
  ctaButtonPressedWrap: {
    opacity: 0.92,
  },
  ctaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Brand.coral,
    borderRadius: 999,
    paddingVertical: 16,
    marginTop: 4,
    overflow: 'hidden',
    shadowColor: Brand.coral,
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  ctaText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 16,
    color: Brand.white,
  },
  loginRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    paddingTop: 4,
  },
  loginText: {
    fontFamily: BrandFonts.body,
    fontSize: 13.5,
    color: Brand.muted,
  },
  loginLink: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13.5,
    color: Brand.teal2,
  },
});
