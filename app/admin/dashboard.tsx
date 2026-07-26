import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { BarChart, DonutChart, Heatmap, LineChart } from '@/components/admin/charts';
import { gradientFor } from '@/components/admin/gradients';
import { Brand, BrandFonts, DONUT_COLORS } from '@/constants/brand';
import { useAuth } from '@/contexts/auth-context';
import {
  AdminDashboardFilters,
  AdminDashboardResponse,
  DashboardActivityType,
  DashboardStatDetailRow,
  DashboardStatKey,
  DashboardDateRange,
} from '@/services/api';
import { getAdminDashboard } from '@/services/dashboard';

const DATE_RANGE_OPTIONS: { value: DashboardDateRange; label: string }[] = [
  { value: 'this_month', label: 'This Month' },
  { value: 'last_month', label: 'Last Month' },
  { value: 'this_year', label: 'This Year' },
  { value: 'last_7_days', label: 'Last 7 Days' },
  { value: 'last_30_days', label: 'Last 30 Days' },
  { value: 'all_time', label: 'All Time' },
];

const STAT_META: Record<
  DashboardStatKey,
  { label: string; icon: keyof typeof Ionicons.glyphMap; accent: string; bg: string; modalTitle: string; modalSub: string }
> = {
  successfulBookings: {
    label: 'Successful Bookings',
    icon: 'trophy-outline',
    accent: Brand.teal2,
    bg: Brand.tealLight,
    modalTitle: 'Successful Bookings',
    modalSub: 'Confirmed bookings in the selected period',
  },
  totalSales: {
    label: 'Total Sales',
    icon: 'stats-chart-outline',
    accent: Brand.gold2,
    bg: Brand.goldLight,
    modalTitle: 'Total Sales',
    modalSub: 'Payments received in the selected period',
  },
  pendingBookings: {
    label: 'Pending Bookings',
    icon: 'calendar-outline',
    accent: Brand.navy,
    bg: 'rgba(13,59,102,0.08)',
    modalTitle: 'Pending Bookings',
    modalSub: 'Bookings awaiting confirmation',
  },
  pendingPayments: {
    label: 'Pending Payments',
    icon: 'card-outline',
    accent: Brand.coral2,
    bg: Brand.coralLight,
    modalTitle: 'Pending Payments',
    modalSub: 'Payments still awaiting settlement',
  },
};

