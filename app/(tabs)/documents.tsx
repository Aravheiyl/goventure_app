import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { ClientShell } from '@/components/client/client-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { ApiBooking, ClientDocument, DocSubmissionStatus, DocumentGroup, DocumentOverview } from '@/services/api';
import { listBookings } from '@/services/bookings';
import { getDocumentOverview, getDocumentServeUrl, getGeneratedDocumentServeUrl, submitDocument } from '@/services/documents';
import { ensureMediaLibraryPermission } from '@/utils/media-permissions';

const STATUS_META: Record<DocSubmissionStatus, { label: string; bg: string; fg: string }> = {
  pending: { label: 'Not Uploaded', bg: '#e5e7eb', fg: '#6b7280' },
  uploaded: { label: 'Pending Review', bg: '#dbeafe', fg: '#1d4ed8' },
  under_review: { label: 'Under Review', bg: '#fef3c7', fg: '#b45309' },
  approved: { label: 'Approved', bg: '#d1fae5', fg: '#065f46' },
  reupload_requested: { label: 'Re-upload Needed', bg: '#fde8cc', fg: '#7c4700' },
  rejected: { label: 'Rejected', bg: '#fee2e2', fg: '#b91c1c' },
};

const GEN_STATUS_META: Record<string, { label: string; bg: string; fg: string }> = {
  sent: { label: 'Ready', bg: '#d1fae5', fg: '#065f46' },
  downloaded: { label: 'Ready', bg: '#d1fae5', fg: '#065f46' },
};

function openUrl(url: string) {
  WebBrowser.openBrowserAsync(url).catch(() => Alert.alert('Could not open document', 'Please try again.'));
}

