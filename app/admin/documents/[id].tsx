import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DatePickerField } from '@/components/shared/date-picker-field';
import { Brand, BrandFonts } from '@/constants/brand';
import {
  ClientDocument,
  DocRequestPriority,
  DocSubmissionStatus,
  DocumentGroup,
  DocumentOverview,
} from '@/services/api';
import {
  addBookingNote,
  approveGeneratedDocument,
  deleteDocumentRequirement,
  generateDocument,
  getDocumentOverview,
  getDocumentServeUrl,
  getGeneratedDocumentServeUrl,
  regenerateDocument,
  rejectGeneratedDocument,
  requestDocument,
  reviewDocumentSubmission,
  sendGeneratedDocument,
  resendGeneratedDocument,
  submitDocumentForReview,
  uploadTourMemo,
} from '@/services/documents';
import { ensureMediaLibraryPermission } from '@/utils/media-permissions';

const STATUS_META: Record<DocSubmissionStatus, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Not Uploaded', bg: '#e5e7eb', fg: '#6b7280' },
  uploaded: { label: 'Pending Review', bg: '#dbeafe', fg: '#1d4ed8' },
  under_review: { label: 'Under Review', bg: '#fef3c7', fg: '#b45309' },
  approved: { label: 'Approved', bg: '#d1fae5', fg: '#065f46' },
  reupload_requested: { label: 'Re-upload Requested', bg: '#fde8cc', fg: '#7c4700' },
  rejected: { label: 'Rejected', bg: '#fee2e2', fg: '#b91c1c' },
};

const GEN_STATUS_META: Record<string, { label: string; bg: string; fg: string }> = {
  draft: { label: 'Draft', bg: '#e5e7eb', fg: '#6b7280' },
  under_review: { label: 'Under Review', bg: '#fef3c7', fg: '#b45309' },
  approved: { label: 'Approved', bg: '#d1fae5', fg: '#065f46' },
  sent: { label: 'Sent', bg: '#d1fae5', fg: '#065f46' },
  downloaded: { label: 'Downloaded', bg: '#dbeafe', fg: '#1d4ed8' },
  archived: { label: 'Archived', bg: '#e5e7eb', fg: '#6b7280' },
};

