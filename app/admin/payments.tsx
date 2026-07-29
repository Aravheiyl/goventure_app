import { Ionicons } from '@expo/vector-icons';
import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import {
  AdminPayment,
  PaymentMethodOption,
  PaymentsExportDateRange,
  PaymentsExportFormat,
  PaymentsExportStatus,
  PaymentsListResponse,
  PaymentTab,
} from '@/services/api';
import {
  createPaymentMethod,
  deletePaymentMethod,
  getPaymentProofUrl,
  getPaymentsExportUrl,
  listPayments,
  rejectPayment,
  verifyPayment,
} from '@/services/payments';
import { ensureMediaLibraryPermission } from '@/utils/media-permissions';

const METHOD_COLORS: Record<PaymentMethodOption['methodName'], string> = {
  GCash: '#0074D9',
  Maya: '#006B54',
  'Bank Transfer': '#5A189A',
};

function statusMeta(status: string): { bg: string; fg: string; label: string } {
  const s = status.toLowerCase();
  if (s === 'fully paid') return { bg: '#d1e7dd', fg: '#0a5c36', label: 'Fully Paid' };
  if (s === 'partially paid') return { bg: '#fde8cc', fg: '#7c4700', label: 'Partial' };
  if (s === 'rejected') return { bg: '#eceff1', fg: '#546069', label: 'Rejected' };
  if (s === 'late' || s === 'overdue') return { bg: '#f8d7da', fg: '#842029', label: 'Late' };
  return { bg: '#fff3cd', fg: '#856404', label: 'Pending' };
}

// Only a still-awaiting-review payment (pending/late/overdue) can be acted on —
// fully paid / partially paid / rejected are already-decided end states, same
// rule as the website's openReceiptModal().
function needsReview(status: string): boolean {
  return !['fully paid', 'partially paid', 'rejected'].includes(status.toLowerCase());
}

const TABS: { key: PaymentTab; label: string }[] = [
  { key: 'all', label: 'All Payments' },
  { key: 'pending', label: 'Pending' },
  { key: 'partial', label: 'Partial' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'rejected', label: 'Rejected' },
];

const MODE_FILTERS = ['All', 'GCash', 'Maya', 'Bank Transfer', 'Cash', 'Card'];

const METHOD_TYPE_OPTIONS: PaymentMethodOption['methodName'][] = ['GCash', 'Maya', 'Bank Transfer'];

const EXPORT_FORMAT_OPTIONS: { key: PaymentsExportFormat; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'pdf', label: 'PDF', icon: 'document-text-outline' },
  { key: 'xlsx', label: 'Excel (.xlsx)', icon: 'grid-outline' },
  { key: 'csv', label: 'CSV', icon: 'list-outline' },
];

const EXPORT_DATE_RANGE_OPTIONS: { key: PaymentsExportDateRange; label: string }[] = [
  { key: 'this_month', label: 'This Month' },
  { key: 'last_month', label: 'Last Month' },
  { key: 'this_year', label: 'This Year' },
  { key: 'last_7_days', label: 'Last 7 Days' },
  { key: 'last_30_days', label: 'Last 30 Days' },
  { key: 'all_time', label: 'All Time' },
];

const EXPORT_STATUS_OPTIONS: { key: PaymentsExportStatus; label: string }[] = [
  { key: 'all', label: 'All Statuses' },
  { key: 'fully_paid', label: 'Fully Paid' },
  { key: 'partial', label: 'Partially Paid' },
  { key: 'pending', label: 'Pending' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'rejected', label: 'Rejected' },
];

const EXPORT_MIME_TYPES: Record<PaymentsExportFormat, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv',
};

