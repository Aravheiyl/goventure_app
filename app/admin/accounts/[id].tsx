import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Brand, BrandFonts } from '@/constants/brand';
import { AccountDetail, AccountType } from '@/services/api';
import { getAccount } from '@/services/accounts';

const ROLE_STYLES: Record<AccountType, { bg: string; fg: string }> = {
  admin: { bg: '#d1e7dd', fg: '#0a5c36' },
  staff: { bg: '#cff4fc', fg: '#055160' },
  client: { bg: Brand.tealLight, fg: Brand.teal2 },
};

function formatCreatedAt(iso: string): string {
  if (!iso) return '—';
  return new Date(iso.replace(' ', 'T')).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

export default function AccountDetailScreen() {
  const { id, type } = useLocalSearchParams<{ id: string; type?: string }>();
  const accountType: AccountType = type === 'admin' || type === 'staff' ? type : 'client';
  const insets = useSafeAreaInsets();

  const [account, setAccount] = useState<AccountDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    getAccount(Number(id), accountType)
      .then(setAccount)
      .catch(() => setAccount(null))
      .finally(() => setLoading(false));
  }, [id, accountType]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.notFound}>
        <ActivityIndicator color={Brand.teal} />
      </SafeAreaView>
    );
  }

  if (!account) {
    return (
      <SafeAreaView style={styles.notFound}>
        <Text style={styles.notFoundText}>Account not found.</Text>
      </SafeAreaView>
    );
  }

  const roleStyle = ROLE_STYLES[account.type];

  return (
    <View style={styles.root}>
      <LinearGradient colors={[Brand.navy, '#1a5c8a']} style={[styles.banner, { height: insets.top + 90, paddingTop: insets.top }]}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Brand.white} />
        </Pressable>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.profileRow}>
          {account.pictureUrl ? (
            <Image source={{ uri: account.pictureUrl }} style={styles.bigAvatarImg} contentFit="cover" />
          ) : (
            <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.bigAvatar}>
              <Text style={styles.bigAvatarText}>{account.initials}</Text>
            </LinearGradient>
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.fullName}>{account.name}</Text>
            <Text style={styles.email}>{account.email}</Text>
            <View style={styles.badgeRow}>
              <View style={[styles.roleBadge, { backgroundColor: roleStyle.bg }]}>
                <Text style={[styles.roleBadgeText, { color: roleStyle.fg }]}>{account.roleLabel}</Text>
              </View>
              <View style={[styles.statusBadge, { backgroundColor: account.isActive ? '#d1e7dd' : '#f8d7da' }]}>
                <Text style={[styles.statusBadgeText, { color: account.isActive ? '#0a5c36' : '#842029' }]}>
                  {account.isActive ? 'Active' : 'Inactive'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Account Information</Text>
        <View style={styles.infoCard}>
          <InfoRow label="Address" value={account.address || '—'} />
          <InfoRow label="Cellphone Number" value={account.contactNumber || '—'} />
          <InfoRow label="Account Created" value={formatCreatedAt(account.createdAt)} />
          <InfoRow label="Password" value="••••••••••" last />
        </View>

        <Text style={styles.sectionTitle}>Recent Activity</Text>
        <View style={styles.infoCard}>
          {account.recentActivity.length === 0 ? (
            <Text style={styles.emptyActivityText}>No recent activity yet.</Text>
          ) : (
            account.recentActivity.map((a, i) => (
              <View key={i} style={[styles.activityRow, i === account.recentActivity.length - 1 && styles.infoRowLast]}>
                <Text style={styles.activityMessage} numberOfLines={2}>
                  {a.message}
                </Text>
                <Text style={styles.activityTime}>{a.timeAgo}</Text>
              </View>
            ))
          )}
        </View>

        <Pressable
          style={styles.editButton}
          onPress={() => Alert.alert('Edit Account', 'Editing account details is coming soon.')}>
          <Ionicons name="create-outline" size={16} color={Brand.white} />
          <Text style={styles.editButtonText}>Edit Account</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.infoRow, last && styles.infoRowLast]}>
      <Text style={styles.infoKey}>{label}</Text>
      <Text style={styles.infoVal}>{value}</Text>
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
  banner: {
    overflow: 'hidden',
  },
  backButton: {
    marginTop: 6,
    marginLeft: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 18,
    paddingTop: 0,
    marginTop: -30,
    gap: 8,
    paddingBottom: 40,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 16,
    marginBottom: 8,
    shadowColor: Brand.navy,
    shadowOpacity: 0.12,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
  },
  bigAvatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigAvatarImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
  },
  bigAvatarText: {
    fontFamily: BrandFonts.heading,
    fontSize: 20,
    color: Brand.white,
  },
  fullName: {
    fontFamily: BrandFonts.heading,
    fontSize: 17,
    color: Brand.navy,
  },
  email: {
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.muted,
    marginTop: 2,
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  roleBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
  },
  statusBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
  },
  sectionTitle: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: Brand.muted,
    marginTop: 8,
    marginBottom: 4,
  },
  infoCard: {
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    paddingHorizontal: 14,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  infoKey: {
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12.5,
    color: Brand.muted,
    flexShrink: 0,
  },
  infoVal: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
    textAlign: 'right',
    flexShrink: 1,
  },
  emptyActivityText: {
    paddingVertical: 14,
    fontFamily: BrandFonts.body,
    fontSize: 12,
    color: Brand.muted,
    textAlign: 'center',
  },
  activityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  activityMessage: {
    flex: 1,
    fontFamily: BrandFonts.bodyMedium,
    fontSize: 12,
    color: Brand.navy,
  },
  activityTime: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingVertical: 12,
    marginTop: 8,
  },
  editButtonText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
});