const SUGGESTED_DOC_NAMES = ['Visa', 'Birth Certificate', 'Travel Insurance', 'Marriage Certificate', 'Bank Statement'];
const PRIORITY_OPTIONS: { value: DocRequestPriority; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

function openUrl(url: string) {
  WebBrowser.openBrowserAsync(url).catch(() => Alert.alert('Could not open document', 'Please try again.'));
}

export default function AdminDocumentsDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const bookingId = Number(id);

  const [overview, setOverview] = useState<DocumentOverview | null>(null);
  const [expanded, setExpanded] = useState({ client: true, booking: true, travel: true, notes: false });
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [requestModalVisible, setRequestModalVisible] = useState(false);
  const [docName, setDocName] = useState('');
  const [docDescription, setDocDescription] = useState('');
  const [requestReason, setRequestReason] = useState('');
  const [requestDeadline, setRequestDeadline] = useState('');
  const [requestPriority, setRequestPriority] = useState<DocRequestPriority>('normal');
  const [savingRequest, setSavingRequest] = useState(false);

  const [reviewTarget, setReviewTarget] = useState<ClientDocument | null>(null);
  const [reviewComment, setReviewComment] = useState('');

  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const load = useCallback(() => {
    getDocumentOverview(bookingId)
      .then(setOverview)
      .catch(() => setOverview(null));
  }, [bookingId]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const toggleSection = (key: keyof typeof expanded) => setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));

  const runAction = async (key: string, action: () => Promise<unknown>, errorTitle: string) => {
    setBusyKey(key);
    try {
      await action();
      load();
    } catch (e) {
      Alert.alert(errorTitle, e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusyKey(null);
    }
  };

  const openRequestModal = () => {
    setDocName('');
    setDocDescription('');
    setRequestReason('');
    setRequestDeadline('');
    setRequestPriority('normal');
    setRequestModalVisible(true);
  };

  const saveRequest = async () => {
    if (!docName.trim()) {
      Alert.alert('Document name required', 'Please enter or choose a document name.');
      return;
    }
    setSavingRequest(true);
    try {
      await requestDocument({
        bookingId,
        docName: docName.trim(),
        docDescription: docDescription.trim() || undefined,
        requestReason: requestReason.trim() || undefined,
        requestDeadline: requestDeadline.trim() || undefined,
        requestPriority,
      });
      setRequestModalVisible(false);
      load();
    } catch (e) {
      Alert.alert('Could not send request', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSavingRequest(false);
    }
  };

  const handleDeleteRequirement = (req: ClientDocument) => {
    Alert.alert('Remove this request?', req.docName, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => runAction(`del-${req.reqId}`, () => deleteDocumentRequirement(req.reqId), 'Could not remove request'),
      },
    ]);
  };

  const openReview = (req: ClientDocument) => {
    setReviewComment(req.submission?.adminComment ?? '');
    setReviewTarget(req);
  };

  const submitReview = (status: 'approved' | 'rejected' | 'reupload_requested') => {
    if (!reviewTarget?.submission) return;
    const subId = reviewTarget.submission.subId;
    runAction(`review-${subId}`, () => reviewDocumentSubmission({ subId, status, adminComment: reviewComment.trim() || undefined }), 'Could not update status').then(
      () => setReviewTarget(null),
    );
  };

  const handleView = async (subId: number) => openUrl(await getDocumentServeUrl(subId));
  const handleViewGenerated = async (genId: number) => openUrl(await getGeneratedDocumentServeUrl(genId));

  const handleGenerate = (docType: 'voucher' | 'flight_itinerary') =>
    runAction(`gen-${docType}`, () => generateDocument(bookingId, docType), 'Could not generate document');

  const handleRegenerate = (genId: number) => runAction(`regen-${genId}`, () => regenerateDocument(genId), 'Could not regenerate document');
  const handleSubmitReview = (genId: number) => runAction(`sub-${genId}`, () => submitDocumentForReview(genId), 'Could not submit for review');
  const handleApprove = (genId: number) => runAction(`app-${genId}`, () => approveGeneratedDocument(genId), 'Could not approve document');
  const handleReject = (genId: number) =>
    Alert.alert('Send back to draft?', 'The document will return to draft so it can be edited and regenerated.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send Back', style: 'destructive', onPress: () => runAction(`rej-${genId}`, () => rejectGeneratedDocument(genId), 'Could not reject document') },
    ]);
  const handleSend = (genId: number) => runAction(`send-${genId}`, () => sendGeneratedDocument(genId), 'Could not share document');
  const handleResend = (genId: number) => runAction(`resend-${genId}`, () => resendGeneratedDocument(genId), 'Could not resend document');

  const handleUploadMemo = async () => {
    const granted = await ensureMediaLibraryPermission('Please allow file access to upload the Tour Memo.');
    if (!granted) return;
    // Tour Memo is a PDF from a third-party partner — no camera capture makes sense here,
    // so this opens the photo/file library only.
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (result.canceled || !result.assets[0]) return;
    runAction('memo', () => uploadTourMemo(bookingId, result.assets[0].uri), 'Could not upload Tour Memo');
  };

  const saveNote = async () => {
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await addBookingNote(bookingId, noteText.trim());
      setNoteText('');
      load();
    } catch {
      Alert.alert('Could not save note', 'Please try again.');
    } finally {
      setSavingNote(false);
    }
  };

  if (!overview) {
    return (
      <View style={styles.root}>
        <SafeAreaView edges={['top']} style={styles.topBar}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Ionicons name="arrow-back" size={20} color={Brand.navy} />
          </Pressable>
        </SafeAreaView>
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 40 }} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Brand.navy} />
        </Pressable>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.bookingHeader}>
          <View style={styles.bookingHeaderTop}>
            <Text style={styles.bookingCode}>{overview.booking.tourCode}</Text>
            <Text style={styles.bookingDest}>{overview.booking.destination}</Text>
            <Text style={styles.clientName}>{overview.booking.clientName}</Text>
            <Text style={styles.clientEmail}>{overview.booking.clientEmail}</Text>
          </View>

          <View style={styles.progressSection}>
            <View style={styles.progressLabelRow}>
              <Text style={styles.progressTitle}>{overview.tracker.ready} of {overview.tracker.total} Documents Ready</Text>
              <Text style={styles.progressPct}>{overview.tracker.pct}%</Text>
            </View>
            <View style={styles.progressBarOuter}>
              <View style={[styles.progressBarInner, { width: `${overview.tracker.pct}%` }]} />
            </View>
            <View style={styles.trackerGrid}>
              {overview.tracker.items.map((item) => (
                <View key={item.key} style={styles.trackerRow}>
                  <Text style={styles.trackerLabel} numberOfLines={1}>
                    {item.label}
                  </Text>
                  <View style={[styles.trackerChip, { backgroundColor: item.ready ? '#d1fae5' : '#e5e7eb' }]}>
                    <Text style={[styles.trackerChipText, { color: item.ready ? '#065f46' : '#6b7280' }]}>{item.status}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* CLIENT DOCUMENTS */}
        <AccordionSection
          title="Client Documents"
          subtitle="Passport, Government ID, and anything requested from the client"
          expanded={expanded.client}
          onToggle={() => toggleSection('client')}
          headerAction={
            <Pressable style={styles.addButton} onPress={openRequestModal}>
              <Text style={styles.addButtonText}>＋ Request</Text>
            </Pressable>
          }>
          {overview.clientDocuments.length === 0 ? (
            <Text style={styles.emptyText}>No requirements yet.</Text>
          ) : (
            overview.clientDocuments.map((req) => (
              <ClientDocRow
                key={req.reqId}
                req={req}
                busy={busyKey === `del-${req.reqId}`}
                onView={() => req.submission && handleView(req.submission.subId)}
                onReview={() => openReview(req)}
                onDelete={() => handleDeleteRequirement(req)}
              />
            ))
          )}
        </AccordionSection>

        {/* BOOKING DOCUMENTS (read-only) */}
        <AccordionSection
          title="Booking Documents"
          subtitle="Quotation, SOA, Invoice, Official Receipt — repository only"
          expanded={expanded.booking}
          onToggle={() => toggleSection('booking')}>
          {overview.bookingDocuments.map((g) => (
            <ReadOnlyDocRow key={g.docType} group={g} onView={handleViewGenerated} onResend={handleResend} busyKey={busyKey} />
          ))}
        </AccordionSection>

        {/* TRAVEL DOCUMENTS */}
        <AccordionSection
          title="Travel Documents"
          subtitle="Tour Voucher, Itinerary (generated here), and Tour Memo (uploaded)"
          expanded={expanded.travel}
          onToggle={() => toggleSection('travel')}>
          {overview.travelDocuments.map((g) =>
            g.docType === 'travel_memo' ? (
              <MemoRow key={g.docType} group={g} busy={busyKey === 'memo'} onUpload={handleUploadMemo} onView={handleViewGenerated} onSend={handleSend} busyKey={busyKey} />
            ) : (
              <GeneratedDocRow
                key={g.docType}
                group={g}
                docType={g.docType as 'voucher' | 'flight_itinerary'}
                voucherEligibility={overview.voucherEligibility}
                busyKey={busyKey}
                onGenerate={() => handleGenerate(g.docType as 'voucher' | 'flight_itinerary')}
                onRegenerate={handleRegenerate}
                onSubmitReview={handleSubmitReview}
                onApprove={handleApprove}
                onReject={handleReject}
                onSend={handleSend}
                onResend={handleResend}
                onView={handleViewGenerated}
              />
            ),
          )}
        </AccordionSection>

        {/* ADMIN NOTES */}
        <AccordionSection title="Admin Notes" subtitle="Internal only — never visible to the client" expanded={expanded.notes} onToggle={() => toggleSection('notes')}>
          <View style={styles.noteInputRow}>
            <TextInput
              style={styles.noteInput}
              placeholder="Add an internal note…"
              placeholderTextColor={Brand.muted}
              value={noteText}
              onChangeText={setNoteText}
              multiline
            />
            <Pressable style={styles.noteSaveBtn} onPress={saveNote} disabled={savingNote}>
              {savingNote ? <ActivityIndicator size="small" color={Brand.white} /> : <Ionicons name="send" size={14} color={Brand.white} />}
            </Pressable>
          </View>
          {overview.adminNotes.length === 0 ? (
            <Text style={styles.emptyText}>No notes yet.</Text>
          ) : (
            overview.adminNotes.map((n) => (
              <View key={n.noteId} style={styles.noteItem}>
                <Text style={styles.noteText}>{n.text}</Text>
                <Text style={styles.noteMeta}>
                  {n.adminName} · {n.createdAt}
                </Text>
              </View>
            ))
          )}
        </AccordionSection>
      </ScrollView>

      {/* REQUEST DOCUMENT MODAL */}
      <Modal visible={requestModalVisible} transparent animationType="fade" onRequestClose={() => setRequestModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setRequestModalVisible(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Request Document</Text>
              <Pressable onPress={() => setRequestModalVisible(false)} hitSlop={6}>
                <Ionicons name="close" size={18} color={Brand.muted} />
              </Pressable>
            </View>

            <Text style={styles.fieldLabel}>Document Type</Text>
            <View style={styles.chipRow}>
              {SUGGESTED_DOC_NAMES.map((name) => (
                <Pressable key={name} style={[styles.suggestChip, docName === name && styles.suggestChipActive]} onPress={() => setDocName(name)}>
                  <Text style={[styles.suggestChipText, docName === name && styles.suggestChipTextActive]}>{name}</Text>
                </Pressable>
              ))}
            </View>
            <TextInput style={styles.modalInput} placeholder="Or type a custom document name" placeholderTextColor={Brand.muted} value={docName} onChangeText={setDocName} />

            <Text style={styles.fieldLabel}>Reason</Text>
            <TextInput style={styles.modalInput} placeholder="Why is this needed?" placeholderTextColor={Brand.muted} value={requestReason} onChangeText={setRequestReason} />

            <DatePickerField
              label="Deadline (optional)"
              value={requestDeadline}
              onChange={setRequestDeadline}
              minimumDate={new Date()}
              containerStyle={{ marginBottom: 4 }}
            />

            <Text style={styles.fieldLabel}>Priority</Text>
            <View style={styles.typeRow}>
              {PRIORITY_OPTIONS.map((opt) => (
                <Pressable key={opt.value} style={[styles.typeOpt, requestPriority === opt.value && styles.typeOptSel]} onPress={() => setRequestPriority(opt.value)}>
                  <Text style={[styles.typeOptText, requestPriority === opt.value && styles.typeOptTextSel]}>{opt.label}</Text>
                </Pressable>
              ))}
            </View>

            <View style={styles.modalFooter}>
              <Pressable style={styles.btnCancel} onPress={() => setRequestModalVisible(false)}>
                <Text style={styles.btnCancelText}>Cancel</Text>
              </Pressable>
              <Pressable style={styles.btnSubmit} onPress={saveRequest} disabled={savingRequest}>
                {savingRequest ? <ActivityIndicator color={Brand.white} size="small" /> : <Text style={styles.btnSubmitText}>Send Request</Text>}
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* REVIEW MODAL */}
      <Modal visible={!!reviewTarget} transparent animationType="fade" onRequestClose={() => setReviewTarget(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setReviewTarget(null)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {reviewTarget && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>{reviewTarget.docName}</Text>
                  <Pressable onPress={() => setReviewTarget(null)} hitSlop={6}>
                    <Ionicons name="close" size={18} color={Brand.muted} />
                  </Pressable>
                </View>
                <Text style={styles.fieldLabel}>Comment (shown to client on reject / re-upload)</Text>
                <TextInput style={styles.modalInput} placeholder="Optional comment…" placeholderTextColor={Brand.muted} value={reviewComment} onChangeText={setReviewComment} multiline />
                <View style={styles.reviewActionsGrid}>
                  <Pressable style={[styles.reviewActionBtn, styles.reviewApprove]} onPress={() => submitReview('approved')}>
                    <Text style={styles.reviewActionText}>Approve</Text>
                  </Pressable>
                  <Pressable style={[styles.reviewActionBtn, styles.reviewReupload]} onPress={() => submitReview('reupload_requested')}>
                    <Text style={styles.reviewActionTextDark}>Request Re-upload</Text>
                  </Pressable>
                  <Pressable style={[styles.reviewActionBtn, styles.reviewReject]} onPress={() => submitReview('rejected')}>
                    <Text style={styles.reviewActionText}>Reject</Text>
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

function AccordionSection({
  title,
  subtitle,
  expanded,
  onToggle,
  headerAction,
  children,
}: {
  title: string;
  subtitle: string;
  expanded: boolean;
  onToggle: () => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Pressable style={styles.sectionHeader} onPress={onToggle}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.sectionTitle}>{title}</Text>
          <Text style={styles.sectionSubtitle}>{subtitle}</Text>
        </View>
        {headerAction}
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={Brand.muted} style={{ marginLeft: 8 }} />
      </Pressable>
      {expanded && <View style={styles.sectionBody}>{children}</View>}
    </View>
  );
}

function ClientDocRow({
  req,
  busy,
  onView,
  onReview,
  onDelete,
}: {
  req: ClientDocument;
  busy: boolean;
  onView: () => void;
  onReview: () => void;
  onDelete: () => void;
}) {
  const status: DocSubmissionStatus = req.submission?.status ?? 'pending';
  const meta = STATUS_META[status];

  return (
    <View style={styles.reqItem}>
      <View style={styles.reqInfo}>
        <View style={styles.reqNameRow}>
          <Text style={styles.reqName}>{req.docName}</Text>
          {req.sourceType === 'manual' && (
            <Pressable onPress={onDelete} hitSlop={6} disabled={busy}>
              {busy ? <ActivityIndicator size="small" color={Brand.coral} /> : <Ionicons name="close-circle-outline" size={15} color={Brand.coral} />}
            </Pressable>
          )}
        </View>
        {!!req.docDescription && <Text style={styles.reqDesc}>{req.docDescription}</Text>}
        {req.requestDeadline && <Text style={styles.reqMeta}>Due {req.requestDeadline}</Text>}
        {req.submission && <Text style={styles.reqMeta}>Uploaded {req.submission.uploadedAt}</Text>}
      </View>
      <View style={styles.reqSide}>
        <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
          <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
        </View>
        <View style={styles.reqActions}>
          {req.submission && (
            <Pressable style={[styles.reqBtn, styles.reqBtnView]} onPress={onView}>
              <Text style={styles.reqBtnViewText}>View</Text>
            </Pressable>
          )}
          {req.submission && status !== 'approved' && (
            <Pressable style={[styles.reqBtn, styles.reqBtnReview]} onPress={onReview}>
              <Text style={styles.reqBtnLightText}>Review</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

function ReadOnlyDocRow({
  group,
  onView,
  onResend,
  busyKey,
}: {
  group: DocumentGroup;
  onView: (genId: number) => void;
  onResend: (genId: number) => void;
  busyKey: string | null;
}) {
  const current = group.current;
  const meta = current ? GEN_STATUS_META[current.status] : null;
  const canResend = current && (current.status === 'sent' || current.status === 'downloaded');

  return (
    <View style={styles.reqItem}>
      <View style={styles.reqInfo}>
        <Text style={styles.reqName}>{group.label}</Text>
        {current ? (
          <Text style={styles.reqMeta}>
            {current.refNumber} · v{current.version}
          </Text>
        ) : (
          <Text style={styles.reqMeta}>Not generated yet — produced by the booking workflow.</Text>
        )}
      </View>
      <View style={styles.reqSide}>
        {meta && (
          <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
            <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
          </View>
        )}
        {current && (
          <View style={styles.reqActions}>
            <Pressable style={[styles.reqBtn, styles.reqBtnView]} onPress={() => onView(current.genId)}>
              <Text style={styles.reqBtnViewText}>View</Text>
            </Pressable>
            {canResend && (
              <Pressable style={[styles.reqBtn, styles.reqBtnGenerate]} onPress={() => onResend(current.genId)} disabled={busyKey === `resend-${current.genId}`}>
                {busyKey === `resend-${current.genId}` ? <ActivityIndicator size="small" color={Brand.white} /> : <Text style={styles.reqBtnLightText}>Send Again</Text>}
              </Pressable>
            )}
          </View>
        )}
        {group.versionCount > 1 && <Text style={styles.versionNote}>{group.versionCount} versions</Text>}
      </View>
    </View>
  );
}

function GeneratedDocRow({
  group,
  docType,
  voucherEligibility,
  busyKey,
  onGenerate,
  onRegenerate,
  onSubmitReview,
  onApprove,
  onReject,
  onSend,
  onResend,
  onView,
}: {
  group: DocumentGroup;
  docType: 'voucher' | 'flight_itinerary';
  voucherEligibility: { eligible: boolean; reasons: string[] };
  busyKey: string | null;
  onGenerate: () => void;
  onRegenerate: (genId: number) => void;
  onSubmitReview: (genId: number) => void;
  onApprove: (genId: number) => void;
  onReject: (genId: number) => void;
  onSend: (genId: number) => void;
  onResend: (genId: number) => void;
  onView: (genId: number) => void;
}) {
  const current = group.current;
  const meta = current ? GEN_STATUS_META[current.status] : null;
  const blockedByEligibility = docType === 'voucher' && !voucherEligibility.eligible;
  const isBusy = (key: string) => busyKey === key;

  return (
    <View style={styles.reqItem}>
      <View style={styles.reqInfo}>
        <Text style={styles.reqName}>{group.label}</Text>
        {current ? (
          <Text style={styles.reqMeta}>
            {current.refNumber} · v{current.version}
          </Text>
        ) : blockedByEligibility ? (
          <Text style={styles.rejectedNote}>{voucherEligibility.reasons.join(' ')}</Text>
        ) : (
          <Text style={styles.reqMeta}>Not generated yet.</Text>
        )}
      </View>
      <View style={styles.reqSide}>
        {meta && (
          <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
            <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
          </View>
        )}
        <View style={styles.reqActions}>
          {!current && (
            <Pressable style={[styles.reqBtn, styles.reqBtnGenerate]} onPress={onGenerate} disabled={blockedByEligibility || isBusy(`gen-${docType}`)}>
              {isBusy(`gen-${docType}`) ? <ActivityIndicator size="small" color={Brand.white} /> : <Text style={styles.reqBtnLightText}>Generate</Text>}
            </Pressable>
          )}
          {current && (
            <Pressable style={[styles.reqBtn, styles.reqBtnView]} onPress={() => onView(current.genId)}>
              <Text style={styles.reqBtnViewText}>Preview</Text>
            </Pressable>
          )}
          {current?.status === 'draft' && (
            <>
              <Pressable style={[styles.reqBtn, styles.reqBtnReview]} onPress={() => onSubmitReview(current.genId)} disabled={isBusy(`sub-${current.genId}`)}>
                {isBusy(`sub-${current.genId}`) ? <ActivityIndicator size="small" color={Brand.white} /> : <Text style={styles.reqBtnLightText}>Submit for Review</Text>}
              </Pressable>
              <Pressable style={[styles.reqBtn, styles.reqBtnGenerate]} onPress={() => onRegenerate(current.genId)} disabled={isBusy(`regen-${current.genId}`)}>
                <Text style={styles.reqBtnLightText}>Regenerate</Text>
              </Pressable>
            </>
          )}
          {current?.status === 'under_review' && (
            <>
              <Pressable style={[styles.reqBtn, styles.reqBtnReview]} onPress={() => onApprove(current.genId)} disabled={isBusy(`app-${current.genId}`)}>
                {isBusy(`app-${current.genId}`) ? <ActivityIndicator size="small" color={Brand.white} /> : <Text style={styles.reqBtnLightText}>Approve</Text>}
              </Pressable>
              <Pressable style={[styles.reqBtn, styles.reqBtnDelete]} onPress={() => onReject(current.genId)}>
                <Text style={styles.reqBtnDeleteText}>Reject</Text>
              </Pressable>
            </>
          )}
          {current?.status === 'approved' && (
            <Pressable style={[styles.reqBtn, styles.reqBtnGenerate]} onPress={() => onSend(current.genId)} disabled={isBusy(`send-${current.genId}`)}>
              {isBusy(`send-${current.genId}`) ? <ActivityIndicator size="small" color={Brand.white} /> : <Text style={styles.reqBtnLightText}>Share to Client</Text>}
            </Pressable>
          )}
          {(current?.status === 'sent' || current?.status === 'downloaded') && (
            <Pressable style={[styles.reqBtn, styles.reqBtnGenerate]} onPress={() => onResend(current.genId)} disabled={isBusy(`resend-${current.genId}`)}>
              {isBusy(`resend-${current.genId}`) ? <ActivityIndicator size="small" color={Brand.white} /> : <Text style={styles.reqBtnLightText}>Send Again</Text>}
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

function MemoRow({
  group,
  busy,
  onUpload,
  onView,
  onSend,
  busyKey,
}: {
  group: DocumentGroup;
  busy: boolean;
  onUpload: () => void;
  onView: (genId: number) => void;
  onSend: (genId: number) => void;
  busyKey: string | null;
}) {
  const current = group.current;
  const meta = current ? GEN_STATUS_META[current.status] : null;

  return (
    <View style={styles.reqItem}>
      <View style={styles.reqInfo}>
        <Text style={styles.reqName}>{group.label}</Text>
        {current ? (
          <Text style={styles.reqMeta}>
            {current.refNumber} · v{current.version}
          </Text>
        ) : (
          <Text style={styles.reqMeta}>Supplied by a third-party travel partner — upload the PDF here.</Text>
        )}
      </View>
      <View style={styles.reqSide}>
        {meta && (
          <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
            <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
          </View>
        )}
        <View style={styles.reqActions}>
          {current && (
            <Pressable style={[styles.reqBtn, styles.reqBtnView]} onPress={() => onView(current.genId)}>
              <Text style={styles.reqBtnViewText}>Preview</Text>
            </Pressable>
          )}
          <Pressable style={[styles.reqBtn, styles.reqBtnUpload]} onPress={onUpload} disabled={busy}>
            {busy ? <ActivityIndicator size="small" color={Brand.white} /> : <Text style={styles.reqBtnLightText}>{current ? 'Replace' : 'Upload PDF'}</Text>}
          </Pressable>
          {current?.status === 'approved' && (
            <Pressable style={[styles.reqBtn, styles.reqBtnGenerate]} onPress={() => onSend(current.genId)} disabled={busyKey === `send-${current.genId}`}>
              <Text style={styles.reqBtnLightText}>Share to Client</Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.tealLight,
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Brand.white,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: Brand.navy,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  content: {
    padding: 18,
    gap: 14,
    paddingBottom: 40,
  },
  bookingHeader: {
    backgroundColor: Brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
    shadowColor: Brand.navy,
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
  },
  bookingHeaderTop: {
    padding: 16,
    backgroundColor: Brand.navy,
  },
  bookingCode: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.75)',
  },
  bookingDest: {
    fontFamily: BrandFonts.heading,
    fontSize: 17,
    color: Brand.white,
    marginTop: 2,
    marginBottom: 8,
  },
  clientName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
  clientEmail: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: 'rgba(255,255,255,0.7)',
  },
  progressSection: {
    padding: 16,
  },
  progressLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 7,
  },
  progressTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
    flexShrink: 1,
  },
  progressPct: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.teal2,
  },
  progressBarOuter: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#e5e7eb',
    overflow: 'hidden',
  },
  progressBarInner: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Brand.teal,
  },
  trackerGrid: {
    marginTop: 12,
    gap: 6,
  },
  trackerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  trackerLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.navy,
    flex: 1,
  },
  trackerChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  trackerChipText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 9.5,
  },
  section: {
    backgroundColor: Brand.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
    shadowColor: Brand.navy,
    shadowOpacity: 0.05,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14.5,
    color: Brand.navy,
  },
  sectionSubtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  sectionBody: {
    borderTopWidth: 1,
    borderTopColor: Brand.border,
  },
  addButton: {
    backgroundColor: Brand.teal,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 6,
  },
  addButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11,
    color: Brand.white,
  },
  emptyText: {
    padding: 18,
    textAlign: 'center',
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.muted,
  },
  reqItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f3f7',
  },
  reqInfo: {
    flex: 1,
    minWidth: 0,
  },
  reqNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  reqName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  reqDesc: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 2,
  },
  reqMeta: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    marginTop: 2,
  },
  rejectedNote: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 10.5,
    color: Brand.coral,
    marginTop: 3,
  },
  reqSide: {
    alignItems: 'flex-end',
    gap: 6,
    maxWidth: 150,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  statusBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
  },
  reqActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    justifyContent: 'flex-end',
  },
  reqBtn: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  reqBtnView: {
    backgroundColor: Brand.tealLight,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  reqBtnViewText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: Brand.teal2,
  },
  reqBtnReview: {
    backgroundColor: Brand.gold,
  },
  reqBtnGenerate: {
    backgroundColor: Brand.teal,
  },
  reqBtnUpload: {
    backgroundColor: Brand.navy,
  },
  reqBtnLightText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: Brand.white,
  },
  reqBtnDelete: {
    backgroundColor: '#fee2e2',
    borderWidth: 1,
    borderColor: '#fca5a5',
  },
  reqBtnDeleteText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: '#b91c1c',
  },
  versionNote: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
  },
  noteInputRow: {
    flexDirection: 'row',
    gap: 8,
    padding: 14,
  },
  noteInput: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.navy,
    minHeight: 40,
  },
  noteSaveBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: Brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteItem: {
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  noteText: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.navy,
  },
  noteMeta: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    marginTop: 2,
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
    maxWidth: 420,
    maxHeight: '86%',
    backgroundColor: Brand.white,
    borderRadius: 18,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
    flexShrink: 1,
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
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: Brand.tealLight,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  suggestChipActive: {
    backgroundColor: Brand.teal,
    borderColor: Brand.teal,
  },
  suggestChipText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.navy,
  },
  suggestChipTextActive: {
    color: Brand.white,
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
    marginTop: 8,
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
  reviewActionsGrid: {
    gap: 8,
    marginTop: 16,
  },
  reviewActionBtn: {
    borderRadius: 9,
    paddingVertical: 11,
    alignItems: 'center',
  },
  reviewApprove: {
    backgroundColor: Brand.teal,
  },
  reviewReupload: {
    backgroundColor: Brand.gold,
  },
  reviewReject: {
    backgroundColor: Brand.coral,
  },
  reviewActionText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.white,
  },
  reviewActionTextDark: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
});