export default function AdminPaymentsScreen() {
  const [tab, setTab] = useState<PaymentTab>('all');
  const [query, setQuery] = useState('');
  const [modeFilter, setModeFilter] = useState('All');
  const [data, setData] = useState<PaymentsListResponse | null>(null);

  const [reviewPayment, setReviewPayment] = useState<AdminPayment | null>(null);
  const [proofUrl, setProofUrl] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const [addModalVisible, setAddModalVisible] = useState(false);
  const [methodType, setMethodType] = useState<PaymentMethodOption['methodName']>('GCash');
  const [accountName, setAccountName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [qrImageUri, setQrImageUri] = useState<string | null>(null);
  const [savingMethod, setSavingMethod] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const [exportModalVisible, setExportModalVisible] = useState(false);
  const [exportFormat, setExportFormat] = useState<PaymentsExportFormat>('pdf');
  const [exportDateRange, setExportDateRange] = useState<PaymentsExportDateRange>('this_month');
  const [exportStatus, setExportStatus] = useState<PaymentsExportStatus>('all');
  const [dateRangeMenuOpen, setDateRangeMenuOpen] = useState(false);
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [includeCharts, setIncludeCharts] = useState(true);
  const [includeRawData, setIncludeRawData] = useState(true);
  const [generatingReport, setGeneratingReport] = useState(false);

  const load = useCallback(() => {
    listPayments(tab)
      .then(setData)
      .catch(() => setData(null));
  }, [tab]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.payments ?? []).filter((p) => {
      if (modeFilter !== 'All' && p.payMode !== modeFilter) return false;
      if (q && !p.clientName.toLowerCase().includes(q) && !p.tourCode.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data, query, modeFilter]);

  const openReview = (payment: AdminPayment) => {
    setReviewPayment(payment);
    setRejectReason('');
    setProofUrl(null);
    if (payment.hasProof) {
      getPaymentProofUrl(payment.paymentId)
        .then(setProofUrl)
        .catch(() => {});
    }
  };

  const handleVerify = async () => {
    if (!reviewPayment) return;
    setActionLoading(true);
    try {
      await verifyPayment(reviewPayment.paymentId);
      setReviewPayment(null);
      load();
    } catch (e) {
      Alert.alert('Could not verify payment', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = () => {
    if (!reviewPayment) return;
    Alert.alert('Reject this payment?', 'It will stop counting toward the booking balance.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reject',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(true);
          try {
            await rejectPayment(reviewPayment.paymentId, rejectReason.trim() || undefined);
            setReviewPayment(null);
            load();
          } catch (e) {
            Alert.alert('Could not reject payment', e instanceof Error ? e.message : 'Please try again.');
          } finally {
            setActionLoading(false);
          }
        },
      },
    ]);
  };

  const openAddModal = () => {
    setMethodType('GCash');
    setAccountName('');
    setAccountNumber('');
    setQrImageUri(null);
    setAddModalVisible(true);
  };

  const pickQrImage = async () => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to choose a QR image.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    setQrImageUri(result.assets[0].uri);
  };

  const saveMethod = async () => {
    if (!accountName.trim()) {
      Alert.alert('Account name required', 'Please enter an account name for this payment method.');
      return;
    }
    if (!qrImageUri) {
      Alert.alert('QR image required', 'Please upload a QR code image.');
      return;
    }
    setSavingMethod(true);
    try {
      await createPaymentMethod({
        methodName: methodType,
        accountName: accountName.trim(),
        accountNumber: accountNumber.trim() || undefined,
        qrImageUri,
      });
      setAddModalVisible(false);
      load();
    } catch (e) {
      Alert.alert('Could not save payment method', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSavingMethod(false);
    }
  };

  const openExportModal = () => {
    setExportFormat('pdf');
    setExportDateRange('this_month');
    setExportStatus('all');
    setIncludeCharts(true);
    setIncludeRawData(true);
    setDateRangeMenuOpen(false);
    setStatusMenuOpen(false);
    setExportModalVisible(true);
  };

  const handleGenerateReport = async () => {
    setGeneratingReport(true);
    try {
      const url = await getPaymentsExportUrl({
        format: exportFormat,
        dateRange: exportDateRange,
        status: exportStatus,
        includeCharts,
        includeRawData,
      });
      const file = await File.downloadFileAsync(url, new Directory(Paths.cache), { idempotent: true });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: EXPORT_MIME_TYPES[exportFormat],
          dialogTitle: 'Payments Report',
        });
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

  const removeMethod = (method: PaymentMethodOption) => {
    Alert.alert('Remove this payment method?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          try {
            await deletePaymentMethod(method.id);
            load();
          } catch {
            Alert.alert('Could not remove payment method', 'Please try again.');
          }
        },
      },
    ]);
  };

  return (
    <AdminShell
      activeNav="payments"
      title="Payment Management"
      subtitle="Track, verify and manage all client payments in one place."
      variant="compact">
      {data === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 32 }} />
      ) : (
        <>
          <View style={styles.statGrid}>
            <StatCard
              bg={Brand.tealLight}
              icon="cash-outline"
              label="Total Sales"
              value={`₱${data.stats.totalSales.toLocaleString()}`}
              sub="All time total"
            />
            <StatCard
              bg="#e7f9f3"
              icon="checkmark-circle-outline"
              label="Paid Bookings"
              value={String(data.stats.paidCount)}
              sub="Fully paid"
            />
            <StatCard
              bg="#fff8e8"
              icon="time-outline"
              label="Pending Payments"
              value={String(data.stats.pendingCount)}
              sub="Awaiting verification"
            />
            <StatCard
              bg="#fef3f3"
              icon="alert-circle-outline"
              label="Overdue Payments"
              value={String(data.stats.overdueCount)}
              sub="Past due"
            />
          </View>

          <View style={styles.actionBar}>
            <Pressable style={styles.btnOutline} onPress={openExportModal}>
              <Ionicons name="download-outline" size={16} color={Brand.navy} />
              <Text style={styles.btnOutlineText}>Export Report</Text>
            </Pressable>
            <Pressable style={styles.btnCoral} onPress={openAddModal}>
              <Ionicons name="add" size={16} color={Brand.white} />
              <Text style={styles.btnCoralText}>Add Payment Method</Text>
            </Pressable>
          </View>

          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Payment Methods (QR)</Text>
            {data.paymentMethods.length === 0 ? (
              <Text style={styles.pmEmpty}>
                No payment methods yet. Tap &quot;Add Payment Method&quot; to upload a GCash, Maya, or Bank Transfer QR code.
              </Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pmRow}>
                {data.paymentMethods.map((m) => (
                  <View key={m.id} style={styles.pmCard}>
                    <Pressable style={styles.pmDel} onPress={() => removeMethod(m)} hitSlop={6}>
                      <Ionicons name="close" size={12} color="#b91c1c" />
                    </Pressable>
                    {m.qrImageUrl ? (
                      <Image source={{ uri: m.qrImageUrl }} style={styles.pmQrImage} />
                    ) : (
                      <View style={[styles.pmQr, { backgroundColor: `${METHOD_COLORS[m.methodName]}18` }]}>
                        <Ionicons name="qr-code-outline" size={38} color={METHOD_COLORS[m.methodName]} />
                      </View>
                    )}
                    <View style={[styles.methodBadge, { backgroundColor: METHOD_COLORS[m.methodName] }]}>
                      <Text style={styles.methodBadgeText}>{m.methodName}</Text>
                    </View>
                    <Text style={styles.pmAcct} numberOfLines={2}>
                      {m.accountName}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>

          <View style={styles.tabRow}>
            {TABS.map((t) => (
              <Pressable key={t.key} style={styles.tabItem} onPress={() => setTab(t.key)}>
                <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
                {tab === t.key && <View style={styles.tabUnderline} />}
              </Pressable>
            ))}
          </View>

          <View style={styles.searchRow}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search booking ref or client name…"
              placeholderTextColor={Brand.muted}
              value={query}
              onChangeText={setQuery}
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modeRow}>
            {MODE_FILTERS.map((m) => (
              <Pressable
                key={m}
                style={[styles.modePill, modeFilter === m && styles.modePillActive]}
                onPress={() => setModeFilter(m)}>
                <Text style={[styles.modePillText, modeFilter === m && styles.modePillTextActive]}>{m}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <Text style={styles.countLabel}>
            {filtered.length} payment{filtered.length !== 1 ? 's' : ''}
          </Text>

          {filtered.length === 0 ? (
            <Text style={styles.emptyText}>No payment records found.</Text>
          ) : (
            filtered.map((pay) => <PaymentCard key={pay.paymentId} payment={pay} onPress={() => openReview(pay)} />)
          )}
        </>
      )}

      {/* ADD PAYMENT METHOD MODAL */}
      <Modal visible={addModalVisible} transparent animationType="fade" onRequestClose={() => setAddModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setAddModalVisible(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Add Payment Method</Text>
              <Pressable onPress={() => setAddModalVisible(false)} hitSlop={6}>
                <Ionicons name="close" size={18} color={Brand.muted} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Method</Text>
            <View style={styles.typeRow}>
              {METHOD_TYPE_OPTIONS.map((opt) => (
                <Pressable
                  key={opt}
                  style={[styles.typeOpt, methodType === opt && styles.typeOptSel]}
                  onPress={() => setMethodType(opt)}>
                  <Text style={[styles.typeOptText, methodType === opt && styles.typeOptTextSel]}>{opt}</Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Account Name</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. GoVenture Travel & Tours"
              placeholderTextColor={Brand.muted}
              value={accountName}
              onChangeText={setAccountName}
            />

            <Text style={styles.fieldLabel}>Account Number (optional)</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="e.g. 0917 123 4567"
              placeholderTextColor={Brand.muted}
              value={accountNumber}
              onChangeText={setAccountNumber}
            />

            <Text style={styles.fieldLabel}>QR Code</Text>
            <Pressable style={styles.dropZone} onPress={pickQrImage}>
              {qrImageUri ? (
                <Image source={{ uri: qrImageUri }} style={styles.dropZonePreview} />
              ) : (
                <>
                  <Ionicons name="camera-outline" size={26} color={Brand.muted} />
                  <Text style={styles.dropZoneText}>Tap to upload a QR image</Text>
                  <Text style={styles.dropZoneSub}>JPG, PNG, WEBP · Max 5 MB</Text>
                </>
              )}
            </Pressable>

            <View style={styles.modalFooter}>
              <Pressable style={styles.btnCancel} onPress={() => setAddModalVisible(false)}>
                <Text style={styles.btnCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.btnSubmit} onPress={saveMethod} disabled={savingMethod}>
                {savingMethod ? (
                  <ActivityIndicator color={Brand.white} size="small" />
                ) : (
                  <Text style={styles.btnSubmitText}>Save Payment Method</Text>
                )}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* REVIEW PAYMENT RECEIPT MODAL */}
      <Modal visible={!!reviewPayment} transparent animationType="fade" onRequestClose={() => setReviewPayment(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setReviewPayment(null)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {reviewPayment && (
              <>
                <View style={styles.modalHeader}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={styles.modalTitle}>{reviewPayment.tourCode}</Text>
                    <View style={[styles.badge, { backgroundColor: statusMeta(reviewPayment.status).bg, alignSelf: 'flex-start', marginTop: 4 }]}>
                      <Text style={[styles.badgeText, { color: statusMeta(reviewPayment.status).fg }]}>
                        {statusMeta(reviewPayment.status).label}
                      </Text>
                    </View>
                  </View>
                  <Pressable onPress={() => setReviewPayment(null)} hitSlop={6}>
                    <Ionicons name="close" size={18} color={Brand.muted} />
                  </Pressable>
                </View>

                <View style={styles.reviewInfoGrid}>
                  <ReviewInfoRow label="Client" value={reviewPayment.clientName} />
                  <ReviewInfoRow label="Email" value={reviewPayment.clientEmail} />
                  <ReviewInfoRow label="Destination" value={reviewPayment.destination} />
                  <ReviewInfoRow label="Amount" value={`₱${reviewPayment.payAmount.toLocaleString()}`} />
                  <ReviewInfoRow label="Method" value={reviewPayment.payMode} />
                  <ReviewInfoRow
                    label="Date"
                    value={new Date(reviewPayment.paymentDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  />
                </View>

                <Text style={styles.fieldLabel}>Proof of Payment</Text>
                {proofUrl ? (
                  <Image source={{ uri: proofUrl }} style={styles.proofImage} resizeMode="contain" />
                ) : (
                  <View style={styles.noProofBox}>
                    <Ionicons name="image-outline" size={24} color={Brand.muted} />
                    <Text style={styles.noProofText}>No proof uploaded for this payment.</Text>
                  </View>
                )}

                {needsReview(reviewPayment.status) && (
                  <>
                    <Text style={styles.fieldLabel}>Rejection Reason (shown to client if rejected)</Text>
                    <TextInput
                      style={styles.modalInput}
                      placeholder="e.g. Receipt image is unreadable"
                      placeholderTextColor={Brand.muted}
                      value={rejectReason}
                      onChangeText={setRejectReason}
                    />
                    <View style={styles.modalFooter}>
                      <Pressable style={styles.btnReject} onPress={handleReject} disabled={actionLoading}>
                        <Text style={styles.btnRejectText}>Reject</Text>
                      </Pressable>
                      <Pressable style={styles.btnSubmit} onPress={handleVerify} disabled={actionLoading}>
                        {actionLoading ? (
                          <ActivityIndicator color={Brand.white} size="small" />
                        ) : (
                          <Text style={styles.btnSubmitText}>Confirm Payment</Text>
                        )}
                      </Pressable>
                    </View>
                  </>
                )}
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* EXPORT PAYMENTS REPORT MODAL */}
      <Modal visible={exportModalVisible} transparent animationType="fade" onRequestClose={() => setExportModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setExportModalVisible(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Export Payments Report</Text>
              <Pressable onPress={() => setExportModalVisible(false)} hitSlop={6}>
                <Ionicons name="close" size={18} color={Brand.muted} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.fieldLabel}>Export Format</Text>
              <View style={styles.typeRow}>
                {EXPORT_FORMAT_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt.key}
                    style={[styles.formatOpt, exportFormat === opt.key && styles.typeOptSel]}
                    onPress={() => setExportFormat(opt.key)}>
                    <Ionicons name={opt.icon} size={18} color={exportFormat === opt.key ? Brand.teal2 : Brand.muted} />
                    <Text style={[styles.typeOptText, exportFormat === opt.key && styles.typeOptTextSel]}>{opt.label}</Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.fieldLabel}>Date Range</Text>
              <Pressable
                style={styles.dropdownRow}
                onPress={() => {
                  setDateRangeMenuOpen((v) => !v);
                  setStatusMenuOpen(false);
                }}>
                <Text style={styles.dropdownValue}>
                  {EXPORT_DATE_RANGE_OPTIONS.find((o) => o.key === exportDateRange)?.label}
                </Text>
                <Ionicons name={dateRangeMenuOpen ? 'chevron-up' : 'chevron-down'} size={16} color={Brand.muted} />
              </Pressable>
              {dateRangeMenuOpen && (
                <View style={styles.dropdownMenu}>
                  {EXPORT_DATE_RANGE_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt.key}
                      style={styles.dropdownMenuItem}
                      onPress={() => {
                        setExportDateRange(opt.key);
                        setDateRangeMenuOpen(false);
                      }}>
                      <Text
                        style={[styles.dropdownMenuItemText, exportDateRange === opt.key && styles.dropdownMenuItemTextSel]}>
                        {opt.label}
                      </Text>
                      {exportDateRange === opt.key && <Ionicons name="checkmark" size={15} color={Brand.teal} />}
                    </Pressable>
                  ))}
                </View>
              )}

              <Text style={styles.fieldLabel}>Payment Status</Text>
              <Pressable
                style={styles.dropdownRow}
                onPress={() => {
                  setStatusMenuOpen((v) => !v);
                  setDateRangeMenuOpen(false);
                }}>
                <Text style={styles.dropdownValue}>{EXPORT_STATUS_OPTIONS.find((o) => o.key === exportStatus)?.label}</Text>
                <Ionicons name={statusMenuOpen ? 'chevron-up' : 'chevron-down'} size={16} color={Brand.muted} />
              </Pressable>
              {statusMenuOpen && (
                <View style={styles.dropdownMenu}>
                  {EXPORT_STATUS_OPTIONS.map((opt) => (
                    <Pressable
                      key={opt.key}
                      style={styles.dropdownMenuItem}
                      onPress={() => {
                        setExportStatus(opt.key);
                        setStatusMenuOpen(false);
                      }}>
                      <Text style={[styles.dropdownMenuItemText, exportStatus === opt.key && styles.dropdownMenuItemTextSel]}>
                        {opt.label}
                      </Text>
                      {exportStatus === opt.key && <Ionicons name="checkmark" size={15} color={Brand.teal} />}
                    </Pressable>
                  ))}
                </View>
              )}

              <Pressable style={styles.checkboxRow} onPress={() => setIncludeCharts((v) => !v)}>
                <Ionicons
                  name={includeCharts ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={includeCharts ? Brand.teal : Brand.muted}
                />
                <Text style={styles.checkboxLabel}>Include Charts</Text>
              </Pressable>
              <Pressable style={styles.checkboxRow} onPress={() => setIncludeRawData((v) => !v)}>
                <Ionicons
                  name={includeRawData ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={includeRawData ? Brand.teal : Brand.muted}
                />
                <Text style={styles.checkboxLabel}>Include Raw Data</Text>
              </Pressable>

              <Pressable
                style={[styles.btnGenerate, generatingReport && { opacity: 0.7 }]}
                onPress={handleGenerateReport}
                disabled={generatingReport}>
                {generatingReport ? (
                  <ActivityIndicator color={Brand.white} size="small" />
                ) : (
                  <>
                    <Ionicons name="document-outline" size={16} color={Brand.white} />
                    <Text style={styles.btnGenerateText}>Generate Report</Text>
                  </>
                )}
              </Pressable>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </AdminShell>
  );
}

function ReviewInfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.reviewInfoRow}>
      <Text style={styles.reviewInfoLabel}>{label}</Text>
      <Text style={styles.reviewInfoValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function StatCard({
  bg,
  icon,
  label,
  value,
  sub,
}: {
  bg: string;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  sub: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIconWrap, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={20} color={Brand.navy} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statSub}>{sub}</Text>
    </View>
  );
}

function PaymentCard({ payment, onPress }: { payment: AdminPayment; onPress: () => void }) {
  const status = statusMeta(payment.status);
  const methodColor = METHOD_COLORS[payment.payMode as PaymentMethodOption['methodName']] ?? Brand.navy;
  const zeroBalance = payment.balance <= 0;

  return (
    <Pressable style={styles.card} onPress={onPress}>
      <View style={[styles.cardIcon, { backgroundColor: methodColor }]}>
        <Ionicons name="card" size={20} color="rgba(255,255,255,0.9)" />
      </View>
      <View style={styles.cardBody}>
        <View style={styles.cardTopRow}>
          <Text style={styles.tourCode}>{payment.tourCode}</Text>
          <View style={[styles.badge, { backgroundColor: status.bg }]}>
            <Text style={[styles.badgeText, { color: status.fg }]}>{status.label}</Text>
          </View>
        </View>
        <Text style={styles.clientName}>{payment.clientName}</Text>
        <Text style={styles.destination}>{payment.destination}</Text>
        <View style={styles.metaRow}>
          <View style={[styles.methodBadge, { backgroundColor: methodColor }]}>
            <Text style={styles.methodBadgeText}>{payment.payMode || 'N/A'}</Text>
          </View>
          <Text style={styles.dateText}>
            {new Date(payment.paymentDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
          </Text>
        </View>
        <View style={styles.amountRow}>
          <View>
            <Text style={styles.amountLabel}>Amount Paid</Text>
            <Text style={styles.amountValue}>₱{payment.payAmount.toLocaleString()}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.amountLabel}>Balance</Text>
            <Text style={[styles.amountValue, { color: zeroBalance ? Brand.teal : Brand.coral }]}>
              ₱{payment.balance.toLocaleString()}
            </Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    width: '47%',
    backgroundColor: Brand.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    borderLeftWidth: 3,
    borderLeftColor: Brand.navy,
    gap: 4,
    shadowColor: Brand.teal,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
  },
  statIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  statValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 18,
    color: Brand.navy,
  },
  statSub: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  actionBar: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'flex-end',
  },
  btnCoral: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: Brand.coral,
  },
  btnCoralText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.white,
  },
  btnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
  },
  btnOutlineText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  panel: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    shadowColor: Brand.teal,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 2 },
  },
  panelTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
    marginBottom: 10,
  },
  pmEmpty: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
  },
  pmRow: {
    gap: 12,
  },
  pmCard: {
    width: 130,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 8,
  },
  pmDel: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  pmQr: {
    width: 80,
    height: 80,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pmQrImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    backgroundColor: '#f4f6f8',
  },
  pmAcct: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11,
    color: Brand.navy,
    textAlign: 'center',
  },
  methodBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  methodBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    color: Brand.white,
  },
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderBottomWidth: 2,
    borderBottomColor: Brand.border,
  },
  tabItem: {
    paddingHorizontal: 4,
    paddingVertical: 10,
    marginRight: 18,
  },
  tabText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.muted,
  },
  tabTextActive: {
    color: Brand.coral,
  },
  tabUnderline: {
    height: 2,
    backgroundColor: Brand.coral,
    marginTop: 8,
    marginBottom: -10,
  },
  searchRow: {
    flexDirection: 'row',
  },
  searchInput: {
    flex: 1,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  modeRow: {
    gap: 8,
  },
  modePill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
  },
  modePillActive: {
    backgroundColor: Brand.navy,
    borderColor: Brand.navy,
  },
  modePillText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  modePillTextActive: {
    color: Brand.white,
  },
  countLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    marginTop: -8,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
    paddingVertical: 20,
  },
  card: {
    flexDirection: 'row',
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  cardIcon: {
    width: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardBody: {
    flex: 1,
    padding: 12,
    gap: 4,
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tourCode: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11,
    color: Brand.muted,
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
  },
  badgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
  },
  clientName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.navy,
  },
  destination: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.muted,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  dateText: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
  },
  amountRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f0f2f5',
  },
  amountLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  amountValue: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
    marginTop: 1,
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
    maxWidth: 400,
    maxHeight: '86%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 18,
    gap: 4,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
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
  typeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  typeOpt: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  typeOptSel: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  typeOptText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.muted,
  },
  typeOptTextSel: {
    color: Brand.teal2,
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
  dropZone: {
    borderWidth: 2,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    borderRadius: 12,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    overflow: 'hidden',
  },
  dropZonePreview: {
    width: 100,
    height: 100,
    borderRadius: 8,
  },
  dropZoneText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.navy,
  },
  dropZoneSub: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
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
  btnReject: {
    flex: 1,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: 'rgba(255,107,107,0.4)',
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnRejectText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.coral,
  },
  btnSubmit: {
    flex: 2,
    backgroundColor: Brand.coral,
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  btnSubmitText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
  reviewInfoGrid: {
    gap: 2,
    marginTop: 6,
  },
  reviewInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#f5f7fa',
    gap: 10,
  },
  reviewInfoLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.muted,
  },
  reviewInfoValue: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
    flexShrink: 1,
    textAlign: 'right',
  },
  proofImage: {
    width: '100%',
    height: 200,
    borderRadius: 10,
    backgroundColor: '#f4f6f8',
  },
  noProofBox: {
    height: 100,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  noProofText: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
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
  dropdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  dropdownValue: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
  },
  dropdownMenu: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    marginTop: 4,
    overflow: 'hidden',
  },
  dropdownMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  dropdownMenuItemText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.navy,
  },
  dropdownMenuItemTextSel: {
    fontFamily: BrandFonts.bodyBold,
    color: Brand.teal2,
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
});
