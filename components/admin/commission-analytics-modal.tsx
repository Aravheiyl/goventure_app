import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { LayoutChangeEvent, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { DonutChart, LineChart } from '@/components/admin/charts';
import { Brand, BrandFonts, DONUT_COLORS } from '@/constants/brand';
import { CommissionSummary, DashboardBreakdownSlice, DashboardCommissionTableRow } from '@/services/api';
import { availableTrendGranularities, bucketCommissionTrend, TrendGranularity } from '@/utils/bucket-commission-trend';

const GRANULARITY_LABELS: Record<TrendGranularity, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
};

const PAGE_SIZE = 10;
type SortKey = 'date' | 'commission' | 'amount';
type TypeFilter = 'all' | 'charter' | 'personalized';

function peso(n: number): string {
  return '₱' + Math.round(n).toLocaleString();
}

export function CommissionAnalyticsModal({
  visible,
  onClose,
  summary,
  trend,
  byPackage,
  byDestination,
  table,
  onExportCommissionReport,
}: {
  visible: boolean;
  onClose: () => void;
  summary: CommissionSummary;
  trend: { labels: string[]; values: number[]; granularity: 'daily' | 'monthly' };
  byPackage: DashboardBreakdownSlice[];
  byDestination: DashboardBreakdownSlice[];
  table: DashboardCommissionTableRow[];
  onExportCommissionReport: () => void;
}) {
  const [panelWidth, setPanelWidth] = useState(0);
  const [granularity, setGranularity] = useState<TrendGranularity>('monthly');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);

  const options = availableTrendGranularities(trend.granularity);

  useEffect(() => {
    if (visible) {
      setGranularity(options.includes('monthly') ? 'monthly' : options[0]);
      setSearch('');
      setTypeFilter('all');
      setSortKey('date');
      setSortDir('desc');
      setPage(1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const bucketed = useMemo(
    () => bucketCommissionTrend(trend.labels, trend.values, trend.granularity, granularity),
    [trend, granularity],
  );

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = table.filter((r) => {
      if (typeFilter === 'charter' && r.bookingType !== 'Charter Flight') return false;
      if (typeFilter === 'personalized' && r.bookingType !== 'Personalized Trip') return false;
      if (q && !r.ref.toLowerCase().includes(q) && !r.customer.toLowerCase().includes(q) && !r.destination.toLowerCase().includes(q)) return false;
      return true;
    });
    rows = [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === 'date') cmp = a.bookingDateRaw - b.bookingDateRaw;
      else if (sortKey === 'commission') cmp = a.commissionRaw - b.commissionRaw;
      else cmp = a.bookingAmountRaw - b.bookingAmountRaw;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return rows;
  }, [table, search, typeFilter, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const onPanelLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== panelWidth) setPanelWidth(w);
  };

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.header}>
            <View style={styles.headerIco}>
              <Ionicons name="cash-outline" size={20} color={Brand.gold2} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.title}>Commission Analytics</Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                Charter (fixed per-passenger) + Personalized (admin-set) commission
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={8} style={styles.closeBtn}>
              <Ionicons name="close" size={18} color={Brand.muted} />
            </Pressable>
          </View>

          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false} onLayout={onPanelLayout}>
            <View style={styles.summaryGrid}>
              <SummaryCell label="Total Commission" value={peso(summary.total)} />
              <SummaryCell label="Charter Flight" value={peso(summary.charterTotal)} />
              <SummaryCell label="Personalized" value={peso(summary.personalizedTotal)} />
              <SummaryCell label="Avg / Booking" value={peso(summary.avgPerBooking)} />
              <SummaryCell label="Highest Booking" value={peso(summary.highestBooking)} />
            </View>

            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Commission Trend</Text>
              <View style={styles.granularityRow}>
                {options.map((g) => (
                  <Pressable
                    key={g}
                    style={[styles.granularityPill, granularity === g && styles.granularityPillActive]}
                    onPress={() => setGranularity(g)}>
                    <Text style={[styles.granularityPillText, granularity === g && styles.granularityPillTextActive]}>
                      {GRANULARITY_LABELS[g]}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            {bucketed.labels.length > 1 ? (
              <LineChart
                width={panelWidth}
                labels={bucketed.labels}
                series={[{ data: bucketed.values, color: Brand.gold2, label: 'Commission' }]}
                tooltipFormatter={(i, label, s) => [label, `Commission: ${peso(s[0].data[i])}`]}
              />
            ) : (
              <Text style={styles.emptyText}>Not enough data in this range.</Text>
            )}

            <Text style={styles.sectionTitle}>Commission by Package</Text>
            {byPackage.length === 0 ? (
              <Text style={styles.emptyText}>No confirmed bookings in this range.</Text>
            ) : (
              byPackage.map((row, i) => (
                <View key={row.name} style={styles.barRow}>
                  <Text style={styles.barLabel} numberOfLines={1}>
                    {row.name}
                  </Text>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${row.pct}%`, backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }]} />
                  </View>
                  <Text style={styles.barValue}>{peso(row.value)}</Text>
                </View>
              ))
            )}

            <Text style={styles.sectionTitle}>Commission by Destination</Text>
            {byDestination.length === 0 ? (
              <Text style={styles.emptyText}>No confirmed bookings in this range.</Text>
            ) : (
              <View style={styles.donutWrap}>
                <DonutChart
                  slices={byDestination.map((r, i) => ({ value: r.value, color: DONUT_COLORS[i % DONUT_COLORS.length], label: r.name }))}
                  centerValue={peso(byDestination.reduce((sum, r) => sum + r.value, 0))}
                  centerLabel="Total"
                />
                <View style={styles.donutLegend}>
                  {byDestination.map((r, i) => (
                    <View key={r.name} style={styles.donutLegendItem}>
                      <View style={[styles.donutLegendDot, { backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }]} />
                      <Text style={styles.donutLegendLabel} numberOfLines={1}>
                        {r.name}
                      </Text>
                      <Text style={styles.donutLegendValue}>
                        {r.pct}% · {peso(r.value)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            <Text style={styles.sectionTitle}>Commission Table</Text>
            <View style={styles.tableToolbar}>
              <View style={styles.searchWrap}>
                <Ionicons name="search" size={14} color={Brand.muted} style={{ marginRight: 6 }} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search by booking ref, customer, or destination…"
                  placeholderTextColor={Brand.muted}
                  value={search}
                  onChangeText={(v) => {
                    setSearch(v);
                    setPage(1);
                  }}
                />
              </View>
            </View>
            <View style={styles.typeFilterRow}>
              {(['all', 'charter', 'personalized'] as TypeFilter[]).map((t) => (
                <Pressable
                  key={t}
                  style={[styles.typeFilterPill, typeFilter === t && styles.typeFilterPillActive]}
                  onPress={() => {
                    setTypeFilter(t);
                    setPage(1);
                  }}>
                  <Text style={[styles.typeFilterPillText, typeFilter === t && styles.typeFilterPillTextActive]}>
                    {t === 'all' ? 'All Types' : t === 'charter' ? 'Charter' : 'Personalized'}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.sortRow}>
              <Text style={styles.sortLabel}>Sort by</Text>
              {(['date', 'commission', 'amount'] as SortKey[]).map((k) => (
                <Pressable key={k} style={styles.sortChip} onPress={() => toggleSort(k)}>
                  <Text style={[styles.sortChipText, sortKey === k && styles.sortChipTextActive]}>
                    {k === 'date' ? 'Date' : k === 'commission' ? 'Commission' : 'Amount'}
                  </Text>
                  {sortKey === k && <Ionicons name={sortDir === 'asc' ? 'arrow-up' : 'arrow-down'} size={11} color={Brand.teal2} />}
                </Pressable>
              ))}
            </View>

            {pageRows.length === 0 ? (
              <Text style={styles.emptyText}>No commission records found.</Text>
            ) : (
              pageRows.map((row) => (
                <View key={row.bookingId} style={styles.tableRow}>
                  <View style={styles.tableRowTop}>
                    <Text style={styles.tableRowRef}>{row.ref}</Text>
                    <Text style={styles.tableRowCommission}>{row.commission}</Text>
                  </View>
                  <Text style={styles.tableRowSub} numberOfLines={1}>
                    {row.customer} · {row.destination}
                  </Text>
                  <Text style={styles.tableRowSub2} numberOfLines={1}>
                    {row.package} · {row.commissionRate}
                  </Text>
                  <View style={styles.tableRowBottom}>
                    <Text style={styles.tableRowMeta}>
                      {row.bookingAmount} · {row.paymentStatus}
                    </Text>
                    <Text style={styles.tableRowMeta}>{row.bookingDate}</Text>
                  </View>
                </View>
              ))
            )}

            {filteredRows.length > 0 && (
              <View style={styles.paginationRow}>
                <Text style={styles.paginationText}>
                  {filteredRows.length} record{filteredRows.length !== 1 ? 's' : ''} · Page {currentPage} of {totalPages}
                </Text>
                <View style={styles.paginationBtns}>
                  <Pressable
                    style={[styles.pageBtn, currentPage <= 1 && styles.pageBtnDisabled]}
                    disabled={currentPage <= 1}
                    onPress={() => setPage((p) => Math.max(1, p - 1))}>
                    <Text style={styles.pageBtnText}>‹ Prev</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.pageBtn, currentPage >= totalPages && styles.pageBtnDisabled]}
                    disabled={currentPage >= totalPages}
                    onPress={() => setPage((p) => Math.min(totalPages, p + 1))}>
                    <Text style={styles.pageBtnText}>Next ›</Text>
                  </Pressable>
                </View>
              </View>
            )}

            <Pressable
              style={styles.exportLink}
              onPress={() => {
                onClose();
                onExportCommissionReport();
              }}>
              <Text style={styles.exportLinkText}>Export Commission Report</Text>
              <Ionicons name="download-outline" size={14} color={Brand.teal2} />
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function SummaryCell({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryCell}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(13,59,102,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '90%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 16,
  },
  scrollBody: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: '#eaedf0',
    marginBottom: 10,
  },
  headerIco: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: Brand.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: BrandFonts.heading,
    fontSize: 15.5,
    color: Brand.navy,
  },
  subtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    marginTop: 1,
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
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  summaryCell: {
    flexBasis: '31%',
    flexGrow: 1,
    backgroundColor: Brand.tealLight,
    borderRadius: 10,
    padding: 10,
    gap: 2,
  },
  summaryLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 8.5,
    color: Brand.muted,
    textTransform: 'uppercase',
  },
  summaryValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    marginBottom: 4,
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 13.5,
    color: Brand.navy,
    marginTop: 16,
    marginBottom: 6,
  },
  granularityRow: {
    flexDirection: 'row',
    gap: 4,
  },
  granularityPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#f4f6f8',
  },
  granularityPillActive: {
    backgroundColor: Brand.navy,
  },
  granularityPillText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
    color: Brand.muted,
  },
  granularityPillTextActive: {
    color: Brand.white,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    textAlign: 'center',
    paddingVertical: 12,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  barLabel: {
    width: 90,
    fontFamily: BrandFonts.bodyMedium,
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
  barValue: {
    width: 66,
    textAlign: 'right',
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  donutWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  donutLegend: {
    flex: 1,
    minWidth: 0,
    gap: 8,
  },
  donutLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  donutLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  donutLegendLabel: {
    flex: 1,
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  donutLegendValue: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
  },
  tableToolbar: {
    marginBottom: 8,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fafbfc',
    borderWidth: 1.5,
    borderColor: '#e0e6ec',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
  },
  searchInput: {
    flex: 1,
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.navy,
    padding: 0,
  },
  typeFilterRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  typeFilterPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#f4f6f8',
  },
  typeFilterPillActive: {
    backgroundColor: Brand.tealLight,
  },
  typeFilterPillText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.muted,
  },
  typeFilterPillTextActive: {
    color: Brand.teal2,
  },
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  sortLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginRight: 2,
  },
  sortChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  sortChipText: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10,
    color: Brand.muted,
  },
  sortChipTextActive: {
    color: Brand.teal2,
    fontFamily: BrandFonts.bodyBold,
  },
  tableRow: {
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
  },
  tableRowTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tableRowRef: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.navy,
  },
  tableRowCommission: {
    fontFamily: BrandFonts.heading,
    fontSize: 13,
    color: Brand.gold2,
  },
  tableRowSub: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 11,
    color: Brand.navy,
    marginTop: 3,
  },
  tableRowSub2: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    marginTop: 1,
  },
  tableRowBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  tableRowMeta: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
  },
  paginationRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 12,
  },
  paginationText: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  paginationBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  pageBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  pageBtnDisabled: {
    opacity: 0.4,
  },
  pageBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.navy,
  },
  exportLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    marginBottom: 4,
  },
  exportLinkText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.teal2,
  },
});
