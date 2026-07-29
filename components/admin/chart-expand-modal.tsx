import { Ionicons } from '@expo/vector-icons';
import { ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { Brand, BrandFonts } from '@/constants/brand';

/** Full-screen "expand" view for any dashboard chart panel — renders the same chart larger, matching the website's expandChart() behavior. */
export function ChartExpandModal({
  visible,
  onClose,
  title,
  subtitle,
  renderChart,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  renderChart: (width: number) => ReactNode;
}) {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const chartWidth = Math.max(260, Math.min(winWidth - 64, 640));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.card, { maxHeight: winHeight - 100 }]} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.title}>{title}</Text>
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={2}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <Ionicons name="close" size={18} color={Brand.muted} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body}>{renderChart(chartWidth)}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 680,
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 10,
    gap: 10,
  },
  title: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
  },
  subtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    marginTop: 2,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e0e6ec',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingVertical: 8,
    alignItems: 'center',
  },
});
