import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  DOC_BOOKINGS,
  DOC_STATUS_META,
  DocRequirement,
  docProgress,
} from '@/components/admin/documents-data';
import { Brand, BrandFonts } from '@/constants/brand';

const DOT_COLORS: Record<string, string> = {
  pending: '#d1d5db',
  uploaded: '#3b82f6',
  under_review: Brand.gold,
  approved: '#22c55e',
  rejected: Brand.coral,
};

export default function DocumentsDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const booking = DOC_BOOKINGS.find((bk) => bk.id === Number(id));
  const [tab, setTab] = useState<'client' | 'agency'>('client');

  if (!booking) {
    return (
      <SafeAreaView style={styles.notFound}>
        <Text style={styles.notFoundText}>Booking not found.</Text>
      </SafeAreaView>
    );
  }

  const progress = docProgress(booking);
  const clientReqs = booking.requirements.filter((r) => r.docType === 'client');
  const agencyReqs = booking.requirements.filter((r) => r.docType === 'agency');
  const activeReqs = tab === 'client' ? clientReqs : agencyReqs;

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.topBar}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Brand.navy} />
        </Pressable>
      </SafeAreaView>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.bookingHeader}>
          <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.bookingHeaderTop}>
            <Text style={styles.bookingCode}>{booking.tourCode}</Text>
            <Text style={styles.bookingDest}>{booking.destination}</Text>
            <View style={styles.clientRow}>
              <View style={styles.clientAvatar}>
                <Text style={styles.clientAvatarText}>{booking.initials}</Text>
              </View>
              <View>
                <Text style={styles.clientName}>{booking.clientName}</Text>
                <Text style={styles.clientEmail}>{booking.clientEmail}</Text>
              </View>
            </View>
          </LinearGradient>

          <View style={styles.progressSection}>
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
              <Chip label={`📁 ${progress.total} Total`} bg="#e5e7eb" fg="#6b7280" />
              <Chip label={`📤 ${progress.submitted} Submitted`} bg="#dbeafe" fg="#1d4ed8" />
              <Chip label={`✓ ${progress.approved} Approved`} bg="#d1fae5" fg="#065f46" />
              {progress.rejected > 0 && (
                <Chip label={`✗ ${progress.rejected} Rejected`} bg="#fee2e2" fg="#b91c1c" />
              )}
            </View>
          </View>
        </View>

        <View style={styles.tabsRow}>
          <Pressable
            style={[styles.tab, tab === 'client' && styles.tabActive]}
            onPress={() => setTab('client')}>
            <Text style={[styles.tabText, tab === 'client' && styles.tabTextActive]}>
              📂 Client Docs
            </Text>
            <View style={[styles.tabCount, tab === 'client' && styles.tabCountActive]}>
              <Text style={[styles.tabCountText, tab === 'client' && styles.tabCountTextActive]}>
                {clientReqs.length}
              </Text>
            </View>
          </Pressable>
          <Pressable
            style={[styles.tab, tab === 'agency' && styles.tabActive]}
            onPress={() => setTab('agency')}>
            <Text style={[styles.tabText, tab === 'agency' && styles.tabTextActive]}>
              🏢 Agency Docs
            </Text>
            <View style={[styles.tabCount, tab === 'agency' && styles.tabCountActive]}>
              <Text style={[styles.tabCountText, tab === 'agency' && styles.tabCountTextActive]}>
                {agencyReqs.length}
              </Text>
            </View>
          </Pressable>
        </View>

        <View style={styles.listCard}>
          <View style={styles.listHeader}>
            <Text style={styles.listHeaderTitle}>
              {tab === 'client' ? 'Client-Provided Documents' : 'Agency-Provided Documents'}
            </Text>
            <Pressable
              style={styles.addButton}
              onPress={() => Alert.alert('Add Requirement', 'Coming soon.')}>
              <Text style={styles.addButtonText}>＋ Add</Text>
            </Pressable>
          </View>

          {activeReqs.length === 0 ? (
            <Text style={styles.emptyText}>No requirements yet.</Text>
          ) : (
            activeReqs.map((req) => <RequirementRow key={req.id} req={req} />)
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Chip({ label, bg, fg }: { label: string; bg: string; fg: string }) {
  return (
    <View style={[styles.chip, { backgroundColor: bg }]}>
      <Text style={[styles.chipText, { color: fg }]}>{label}</Text>
    </View>
  );
}

function RequirementRow({ req }: { req: DocRequirement }) {
  const meta = DOC_STATUS_META[req.status];
  const hasFile = req.status !== 'pending';

  return (
    <View style={styles.reqItem}>
      <View style={[styles.reqDot, { backgroundColor: DOT_COLORS[req.status] }]} />
      <View style={styles.reqInfo}>
        <View style={styles.reqNameRow}>
          {req.generated !== undefined && (
            <View
              style={[
                styles.srcBadge,
                { backgroundColor: req.generated ? Brand.tealLight : '#f0f2f5' },
              ]}>
              <Text style={{ fontSize: 10 }}>{req.generated ? '✨' : '📎'}</Text>
            </View>
          )}
          <Text style={styles.reqName}>{req.name}</Text>
        </View>
        {!!req.description && <Text style={styles.reqDesc}>{req.description}</Text>}
        {!!req.uploadedAt && <Text style={styles.reqMeta}>Uploaded {req.uploadedAt}</Text>}
      </View>
      <View style={styles.reqSide}>
        <View style={[styles.statusBadge, { backgroundColor: meta.bg }]}>
          <Text style={[styles.statusBadgeText, { color: meta.fg }]}>{meta.label}</Text>
        </View>
        <View style={styles.reqActions}>
          {hasFile && (
            <Pressable
              style={[styles.reqBtn, styles.reqBtnView]}
              onPress={() => Alert.alert('View', 'Document preview coming soon.')}>
              <Text style={styles.reqBtnViewText}>👁 View</Text>
            </Pressable>
          )}
          {req.docType === 'client' ? (
            <Pressable
              style={[styles.reqBtn, styles.reqBtnReview]}
              onPress={() => Alert.alert('Review', 'Coming soon.')}>
              <Text style={styles.reqBtnLightText}>Review</Text>
            </Pressable>
          ) : req.generated ? (
            <Pressable
              style={[styles.reqBtn, styles.reqBtnGenerate]}
              onPress={() => Alert.alert('Generate', 'Coming soon.')}>
              <Text style={styles.reqBtnLightText}>{hasFile ? '⟳ Regenerate' : '✨ Generate'}</Text>
            </Pressable>
          ) : (
            <Pressable
              style={[styles.reqBtn, styles.reqBtnUpload]}
              onPress={() => Alert.alert('Upload', 'Coming soon.')}>
              <Text style={styles.reqBtnLightText}>{hasFile ? '↺ Replace' : '＋ Upload'}</Text>
            </Pressable>
          )}
          <Pressable
            style={[styles.reqBtn, styles.reqBtnDelete]}
            onPress={() => Alert.alert('Remove requirement?', req.name)}>
            <Text style={styles.reqBtnDeleteText}>✕</Text>
          </Pressable>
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
  notFound: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    fontFamily: BrandFonts.body,
    color: Brand.muted,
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
    gap: 16,
    paddingBottom: 40,
  },
  bookingHeader: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  bookingHeaderTop: {
    padding: 16,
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
    marginBottom: 10,
  },
  clientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clientAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clientAvatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12,
    color: Brand.white,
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
    borderTopWidth: 1,
    borderTopColor: Brand.border,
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
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
  },
  tabActive: {
    backgroundColor: Brand.navy,
  },
  tabText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12,
    color: Brand.muted,
  },
  tabTextActive: {
    color: Brand.white,
  },
  tabCount: {
    backgroundColor: Brand.tealLight,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  tabCountActive: {
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  tabCountText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10,
    color: Brand.navy,
  },
  tabCountTextActive: {
    color: Brand.white,
  },
  listCard: {
    backgroundColor: Brand.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Brand.border,
    overflow: 'hidden',
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: Brand.border,
  },
  listHeaderTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 12.5,
    color: Brand.navy,
  },
  addButton: {
    backgroundColor: Brand.teal,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11.5,
    color: Brand.white,
  },
  emptyText: {
    padding: 24,
    textAlign: 'center',
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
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
  reqNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  srcBadge: {
    width: 16,
    height: 16,
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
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
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  reqBtnView: {
    backgroundColor: Brand.tealLight,
    borderWidth: 1,
    borderColor: Brand.border,
  },
  reqBtnViewText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10,
    color: Brand.teal,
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
});
