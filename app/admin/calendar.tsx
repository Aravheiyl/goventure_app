import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { BookingCalendarResponse, BookingStatus, CalendarBookingEntry } from '@/services/api';
import { getBookingCalendar } from '@/services/bookings';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const STATUS_STYLES: Record<BookingStatus, { bg: string; fg: string }> = {
  pending: { bg: '#fff3cd', fg: '#856404' },
  confirmed: { bg: '#d1e7dd', fg: '#0a5c36' },
  completed: { bg: '#cff4fc', fg: '#055160' },
  cancelled: { bg: '#f8d7da', fg: '#842029' },
};

const DEST_PALETTE = [Brand.teal, Brand.coral, Brand.gold, '#5A189A', '#0074D9', '#2D6A4F'];

const QUICK_FILTERS: { key: 'all' | BookingStatus; label: string }[] = [
  { key: 'all', label: 'All Status' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'pending', label: 'Pending' },
  { key: 'cancelled', label: 'Cancelled' },
];

const EMPTY_CALENDAR: BookingCalendarResponse = {
  days: {},
  summary: { totalBookings: 0, totalGuests: 0, totalSales: 0, pending: 0, confirmed: 0, cancelled: 0 },
  popularTours: [],
  destinations: [],
};

function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  return `${MONTH_NAMES[m - 1].slice(0, 3)} ${d}, ${y}`;
}

type CalCell = {
  key: string;
  day: number;
  inMonth: boolean;
  dateKey: string;
  isToday: boolean;
  isSelected: boolean;
  colors: string[];
  overflow: number;
};

