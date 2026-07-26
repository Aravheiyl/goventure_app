import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';

import { Brand, BrandFonts } from '@/constants/brand';

export type CalendarDateEntry = {
  departureDate: string; // 'YYYY-MM-DD'
  priceOverride?: number | null;
};

const WEEKDAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const COLS = 7;

function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function enumerateRange(startIso: string, endIso: string): string[] {
  const start = new Date(`${startIso}T00:00:00`);
  const end = new Date(`${endIso}T00:00:00`);
  const days: string[] = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    days.push(toISODate(d));
  }
  return days;
}

function formatMonthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function formatFullDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * Multi-month calendar grid for a tour's departure dates, with a per-day
 * price preview (the tour's base price, unless a date has its own override).
 *
 * 'edit' mode (admin): tap a day to add/edit/remove it. Press-and-hold then
 * drag across several days to schedule a whole range at once, with a single
 * shared price prompt at the end — much faster than one day at a time.
 * 'select' mode (client): only scheduled dates are tappable, to pick one for
 * booking; everything else — including past days — is shown but disabled.
 * (No drag here: a client books one specific scheduled date, not a range.)
 */
export function DepartureDateCalendar({
  mode,
  dates,
  basePrice,
  onChange,
  selectedDate,
  onSelect,
  monthsToShow = 6,
}: {
  mode: 'edit' | 'select';
  dates: CalendarDateEntry[];
  basePrice: number;
  onChange?: (dates: CalendarDateEntry[]) => void;
  selectedDate?: string | null;
  onSelect?: (date: string) => void;
  monthsToShow?: number;
}) {
  const [managingDate, setManagingDate] = useState<string | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const [pendingRange, setPendingRange] = useState<{ start: string; end: string } | null>(null);
  const [rangePriceInput, setRangePriceInput] = useState('');

  const todayIso = useMemo(() => toISODate(new Date()), []);
  const dateMap = useMemo(() => {
    const map = new Map<string, CalendarDateEntry>();
    dates.forEach((d) => map.set(d.departureDate, d));
    return map;
  }, [dates]);

  const months = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return Array.from({ length: monthsToShow }, (_, i) => {
      const monthDate = new Date(start.getFullYear(), start.getMonth() + i, 1);
      return { year: monthDate.getFullYear(), month: monthDate.getMonth() };
    });
  }, [monthsToShow]);

  const openManage = (iso: string) => {
    const entry = dateMap.get(iso);
    setPriceInput(entry?.priceOverride ? String(entry.priceOverride) : '');
    setManagingDate(iso);
  };

  const closeManage = () => setManagingDate(null);

  const saveManage = () => {
    if (!managingDate) return;
    const price = priceInput.trim() ? Number(priceInput) : undefined;
    const next = dates.filter((d) => d.departureDate !== managingDate);
    next.push({ departureDate: managingDate, priceOverride: price && price > 0 ? price : undefined });
    next.sort((a, b) => a.departureDate.localeCompare(b.departureDate));
    onChange?.(next);
    setManagingDate(null);
  };

  const removeManage = () => {
    if (!managingDate) return;
    onChange?.(dates.filter((d) => d.departureDate !== managingDate));
    setManagingDate(null);
  };

  const managingEntry = managingDate ? dateMap.get(managingDate) : undefined;

  const rangeDays = pendingRange ? enumerateRange(pendingRange.start, pendingRange.end) : [];
  const rangeAlreadyScheduledCount = rangeDays.filter((iso) => dateMap.has(iso)).length;

  const handleDragRange = (start: string, end: string) => {
    setRangePriceInput('');
    setPendingRange({ start, end });
  };

  const cancelRange = () => setPendingRange(null);

  const confirmRangeAdd = () => {
    if (!pendingRange) return;
    const price = rangePriceInput.trim() ? Number(rangePriceInput) : undefined;
    const priceOverride = price && price > 0 ? price : undefined;
    const untouched = dates.filter((d) => !rangeDays.includes(d.departureDate));
    const added = rangeDays.map((iso) => ({ departureDate: iso, priceOverride }));
    const next = [...untouched, ...added].sort((a, b) => a.departureDate.localeCompare(b.departureDate));
    onChange?.(next);
    setPendingRange(null);
  };

  return (
    <View>
      {mode === 'edit' && (
        <Text style={styles.hintText}>
          Tap a date to add or edit it. Press and drag across several days to schedule a range at once.
        </Text>
      )}

      <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={false} style={styles.scroll}>
        {months.map(({ year, month }) => (
          <MonthGrid
            key={`${year}-${month}`}
            year={year}
            month={month}
            mode={mode}
            dateMap={dateMap}
            todayIso={todayIso}
            basePrice={basePrice}
            selectedDate={selectedDate}
            onTapDate={(iso) => (mode === 'edit' ? openManage(iso) : onSelect?.(iso))}
            onDragRange={mode === 'edit' ? handleDragRange : undefined}
          />
        ))}
      </ScrollView>

      <View style={styles.footerNote}>
        <Ionicons name="information-circle-outline" size={13} color={Brand.muted} />
        <Text style={styles.footerNoteText}>All prices are in PHP (₱)</Text>
      </View>

      <Modal visible={!!managingDate} transparent animationType="fade" onRequestClose={closeManage}>
        <Pressable style={styles.modalBackdrop} onPress={closeManage}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {!!managingDate && (
              <>
                <Text style={styles.modalTitle}>{formatFullDate(managingDate)}</Text>
                <Text style={styles.modalSubtitle}>
                  {managingEntry ? 'This date is open for booking.' : 'Not yet scheduled — add it below.'}
                </Text>

                <Text style={styles.fieldLabel}>Price for this date (optional)</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder={`Default ₱${basePrice.toLocaleString()}`}
                  placeholderTextColor={Brand.muted}
                  keyboardType="numeric"
                  value={priceInput}
                  onChangeText={setPriceInput}
                />

                <View style={styles.modalFooter}>
                  <Pressable style={styles.btnCancel} onPress={closeManage}>
                    <Text style={styles.btnCancelText}>Cancel</Text>
                  </Pressable>
                  {managingEntry && (
                    <Pressable style={styles.btnRemove} onPress={removeManage}>
                      <Ionicons name="trash-outline" size={14} color={Brand.coral} />
                    </Pressable>
                  )}
                  <Pressable style={styles.btnSave} onPress={saveManage}>
                    <Text style={styles.btnSaveText}>{managingEntry ? 'Save' : 'Add This Date'}</Text>
                  </Pressable>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={!!pendingRange} transparent animationType="fade" onRequestClose={cancelRange}>
        <Pressable style={styles.modalBackdrop} onPress={cancelRange}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {!!pendingRange && (
              <>
                <Text style={styles.modalTitle}>
                  {formatShortDate(pendingRange.start)} – {formatShortDate(pendingRange.end)}
                </Text>
                <Text style={styles.modalSubtitle}>
                  {rangeDays.length} day{rangeDays.length !== 1 ? 's' : ''} will be open for booking
                  {rangeAlreadyScheduledCount > 0
                    ? ` (${rangeAlreadyScheduledCount} already scheduled will be updated to this price)`
                    : ''}
                  .
                </Text>

                <Text style={styles.fieldLabel}>Price for these dates (optional)</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder={`Default ₱${basePrice.toLocaleString()}`}
                  placeholderTextColor={Brand.muted}
                  keyboardType="numeric"
                  value={rangePriceInput}
                  onChangeText={setRangePriceInput}
                />

                <View style={styles.modalFooter}>
                  <Pressable style={styles.btnCancel} onPress={cancelRange}>
                    <Text style={styles.btnCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable style={styles.btnSave} onPress={confirmRangeAdd}>
                    <Text style={styles.btnSaveText}>Add These Dates</Text>
                  </Pressable>
                </View>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

function MonthGrid({
  year,
  month,
  mode,
  dateMap,
  todayIso,
  basePrice,
  selectedDate,
  onTapDate,
  onDragRange,
}: {
  year: number;
  month: number;
  mode: 'edit' | 'select';
  dateMap: Map<string, CalendarDateEntry>;
  todayIso: string;
  basePrice: number;
  selectedDate?: string | null;
  onTapDate: (iso: string) => void;
  onDragRange?: (startIso: string, endIso: string) => void;
}) {
  const cells = useMemo(() => {
    const firstOfMonth = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const leadingBlanks = firstOfMonth.getDay();
    const result: (string | null)[] = [
      ...Array.from({ length: leadingBlanks }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => toISODate(new Date(year, month, i + 1))),
    ];
    return result;
  }, [year, month]);

  const [gridWidth, setGridWidth] = useState(0);
  const [dragStart, setDragStart] = useState<string | null>(null);
  const [dragHover, setDragHover] = useState<string | null>(null);

  const getIsoAt = (x: number, y: number): string | null => {
    if (gridWidth <= 0) return null;
    const colWidth = gridWidth / COLS;
    const col = Math.min(COLS - 1, Math.max(0, Math.floor(x / colWidth)));
    const row = Math.max(0, Math.floor(y / colWidth));
    const index = row * COLS + col;
    return cells[index] ?? null;
  };

  const dragRange = useMemo(() => {
    if (!dragStart || !dragHover) return null;
    return dragStart <= dragHover ? { start: dragStart, end: dragHover } : { start: dragHover, end: dragStart };
  }, [dragStart, dragHover]);

  const monthLabel = formatMonthLabel(year, month);

  if (mode === 'select') {
    return (
      <View style={styles.monthBlock}>
        <Text style={styles.monthLabel}>{monthLabel}</Text>
        <View style={styles.weekdayRow}>
          {WEEKDAY_LABELS.map((w) => (
            <Text key={w} style={styles.weekdayText}>
              {w}
            </Text>
          ))}
        </View>
        <View style={styles.grid}>
          {cells.map((iso, i) => {
            if (!iso) return <View key={i} style={styles.dayCell} />;

            const isPast = iso < todayIso;
            const entry = dateMap.get(iso);
            const isScheduled = !!entry;
            const isSelected = selectedDate === iso;
            const price = isScheduled ? entry!.priceOverride ?? basePrice : null;
            const interactive = isScheduled && !isPast;

            return (
              <Pressable
                key={iso}
                disabled={!interactive}
                style={[styles.dayCell, isScheduled && !isPast && styles.dayCellScheduled, isSelected && styles.dayCellSelected]}
                onPress={() => onTapDate(iso)}>
                <Text
                  style={[
                    styles.dayNumber,
                    (isPast || !isScheduled) && styles.dayTextMuted,
                    isSelected && styles.dayTextSelected,
                  ]}>
                  {Number(iso.slice(-2))}
                </Text>
                <Text
                  style={[
                    styles.dayPrice,
                    (isPast || !isScheduled) && styles.dayTextMuted,
                    isSelected && styles.dayTextSelected,
                  ]}
                  numberOfLines={1}>
                  {price !== null ? price.toLocaleString() : '–'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }

  const tapGesture = Gesture.Tap()
    .runOnJS(true)
    .onEnd((e) => {
      const iso = getIsoAt(e.x, e.y);
      if (iso && iso >= todayIso) onTapDate(iso);
    });

  const dragGesture = Gesture.Pan()
    .runOnJS(true)
    .activateAfterLongPress(220)
    .onStart((e) => {
      const iso = getIsoAt(e.x, e.y);
      if (iso && iso >= todayIso) {
        setDragStart(iso);
        setDragHover(iso);
      }
    })
    .onUpdate((e) => {
      // Not gated on dragStart: right after onStart fires, this closure can
      // still see the pre-update value until the next render swaps it in.
      // dragRange/onEnd already no-op when dragStart never got set, so this
      // is safe to update unconditionally.
      const iso = getIsoAt(e.x, e.y);
      if (iso && iso >= todayIso) setDragHover(iso);
    })
    .onEnd(() => {
      if (dragStart && dragHover) {
        if (dragStart === dragHover) {
          onTapDate(dragStart);
        } else if (dragRange) {
          onDragRange?.(dragRange.start, dragRange.end);
        }
      }
      setDragStart(null);
      setDragHover(null);
    });

  const composed = Gesture.Race(dragGesture, tapGesture);

  return (
    <View style={styles.monthBlock}>
      <Text style={styles.monthLabel}>{monthLabel}</Text>
      <View style={styles.weekdayRow}>
        {WEEKDAY_LABELS.map((w) => (
          <Text key={w} style={styles.weekdayText}>
            {w}
          </Text>
        ))}
      </View>
      <GestureDetector gesture={composed}>
        <View style={styles.grid} onLayout={(e) => setGridWidth(e.nativeEvent.layout.width)}>
          {cells.map((iso, i) => {
            if (!iso) return <View key={i} style={styles.dayCell} />;

            const isPast = iso < todayIso;
            const entry = dateMap.get(iso);
            const isScheduled = !!entry;
            const price = isScheduled ? entry!.priceOverride ?? basePrice : null;
            const inDragRange = !!dragRange && !isPast && iso >= dragRange.start && iso <= dragRange.end;

            return (
              <View
                key={iso}
                style={[
                  styles.dayCell,
                  isScheduled && !isPast && styles.dayCellScheduled,
                  inDragRange && styles.dayCellDragPending,
                ]}>
                <Text style={[styles.dayNumber, isPast && styles.dayTextMuted, inDragRange && styles.dayTextSelected]}>
                  {Number(iso.slice(-2))}
                </Text>
                <Text
                  style={[styles.dayPrice, (isPast || !isScheduled) && styles.dayTextMuted, inDragRange && styles.dayTextSelected]}
                  numberOfLines={1}>
                  {price !== null ? price.toLocaleString() : '–'}
                </Text>
              </View>
            );
          })}
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  hintText: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginBottom: 8,
    lineHeight: 15,
  },
  scroll: {
    maxHeight: 420,
  },
  monthBlock: {
    marginBottom: 18,
  },
  monthLabel: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
    marginBottom: 8,
  },
  weekdayRow: {
    flexDirection: 'row',
  },
  weekdayText: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
    color: Brand.muted,
    marginBottom: 4,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    marginBottom: 2,
  },
  dayCellScheduled: {
    backgroundColor: Brand.tealLight,
  },
  dayCellSelected: {
    backgroundColor: Brand.teal,
  },
  dayCellDragPending: {
    backgroundColor: Brand.teal,
    opacity: 0.6,
  },
  dayNumber: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
  },
  dayPrice: {
    fontFamily: BrandFonts.body,
    fontSize: 8.5,
    color: Brand.teal2,
    marginTop: 1,
  },
  dayTextMuted: {
    color: Brand.muted,
    opacity: 0.5,
  },
  dayTextSelected: {
    color: Brand.white,
  },
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  footerNoteText: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 18,
  },
  modalTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
  },
  modalSubtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    marginTop: 3,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 14,
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 16,
  },
  btnCancel: {
    flex: 1,
    backgroundColor: '#f4f6f8',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnCancelText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.muted,
  },
  btnRemove: {
    width: 42,
    borderRadius: 9,
    borderWidth: 1.5,
    borderColor: 'rgba(255,107,107,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSave: {
    flex: 2,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnSaveText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
});
