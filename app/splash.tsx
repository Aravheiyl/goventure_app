import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Stop } from 'react-native-svg';

import { CloudPuffs, CornerLeaf, WaveDivider } from '@/components/onboarding/decor';
import { Brand, BrandFonts } from '@/constants/brand';
import { useAuth } from '@/contexts/auth-context';

const TOTAL_DURATION = 3000;
const FLIGHT_DELAY = 150;
const FLIGHT_DURATION = 1250;
const LOGO_DELAY = FLIGHT_DELAY + FLIGHT_DURATION - 80;

// A single cubic-bezier "flight path" that echoes the plane-over-G sweep in
// the real logo mark: start bottom-left, arc up and over the top, exit top-right.
const PATH_BOX = 210;
const P0 = { x: 22, y: 150 };
const C1 = { x: 4, y: 38 };
const C2 = { x: 90, y: -8 };
const P1 = { x: 186, y: 40 };
const PATH_D = `M${P0.x},${P0.y} C${C1.x},${C1.y} ${C2.x},${C2.y} ${P1.x},${P1.y}`;

function bezierAt(t: number) {
  'worklet';
  const mt = 1 - t;
  const x = mt * mt * mt * P0.x + 3 * mt * mt * t * C1.x + 3 * mt * t * t * C2.x + t * t * t * P1.x;
  const y = mt * mt * mt * P0.y + 3 * mt * mt * t * C1.y + 3 * mt * t * t * C2.y + t * t * t * P1.y;
  const dx = 3 * mt * mt * (C1.x - P0.x) + 6 * mt * t * (C2.x - C1.x) + 3 * t * t * (P1.x - C2.x);
  const dy = 3 * mt * mt * (C1.y - P0.y) + 6 * mt * t * (C2.y - C1.y) + 3 * t * t * (P1.y - C2.y);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angle };
}

const TRAIL_LENGTH = (() => {
  let len = 0;
  let prev = bezierAt(0);
  for (let i = 1; i <= 60; i++) {
    const cur = bezierAt(i / 60);
    len += Math.hypot(cur.x - prev.x, cur.y - prev.y);
    prev = cur;
  }
  return len;
})();

const AnimatedPath = Animated.createAnimatedComponent(Path);

