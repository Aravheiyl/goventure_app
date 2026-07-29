import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ReorderablePanelList } from '@/components/admin/reorderable-panel-list';
import { Brand, BrandFonts } from '@/constants/brand';
import { DASHBOARD_PANEL_LABELS, DashboardPanelKey, DashboardPanelPrefs, DEFAULT_PANEL_ORDER } from '@/utils/dashboard-panel-prefs';

export function CustomizeDashboardModal({
  visible,
  onClose,
  prefs,
  onApply,
}: {
  visible: boolean;
  onClose: () => void;
  prefs: DashboardPanelPrefs;
  onApply: (next: DashboardPanelPrefs) => void;
}) {
  const [order, setOrder] = useState<DashboardPanelKey[]>(prefs.order);
  const [hidden, setHidden] = useState<Set<DashboardPanelKey>>(new Set(prefs.hidden));

  useEffect(() => {
    if (visible) {
      setOrder(prefs.order);
      setHidden(new Set(prefs.hidden));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const toggle = (key: DashboardPanelKey) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const rows = order.map((key) => ({ key, label: DASHBOARD_PANEL_LABELS[key], hidden: hidden.has(key) }));

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      {/* gesture-handler needs its own root inside RN's Modal (a separate native window on iOS) for the drag-to-reorder rows to register reliably. */}
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Pressable style={styles.backdrop} onPress={onClose}>
          <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.title}>Customize Dashboard</Text>
            <Text style={styles.subtitle}>Choose which charts to display. Long-press and drag ☰ to reorder.</Text>

            <ReorderablePanelList
              rows={rows}
              onToggle={(key) => toggle(key as DashboardPanelKey)}
              onReorder={(nextOrder) => setOrder(nextOrder as DashboardPanelKey[])}
            />

            <View style={styles.footer}>
              <Pressable
                style={styles.linkBtn}
                onPress={() => {
                  setOrder(DEFAULT_PANEL_ORDER);
                  setHidden(new Set());
                }}>
                <Text style={styles.linkBtnText}>Reset to Default</Text>
              </Pressable>
              <Pressable style={styles.linkBtn} onPress={() => setHidden(new Set(order))}>
                <Text style={styles.linkBtnText}>Unselect All</Text>
              </Pressable>
            </View>

            <View style={styles.actionRow}>
              <Pressable style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </Pressable>
              <Pressable
                style={styles.applyBtn}
                onPress={() => {
                  onApply({ order, hidden: Array.from(hidden) });
                  onClose();
                }}>
                <Text style={styles.applyBtnText}>Apply Changes</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 18,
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
    marginTop: 3,
    marginBottom: 14,
  },
  footer: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 14,
  },
  linkBtn: {
    paddingVertical: 4,
  },
  linkBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.teal2,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: '#f4f6f8',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.muted,
  },
  applyBtn: {
    flex: 2,
    backgroundColor: Brand.navy,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  applyBtnText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
});
