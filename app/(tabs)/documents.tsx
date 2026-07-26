import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';

import { DOC_STATUS_META, DocRequirement } from '@/components/admin/documents-data';
import { ClientShell } from '@/components/client/client-shell';
import { CLIENT_DOCUMENTS, ClientDocBooking } from '@/components/client/sample-data';
import { Brand, BrandFonts } from '@/constants/brand';

const DOT_COLORS: Record<string, string> = {
  pending: '#d1d5db',
  uploaded: '#3b82f6',
  under_review: Brand.gold,
  approved: '#22c55e',
  rejected: Brand.coral,
};

export default function ClientDocumentsScreen() {
  const [bookings, setBookings] = useState<ClientDocBooking[]>(() =>
    CLIENT_DOCUMENTS.map((bk) => ({ ...bk, requirements: bk.requirements.map((r) => ({ ...r })) })),
  );
  const [activeBookingId, setActiveBookingId] = useState(bookings[0]?.bookingId);

  const activeBooking = bookings.find((bk) => bk.bookingId === activeBookingId);
  const progress = useMemo(() => {
    if (!activeBooking) return null;
    const reqs = activeBooking.requirements;
    const total = reqs.length;
    const submitted = reqs.filter((r) => r.status !== 'pending').length;
    const approved = reqs.filter((r) => r.status === 'approved').length;
    const rejected = reqs.filter((r) => r.status === 'rejected').length;
    const pct = total === 0 ? 0 : Math.round((approved / total) * 100);
    return { total, submitted, approved, rejected, pct };
  }, [activeBooking]);

  const clientReqs = activeBooking?.requirements.filter((r) => r.docType === 'client') ?? [];
  const agencyReqs = activeBooking?.requirements.filter((r) => r.docType === 'agency') ?? [];

  const handleUpload = (reqId: number) => {
    Alert.alert('Upload Document', 'This will simulate uploading a file for review.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Upload',
        onPress: () => {
          setBookings((prev) =>
            prev.map((bk) =>
              bk.bookingId !== activeBookingId
                ? bk
                : {
                    ...bk,
                    requirements: bk.requirements.map((r) =>
                      r.id === reqId
                        ? {
                            ...r,
                            status: 'under_review',
                            uploadedAt: new Date().toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            }),
                          }
                        : r,
                    ),
                  },
            ),
          );
        },
      },
    ]);
  };

  return (
    <ClientShell
      activeNav="documents"
      title="My Documents"
      subtitle="Upload requirements and track approval status for each trip."
      variant="compact">
      {bookings.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="document-text-outline" size={26} color={Brand.muted} />
          <Text style={styles.emptyText}>No document requirements yet.</Text>
        </View>
      ) : (
        <>
          <View style={styles.bookingRow}>
            {bookings.map((bk) => (
              <Pressable
                key={bk.bookingId}
                style={[styles.bookingPill, activeBookingId === bk.bookingId && styles.bookingPillActive]}
                onPress={() => setActiveBookingId(bk.bookingId)}>
                <Text
                  style={[
                    styles.bookingPillText,
                    activeBookingId === bk.bookingId && styles.bookingPillTextActive,
                  ]}
                  numberOfLines={1}>
                  {bk.destination}
                </Text>
              </Pressable>
            ))}
          </View>

          {activeBooking && progress && (
            <>
              <View style={styles.progressCard}>
                <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.progressTop}>
                  <Text style={styles.progressBookingId}>{activeBooking.bookingId}</Text>
                  <Text style={styles.progressDest}>{activeBooking.destination}</Text>
                </LinearGradient>
                <View style={styles.progressBody}>
                  <View style={styles.progressLabelRow}>
                    <Text style={styles.progressTitle}>Documents Progress</Text>
                    <Text style={styles.progressPct}>{progress.pct}%</Text>
                  </View>
                  <View style={styles.progressBarOuter}>
                    <LinearGradient
                      colors={[Brand.teal, Brand.navy]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={[styles.progressBarInner, { width: `${progress.pct}%` }]}
                    />
                  </View>
                  <View style={styles.chipsRow}>
                    <Chip label={`${progress.total} Total`} bg="#e5e7eb" fg="#6b7280" />
                    <Chip label={`${progress.submitted} Submitted`} bg="#dbeafe" fg="#1d4ed8" />
                    <Chip label={`${progress.approved} Approved`} bg="#d1fae5" fg="#065f46" />
                    {progress.rejected > 0 && (
                      <Chip label={`${progress.rejected} Rejected`} bg="#fee2e2" fg="#b91c1c" />
                    )}
                  </View>
                </View>
              </View>

              <Text style={styles.sectionTitle}>Documents You Need to Submit</Text>
              <View style={styles.listCard}>
                {clientReqs.length === 0 ? (
                  <Text style={styles.emptyListText}>Nothing to submit for this trip.</Text>
                ) : (
                  clientReqs.map((req) => (
                    <RequirementRow key={req.id} req={req} onUpload={() => handleUpload(req.id)} />
                  ))
                )}
              </View>

              <Text style={styles.sectionTitle}>Documents From GoVenture</Text>
              <View style={styles.listCard}>
                {agencyReqs.length === 0 ? (
                  <Text style={styles.emptyListText}>Nothing here yet.</Text>
                ) : (
                  agencyReqs.map((req) => <RequirementRow key={req.id} req={req} />)
                )}
              </View>
            </>
          )}
        </>
      )}
    </ClientShell>
  );
}

function Chip({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
    </View>
  );
}

function RequirementRow({ req, onUpload }: { req: DocRequirement; onUpload?: () => void }) {
  const meta = DOC_STATUS_META[req.status];
  const hasFile = req.status !== 'pending';

  return (
    <View style={styles.reqItem}>
      <View style={[styles.reqDot, { backgroundColor: DOT_COLORS[req.status] }]} />
      <View style={styles.reqInfo}>
        <Text style={styles.reqName}>{req.name}</Text>
        {!!req.description && <Text style={styles.reqDesc}>{req.description}</Text>}
        {!!req.uploadedAt && <Text style={styles.reqMeta}>Uploaded {req.uploadedAt}</Text>}
        {req.status === 'rejected' && (
          <Text style={styles.rejectedNote}>Please re-upload a clearer copy.</Text>
        )}
      </View>
      <View style={styles.reqSide}>
        <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
          <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
        </View>
        {onUpload ? (
          <Pressable style={styles.uploadBtn} onPress={onUpload}>
            <Ionicons name={hasFile ? 'sync-outline' : 'cloud-upload-outline'} size={12} color={Brand.white} />
            <Text style={styles.uploadBtnText}>{hasFile ? 'Replace' : 'Upload'}</Text>
          </Pressable>
        ) : (
          hasFile && (
            <View style={styles.viewBtn}>
              <Ionicons name="eye-outline" size={12} color={Brand.teal2} />
              <Text style={styles.viewBtnText}>View</Text>
            </View>
          )
        )}
      </View>
    </View>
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
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  bookingPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: Brand.white,
    borderWidth: 1.5,
    borderColor: Brand.border,
    maxWidth: '100%',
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
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  progressTop: {
    padding: 14,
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
    color: Brand.teal,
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
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  chip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
  },
  chipText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 14,
    color: Brand.navy,
  },
  listCard: {
    backgroundColor: Brand.white,
    borderRadius: 14,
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
  reqDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    marginTop: 5,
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
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.navy,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  uploadBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: Brand.white,
  },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.tealLight,
    borderWidth: 1,
    borderColor: Brand.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  viewBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: Brand.teal2,
  },
});