export default function ClientDocumentsScreen() {
  const [bookings, setBookings] = useState<ApiBooking[] | null>(null);
  const [activeBookingId, setActiveBookingId] = useState<number | null>(null);
  const [overview, setOverview] = useState<DocumentOverview | null>(null);
  const [uploadingReqId, setUploadingReqId] = useState<number | null>(null);

  const loadOverview = useCallback((bookingId: number) => {
    setOverview(null);
    getDocumentOverview(bookingId)
      .then(setOverview)
      .catch(() => setOverview(null));
  }, []);

  useFocusEffect(
    useCallback(() => {
      listBookings()
        .then((list) => {
          setBookings(list);
          setActiveBookingId((prev) => {
            const next = prev ?? list[0]?.id ?? null;
            if (next !== null) loadOverview(next);
            return next;
          });
        })
        .catch(() => setBookings([]));
    }, [loadOverview]),
  );

  const selectBooking = (id: number) => {
    setActiveBookingId(id);
    loadOverview(id);
  };

  const uploadAndRefresh = async (req: ClientDocument, uri: string, fileName?: string, mimeType?: string) => {
    if (!activeBookingId) return;
    setUploadingReqId(req.reqId);
    try {
      await submitDocument(req.reqId, uri, fileName, mimeType);
      loadOverview(activeBookingId);
    } catch (e) {
      Alert.alert('Upload failed', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setUploadingReqId(null);
    }
  };

  const pickFromPhotoLibrary = async (req: ClientDocument) => {
    const granted = await ensureMediaLibraryPermission('Please allow photo library access to upload a document.');
    if (!granted) return;
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    await uploadAndRefresh(req, result.assets[0].uri);
  };

  const pickFromFiles = async (req: ClientDocument) => {
    const result = await DocumentPicker.getDocumentAsync({
      type: [
        'application/pdf',
        'image/*',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    await uploadAndRefresh(req, asset.uri, asset.name, asset.mimeType);
  };

  const handleUpload = (req: ClientDocument) => {
    Alert.alert('Upload Document', 'Choose a photo from your library, or a file such as a PDF or Word document.', [
      { text: 'Photo Library', onPress: () => pickFromPhotoLibrary(req) },
      { text: 'Choose File (PDF, DOC…)', onPress: () => pickFromFiles(req) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleView = async (subId: number) => {
    const url = await getDocumentServeUrl(subId);
    openUrl(url);
  };

  const handleViewGenerated = async (genId: number) => {
    const url = await getGeneratedDocumentServeUrl(genId);
    openUrl(url);
  };

  return (
    <ClientShell
      activeNav="documents"
      title="My Documents"
      subtitle="Upload requirements and track approval status for each trip."
      variant="compact">
      {bookings === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 32 }} />
      ) : bookings.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="document-text-outline" size={26} color={Brand.muted} />
          <Text style={styles.emptyText}>No document requirements yet.</Text>
        </View>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.bookingRow}>
            {bookings.map((bk) => (
              <Pressable
                key={bk.id}
                style={[styles.bookingPill, activeBookingId === bk.id && styles.bookingPillActive]}
                onPress={() => selectBooking(bk.id)}>
                <Text style={[styles.bookingPillText, activeBookingId === bk.id && styles.bookingPillTextActive]} numberOfLines={1}>
                  {bk.destination}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {overview === null ? (
            <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
          ) : (
            <>
              <View style={styles.progressCard}>
                <View style={styles.progressTop}>
                  <Text style={styles.progressBookingId}>{overview.booking.tourCode}</Text>
                  <Text style={styles.progressDest}>{overview.booking.destination}</Text>
                </View>
                <View style={styles.progressBody}>
                  <View style={styles.progressLabelRow}>
                    <Text style={styles.progressTitle}>Documents Ready</Text>
                    <Text style={styles.progressPct}>
                      {overview.tracker.ready} of {overview.tracker.total}
                    </Text>
                  </View>
                  <View style={styles.progressBarOuter}>
                    <View style={[styles.progressBarInner, { width: `${overview.tracker.pct}%` }]} />
                  </View>
                  <View style={styles.trackerGrid}>
                    {overview.tracker.items.map((item) => (
                      <View key={item.key} style={styles.trackerChip}>
                        <Ionicons
                          name={item.ready ? 'checkmark-circle' : 'ellipse-outline'}
                          size={13}
                          color={item.ready ? Brand.teal : Brand.muted}
                        />
                        <Text style={styles.trackerChipText} numberOfLines={1}>
                          {item.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>

              <SectionHeader title="Client Documents" subtitle="Your passport, ID, and anything GoVenture has requested" />
              <View style={styles.listCard}>
                {overview.clientDocuments.length === 0 ? (
                  <Text style={styles.emptyListText}>Nothing requested yet.</Text>
                ) : (
                  overview.clientDocuments.map((req) => (
                    <ClientDocRow
                      key={req.reqId}
                      req={req}
                      uploading={uploadingReqId === req.reqId}
                      onUpload={() => handleUpload(req)}
                      onView={() => req.submission && handleView(req.submission.subId)}
                    />
                  ))
                )}
              </View>

              <SectionHeader title="Booking Documents" subtitle="Quotation, Statement of Account, Invoice, Official Receipt" />
              <View style={styles.listCard}>
                <DocGroupList groups={overview.bookingDocuments} onView={handleViewGenerated} />
              </View>

              <SectionHeader title="Travel Documents" subtitle="Tour Voucher, Itinerary, and Tour Memo" />
              <View style={styles.listCard}>
                <DocGroupList groups={overview.travelDocuments} onView={handleViewGenerated} />
              </View>
            </>
          )}
        </>
      )}
    </ClientShell>
  );
}

function SectionHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <View style={{ marginTop: 4 }}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Text style={styles.sectionSubtitle}>{subtitle}</Text>
    </View>
  );
}

function ClientDocRow({
  req,
  uploading,
  onUpload,
  onView,
}: {
  req: ClientDocument;
  uploading: boolean;
  onUpload: () => void;
  onView: () => void;
}) {
  const status: DocSubmissionStatus = req.submission?.status ?? 'pending';
  const meta = STATUS_META[status];
  const canUpload = status === 'pending' || status === 'rejected' || status === 'reupload_requested';

  return (
    <View style={styles.reqItem}>
      <View style={styles.reqInfo}>
        <Text style={styles.reqName}>{req.docName}</Text>
        {!!req.docDescription && <Text style={styles.reqDesc}>{req.docDescription}</Text>}
        {req.requestDeadline && <Text style={styles.reqMeta}>Due {req.requestDeadline}</Text>}
        {req.submission?.adminComment && status !== 'approved' && (
          <Text style={styles.rejectedNote}>{req.submission.adminComment}</Text>
        )}
      </View>
      <View style={styles.reqSide}>
        <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
          <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
        </View>
        <View style={styles.reqActions}>
          {req.submission && (
            <Pressable style={[styles.reqBtn, styles.reqBtnView]} onPress={onView}>
              <Ionicons name="eye-outline" size={11} color={Brand.teal2} />
              <Text style={styles.reqBtnViewText}>View</Text>
            </Pressable>
          )}
          {canUpload && (
            <Pressable style={[styles.reqBtn, styles.reqBtnUpload]} onPress={onUpload} disabled={uploading}>
              {uploading ? (
                <ActivityIndicator size="small" color={Brand.white} />
              ) : (
                <>
                  <Ionicons name={req.submission ? 'sync-outline' : 'cloud-upload-outline'} size={11} color={Brand.white} />
                  <Text style={styles.reqBtnLightText}>{req.submission ? 'Replace' : 'Upload'}</Text>
                </>
              )}
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

function DocGroupList({ groups, onView }: { groups: DocumentGroup[]; onView: (genId: number) => void }) {
  return (
    <>
      {groups.map((g) => {
        const ready = g.current && (g.current.status === 'sent' || g.current.status === 'downloaded');
        return (
          <View key={g.docType} style={styles.reqItem}>
            <View style={styles.reqInfo}>
              <Text style={styles.reqName}>{g.label}</Text>
              {g.current && <Text style={styles.reqMeta}>{g.current.refNumber}</Text>}
            </View>
            <View style={styles.reqSide}>
              <View style={[styles.statusBadge, { backgroundColor: ready ? GEN_STATUS_META.sent.bg : '#e5e7eb' }]}>
                <Text style={[styles.statusBadgeText, { color: ready ? GEN_STATUS_META.sent.fg : '#6b7280' }]}>
                  {ready ? 'Ready' : 'Not Available Yet'}
                </Text>
              </View>
              {ready && g.current && (
                <Pressable style={[styles.reqBtn, styles.reqBtnView]} onPress={() => onView(g.current!.genId)}>
                  <Ionicons name="download-outline" size={11} color={Brand.teal2} />
                  <Text style={styles.reqBtnViewText}>View / Download</Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  emptyBox: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    gap: 4,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
  },
  bookingRow: {
    gap: 8,
  },
  bookingPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
    maxWidth: 180,
  },
  bookingPillActive: {
    backgroundColor: Brand.navy,
    borderColor: Brand.navy,
  },
  bookingPillText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.navy,
  },
  bookingPillTextActive: {
    color: Brand.white,
  },
  progressCard: {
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
  progressTop: {
    padding: 14,
    backgroundColor: Brand.navy,
  },
  progressBookingId: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.75)',
  },
  progressDest: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.white,
    marginTop: 2,
  },
  progressBody: {
    padding: 14,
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
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  trackerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    width: '47%',
  },
  trackerChipText: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    flexShrink: 1,
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
  },
  sectionSubtitle: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
    marginBottom: 8,
  },
  listCard: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  emptyListText: {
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  reqBtnUpload: {
    backgroundColor: Brand.navy,
  },
  reqBtnLightText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: Brand.white,
  },
});
