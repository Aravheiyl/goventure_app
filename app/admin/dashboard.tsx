import { Ionicons } from '@expo/vector-icons';
import { Directory, File, Paths } from 'expo-file-system';
import { useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import { ChartExpandModal } from '@/components/admin/chart-expand-modal';
import { CommissionAnalyticsModal } from '@/components/admin/commission-analytics-modal';
import { CustomizeDashboardModal } from '@/components/admin/customize-dashboard-modal';
import { gradientFor } from '@/components/admin/gradients';
import { Brand, BrandFonts, DONUT_COLORS } from '@/constants/brand';
import { useAuth } from '@/contexts/auth-context';
import {
  AdminDashboardFilters,
  AdminDashboardResponse,
  DashboardActivityType,
  DashboardExportFormat,
  DashboardExportReportType,
  DashboardStatDetailRow,
  DashboardStatKey,
  DashboardDateRange,
} from '@/services/api';
import { getAdminDashboard, getDashboardExportUrl } from '@/services/dashboard';
import {
  DashboardPanelKey,
  DashboardPanelPrefs,
  loadDashboardPanelPrefs,
  saveDashboardPanelPrefs,
} from '@/utils/dashboard-panel-prefs';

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
  commission: {
    label: 'Commission',
    icon: 'wallet-outline',
    accent: Brand.gold2,
    bg: Brand.goldLight,
    modalTitle: 'Commission',
    modalSub: 'Confirmed bookings earning commission in the selected period',
  },
};

const ACTIVITY_META: Record<DashboardActivityType, { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = {
  booking: { icon: 'briefcase-outline', color: Brand.teal2, bg: Brand.tealLight },
  payment: { icon: 'card-outline', color: Brand.gold2, bg: Brand.goldLight },
  client: { icon: 'person-outline', color: Brand.navy, bg: 'rgba(13,59,102,0.08)' },
  review: { icon: 'star-outline', color: Brand.coral2, bg: Brand.coralLight },
};

const EXPORT_REPORT_TYPE_OPTIONS: { key: DashboardExportReportType; label: string }[] = [
  { key: 'dashboard_summary', label: 'Dashboard Summary' },
  { key: 'booking_report', label: 'Booking Report' },
  { key: 'revenue_report', label: 'Revenue Report' },
  { key: 'commission_report', label: 'Commission Report' },
  { key: 'customer_report', label: 'Customer Report' },
  { key: 'destination_analytics', label: 'Destination Analytics' },
];

const EXPORT_FORMAT_OPTIONS: { key: DashboardExportFormat; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'pdf', label: 'PDF', icon: 'document-text-outline' },
  { key: 'xlsx', label: 'Excel (.xlsx)', icon: 'grid-outline' },
  { key: 'csv', label: 'CSV', icon: 'list-outline' },
];

const EXPORT_MIME_TYPES: Record<DashboardExportFormat, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
};

function statusBadgeStyle(status: string): { bg: string; fg: string } {
  const s = status.toLowerCase();
  if (s === 'confirmed' || s === 'fully paid') return { bg: '#e7f9f3', fg: '#12946f' };
  if (s === 'completed') return { bg: '#eaf1fb', fg: Brand.navy };
  if (s === 'pending' || s === 'partially paid') return { bg: '#fff5e0', fg: Brand.gold2 };
  if (s === 'cancelled' || s === 'late') return { bg: '#fdeaea', fg: Brand.coral2 };
  return { bg: Brand.tealLight, fg: Brand.teal2 };
}

/** A-Z country code -> Unicode regional-indicator flag emoji, computed algorithmically (no lookup table to maintain). */
function flagEmoji(code: string): string {
  return code
    .toUpperCase()
    .replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}