export default function AdminCalendarScreen() {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);
  const [viewDate, setViewDate] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [calendar, setCalendar] = useState<BookingCalendarResponse | null>(null);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth(); // 0-indexed, matches Date's convention

  // Bookings are grouped by eta (the booking's actual arrival timestamp) —
  // the same field the website's calendar groups by — so both apps always
  // agree on which day a booking lands on, even for red-eye/overnight
  // flights where eta can fall a day off from the tour's nominal departure date.
  const load = useCallback(() => {
    getBookingCalendar(month + 1, year)
      .then(setCalendar)
      .catch(() => setCalendar(EMPTY_CALENDAR));
  }, [month, year]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const data = calendar ?? EMPTY_CALENDAR;

  const destColors = useMemo(
    () => new Map(data.destinations.map((dest, i) => [dest, DEST_PALETTE[i % DEST_PALETTE.length]])),
    [data.destinations],
  );

  const cells = useMemo<CalCell[]>(() => {
    const firstDow = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const result: CalCell[] = [];

    for (let i = 0; i < firstDow; i++) {
      const day = daysInPrevMonth - firstDow + 1 + i;
      result.push({ key: `p${i}`, day, inMonth: false, dateKey: '', isToday: false, isSelected: false, colors: [], overflow: 0 });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = toDateKey(new Date(year, month, day));
      const entries = data.days[dateKey] ?? [];
      const colors = entries.map((e) => destColors.get(e.destination) ?? Brand.teal);
      result.push({
        key: dateKey,
        day,
        inMonth: true,
        dateKey,
        isToday: dateKey === todayKey,
        isSelected: dateKey === selectedDate,
        colors: colors.slice(0, 3),
        overflow: Math.max(0, colors.length - 3),
      });
    }
    const trailing = (7 - (result.length % 7)) % 7;
    for (let i = 1; i <= trailing; i++) {
      result.push({ key: `n${i}`, day: i, inMonth: false, dateKey: '', isToday: false, isSelected: false, colors: [], overflow: 0 });
    }
    return result;
  }, [year, month, data.days, destColors, todayKey, selectedDate]);

  const bookingsOnDate = useMemo(() => {
    const onDate = data.days[selectedDate] ?? [];
    return statusFilter === 'all' ? onDate : onDate.filter((bk) => bk.status === statusFilter);
  }, [data.days, selectedDate, statusFilter]);

  const goPrevMonth = () => setViewDate(new Date(year, month - 1, 1));
  const goNextMonth = () => setViewDate(new Date(year, month + 1, 1));
  const goToday = () => {
    setViewDate(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelectedDate(todayKey);
  };

  return (
    <AdminShell
      activeNav="calendar"
      title="Bookings Calendar"
      subtitle="View and manage all tour bookings in calendar view."
      variant="compact">
      <View style={styles.navRow}>
        <Pressable style={styles.navBtn} onPress={goPrevMonth} hitSlop={6}>
          <Ionicons name="chevron-back" size={16} color={Brand.navy} />
        </Pressable>
        <Pressable style={styles.navBtn} onPress={goNextMonth} hitSlop={6}>
          <Ionicons name="chevron-forward" size={16} color={Brand.navy} />
        </Pressable>
        <Pressable style={styles.todayBtn} onPress={goToday}>
          <Text style={styles.todayBtnText}>Today</Text>
        </Pressable>
        <Text style={styles.monthLabel}>
          {MONTH_NAMES[month]} {year}
        </Text>
      </View>

      {calendar === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
      ) : (
        <>
          <View style={styles.calPanel}>
            <View style={styles.dowRow}>
              {DOW_LABELS.map((d, i) => (
                <Text key={i} style={styles.dowCell}>
                  {d}
                </Text>
              ))}
            </View>
            <View style={styles.grid}>
              {cells.map((cell) => (
                <Pressable
                  key={cell.key}
                  disabled={!cell.inMonth}
                  onPress={() => setSelectedDate(cell.dateKey)}
                  style={[
                    styles.dayCell,
                    cell.isToday && styles.dayCellToday,
                    cell.isSelected && styles.dayCellSelected,
                  ]}>
                  <Text
                    style={[
                      styles.dayNum,
                      !cell.inMonth && styles.dayNumMuted,
                      cell.isToday && styles.dayNumTodayText,
                    ]}>
                    {cell.day}
                  </Text>
                  {cell.colors.length > 0 && (
                    <View style={styles.dotRow}>
                      {cell.colors.map((c, i) => (
                        <View key={i} style={[styles.eventDot, { backgroundColor: c }]} />
                      ))}
                      {cell.overflow > 0 && <Text style={styles.overflowText}>+{cell.overflow}</Text>}
                    </View>
                  )}
                </Pressable>
              ))}
            </View>

            {data.destinations.length > 0 && (
              <View style={styles.legendRow}>
                {data.destinations.map((dest) => (
                  <View key={dest} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: destColors.get(dest) }]} />
                    <Text style={styles.legendText}>{dest}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          <View style={styles.detailBox}>
            <View style={styles.detailHeaderRow}>
              <Text style={styles.detailTitle}>Bookings on {formatDateKey(selectedDate)}</Text>
              <View style={styles.countBadge}>
                <Text style={styles.countBadgeText}>{bookingsOnDate.length}</Text>
              </View>
            </View>
            {bookingsOnDate.length === 0 ? (
              <Text style={styles.emptyText}>No bookings on this day.</Text>
            ) : (
              bookingsOnDate.map((bk) => <DayBookingCard key={bk.bookingId} booking={bk} />)
            )}
          </View>

          <View style={styles.detailBox}>
            <Text style={styles.detailTitle}>Booking Summary</Text>
            <View style={styles.summaryGrid}>
              <SummaryCell bg="#eaf7f6" value={data.summary.totalBookings} label="Bookings" />
              <SummaryCell bg="#e8eef5" value={data.summary.totalGuests} label="Guests" />
              <SummaryCell bg="#fff8e8" value={`₱${data.summary.totalSales.toLocaleString()}`} label="Sales" small />
              <SummaryCell bg="#fff3e5" value={data.summary.pending} label="Pending" />
              <SummaryCell bg="#e8f5e8" value={data.summary.confirmed} label="Confirmed" />
              <SummaryCell bg="#fef3f3" value={data.summary.cancelled} label="Cancelled" />
            </View>
          </View>

          <View style={styles.detailBox}>
            <Text style={styles.detailTitle}>Quick Filters</Text>
            <View style={styles.filterRow}>
              {QUICK_FILTERS.map((f) => (
                <Pressable
                  key={f.key}
                  style={[styles.filterPill, statusFilter === f.key && filterPillActiveStyle(f.key)]}
                  onPress={() => setStatusFilter(f.key)}>
                  <Text
                    style={[
                      styles.filterPillText,
                      statusFilter === f.key && filterPillTextActiveStyle(f.key),
                    ]}>
                    {f.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {data.popularTours.length > 0 && (
            <View style={styles.detailBox}>
              <Text style={styles.detailTitle}>
                Popular Tours <Text style={styles.detailTitleSub}>(This Month)</Text>
              </Text>
              {data.popularTours.map((pt) => (
                <View key={pt.destination} style={styles.popRow}>
                  <View style={styles.popNameRow}>
                    <View style={[styles.popDot, { backgroundColor: destColors.get(pt.destination) ?? Brand.teal }]} />
                    <Text style={styles.popName}>{pt.destination}</Text>
                  </View>
                  <Text style={styles.popPax}>{pt.pax} Pax</Text>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </AdminShell>
  );
}

function SummaryCell({ bg, value, label, small }: { bg: string; value: number | string; label: string; small?: boolean }) {
  return (
    <View style={[styles.sumCell, { backgroundColor: bg }]}>
      <Text style={[styles.sumValue, small && { fontSize: 13.5 }]}>{value}</Text>
      <Text style={styles.sumLabel}>{label}</Text>
    </View>
  );
}

function filterPillActiveStyle(key: 'all' | BookingStatus) {
  return {
    backgroundColor:
      key === 'all'
        ? Brand.navy
        : key === 'confirmed'
        ? '#d1e7dd'
        : key === 'pending'
        ? '#fff3cd'
        : '#f8d7da',
  };
}

function filterPillTextActiveStyle(key: 'all' | BookingStatus) {
  return {
    color: key === 'all' ? Brand.white : key === 'confirmed' ? '#0a5c36' : key === 'pending' ? '#856404' : '#842029',
  };
}

function DayBookingCard({ booking }: { booking: CalendarBookingEntry }) {
  const statusStyle = STATUS_STYLES[booking.status];
  return (
    <View style={styles.dayBkCard}>
      <View style={styles.dayBkTopRow}>
        <Text style={styles.dayBkDest}>{booking.destination}</Text>
        <View style={[styles.badge, { backgroundColor: statusStyle.bg }]}>
          <Text style={[styles.badgeText, { color: statusStyle.fg }]}>{booking.status}</Text>
        </View>
      </View>
      <Text style={styles.dayBkClient}>{booking.clientName}</Text>
      <Text style={styles.dayBkRow}>👥 {booking.pax} Pax</Text>
      <Text style={styles.dayBkRow}>
        📅 {booking.eta}
        {booking.etd ? ` – ${booking.etd}` : ''}
      </Text>
      <Text style={styles.dayBkAmount}>
        ₱{booking.totalPaid.toLocaleString()} <Text style={styles.dayBkAmountSub}>Total Paid</Text>
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  navBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: Brand.tealLight,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: Brand.coral,
  },
  todayBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.white,
  },
  monthLabel: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
    marginLeft: 'auto',
  },
  calPanel: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    shadowColor: Brand.teal,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
  },
  dowRow: {
    flexDirection: 'row',
  },
  dowCell: {
    width: '14.28%',
    textAlign: 'center',
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11,
    color: Brand.teal,
    textTransform: 'uppercase',
    paddingVertical: 6,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    minHeight: 52,
    paddingVertical: 6,
    paddingHorizontal: 2,
    alignItems: 'center',
    borderTopWidth: 1,
    borderColor: '#f0f2f5',
  },
  dayCellToday: {
    backgroundColor: '#f0fbfa',
  },
  dayCellSelected: {
    backgroundColor: 'rgba(46,196,182,0.1)',
    borderRadius: 8,
  },
  dayNum: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.navy,
  },
  dayNumMuted: {
    color: Brand.border,
  },
  dayNumTodayText: {
    backgroundColor: Brand.teal,
    color: Brand.white,
    width: 20,
    height: 20,
    borderRadius: 10,
    textAlign: 'center',
    lineHeight: 20,
    overflow: 'hidden',
  },
  dotRow: {
    flexDirection: 'row',
    gap: 2,
    marginTop: 4,
    alignItems: 'center',
  },
  eventDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  overflowText: {
    fontFamily: BrandFonts.body,
    fontSize: 8,
    color: Brand.muted,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Brand.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendText: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  detailBox: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    shadowColor: Brand.teal,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
    gap: 4,
  },
  detailHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
  },
  detailTitleSub: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
  },
  countBadge: {
    backgroundColor: Brand.coral,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 2,
  },
  countBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11,
    color: Brand.white,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  dayBkCard: {
    backgroundColor: Brand.tealLight,
    borderRadius: 10,
    padding: 11,
    borderWidth: 1,
    borderColor: Brand.border,
    marginTop: 6,
    gap: 2,
  },
  dayBkTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  dayBkDest: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 20,
  },
  badgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
    textTransform: 'capitalize',
  },
  dayBkClient: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginBottom: 2,
  },
  dayBkRow: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
  },
  dayBkAmount: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
    marginTop: 2,
  },
  dayBkAmountSub: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    fontWeight: '400',
    color: Brand.muted,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  sumCell: {
    width: '31%',
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 8,
  },
  sumValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
  },
  sumLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginTop: 2,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Brand.tealLight,
  },
  filterPillText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  popRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
  },
  popNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  popDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  popName: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  popPax: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.muted,
  },
});
