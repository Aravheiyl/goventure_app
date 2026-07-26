import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect } from 'react';
import { ImageStyle, StyleProp, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Brand } from '@/constants/brand';

const PLANE_DURATION = 850;
const PATH_HEIGHT = 60;

/** Point + heading along the intro flight's quadratic curve, computed on the UI thread. */
function quadAt(t: number, width: number) {
  'worklet';
  const p0x = 16;
  const p0y = 24;
  const c1x = width / 2;
  const c1y = 54;
  const p1x = width - 16;
  const p1y = 20;
  const mt = 1 - t;
  const x = mt * mt * p0x + 2 * mt * t * c1x + t * t * p1x;
  const y = mt * mt * p0y + 2 * mt * t * c1y + t * t * p1y;
  const dx = 2 * mt * (c1x - p0x) + 2 * t * (p1x - c1x);
  const dy = 2 * mt * (c1y - p0y) + 2 * t * (p1y - c1y);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return { x, y, angle };
}

/**
 * Plays once on mount: a coral plane flies left-to-right along a shallow dotted
 * curve, then the given logo fades and scales in beneath the trail.
 */
export function OpeningFlight({
  width,
  logoSource,
  logoStyle,
}: {
  width: number;
  logoSource: number;
  logoStyle: StyleProp<ImageStyle>;
}) {
  const progress = useSharedValue(0);
  const planeOpacity = useSharedValue(1);
  const trailOpacity = useSharedValue(0);
  const logoOpacity = useSharedValue(0);
  const logoScale = useSharedValue(0.85);
  const logoFloat = useSharedValue(0);

  useEffect(() => {
    trailOpacity.value = withDelay(60, withTiming(0.4, { duration: 220 }));
    progress.value = withTiming(1, { duration: PLANE_DURATION, easing: Easing.out(Easing.cubic) });
    planeOpacity.value = withDelay(PLANE_DURATION - 60, withTiming(0, { duration: 220 }));
    logoOpacity.value = withDelay(PLANE_DURATION - 40, withTiming(1, { duration: 420 }));
    logoScale.value = withDelay(
      PLANE_DURATION - 40,
      withTiming(1, { duration: 460, easing: Easing.out(Easing.back(1.1)) }),
    );
    // Once the reveal settles, keep the logo gently alive with a slow float loop
    // rather than leaving it fully static.
    logoFloat.value = withDelay(
      PLANE_DURATION + 500,
      withRepeat(withTiming(-4, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  const planeStyle = useAnimatedStyle(() => {
    const { x, y, angle } = quadAt(progress.value, width);
    return {
      opacity: planeOpacity.value,
      transform: [{ translateX: x - 9 }, { translateY: y - 9 }, { rotate: `${angle}deg` }],
    };
  });

  const trailStyle = useAnimatedStyle(() => ({ opacity: trailOpacity.value }));

  const logoAnimStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }, { translateY: logoFloat.value }],
  }));

  const pathD = `M16,24 Q${width / 2},54 ${width - 16},20`;

  return (
    <View style={styles.wrap}>
      <Animated.View style={[styles.trailWrap, trailStyle]} pointerEvents="none">
        <Svg width={width} height={PATH_HEIGHT} viewBox={`0 0 ${width} ${PATH_HEIGHT}`}>
          <Path
            d={pathD}
            stroke={Brand.navy}
            strokeWidth={1.4}
            strokeLinecap="round"
            fill="none"
            strokeDasharray="0.1,9"
          />
        </Svg>
      </Animated.View>

      <Animated.View style={[styles.plane, planeStyle]} pointerEvents="none">
        <Ionicons name="airplane" size={18} color={Brand.coral} />
      </Animated.View>

      <Animated.View style={[styles.logoWrap, logoAnimStyle]}>
        <Image source={logoSource} style={logoStyle} contentFit="contain" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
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
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  logoWrap: {
    marginTop: PATH_HEIGHT - 10,
  },
});