function peso(n: number): string {
  return '₱' + Math.round(n).toLocaleString();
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

function PanelInsight({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <View style={styles.insightBox}>
      <Ionicons name="location-outline" size={13} color={Brand.gold2} />
      <Text style={styles.insightText}>{text}</Text>
    </View>
  );
}

function PanelHeader({
  title,
  subtitle,
  onExpand,
}: {
  title: string;
  subtitle: string;
  onExpand?: () => void;
}) {
  return (
    <View style={styles.panelHeaderRow}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.panelTitle}>{title}</Text>
        <Text style={styles.panelSub}>{subtitle}</Text>
      </View>
      {onExpand && (
        <Pressable style={styles.expandBtn} onPress={onExpand} hitSlop={6}>
          <Ionicons name="expand-outline" size={15} color={Brand.muted} />
        </Pressable>
      )}
    </View>
  );
}

export default function AdminDashboardScreen() {
  const { user } = useAuth();
  const firstName = (user?.name ?? 'Admin').split(' ')[0];

  const [filters, setFilters] = useState<AdminDashboardFilters>({ dateRange: 'this_month' });
  const [data, setData] = useState<AdminDashboardResponse | null>(null);
  const [activeModalKey, setActiveModalKey] = useState<DashboardStatKey | null>(null);
  const [panelWidth, setPanelWidth] = useState(0);

  const [panelPrefs, setPanelPrefs] = useState<DashboardPanelPrefs | null>(null);
  const [customizeModalVisible, setCustomizeModalVisible] = useState(false);
  const [commissionModalVisible, setCommissionModalVisible] = useState(false);
  const [expandedPanel, setExpandedPanel] = useState<DashboardPanelKey | null>(null);
  const [reviewsRatingModal, setReviewsRatingModal] = useState<number | null>(null);
  const [heatmapTip, setHeatmapTip] = useState<string | null>(null);
  const heatmapTipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportReportType, setExportReportType] = useState<DashboardExportReportType>('dashboard_summary');
  const [exportFormat, setExportFormat] = useState<DashboardExportFormat>('pdf');
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeRawData, setIncludeRawData] = useState(true);
  const [generatingReport, setGeneratingReport] = useState(false);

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

  useFocusEffect(
    useCallback(() => {
      if (!panelPrefs) {
        loadDashboardPanelPrefs().then(setPanelPrefs);
      }
    }, [panelPrefs]),
  );

  const onPanelLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== panelWidth) setPanelWidth(w);
  };

  const resetFilters = () => setFilters({ dateRange: 'this_month' });

  const openStatModal = (key: DashboardStatKey) => {
    if (key === 'commission') {
      setCommissionModalVisible(true);
    } else {
      setActiveModalKey(key);
    }
  };

  const openExportModal = (presetReportType?: DashboardExportReportType) => {
    setExportReportType(presetReportType ?? 'dashboard_summary');
    setExportFormat('pdf');
    setIncludeCharts(true);
    setIncludeRawData(true);
    setExportModalVisible(true);
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    try {
      const url = await getDashboardExportUrl({
        reportType: exportReportType,
        format: exportFormat,
        dateRange: filters.dateRange ?? 'this_month',
        destination: filters.destination,
        tourId: filters.tourId,
        bookingStatus: filters.bookingStatus,
        paymentStatus: filters.paymentStatus,
        includeCharts,
        includeRawData,
      });
      const file = await File.downloadFileAsync(url, new Directory(Paths.cache), { idempotent: true });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: EXPORT_MIME_TYPES[exportFormat], dialogTitle: 'Analytics Report' });
      } else {
        Alert.alert('Report saved', `Saved to ${file.uri}`);
      }
      setExportModalVisible(false);
    } catch (e) {
      Alert.alert('Could not generate report', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setGeneratingReport(false);
    }
  };

  const onHeatmapCellPress = (dayIdx: number, hourIdx: number, count: number) => {
    if (!data) return;
    if (heatmapTipTimer.current) clearTimeout(heatmapTipTimer.current);
    const day = data.bookingHeatmap.dayLabels[dayIdx];
    setHeatmapTip(`${day}, ${hourIdx * 2}:00–${hourIdx * 2 + 2}:00: ${count} booking${count === 1 ? '' : 's'}`);
    heatmapTipTimer.current = setTimeout(() => setHeatmapTip(null), 3000);
  };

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
  const countryMax = Math.max(1, ...(data?.bookingsByCountry ?? []).map((c) => c.bookings));
  const dateRangeLabel = DATE_RANGE_OPTIONS.find((o) => o.value === (filters.dateRange ?? 'this_month'))?.label ?? 'This Month';

  // ── One render function per customizable panel, keyed identically to panelInsights / DashboardPanelKey, so Customize Dashboard's saved order/visibility can drive a plain array render instead of a fixed JSX sequence. ──
  const panelRenderers: Record<DashboardPanelKey, () => React.ReactNode> = data
    ? {
        bookingTrends: () => (
          <View key="bookingTrends" style={styles.panel} onLayout={onPanelLayout}>
            <PanelHeader
              title="Booking Trends"
              subtitle={`${data.bookingTrends.granularity === 'monthly' ? 'Monthly' : 'Daily'} booking trends for ${dateRangeLabel.toLowerCase()}`}
              onExpand={data.bookingTrends.labels.length > 1 ? () => setExpandedPanel('bookingTrends') : undefined}
            />
            <PanelInsight text={data.panelInsights.bookingTrends} />
            {data.bookingTrends.labels.length > 1 ? (
              <LineChart
                width={panelWidth}
                labels={data.bookingTrends.labels}
                series={[{ data: data.bookingTrends.bookings, color: Brand.teal, label: 'Bookings' }]}
              />
            ) : (
              <Text style={styles.emptyText}>Not enough data in this range.</Text>
            )}
          </View>
        ),

        destinations: () => (
          <View key="destinations" style={styles.panel}>
            <PanelHeader title="Destination Popularity" subtitle="Top performing destinations" />
            <PanelInsight text={data.panelInsights.destinations} />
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
        ),

        heatmap: () => (
          <View key="heatmap" style={styles.panel}>
            <PanelHeader title="Bookings Heatmap" subtitle="Busiest days of the week" />
            <PanelInsight text={data.panelInsights.heatmap} />
            <Heatmap
              dayLabels={data.bookingHeatmap.dayLabels}
              matrix={data.bookingHeatmap.matrix}
              max={data.bookingHeatmap.max}
              onCellPress={onHeatmapCellPress}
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
            {heatmapTip && <Text style={styles.heatmapTipText}>{heatmapTip}</Text>}
          </View>
        ),

        peakHours: () => (
          <View key="peakHours" style={styles.panel}>
            <PanelHeader
              title="Peak Booking Hours"
              subtitle="Most active booking times"
              onExpand={() => setExpandedPanel('peakHours')}
            />
            <PanelInsight text={data.panelInsights.peakHours} />
            <BarChart
              width={panelWidth}
              labels={data.peakHours.labels.filter((_, i) => i % 3 === 0)}
              values={data.peakHours.bookings}
              tooltipFormatter={(i, _label, v) => [data.peakHours.labels[i], `${v} booking${v === 1 ? '' : 's'}`]}
            />
          </View>
        ),

        revenue: () =>
          !data.moneyRestricted && (
            <View key="revenue" style={styles.panel}>
              <PanelHeader
                title="Revenue Breakdown"
                subtitle="Where your revenue comes from"
                onExpand={() => setExpandedPanel('revenue')}
              />
              <PanelInsight text={data.panelInsights.revenue} />
              <View style={styles.donutWrap}>
                <DonutChart
                  slices={data.revenueBreakdown.map((r, i) => ({ value: r.value, color: DONUT_COLORS[i % DONUT_COLORS.length], label: r.name }))}
                  centerValue={data.revenueTotalLabel}
                  centerLabel="Total Revenue"
                  tooltipFormatter={(s, pct) => [s.label ?? 'Revenue', `${peso(s.value)} (${pct}%)`]}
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
          ),

        bookingStatus: () => (
          <View key="bookingStatus" style={styles.panel}>
            <PanelHeader
              title="Booking Status"
              subtitle="Overview of all bookings"
              onExpand={() => setExpandedPanel('bookingStatus')}
            />
            <PanelInsight text={data.panelInsights.bookingStatus} />
            <View style={styles.donutWrap}>
              <DonutChart
                slices={data.bookingStatusRows.map((r, i) => ({ value: r.value, color: DONUT_COLORS[i % DONUT_COLORS.length], label: r.name }))}
                centerValue={String(data.bookingStatusTotal)}
                centerLabel="Total"
                tooltipFormatter={(s, pct) => [s.label ?? 'Status', `${s.value} (${pct}%)`]}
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
        ),

        bookingsMap: () => (
          <View key="bookingsMap" style={styles.panel}>
            <PanelHeader title="Bookings by Destination" subtitle="Geographic distribution of bookings" />
            <PanelInsight text={data.panelInsights.bookingsMap} />
            {data.bookingsByCountry.length === 0 ? (
              <Text style={styles.emptyText}>No bookings in this range.</Text>
            ) : (
              [...data.bookingsByCountry]
                .sort((a, b) => b.bookings - a.bookings)
                .map((c, i) => (
                  <View key={c.code} style={[styles.destRow, i === data.bookingsByCountry.length - 1 && styles.rowLast]}>
                    <View style={styles.destRank}>
                      <Text style={styles.destRankText}>{i + 1}</Text>
                    </View>
                    <Text style={styles.countryFlag}>{flagEmoji(c.code)}</Text>
                    <View style={styles.destInfo}>
                      <Text style={styles.destName} numberOfLines={1}>
                        {c.name}
                      </Text>
                      <Text style={styles.destCount}>{c.bookings} Bookings</Text>
                    </View>
                    <View style={styles.destBarTrack}>
                      <View style={[styles.destBarFill, { width: `${Math.round((c.bookings / countryMax) * 100)}%`, backgroundColor: Brand.navy }]} />
                    </View>
                    {!data.moneyRestricted && <Text style={styles.countryRevenue}>{peso(c.revenue)}</Text>}
                  </View>
                ))
            )}
          </View>
        ),

        reviews: () => (
          <View key="reviews" style={styles.panel}>
            <PanelHeader
              title="Reviews"
              subtitle="Rating distribution for this period"
              onExpand={data.reviewsData.total > 0 ? () => setExpandedPanel('reviews') : undefined}
            />
            <PanelInsight text={data.panelInsights.reviews} />
            {data.reviewsData.total === 0 ? (
              <Text style={styles.emptyText}>No reviews in this range.</Text>
            ) : (
              <>
                <View style={styles.reviewsHeaderRow}>
                  <Text style={styles.reviewsAverage}>{data.reviewsData.average}</Text>
                  <View>
                    <Text style={styles.reviewsStars}>{'★'.repeat(Math.round(data.reviewsData.average))}{'☆'.repeat(5 - Math.round(data.reviewsData.average))}</Text>
                    <Text style={styles.reviewsCount}>{data.reviewsData.total} review{data.reviewsData.total !== 1 ? 's' : ''} this period</Text>
                  </View>
                </View>
                {[5, 4, 3, 2, 1].map((rating, i) => {
                  const count = data.reviewsData.counts[i];
                  const pct = data.reviewsData.total > 0 ? Math.round((count / data.reviewsData.total) * 100) : 0;
                  return (
                    <Pressable
                      key={rating}
                      style={styles.reviewBarRow}
                      disabled={count === 0}
                      onPress={() => setReviewsRatingModal(rating)}>
                      <Text style={styles.reviewBarLabel}>{rating} ★</Text>
                      <View style={styles.barTrack}>
                        <View style={[styles.barFill, { width: `${pct}%`, backgroundColor: Brand.gold }]} />
                      </View>
                      <Text style={styles.reviewBarCount}>{count}</Text>
                    </Pressable>
                  );
                })}
              </>
            )}
          </View>
        ),

        revenueVsCommission: () =>
          !data.moneyRestricted && (
            <View key="revenueVsCommission" style={styles.panel} onLayout={onPanelLayout}>
              <PanelHeader
                title="Revenue vs Commission Profit"
                subtitle="See what you actually earn, not just what you sell"
                onExpand={data.revenueVsCommission.labels.length > 1 ? () => setExpandedPanel('revenueVsCommission') : undefined}
              />
              <PanelInsight text={data.panelInsights.revenueVsCommission} />
              {data.revenueVsCommission.labels.length > 1 ? (
                <>
                  <View style={styles.rvcLegendRow}>
                    <LegendDot color={Brand.gold} label="Revenue" />
                    <LegendDot color={Brand.lavender} label="Commission" />
                    <LegendDot color={Brand.teal} label="Net Profit" dashed />
                  </View>
                  <LineChart
                    width={panelWidth}
                    labels={data.revenueVsCommission.labels}
                    series={[
                      { data: data.revenueVsCommission.revenue, color: Brand.gold, label: 'Revenue' },
                      { data: data.revenueVsCommission.commission, color: Brand.lavender, label: 'Commission' },
                      { data: data.revenueVsCommission.netProfit, color: Brand.teal, dashed: true, label: 'Net Profit' },
                    ]}
                    tooltipFormatter={(i, label, s) => [
                      label,
                      `Revenue: ${peso(s[0].data[i])}`,
                      `Commission: ${peso(s[1].data[i])}`,
                      `Net Profit: ${peso(s[2].data[i])}`,
                    ]}
                  />
                </>
              ) : (
                <Text style={styles.emptyText}>Not enough data in this range.</Text>
              )}
            </View>
          ),
      }
    : ({} as Record<DashboardPanelKey, () => React.ReactNode>);

  const orderedPanels = panelPrefs
    ? panelPrefs.order.filter((k) => !panelPrefs.hidden.includes(k))
    : (['bookingTrends', 'destinations', 'heatmap', 'peakHours', 'revenue', 'bookingStatus', 'bookingsMap', 'reviews', 'revenueVsCommission'] as DashboardPanelKey[]);

  const expandContent = data && expandedPanel ? getExpandContent(expandedPanel, data, dateRangeLabel) : null;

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
          valueLabel={dateRangeLabel}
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

      <View style={styles.actionBar}>
        <Pressable style={styles.btnNavy} onPress={() => openExportModal()}>
          <Ionicons name="download-outline" size={15} color={Brand.white} />
          <Text style={styles.btnNavyText}>Export Report</Text>
        </Pressable>
        <Pressable style={styles.btnOutline} onPress={() => setCustomizeModalVisible(true)}>
          <Ionicons name="options-outline" size={15} color={Brand.navy} />
          <Text style={styles.btnOutlineText}>Customize</Text>
        </Pressable>
      </View>

      {data === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 32 }} />
      ) : (
        <>
          {/* STAT ROW */}
          <View style={styles.statGrid}>
            {(Object.keys(STAT_META) as DashboardStatKey[])
              .filter((key) => !data.moneyRestricted || (key !== 'totalSales' && key !== 'commission'))
              .map((key) => {
              const meta = STAT_META[key];
              const stat = data.stats[key];
              return (
                <Pressable key={key} style={styles.statCard} onPress={() => openStatModal(key)}>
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

          {orderedPanels.map((key) => panelRenderers[key]?.())}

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
            <Text style={styles.panelSub}>See what&apos;s happening in your business</Text>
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

      {data && (
        <CommissionAnalyticsModal
          visible={commissionModalVisible}
          onClose={() => setCommissionModalVisible(false)}
          summary={data.commissionSummary}
          trend={data.commissionTrend}
          byPackage={data.commissionByPackage}
          byDestination={data.commissionByDestination}
          table={data.commissionTable}
          onExportCommissionReport={() => openExportModal('commission_report')}
        />
      )}

      {panelPrefs && (
        <CustomizeDashboardModal
          visible={customizeModalVisible}
          onClose={() => setCustomizeModalVisible(false)}
          prefs={panelPrefs}
          onApply={(next) => {
            setPanelPrefs(next);
            saveDashboardPanelPrefs(next);
          }}
        />
      )}

      {expandContent && (
        <ChartExpandModal
          visible={!!expandedPanel}
          onClose={() => setExpandedPanel(null)}
          title={expandContent.title}
          subtitle={expandContent.subtitle}
          renderChart={expandContent.render}
        />
      )}

      {/* REVIEWS-BY-RATING MODAL */}
      <Modal visible={reviewsRatingModal !== null} transparent animationType="fade" onRequestClose={() => setReviewsRatingModal(null)}>
        <Pressable style={styles.modalOverlay} onPress={() => setReviewsRatingModal(null)}>
          <Pressable style={styles.reviewsModalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHdr}>
              <Text style={styles.modalHdrTitle}>{reviewsRatingModal} ★ Reviews</Text>
              <Pressable style={styles.modalClose} onPress={() => setReviewsRatingModal(null)} hitSlop={6}>
                <Ionicons name="close" size={16} color={Brand.muted} />
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {(data?.reviewsData.byRating[String(reviewsRatingModal ?? 5) as '1' | '2' | '3' | '4' | '5'] ?? []).map((rv, i) => (
                <View key={i} style={styles.reviewItem}>
                  <Text style={styles.reviewItemName}>{rv.reviewer}</Text>
                  <Text style={styles.reviewItemMeta}>
                    {rv.destination} · {rv.date}
                  </Text>
                  <Text style={styles.reviewItemText}>{rv.text}</Text>
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* EXPORT ANALYTICS REPORT MODAL */}
      <Modal visible={exportModalVisible} transparent animationType="fade" onRequestClose={() => setExportModalVisible(false)}>
        <Pressable style={styles.modalOverlay} onPress={() => setExportModalVisible(false)}>
          <Pressable style={styles.exportModalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHdr}>
              <View style={[styles.modalHdrIco, { backgroundColor: Brand.tealLight }]}>
                <Ionicons name="download-outline" size={18} color={Brand.teal2} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.modalHdrTitle}>Export Analytics Report</Text>
                <Text style={styles.modalHdrSub}>Uses your currently selected dashboard filters</Text>
              </View>
              <Pressable style={styles.modalClose} onPress={() => setExportModalVisible(false)} hitSlop={6}>
                <Ionicons name="close" size={16} color={Brand.muted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Report Type</Text>
              <View style={styles.reportTypeGrid}>
                {EXPORT_REPORT_TYPE_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={[styles.reportTypeOpt, exportReportType === opt.key && styles.reportTypeOptSel]}
                    onPress={() => setExportReportType(opt.key)}>
                    <Ionicons
                      name={exportReportType === opt.key ? 'radio-button-on' : 'radio-button-off'}
                      size={15}
                      color={exportReportType === opt.key ? Brand.teal2 : Brand.muted}
                    />
                    <Text style={[styles.reportTypeOptText, exportReportType === opt.key && styles.reportTypeOptTextSel]} numberOfLines={1}>
                      {opt.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Export Format</Text>
              <View style={styles.formatRow}>
                {EXPORT_FORMAT_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={[styles.formatOpt, exportFormat === opt.key && styles.formatOptSel]}
                    onPress={() => setExportFormat(opt.key)}>
                    <Ionicons name={opt.icon} size={17} color={exportFormat === opt.key ? Brand.teal2 : Brand.muted} />
                    <Text style={[styles.formatOptText, exportFormat === opt.key && styles.formatOptTextSel]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Date Range & Filters</Text>
              <View style={styles.filtersSummaryBox}>
                <Text style={styles.filtersSummaryText}>Date Range: {dateRangeLabel}</Text>
                {!!filters.destination && <Text style={styles.filtersSummaryText}>Destination: {filters.destination}</Text>}
                {!!filters.bookingStatus && <Text style={styles.filtersSummaryText}>Booking Status: {filters.bookingStatus}</Text>}
                {!!filters.paymentStatus && <Text style={styles.filtersSummaryText}>Payment Status: {filters.paymentStatus}</Text>}
              </View>

              <Pressable style={styles.checkboxRow} onPress={() => setIncludeCharts((v) => !v)}>
                <Ionicons name={includeCharts ? 'checkbox' : 'square-outline'} size={20} color={includeCharts ? Brand.teal : Brand.muted} />
                <Text style={styles.checkboxLabel}>Include Charts</Text>
              </Pressable>
              <Pressable style={styles.checkboxRow} onPress={() => setIncludeRawData((v) => !v)}>
                <Ionicons name={includeRawData ? 'checkbox' : 'square-outline'} size={20} color={includeRawData ? Brand.teal : Brand.muted} />
                <Text style={styles.checkboxLabel}>Include Raw Data</Text>
              </Pressable>

              <Pressable
                style={[styles.btnGenerate, generatingReport && { opacity: 0.7 }]}
                onPress={handleGenerateReport}
                disabled={generatingReport}>
                {generatingReport ? (
                  <ActivityIndicator color={Brand.white} size="small" />
                ) : (
                  <Text style={styles.btnGenerateText}>Generate Report</Text>
                )}
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </AdminShell>
  );
}

function LegendDot({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <View style={styles.legendDotRow}>
      <View style={[styles.legendDot, { backgroundColor: dashed ? 'transparent' : color, borderColor: color, borderWidth: dashed ? 2 : 0, borderStyle: dashed ? 'dashed' : 'solid' }]} />
      <Text style={styles.legendDotLabel}>{label}</Text>
    </View>
  );
}

/** Builds the {title, subtitle, render} triple the ChartExpandModal needs for a given panel key — only panels with a real chart (not the ranked-list ones) offer this. */
function getExpandContent(
  key: DashboardPanelKey,
  data: AdminDashboardResponse,
  dateRangeLabel: string,
): { title: string; subtitle?: string; render: (width: number) => React.ReactNode } | null {
  switch (key) {
    case 'bookingTrends':
      return {
        title: 'Booking Trends',
        subtitle: `${data.bookingTrends.granularity === 'monthly' ? 'Monthly' : 'Daily'} booking trends for ${dateRangeLabel.toLowerCase()}`,
        render: (w) => (
          <LineChart width={w} labels={data.bookingTrends.labels} series={[{ data: data.bookingTrends.bookings, color: Brand.teal, label: 'Bookings' }]} />
        ),
      };
    case 'peakHours':
      return {
        title: 'Peak Booking Hours',
        subtitle: 'Most active booking times',
        render: (w) => (
          <BarChart
            width={w}
            labels={data.peakHours.labels.filter((_, i) => i % 3 === 0)}
            values={data.peakHours.bookings}
            tooltipFormatter={(i, _l, v) => [data.peakHours.labels[i], `${v} booking${v === 1 ? '' : 's'}`]}
          />
        ),
      };
    case 'revenue':
      return {
        title: 'Revenue Breakdown',
        subtitle: 'Where your revenue comes from',
        render: () => (
          <DonutChart
            size={220}
            thickness={26}
            slices={data.revenueBreakdown.map((r, i) => ({ value: r.value, color: DONUT_COLORS[i % DONUT_COLORS.length], label: r.name }))}
            centerValue={data.revenueTotalLabel}
            centerLabel="Total Revenue"
            tooltipFormatter={(s, pct) => [s.label ?? 'Revenue', `${peso(s.value)} (${pct}%)`]}
          />
        ),
      };
    case 'bookingStatus':
      return {
        title: 'Booking Status',
        subtitle: 'Overview of all bookings',
        render: () => (
          <DonutChart
            size={220}
            thickness={26}
            slices={data.bookingStatusRows.map((r, i) => ({ value: r.value, color: DONUT_COLORS[i % DONUT_COLORS.length], label: r.name }))}
            centerValue={String(data.bookingStatusTotal)}
            centerLabel="Total"
            tooltipFormatter={(s, pct) => [s.label ?? 'Status', `${s.value} (${pct}%)`]}
          />
        ),
      };
    case 'reviews':
      return {
        title: 'Reviews',
        subtitle: `${data.reviewsData.average} ★ average from ${data.reviewsData.total} reviews`,
        render: (w) => (
          <BarChart
            width={w}
            labels={['5★', '4★', '3★', '2★', '1★']}
            values={data.reviewsData.counts}
            color={Brand.gold}
            tooltipFormatter={(i, label, v) => [label, `${v} review${v === 1 ? '' : 's'}`]}
          />
        ),
      };
    case 'revenueVsCommission':
      return {
        title: 'Revenue vs Commission Profit',
        subtitle: 'See what you actually earn, not just what you sell',
        render: (w) => (
          <LineChart
            width={w}
            labels={data.revenueVsCommission.labels}
            series={[
              { data: data.revenueVsCommission.revenue, color: Brand.gold, label: 'Revenue' },
              { data: data.revenueVsCommission.commission, color: Brand.lavender, label: 'Commission' },
              { data: data.revenueVsCommission.netProfit, color: Brand.teal, dashed: true, label: 'Net Profit' },
            ]}
            tooltipFormatter={(i, label, s) => [label, `Revenue: ${peso(s[0].data[i])}`, `Commission: ${peso(s[1].data[i])}`, `Net Profit: ${peso(s[2].data[i])}`]}
          />
        ),
      };
    default:
      return null;
  }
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
  actionBar: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
    marginBottom: 4,
  },
  btnNavy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Brand.navy,
  },
  btnNavyText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.white,
  },
  btnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
  },
  btnOutlineText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.navy,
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
  panelHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  expandBtn: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: Brand.border,
    alignItems: 'center',
    justifyContent: 'center',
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
  insightBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: Brand.goldLight,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginBottom: 10,
  },
  insightText: {
    flex: 1,
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10.5,
    color: Brand.navy,
    lineHeight: 14,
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
  countryFlag: {
    fontSize: 22,
    width: 32,
    textAlign: 'center',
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
  countryRevenue: {
    width: 66,
    textAlign: 'right',
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    color: Brand.navy,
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
  heatmapTipText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10.5,
    color: Brand.navy,
    textAlign: 'center',
    marginTop: 8,
    backgroundColor: Brand.tealLight,
    borderRadius: 8,
    paddingVertical: 6,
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
  reviewsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 12,
  },
  reviewsAverage: {
    fontFamily: BrandFonts.heading,
    fontSize: 30,
    color: Brand.navy,
  },
  reviewsStars: {
    fontSize: 15,
    color: Brand.gold,
  },
  reviewsCount: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 2,
  },
  reviewBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  reviewBarLabel: {
    width: 32,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: '#eef2f5',
    borderRadius: 10,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 10,
  },
  reviewBarCount: {
    width: 20,
    textAlign: 'right',
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  rvcLegendRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 6,
  },
  legendDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  legendDotLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 9.5,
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
  reviewsModalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '76%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 16,
  },
  reviewItem: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  reviewItemName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  reviewItemMeta: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    marginTop: 1,
    marginBottom: 4,
  },
  reviewItemText: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.navy,
    lineHeight: 16,
  },
  exportModalCard: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '88%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 16,
  },
  fieldLabel: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginTop: 10,
    marginBottom: 6,
  },
  reportTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  reportTypeOpt: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 9,
  },
  reportTypeOptSel: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  reportTypeOptText: {
    flex: 1,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.muted,
  },
  reportTypeOptTextSel: {
    color: Brand.teal2,
  },
  formatRow: {
    flexDirection: 'row',
    gap: 8,
  },
  formatOpt: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 4,
  },
  formatOptSel: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  formatOptText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.muted,
  },
  formatOptTextSel: {
    color: Brand.teal2,
  },
  filtersSummaryBox: {
    backgroundColor: Brand.tealLight,
    borderRadius: 8,
    padding: 10,
    gap: 2,
  },
  filtersSummaryText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11.5,
    color: Brand.navy,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  checkboxLabel: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 13,
    color: Brand.navy,
  },
  btnGenerate: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Brand.teal,
    borderRadius: 10,
    paddingVertical: 13,
    marginTop: 20,
    marginBottom: 4,
  },
  btnGenerateText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.white,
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