export default function SplashScreen() {
  const { width } = useWindowDimensions();
  const { user, loading } = useAuth();
  const [minTimeElapsed, setMinTimeElapsed] = useState(false);

  const flightProgress = useSharedValue(0);
  const trailOpacity = useSharedValue(1);
  const planeOpacity = useSharedValue(1);
  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.72);
  const glowOpacity = useSharedValue(0);
  const taglineOpacity = useSharedValue(0);
  const taglineTranslateY = useSharedValue(10);
  const sparkleOpacity = useSharedValue(0);
  const cloudDrift = useSharedValue(0);
  const waveBob = useSharedValue(0);

  useEffect(() => {
    cloudDrift.value = withRepeat(
      withTiming(1, { duration: 6000, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    waveBob.value = withRepeat(
      withTiming(1, { duration: 2600, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );

    flightProgress.value = withDelay(
      FLIGHT_DELAY,
      withTiming(1, { duration: FLIGHT_DURATION, easing: Easing.out(Easing.cubic) }),
    );
    planeOpacity.value = withDelay(FLIGHT_DELAY + FLIGHT_DURATION - 60, withTiming(0, { duration: 260 }));
    trailOpacity.value = withDelay(FLIGHT_DELAY + FLIGHT_DURATION + 120, withTiming(0, { duration: 420 }));

    logoOpacity.value = withDelay(LOGO_DELAY, withTiming(1, { duration: 520 }));
    logoScale.value = withDelay(
      LOGO_DELAY,
      withTiming(1, { duration: 620, easing: Easing.out(Easing.back(1.15)) }),
    );
    glowOpacity.value = withDelay(
      LOGO_DELAY,
      withSequence(
        withTiming(0.85, { duration: 500 }),
        withRepeat(withTiming(0.55, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true),
      ),
    );

    taglineOpacity.value = withDelay(LOGO_DELAY + 420, withTiming(1, { duration: 420 }));
    taglineTranslateY.value = withDelay(
      LOGO_DELAY + 420,
      withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }),
    );

    sparkleOpacity.value = withDelay(
      LOGO_DELAY + 500,
      withRepeat(withSequence(withTiming(1, { duration: 500 }), withTiming(0.2, { duration: 500 })), -1, true),
    );

    const timer = setTimeout(() => setMinTimeElapsed(true), TOTAL_DURATION);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wait for both the splash animation and the session-restore check before
  // deciding where to go, so a signed-in user skips straight past Welcome/Login.
  useEffect(() => {
    if (!minTimeElapsed || loading) return;
    if (user) {
      router.replace(user.role === 'admin' ? ('/admin/dashboard' as never) : ('/(tabs)/home' as never));
    } else {
      router.replace('/welcome');
    }
  }, [minTimeElapsed, loading, user]);

  const planeStyle = useAnimatedStyle(() => {
    const { x, y, angle } = bezierAt(flightProgress.value);
    return {
      opacity: planeOpacity.value,
      transform: [{ translateX: x - 11 }, { translateY: y - 11 }, { rotate: `${angle + 45}deg` }],
    };
  });

  const trailProps = useAnimatedProps(() => ({
    strokeDashoffset: TRAIL_LENGTH * (1 - flightProgress.value),
  }));

  const trailStyle = useAnimatedStyle(() => ({ opacity: trailOpacity.value }));

  const logoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const glowStyle = useAnimatedStyle(() => ({ opacity: glowOpacity.value }));

  const taglineStyle = useAnimatedStyle(() => ({
    opacity: taglineOpacity.value,
    transform: [{ translateY: taglineTranslateY.value }],
  }));

  const sparkleStyle = useAnimatedStyle(() => ({ opacity: sparkleOpacity.value }));

  const cloud1Style = useAnimatedStyle(() => ({ transform: [{ translateX: cloudDrift.value * 18 }] }));
  const cloud2Style = useAnimatedStyle(() => ({ transform: [{ translateX: -cloudDrift.value * 14 }] }));
  const waveStyle = useAnimatedStyle(() => ({ transform: [{ translateY: waveBob.value * -3 }] }));

  return (
    <View style={styles.root}>
      <StatusBar style="dark" />

      <CornerLeaf style={styles.leafTopLeft} rotate="-12deg" size={140} opacity={0.28} />
      <CornerLeaf style={styles.leafBottomRight} rotate="164deg" mirror size={150} opacity={0.24} />

      <Animated.View style={[styles.cloud, styles.cloud1, cloud1Style]} pointerEvents="none">
        <CloudPuffs />
      </Animated.View>
      <Animated.View style={[styles.cloud, styles.cloud2, cloud2Style]} pointerEvents="none">
        <CloudPuffs scale={0.72} />
      </Animated.View>

      <Animated.View style={waveStyle}>
        <WaveDivider width={width} height={80} style={{ opacity: 0.5 }} />
      </Animated.View>
      <WaveDivider width={width} height={130} />

      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.content}>
          <View style={styles.stage}>
            <Animated.View style={[styles.glowWrap, glowStyle]} pointerEvents="none">
              <Svg width={260} height={260} viewBox="0 0 260 260">
                <Defs>
                  <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor={Brand.teal} stopOpacity={0.35} />
                    <Stop offset="100%" stopColor={Brand.teal} stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={130} cy={130} r={130} fill="url(#glow)" />
              </Svg>
            </Animated.View>

            <Animated.View style={[styles.trailWrap, trailStyle]} pointerEvents="none">
              <Svg width={PATH_BOX} height={PATH_BOX} viewBox={`0 0 ${PATH_BOX} ${PATH_BOX}`}>
                <AnimatedPath
                  d={PATH_D}
                  stroke={Brand.white}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={TRAIL_LENGTH}
                  animatedProps={trailProps}
                />
                <AnimatedPath
                  d={PATH_D}
                  stroke={Brand.coral}
                  strokeWidth={1}
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={TRAIL_LENGTH}
                  animatedProps={trailProps}
                  opacity={0.5}
                />
              </Svg>

              <Animated.View style={[styles.sparkle, { top: 20, left: 96 }, sparkleStyle]}>
                <Ionicons name="sparkles" size={14} color={Brand.gold} />
              </Animated.View>
              <Animated.View style={[styles.sparkle, { top: 96, left: 4 }, sparkleStyle]}>
                <Ionicons name="sparkles" size={11} color={Brand.teal} />
              </Animated.View>
            </Animated.View>

            <Animated.View style={[styles.plane, planeStyle]} pointerEvents="none">
              <Ionicons name="airplane" size={22} color={Brand.coral} />
            </Animated.View>

            <View style={[styles.pin, { left: 2, top: 146 }]} pointerEvents="none">
              <Ionicons name="location" size={13} color={Brand.navy} style={{ opacity: 0.5 }} />
            </View>
            <View style={[styles.pin, { right: 8, top: 28 }]} pointerEvents="none">
              <Ionicons name="location" size={12} color={Brand.teal2} style={{ opacity: 0.45 }} />
            </View>

            <Animated.View style={logoStyle}>
              <Image
                source={require('@/assets/images/brand/logo.png')}
                style={styles.logo}
                contentFit="contain"
              />
            </Animated.View>
          </View>

          <Animated.Text style={[styles.tagline, taglineStyle]}>Your Journey Starts Here</Animated.Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.bg,
  },
  leafTopLeft: {
    top: -20,
    left: -24,
  },
  leafBottomRight: {
    bottom: -20,
    right: -24,
  },
  cloud: {
    position: 'absolute',
  },
  cloud1: {
    top: 74,
    left: '14%',
  },
  cloud2: {
    top: 118,
    right: '10%',
  },
  safeArea: {
    flex: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 56,
    gap: 22,
  },
  stage: {
    width: PATH_BOX,
    height: PATH_BOX,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glowWrap: {
    position: 'absolute',
    top: -25,
    left: -25,
  },
  trailWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  plane: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pin: {
    position: 'absolute',
  },
  sparkle: {
    position: 'absolute',
  },
  logo: {
    width: 176,
    height: 106,
  },
  tagline: {
    fontFamily: BrandFonts.headingItalic,
    fontSize: 16,
    color: Brand.navy,
    letterSpacing: 0.2,
  },
});
