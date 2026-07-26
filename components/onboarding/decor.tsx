import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Brand } from '@/constants/brand';

export function buildWavePoints(
  width: number,
  h: number,
  baseYFrac: number,
  amp: number,
  waves: number,
  phase: number,
  steps = 56,
): [number, number][] {
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (width / steps) * i;
    const y = h * baseYFrac - amp * Math.sin((2 * Math.PI * waves * x) / width + phase);
    points.push([x, y]);
  }
  return points;
}

export function pointsToPath(points: [number, number][]) {
  return points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

/** Flowing ocean-tide wave band, anchored to the bottom of its container. */
export function WaveDivider({
  width,
  height = 90,
  style,
}: {
  width: number;
  height?: number;
  style?: object;
}) {
  const h = height;
  const layer1 = buildWavePoints(width, h, 0.48, 9, 3.4, 0);
  const layer2 = buildWavePoints(width, h, 0.66, 8, 3.4, 0.9);
  const layer3 = buildWavePoints(width, h, 0.84, 7, 3.4, 1.8);

  return (
    <View style={[styles.waveWrap, style]} pointerEvents="none">
      <Svg width={width} height={h} viewBox={`0 0 ${width} ${h}`}>
        <Path d={`${pointsToPath(layer1)} L${width},${h} L0,${h} Z`} fill="rgba(46,196,182,0.16)" />
        <Path d={`${pointsToPath(layer2)} L${width},${h} L0,${h} Z`} fill="rgba(46,196,182,0.5)" />
        <Path d={`${pointsToPath(layer3)} L${width},${h} L0,${h} Z`} fill={Brand.teal} />
        <Path d={pointsToPath(layer3)} stroke={Brand.teal2} strokeWidth={2} fill="none" opacity={0.9} />
      </Svg>
    </View>
  );
}

/** Tropical palm-leaf cluster for corner decoration. Position via the `style` prop. */
export function CornerLeaf({
  style,
  rotate = '0deg',
  mirror = false,
  size = 120,
  opacity = 0.4,
}: {
  style?: object;
  rotate?: string;
  mirror?: boolean;
  size?: number;
  opacity?: number;
}) {
  const count = 6;
  const leaflets = Array.from({ length: count }, (_, i) => -62 + (124 / (count - 1)) * i);
  return (
    <View
      style={[
        styles.leafWrap,
        { width: size, height: size * 1.2, opacity },
        style,
        { transform: [{ rotate }, { scaleX: mirror ? -1 : 1 }] },
      ]}
      pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 120 144">
        <Path
          d="M60,144 Q56,102 60,50"
          stroke={Brand.teal2}
          strokeWidth={2.2}
          fill="none"
          strokeLinecap="round"
        />
        {leaflets.map((angle, i) => {
          const t = 1 - Math.abs(angle) / 68;
          const length = 38 + t * 40;
          const w = 5 + t * 5;
          return (
            <Path
              key={i}
              d={`M0,0 Q${w},${-length * 0.5} 0,${-length} Q${-w},${-length * 0.5} 0,0 Z`}
              fill={Brand.teal}
              stroke={Brand.teal2}
              strokeWidth={1}
              transform={`translate(60, 52) rotate(${angle})`}
            />
          );
        })}
      </Svg>
    </View>
  );
}

/** Thin dashed flight-route line with a plane at one end and a small pin along the path. */
export function FlightRoute({
  style,
  width = 190,
  height = 100,
  color = Brand.navy,
}: {
  style?: object;
  width?: number;
  height?: number;
  color?: string;
}) {
  return (
    <View style={[{ width, height }, style]} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`}>
        <Path
          d={`M6,${height - 8} Q${width * 0.5},${-6} ${width - 16},20`}
          stroke={color}
          strokeWidth={1.4}
          strokeDasharray="1,7"
          fill="none"
          strokeLinecap="round"
          opacity={0.5}
        />
      </Svg>
      <Ionicons
        name="airplane"
        size={15}
        color={Brand.coral}
        style={[styles.routePlane, { right: 2 }]}
      />
      <Ionicons
        name="location"
        size={13}
        color={Brand.navy}
        style={[styles.routePin, { left: width * 0.3, top: height * 0.46 }]}
      />
    </View>
  );
}

/** Soft three-puff cloud shape. Wrap in an Animated.View to drift it. */
export function CloudPuffs({ scale = 1, style }: { scale?: number; style?: object }) {
  const s = scale;
  return (
    <View style={[{ width: 70 * s, height: 40 * s }, style]} pointerEvents="none">
      <View
        style={[
          styles.cloudPuff,
          { width: 34 * s, height: 34 * s, borderRadius: 17 * s, left: 0, top: 8 * s },
        ]}
      />
      <View
        style={[
          styles.cloudPuff,
          { width: 44 * s, height: 44 * s, borderRadius: 22 * s, left: 16 * s, top: -2 * s },
        ]}
      />
      <View
        style={[
          styles.cloudPuff,
          { width: 30 * s, height: 30 * s, borderRadius: 15 * s, left: 42 * s, top: 10 * s },
        ]}
      />
    </View>
  );
}

/**
 * Self-contained three-layer ocean wave band, each layer swaying at its own
 * speed for a parallax "living water" feel. No props needed beyond sizing.
 */
export function AnimatedOceanWaves({
  width,
  height = 72,
  style,
}: {
  width: number;
  height?: number;
  style?: object;
}) {
  const waveA = useSharedValue(0);
  const waveB = useSharedValue(0);
  const waveC = useSharedValue(0);

  useEffect(() => {
    waveA.value = withRepeat(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }), -1, true);
    waveB.value = withRepeat(withTiming(1, { duration: 5400, easing: Easing.inOut(Easing.sin) }), -1, true);
    waveC.value = withRepeat(withTiming(1, { duration: 6600, easing: Easing.inOut(Easing.sin) }), -1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const w = width + 40;
  const layer1 = buildWavePoints(w, height, 0.56, 8, 4, 0);
  const layer2 = buildWavePoints(w, height, 0.7, 7, 4, 0.9);
  const layer3 = buildWavePoints(w, height, 0.85, 6, 4, 1.8);

  const layerStyle1 = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(waveA.value, [0, 1], [-14, 14]) }],
  }));
  const layerStyle2 = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(waveB.value, [0, 1], [10, -10]) }],
  }));
  const layerStyle3 = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(waveC.value, [0, 1], [-6, 6]) }],
  }));

  return (
    <View style={[styles.oceanWavesWrap, { height }, style]} pointerEvents="none">
      <Animated.View style={[styles.waveLayer, layerStyle1]}>
        <Svg width={w} height={height} viewBox={`0 0 ${w} ${height}`}>
          <Path d={`${pointsToPath(layer1)} L${w},${height} L0,${height} Z`} fill="rgba(46,196,182,0.22)" />
          <Path d={pointsToPath(layer1)} stroke={Brand.navy} strokeWidth={2} fill="none" opacity={0.8} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.waveLayer, layerStyle2]}>
        <Svg width={w} height={height} viewBox={`0 0 ${w} ${height}`}>
          <Path d={`${pointsToPath(layer2)} L${w},${height} L0,${height} Z`} fill={Brand.teal} />
          <Path d={pointsToPath(layer2)} stroke={Brand.coral} strokeWidth={2} fill="none" opacity={0.85} />
        </Svg>
      </Animated.View>
      <Animated.View style={[styles.waveLayer, layerStyle3]}>
        <Svg width={w} height={height} viewBox={`0 0 ${w} ${height}`}>
          <Path d={`${pointsToPath(layer3)} L${w},${height} L0,${height} Z`} fill={Brand.teal2} />
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  oceanWavesWrap: {
    position: 'absolute',
    left: -20,
    right: -20,
    bottom: 0,
  },
  waveLayer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
  },
  waveWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  leafWrap: {
    position: 'absolute',
  },
  routePlane: {
    position: 'absolute',
    top: 4,
    transform: [{ rotate: '58deg' }],
  },
  routePin: {
    position: 'absolute',
  },
  cloudPuff: {
    position: 'absolute',
    backgroundColor: 'rgba(255,255,255,0.6)',
  },
});
