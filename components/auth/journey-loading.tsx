import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Brand, BrandFonts } from '@/constants/brand';

const ROUTE_WIDTH_INNER = 118;

/**
 * "Preparing your journey…" style loading state: a caption above a dotted
 * route with a plane animating from end to end once, for the ~1s the caller
 * simulates work before navigating away.
 */
export function JourneyLoading({
  label,
  endIcon = 'dot',
}: {
  label: string;
  endIcon?: 'dot' | 'pin';
}) {
  const planeX = useSharedValue(0);

  useEffect(() => {
    planeX.value = withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.ease) });
  }, [planeX]);

  const planeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(planeX.value, [0, 1], [0, ROUTE_WIDTH_INNER]) }],
  }));

  return (
    <View style={styles.loadingBlock}>
      <Text style={styles.loadingText}>{label}</Text>
      <View style={styles.routeRow}>
        {endIcon === 'pin' ? (
          <Ionicons name="location" size={13} color={Brand.white} />
        ) : (
          <View style={styles.routeDot} />
        )}
        <View style={styles.routeDashLine} />
        {endIcon === 'pin' ? (
          <Ionicons name="location" size={13} color={Brand.white} />
        ) : (
          <View style={styles.routeDot} />
        )}
        <Animated.View style={[styles.routePlaneWrap, planeStyle]}>
          <Ionicons
            name="airplane"
            size={13}
            color={Brand.white}
            style={{ transform: [{ rotate: '90deg' }] }}
          />
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  loadingBlock: {
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13.5,
    color: Brand.white,
  },
  routeRow: {
    width: 134,
    height: 16,
    flexDirection: 'row',
    alignItems: 'center',
  },
  routeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.9)',
  },
  routeDashLine: {
    flex: 1,
    height: 0,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255,255,255,0.6)',
    marginHorizontal: 4,
  },
  routePlaneWrap: {
    position: 'absolute',
    left: 0,
    top: -3,
  },
});
