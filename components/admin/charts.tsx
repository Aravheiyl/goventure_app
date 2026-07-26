import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { Brand, BrandFonts, HEATMAP_RAMP } from '@/constants/brand';

const CHART_HEIGHT = 170;
const PADDING = { top: 10, bottom: 22, left: 4, right: 4 };

function scaleY(value: number, max: number, height: number) {
  const usable = height - PADDING.top - PADDING.bottom;
  return PADDING.top + usable - (value / max) * usable;
}

export function LineChart({
  width,
  labels,
  series,
}: {
  width: number;
  labels: string[];
  series: { data: number[]; color: string; dashed?: boolean }[];
}) {
  if (width <= 0) return <View style={{ height: CHART_HEIGHT }} />;
  const max = Math.max(1, ...series.flatMap((s) => s.data));
  const usableWidth = width - PADDING.left - PADDING.right;
  const stepX = usableWidth / (labels.length - 1);

  return (
    <View>
      <Svg width={width} height={CHART_HEIGHT}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = PADDING.top + (CHART_HEIGHT - PADDING.top - PADDING.bottom) * t;
          return (
            <Line
              key={t}
              x1={PADDING.left}
              x2={width - PADDING.right}
              y1={y}
              y2={y}
              stroke={Brand.border}
              strokeWidth={1}
            />
          );
        })}
        {series.map((s, si) => {
          const points = s.data.map((v, i) => [PADDING.left + i * stepX, scaleY(v, max, CHART_HEIGHT)]);
          const d = points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
          return (
            <Path
              key={si}
              d={d}
              stroke={s.color}
              strokeWidth={2.2}
              fill="none"
              strokeDasharray={s.dashed ? '6,4' : undefined}
            />
          );
        })}
        {series.map((s, si) =>
          s.data.map((v, i) => (
            <Circle
              key={`${si}-${i}`}
              cx={PADDING.left + i * stepX}
              cy={scaleY(v, max, CHART_HEIGHT)}
              r={3}
              fill={s.color}
            />
          )),
        )}
      </Svg>
      <View style={styles.xLabelsRow}>
        {labels.map((label) => (
          <Text key={label} style={styles.xLabel}>
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

export function BarChart({
  width,
  labels,
  values,
  color = Brand.teal,
}: {
  width: number;
  labels: string[];
  values: number[];
  color?: string;
}) {
  if (width <= 0) return <View style={{ height: CHART_HEIGHT }} />;
  const max = Math.max(1, ...values);
  const usableWidth = width - PADDING.left - PADDING.right;
  const slot = usableWidth / values.length;
  const barWidth = Math.min(34, slot * 0.55);

  return (
    <View>
      <Svg width={width} height={CHART_HEIGHT}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = PADDING.top + (CHART_HEIGHT - PADDING.top - PADDING.bottom) * t;
          return (
            <Line
              key={t}
              x1={PADDING.left}
              x2={width - PADDING.right}
              y1={y}
              y2={y}
              stroke={Brand.border}
              strokeWidth={1}
            />
          );
        })}
        {values.map((v, i) => {
          const barHeight = (CHART_HEIGHT - PADDING.top - PADDING.bottom) * (v / max);
          const x = PADDING.left + i * slot + (slot - barWidth) / 2;
          const y = CHART_HEIGHT - PADDING.bottom - barHeight;
          return <Rect key={i} x={x} y={y} width={barWidth} height={barHeight} rx={5} fill={color} />;
        })}
      </Svg>
      <View style={styles.xLabelsRow}>
        {labels.map((label) => (
          <Text key={label} style={styles.xLabelSmall} numberOfLines={1}>
            {label}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** Ring donut chart (Revenue Breakdown / Booking Status) — a 2px surface gap separates adjacent slices. */
export function DonutChart({
  size = 130,
  thickness = 18,
  slices,
  centerValue,
  centerLabel,
}: {
  size?: number;
  thickness?: number;
  slices: { value: number; color: string }[];
  centerValue: string;
  centerLabel: string;
}) {
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const radius = (size - thickness) / 2;
  const circumference = 2 * Math.PI * radius;
  const GAP = 2;
  let cumulative = 0;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
          {total <= 0 ? (
            <Circle cx={size / 2} cy={size / 2} r={radius} stroke={Brand.border} strokeWidth={thickness} fill="none" />
          ) : (
            slices
              .filter((s) => s.value > 0)
              .map((s, i) => {
                const length = (s.value / total) * circumference;
                const segment = Math.max(0, length - GAP);
                const dashOffset = -cumulative;
                cumulative += length;
                return (
                  <Circle
                    key={i}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={s.color}
                    strokeWidth={thickness}
                    strokeDasharray={`${segment} ${circumference - segment}`}
                    strokeDashoffset={dashOffset}
                    fill="none"
                  />
                );
              })
          )}
        </G>
      </Svg>
      <View style={styles.donutCenter} pointerEvents="none">
        <Text style={styles.donutCenterValue} numberOfLines={1}>
          {centerValue}
        </Text>
        <Text style={styles.donutCenterLabel}>{centerLabel}</Text>
      </View>
    </View>
  );
}

/** Day-of-week × 2-hour-block heatmap, sequential single-hue ramp (light → dark = low → high). */
export function Heatmap({
  dayLabels,
  matrix,
  max,
  colors = HEATMAP_RAMP,
}: {
  dayLabels: string[];
  matrix: number[][];
  max: number;
  colors?: string[];
}) {
  const heatMax = Math.max(1, max);
  return (
    <View style={styles.heatGrid}>
      {dayLabels.map((label, di) => (
        <View key={label} style={styles.heatRow}>
          <Text style={styles.heatDayLabel}>{label}</Text>
          <View style={styles.heatCells}>
            {(matrix[di] ?? []).map((count, hi) => {
              const level = count === 0 ? 0 : Math.min(4, 1 + Math.floor((count / heatMax) * 3));
              return <View key={hi} style={[styles.heatCell, { backgroundColor: colors[level] }]} />;
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  xLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingHorizontal: 2,
  },
  xLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
  },
  xLabelSmall: {
    fontFamily: BrandFonts.body,
    fontSize: 8.5,
    color: Brand.muted,
    flex: 1,
    textAlign: 'center',
  },
  donutCenter: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  donutCenterValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 15.5,
    color: Brand.navy,
  },
  donutCenterLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    marginTop: 2,
  },
  heatGrid: {
    flexDirection: 'column',
    gap: 5,
  },
  heatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  heatDayLabel: {
    width: 28,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  heatCells: {
    flexDirection: 'row',
    gap: 2,
    flex: 1,
  },
  heatCell: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 14,
    borderRadius: 3,
    minWidth: 0,
  },
});
