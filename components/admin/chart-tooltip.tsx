import { StyleSheet, Text, View } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';

const BUBBLE_WIDTH = 156;

/** Absolutely-positioned callout bubble shown near a tapped chart point/bar/slice — the touch equivalent of a Power-BI-style hover tooltip. Purely presentational; the owning chart decides when to show/hide it and what lines to pass. */
export function ChartTooltip({ x, y, width, lines }: { x: number; y: number; width: number; lines: string[] }) {
  const left = Math.min(Math.max(x - BUBBLE_WIDTH / 2, 4), Math.max(4, width - BUBBLE_WIDTH - 4));
  const top = Math.max(0, y - 14 - lines.length * 15 - 10);

  return (
    <View pointerEvents="none" style={[styles.bubble, { left, top, width: BUBBLE_WIDTH }]}>
      {lines.map((line, i) => (
        <Text key={i} style={i === 0 ? styles.titleLine : styles.line} numberOfLines={1}>
          {line}
        </Text>
      ))}
      <View style={[styles.arrow, { left: Math.max(8, Math.min(x - left - 5, BUBBLE_WIDTH - 18)) }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: {
    position: 'absolute',
    backgroundColor: Brand.navy,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 2,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
    zIndex: 30,
  },
  titleLine: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11,
    color: Brand.white,
  },
  line: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: 'rgba(255,255,255,0.85)',
  },
  arrow: {
    position: 'absolute',
    bottom: -5,
    width: 0,
    height: 0,
    borderLeftWidth: 5,
    borderRightWidth: 5,
    borderTopWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: Brand.navy,
  },
});
