import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Brand, BrandFonts } from '@/constants/brand';

const ROW_HEIGHT = 52;
const ROW_GAP = 8;
const SLOT_HEIGHT = ROW_HEIGHT + ROW_GAP;

export type ReorderableRow = { key: string; label: string; hidden: boolean };

/** Long-press-and-drag reorderable list with on/off switches — used by the Customize Dashboard modal. Built on gesture-handler + reanimated (both already installed) rather than a third-party sortable-list package. */
export function ReorderablePanelList({
  rows,
  onToggle,
  onReorder,
}: {
  rows: ReorderableRow[];
  onToggle: (key: string) => void;
  onReorder: (orderedKeys: string[]) => void;
}) {
  const keys = rows.map((r) => r.key);
  return (
    <View style={{ height: rows.length * SLOT_HEIGHT - ROW_GAP }}>
      {rows.map((row, index) => (
        <DraggableRow
          key={row.key}
          row={row}
          index={index}
          count={rows.length}
          allKeys={keys}
          onToggle={onToggle}
          onReorder={onReorder}
        />
      ))}
    </View>
  );
}

function DraggableRow({
  row,
  index,
  count,
  allKeys,
  onToggle,
  onReorder,
}: {
  row: ReorderableRow;
  index: number;
  count: number;
  allKeys: string[];
  onToggle: (key: string) => void;
  onReorder: (orderedKeys: string[]) => void;
}) {
  const posY = useSharedValue(index * SLOT_HEIGHT);
  const dragStartY = useSharedValue(0);
  const dragging = useSharedValue(false);

  useEffect(() => {
    if (!dragging.value) {
      posY.value = withTiming(index * SLOT_HEIGHT, { duration: 200 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const commitReorder = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    const next = [...allKeys];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onReorder(next);
  };

  const pan = Gesture.Pan()
    .activateAfterLongPress(150)
    .onStart(() => {
      dragging.value = true;
      dragStartY.value = posY.value;
    })
    .onUpdate((e) => {
      posY.value = dragStartY.value + e.translationY;
    })
    .onEnd((e) => {
      const rawTarget = Math.round((dragStartY.value + e.translationY) / SLOT_HEIGHT);
      const targetIndex = Math.max(0, Math.min(count - 1, rawTarget));
      posY.value = withTiming(targetIndex * SLOT_HEIGHT, { duration: 150 }, (finished) => {
        dragging.value = false;
        if (finished) runOnJS(commitReorder)(index, targetIndex);
      });
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: posY.value }],
    zIndex: dragging.value ? 10 : 1,
    shadowOpacity: dragging.value ? 0.2 : 0,
    elevation: dragging.value ? 6 : 0,
  }));

  return (
    <Animated.View style={[styles.row, animatedStyle]}>
      <GestureDetector gesture={pan}>
        <View style={styles.dragHandle} hitSlop={10}>
          <Ionicons name="reorder-three-outline" size={20} color={Brand.muted} />
        </View>
      </GestureDetector>
      <Text style={styles.rowLabel} numberOfLines={1}>
        {row.label}
      </Text>
      <Switch
        value={!row.hidden}
        onValueChange={() => onToggle(row.key)}
        trackColor={{ false: '#dfe4e8', true: Brand.teal }}
        thumbColor={Brand.white}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Brand.border,
    backgroundColor: '#fafbfc',
    shadowColor: Brand.navy,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  dragHandle: {
    padding: 2,
  },
  rowLabel: {
    flex: 1,
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
});