const ACTIVITY_META: Record<DashboardActivityType, { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = {
  booking: { icon: 'briefcase-outline', color: Brand.teal2, bg: Brand.tealLight },
  payment: { icon: 'card-outline', color: Brand.gold2, bg: Brand.goldLight },
  client: { icon: 'person-outline', color: Brand.navy, bg: 'rgba(13,59,102,0.08)' },
  review: { icon: 'star-outline', color: Brand.coral2, bg: Brand.coralLight },
};

function statusBadgeStyle(status: string): { bg: string; fg: string } {
  const s = status.toLowerCase();
  if (s === 'confirmed' || s === 'fully paid') return { bg: '#e7f9f3', fg: '#12946f' };
  if (s === 'completed') return { bg: '#eaf1fb', fg: Brand.navy };
  if (s === 'pending' || s === 'partially paid') return { bg: '#fff5e0', fg: Brand.gold2 };
  if (s === 'cancelled' || s === 'late') return { bg: '#fdeaea', fg: Brand.coral2 };
  return { bg: Brand.tealLight, fg: Brand.teal2 };
}

type FilterOption = { value: string; label: string };

function FilterChip({
  icon,
  label,
  valueLabel,
  options,
  onSelect,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  valueLabel: string;
  options: FilterOption[];
  onSelect: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable style={styles.filterChip} onPress={() => setOpen(true)}>
        <View style={styles.filterChipIco}>
          <Ionicons name={icon} size={13} color={Brand.teal2} />
        </View>
        <View style={{ minWidth: 0 }}>
          <Text style={styles.filterChipLabel}>{label}</Text>
          <View style={styles.filterChipValueRow}>
            <Text style={styles.filterChipValue} numberOfLines={1}>
              {valueLabel}
            </Text>
            <Ionicons name="chevron-down" size={11} color={Brand.muted} />
          </View>
        </View>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.pickerBackdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.pickerCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.pickerTitle}>{label}</Text>
            <ScrollView style={{ maxHeight: 340 }}>
              {options.map((opt) => (
                <Pressable
                  key={opt.value}
                  style={[styles.pickerOption, opt.label === valueLabel && styles.pickerOptionActive]}
                  onPress={() => {
                    onSelect(opt.value);
                    setOpen(false);
                  }}>
                  <Text style={[styles.pickerOptionText, opt.label === valueLabel && styles.pickerOptionTextActive]}>
                    {opt.label}
                  </Text>
                  {opt.label === valueLabel && <Ionicons name="checkmark" size={16} color={Brand.teal2} />}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

function KpiModal({
  statKey,
  rows,
  onClose,
}: {
  statKey: DashboardStatKey | null;
  rows: DashboardStatDetailRow[];
  onClose: () => void;
}) {
  const [search, setSearch] = useState('');
  const meta = statKey ? STAT_META[statKey] : null;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) => r.ref.toLowerCase().includes(q) || r.destination.toLowerCase().includes(q) || (r.name ?? '').toLowerCase().includes(q),
    );
  }, [rows, search]);

  return (
    <Modal visible={!!statKey} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.kpiModal}>
          <View style={styles.modalHdr}>
            {meta && (
              <View style={[styles.modalHdrIco, { backgroundColor: meta.bg }]}>
                <Ionicons name={meta.icon} size={20} color={meta.accent} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.modalHdrTitle}>{meta?.modalTitle ?? 'Details'}</Text>
              <Text style={styles.modalHdrSub} numberOfLines={1}>
                {meta?.modalSub ?? ''}
              </Text>
            </View>
            <Pressable style={styles.modalClose} onPress={onClose} hitSlop={6}>
              <Ionicons name="close" size={16} color={Brand.muted} />
            </Pressable>
          </View>

          <View style={styles.kpiToolbar}>
            <View style={styles.kpiSearchWrap}>
              <Ionicons name="search" size={14} color={Brand.muted} style={{ marginRight: 6 }} />
              <TextInput
                style={styles.kpiSearchInput}
                placeholder="Search by ref, client, or destination…"
                placeholderTextColor={Brand.muted}
                value={search}
                onChangeText={setSearch}
              />
            </View>
            <View style={styles.kpiSummaryChip}>
              <Text style={styles.kpiSummaryChipText}>{filtered.length} records</Text>
            </View>
          </View>

          {filtered.length === 0 ? (
            <View style={styles.kpiEmpty}>
              <Text style={styles.kpiEmptyIco}>🗂️</Text>
              <Text style={styles.kpiEmptyText}>No records found.</Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 380 }}>
              {filtered.map((r, i) => {
                const badge = statusBadgeStyle(r.status);
                return (
                  <View key={`${r.ref}-${i}`} style={styles.kpiRow}>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.kpiRowRef}>{r.ref}</Text>
                      <Text style={styles.kpiRowDest} numberOfLines={1}>
                        {r.name ? `${r.name} · ` : ''}
                        {r.destination}
                      </Text>
                      <Text style={styles.kpiRowDate}>{r.date}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <Text style={styles.kpiRowAmount}>{r.amount}</Text>
                      <View style={[styles.kpiRowBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.kpiRowBadgeText, { color: badge.fg }]}>{r.status}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

export default function AdminDashboardScreen() {
  const { user } = useAuth();
  const firstName = (user?.name ?? 'Admin').split(' ')[0];

  const [filters, setFilters] = useState<AdminDashboardFilters>({ dateRange: 'this_month' });
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [activeModalKey, setActiveModalKey] = useState<DashboardStatKey | null>(null);
  const [panelWidth, setPanelWidth] = useState(0);

  const load = useCallback(() => {
    getAdminDashboard(filters)
      .then(setData)
      .catch(() => setData(null));
  }, [filters]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const onPanelLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== panelWidth) setPanelWidth(w);
  };

  const resetFilters = () => setFilters({ dateRange: 'this_month' });

  const destOptions: FilterOption[] = [
    { value: '', label: 'All Destinations' },
    ...(data?.filterOptions.destinations ?? []).map((d) => ({ value: d, label: d })),
  ];
  const tourOptions: FilterOption[] = [
    { value: '0', label: 'All Tours' },
    ...(data?.filterOptions.tours ?? []).map((t) => ({ value: String(t.id), label: t.label })),
  ];
  const bookingStatusOptions: FilterOption[] = [
    { value: '', label: 'All Status' },
    ...(data?.filterOptions.bookingStatuses ?? []).map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) })),
  ];
  const paymentStatusOptions: FilterOption[] = [
    { value: '', label: 'All Payment Status' },
    ...(data?.filterOptions.paymentStatuses ?? []).map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) })),
  ];

  const destMax = Math.max(1, ...(data?.destinations ?? []).map((d) => d.bookings));

  return (
    <AdminShell
      activeNav="dashboard"
      title={`Welcome Back,\n${firstName}!`}
      subtitle="View overall performance, monitor key metrics, and access quick insights.">
      {/* SLICER BAR */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterRow}>
        <FilterChip
          icon="calendar-outline"
          label="Date Range"
          valueLabel={DATE_RANGE_OPTIONS.find((o) => o.value === (filters.dateRange ?? 'this_month'))?.label ?? 'This Month'}
          options={DATE_RANGE_OPTIONS}
          onSelect={(v) => setFilters((f) => ({ ...f, dateRange: v as DashboardDateRange }))}
        />
        <FilterChip
          icon="location-outline"
          label="Destination"
          valueLabel={destOptions.find((o) => o.value === (filters.destination ?? ''))?.label ?? 'All Destinations'}
          options={destOptions}
          onSelect={(v) => setFilters((f) => ({ ...f, destination: v || undefined }))}
        />
        <FilterChip
          icon="briefcase-outline"
          label="Tour Package"
          valueLabel={tourOptions.find((o) => o.value === String(filters.tourId ?? 0))?.label ?? 'All Tours'}
          options={tourOptions}
          onSelect={(v) => setFilters((f) => ({ ...f, tourId: Number(v) || undefined }))}
        />
        <FilterChip
          icon="checkmark-circle-outline"
          label="Booking Status"
          valueLabel={bookingStatusOptions.find((o) => o.value === (filters.bookingStatus ?? ''))?.label ?? 'All Status'}
          options={bookingStatusOptions}
          onSelect={(v) => setFilters((f) => ({ ...f, bookingStatus: v || undefined }))}
        />
        <FilterChip
          icon="card-outline"
          label="Payment Status"
          valueLabel={paymentStatusOptions.find((o) => o.value === (filters.paymentStatus ?? ''))?.label ?? 'All Payment Status'}
          options={paymentStatusOptions}
          onSelect={(v) => setFilters((f) => ({ ...f, paymentStatus: v || undefined }))}
        />
        <Pressable style={styles.resetBtn} onPress={resetFilters}>
          <Ionicons name="refresh-outline" size={14} color={Brand.teal2} />
          <Text style={styles.resetBtnText}>Reset</Text>
        </Pressable>
      </ScrollView>

      {data === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 32 }} />
      ) : (
        <>
          {/* STAT ROW */}
          <View style={styles.statGrid}>
            {(Object.keys(STAT_META) as DashboardStatKey[]).map((key) => {
              const meta = STAT_META[key];
              const stat = data.stats[key];
              return (
                <Pressable key={key} style={styles.statCard} onPress={() => setActiveModalKey(key)}>
                  <View style={[styles.statIconWrap, { backgroundColor: meta.bg }]}>
                    <Ionicons name={meta.icon} size={20} color={meta.accent} />
                  </View>
                  <Text style={styles.statLabel}>{meta.label}</Text>
                  <View style={styles.statValueRow}>
                    <Text style={styles.statValue} numberOfLines={1}>
                      {stat.value}
                    </Text>
                    <Ionicons name="chevron-forward" size={12} color={Brand.muted} />
                  </View>
                  <Text style={[styles.statTrend, { color: stat.trendPositive ? Brand.teal2 : Brand.coral2 }]} numberOfLines={1}>
                    {stat.trend}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* BOOKING TRENDS */}
          <View style={styles.panel} onLayout={onPanelLayout}>
            <Text style={styles.panelTitle}>Booking Trends</Text>
            <Text style={styles.panelSub}>
              {data.bookingTrends.granularity === 'monthly' ? 'Monthly' : 'Daily'} booking trends for{' '}
              {(DATE_RANGE_OPTIONS.find((o) => o.value === (filters.dateRange ?? 'this_month'))?.label ?? 'this month').toLowerCase()}
            </Text>
            {data.bookingTrends.labels.length > 1 ? (
              <LineChart
                width={panelWidth}
                labels={data.bookingTrends.labels}
                series={[{ data: data.bookingTrends.bookings, color: Brand.teal }]}
              />
            ) : (
              <Text style={styles.emptyText}>Not enough data in this range.</Text>
            )}
          </View>

          {/* DESTINATION POPULARITY */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Destination Popularity</Text>
            <Text style={styles.panelSub}>Top performing destinations</Text>
            {data.destinations.length === 0 ? (
              <Text style={styles.emptyText}>No bookings in this range.</Text>
            ) : (
              data.destinations.map((dest, i) => (
                <View key={dest.name} style={[styles.destRow, i === data.destinations.length - 1 && styles.rowLast]}>
                  <View style={styles.destRank}>
                    <Text style={styles.destRankText}>{i + 1}</Text>
                  </View>
                  <View style={[styles.destThumb, { backgroundColor: gradientFor(i)[0] }]}>
                    <Ionicons name="location" size={14} color={Brand.white} />
                  </View>
                  <View style={styles.destInfo}>
                    <Text style={styles.destName} numberOfLines={1}>
                      {dest.name}
                    </Text>
                    <Text style={styles.destCount}>{dest.bookings} Bookings</Text>
                  </View>
                  <View style={styles.destBarTrack}>
                    <View style={[styles.destBarFill, { width: `${Math.round((dest.bookings / destMax) * 100)}%` }]} />
                  </View>
                  <Text style={[styles.destTrend, { color: dest.trendPositive ? Brand.teal2 : Brand.coral2 }]}>
                    {dest.trendShort}
                  </Text>
                </View>
              ))
            )}
          </View>

          {/* BOOKING HEATMAP */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Booking Heatmap</Text>
            <Text style={styles.panelSub}>Busiest days of the week</Text>
            <Heatmap
              dayLabels={data.bookingHeatmap.dayLabels}
              matrix={data.bookingHeatmap.matrix}
              max={data.bookingHeatmap.max}
            />
            <View style={styles.heatLegendRow}>
              <Text style={styles.heatLegendText}>Low</Text>
              <View style={styles.heatLegendCells}>
                {['#eef3f2', '#cdeae6', '#8fd9cf', '#45c6b8', '#127a70'].map((c) => (
                  <View key={c} style={[styles.heatLegendCell, { backgroundColor: c }]} />
                ))}
              </View>
              <Text style={styles.heatLegendText}>High</Text>
            </View>
          </View>

          {/* PEAK BOOKING HOURS */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Peak Booking Hours</Text>
            <Text style={styles.panelSub}>Most active booking times</Text>
            <BarChart width={panelWidth} labels={data.peakHours.labels.filter((_, i) => i % 3 === 0)} values={data.peakHours.bookings} />
          </View>

          {/* REVENUE BREAKDOWN */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Revenue Breakdown</Text>
            <Text style={styles.panelSub}>Where your revenue comes from</Text>
            <View style={styles.donutWrap}>
              <DonutChart
                slices={data.revenueBreakdown.map((r, i) => ({ value: r.value, color: DONUT_COLORS[i % DONUT_COLORS.length] }))}
                centerValue={data.revenueTotalLabel}
                centerLabel="Total Revenue"
              />
              <View style={styles.donutLegend}>
                {data.revenueBreakdown.map((r, i) => (
                  <View key={r.name} style={styles.donutLegendItem}>
                    <View style={[styles.donutLegendDot, { backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }]} />
                    <Text style={styles.donutLegendLabel} numberOfLines={1}>
                      {r.name}
                    </Text>
                    <Text style={styles.donutLegendValue}>
                      {r.pct}% · ₱{Math.round(r.value).toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* BOOKING STATUS */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Booking Status</Text>
            <Text style={styles.panelSub}>Overview of all bookings</Text>
            <View style={styles.donutWrap}>
              <DonutChart
                slices={data.bookingStatusRows.map((r, i) => ({ value: r.value, color: DONUT_COLORS[i % DONUT_COLORS.length] }))}
                centerValue={String(data.bookingStatusTotal)}
                centerLabel="Total"
              />
              <View style={styles.donutLegend}>
                {data.bookingStatusRows.map((r, i) => (
                  <View key={r.name} style={styles.donutLegendItem}>
                    <View style={[styles.donutLegendDot, { backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }]} />
                    <Text style={styles.donutLegendLabel} numberOfLines={1}>
                      {r.name}
                    </Text>
                    <Text style={styles.donutLegendValue}>
                      {r.pct}% ({r.value})
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* RECENT BOOKINGS */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Recent Bookings</Text>
            <Text style={styles.panelSub}>Latest bookings made by customers</Text>
            {data.recentBookings.length === 0 ? (
              <Text style={styles.emptyText}>No bookings yet.</Text>
            ) : (
              data.recentBookings.map((bk, i) => {
                const badge = statusBadgeStyle(bk.status);
                return (
                  <View key={bk.ref + i} style={[styles.bookingRow, i === data.recentBookings.length - 1 && styles.rowLast]}>
                    <View style={styles.bkAvatar}>
                      <Text style={styles.bkAvatarText}>{bk.initials}</Text>
                    </View>
                    <View style={styles.bkInfo}>
                      <Text style={styles.bkName} numberOfLines={1}>
                        {bk.name}
                      </Text>
                      <Text style={styles.bkSub} numberOfLines={1}>
                        {bk.tour} · {bk.date}
                      </Text>
                    </View>
                    <View style={styles.bkRight}>
                      <Text style={styles.bkAmount}>{bk.amount}</Text>
                      <View style={[styles.kpiRowBadge, { backgroundColor: badge.bg }]}>
                        <Text style={[styles.kpiRowBadgeText, { color: badge.fg }]}>{bk.status}</Text>
                      </View>
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {/* RECENT ACTIVITIES */}
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Recent Activities</Text>
            <Text style={styles.panelSub}>See what's happening in your business</Text>
            {data.recentActivities.length === 0 ? (
              <Text style={styles.emptyText}>No recent activity.</Text>
            ) : (
              data.recentActivities.map((act, i) => {
                const meta = ACTIVITY_META[act.type];
                return (
                  <View key={i} style={[styles.activityRow, i === data.recentActivities.length - 1 && styles.rowLast]}>
                    <View style={[styles.activityIco, { backgroundColor: meta.bg }]}>
                      <Ionicons name={meta.icon} size={16} color={meta.color} />
                    </View>
                    <Text style={styles.activityText}>{act.message}</Text>
                    <Text style={styles.activityTime}>{act.timeAgo}</Text>
                  </View>
                );
              })
            )}
          </View>
        </>
      )}

      <KpiModal
        statKey={activeModalKey}
        rows={activeModalKey && data ? data.statDetails[activeModalKey] : []}
        onClose={() => setActiveModalKey(null)}
      />
    </AdminShell>
  );
}

const styles = StyleSheet.create({
  filterScroll: {
    marginHorizontal: -18,
  },
  filterRow: {
    paddingHorizontal: 18,
    gap: 10,
    alignItems: 'center',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Brand.coral,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 140,
  },
  filterChipIco: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 8.5,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  filterChipValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 1,
  },
  filterChipValue: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.navy,
    maxWidth: 120,
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Brand.tealLight,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  resetBtnText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.teal2,
  },
  pickerBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  pickerCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: Brand.white,
    borderRadius: 16,
    padding: 14,
  },
  pickerTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14.5,
    color: Brand.navy,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
  },
  pickerOptionActive: {
    backgroundColor: Brand.tealLight,
  },
  pickerOptionText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 13.5,
    color: Brand.navy,
  },
  pickerOptionTextActive: {
    color: Brand.teal2,
    fontFamily: BrandFonts.bodyBold,
  },
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    width: '47%',
    backgroundColor: Brand.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    gap: 3,
    shadowColor: Brand.navy,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  statIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 18,
    color: Brand.navy,
    flexShrink: 1,
  },
  statTrend: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
  },
  panel: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: Brand.border,
    borderTopWidth: 2,
    borderTopColor: Brand.navy,
    shadowColor: Brand.teal,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
  },
  panelTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15.5,
    color: Brand.navy,
  },
  panelSub: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 2,
    marginBottom: 10,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.muted,
    textAlign: 'center',
    paddingVertical: 16,
  },
  rowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  destRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f7fa',
  },
  destRank: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destRankText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
    color: Brand.teal2,
  },
  destThumb: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destInfo: {
    width: 88,
  },
  destName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  destCount: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    marginTop: 1,
  },
  destBarTrack: {
    flex: 1,
    height: 6,
    backgroundColor: '#eef2f5',
    borderRadius: 10,
    overflow: 'hidden',
    minWidth: 24,
  },
  destBarFill: {
    height: '100%',
    borderRadius: 10,
    backgroundColor: Brand.teal,
  },
  destTrend: {
    width: 48,
    textAlign: 'right',
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
  },
  heatLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
    marginTop: 10,
  },
  heatLegendText: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
  },
  heatLegendCells: {
    flexDirection: 'row',
    gap: 3,
  },
  heatLegendCell: {
    width: 11,
    height: 11,
    borderRadius: 3,
  },
  donutWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  donutLegend: {
    flex: 1,
    minWidth: 0,
    gap: 9,
  },
  donutLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  donutLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  donutLegendLabel: {
    flex: 1,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  donutLegendValue: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  bookingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f7fa',
  },
  bkAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Brand.tealLight,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bkAvatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  bkInfo: {
    flex: 1,
    minWidth: 0,
  },
  bkName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  bkSub: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  bkRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  bkAmount: {
    fontFamily: BrandFonts.heading,
    fontSize: 12.5,
    color: Brand.navy,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f7fa',
  },
  activityIco: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activityText: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.navy,
    lineHeight: 16,
  },
  activityTime: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 18,
  },
  kpiModal: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '82%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 16,
    gap: 4,
  },
  modalHdr: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#eaedf0',
  },
  modalHdrIco: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHdrTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
  },
  modalHdrSub: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  modalClose: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: '#e0e6ec',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    marginBottom: 6,
  },
  kpiSearchWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fafbfc',
    borderWidth: 1.5,
    borderColor: '#e0e6ec',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
  },
  kpiSearchInput: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.navy,
    padding: 0,
  },
  kpiSummaryChip: {
    backgroundColor: Brand.tealLight,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  kpiSummaryChipText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.teal2,
  },
  kpiEmpty: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  kpiEmptyIco: {
    fontSize: 24,
    marginBottom: 6,
  },
  kpiEmptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
  },
  kpiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  kpiRowRef: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  kpiRowDest: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 1,
  },
  kpiRowDate: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    marginTop: 1,
  },
  kpiRowAmount: {
    fontFamily: BrandFonts.heading,
    fontSize: 12.5,
    color: Brand.navy,
  },
  kpiRowBadge: {
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2.5,
  },
  kpiRowBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9,
    textTransform: 'capitalize',
  },
});
