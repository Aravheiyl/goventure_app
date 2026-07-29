import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { AccountStats, AccountSummary, AccountType } from '@/services/api';
import { createAccount, listAccounts } from '@/services/accounts';

const AVATAR_COLORS = ['#2EC4B6', '#C9A84C', '#5A189A', '#FF6B6B', '#0074D9', '#2D6A4F'];

const ROLE_STYLES: Record<AccountType, { bg: string; fg: string }> = {
  admin: { bg: '#d1e7dd', fg: '#0a5c36' },
  staff: { bg: '#cff4fc', fg: '#055160' },
  client: { bg: Brand.tealLight, fg: Brand.teal2 },
};

const ROLE_FILTERS: { key: 'all' | AccountType; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'admin', label: 'Admin' },
  { key: 'staff', label: 'Staff' },
  { key: 'client', label: 'Client' },
];

const STAFF_TYPE_OPTIONS: ('staff' | 'admin')[] = ['staff', 'admin'];

export default function AdminAccountsScreen() {
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | AccountType>('all');
  const [stats, setStats] = useState<AccountStats | null>(null);
  const [accounts, setAccounts] = useState<AccountSummary[] | null>(null);
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [staffRole, setStaffRole] = useState<'staff' | 'admin'>('staff');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const load = useCallback(() => {
    listAccounts({ role: roleFilter, search: query.trim() || undefined })
      .then(({ stats: s, accounts: a }) => {
        setStats(s);
        setAccounts(a);
      })
      .catch(() => setAccounts([]));
  }, [roleFilter, query]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // Debounced re-search as the admin types, instead of one request per keystroke.
  useEffect(() => {
    const timeout = setTimeout(load, 300);
    return () => clearTimeout(timeout);
  }, [load]);

  const openAddModal = () => {
    setStaffRole('staff');
    setFirstName('');
    setLastName('');
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setAddModalVisible(true);
  };

  const submitAddStaff = async () => {
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password || !confirmPassword) {
      Alert.alert('Missing information', 'Please fill in all required fields.');
      return;
    }
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      Alert.alert('Weak password', 'Password must be at least 8 characters with letters and numbers.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Please re-enter matching passwords.');
      return;
    }
    setCreating(true);
    try {
      const { username } = await createAccount({
        fname: firstName.trim(),
        surname: lastName.trim(),
        email: email.trim(),
        role: staffRole,
        password,
        confirmPassword,
      });
      setAddModalVisible(false);
      Alert.alert('Account created', `A ${staffRole} account for ${firstName} ${lastName} was created (username: ${username}).`);
      load();
    } catch (e) {
      Alert.alert('Could not create account', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setCreating(false);
    }
  };

  return (
    <AdminShell activeNav="accounts" title="Accounts" subtitle="Manage all account details." variant="compact">
      <View style={styles.statGrid}>
        <StatCard icon="people-outline" label="Total Users" value={stats ? String(stats.totalUsers) : '—'} />
        <StatCard icon="shield-checkmark-outline" label="Admin" value={stats ? String(stats.adminCount) : '—'} />
        <StatCard icon="briefcase-outline" label="Staff" value={stats ? String(stats.staffCount) : '—'} />
        <StatCard icon="bag-handle-outline" label="Clients" value={stats ? String(stats.clientCount) : '—'} />
      </View>

      <View style={styles.listHeadRow}>
        <Text style={styles.sectionTitle}>All Accounts</Text>
        <Pressable style={styles.addBtn} onPress={openAddModal}>
          <Ionicons name="add" size={15} color={Brand.white} />
          <Text style={styles.addBtnText}>Add Staff</Text>
        </Pressable>
      </View>

      <TextInput
        style={styles.searchInput}
        placeholder="Search by name, email or role…"
        placeholderTextColor={Brand.muted}
        value={query}
        onChangeText={setQuery}
      />

      <View style={styles.roleRow}>
        {ROLE_FILTERS.map((r) => (
          <Pressable
            key={r.key}
            style={[styles.rolePill, roleFilter === r.key && styles.rolePillActive]}
            onPress={() => setRoleFilter(r.key)}>
            <Text style={[styles.rolePillText, roleFilter === r.key && styles.rolePillTextActive]}>
              {r.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {accounts === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
      ) : accounts.length === 0 ? (
        <Text style={styles.emptyText}>No accounts found.</Text>
      ) : (
        accounts.map((acc, idx) => <AccountRow key={`${acc.type}-${acc.id}`} account={acc} avatarColor={AVATAR_COLORS[idx % AVATAR_COLORS.length]} />)
      )}

      <Modal visible={addModalVisible} transparent animationType="fade" onRequestClose={() => setAddModalVisible(false)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setAddModalVisible(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Add Staff Account</Text>
                <Pressable onPress={() => setAddModalVisible(false)} hitSlop={6}>
                  <Ionicons name="close" size={18} color={Brand.muted} />
                </Pressable>
              </View>

              <Text style={styles.fieldLabel}>Account Type</Text>
              <View style={styles.typeRow}>
                {STAFF_TYPE_OPTIONS.map((opt) => (
                  <Pressable
                    key={opt}
                    style={[styles.typeOpt, staffRole === opt && styles.typeOptSel]}
                    onPress={() => setStaffRole(opt)}>
                    <Text style={[styles.typeOptText, staffRole === opt && styles.typeOptTextSel]}>
                      {opt === 'staff' ? 'Staff' : 'Admin'}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>First Name</Text>
                  <TextInput style={styles.modalInput} value={firstName} onChangeText={setFirstName} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Last Name</Text>
                  <TextInput style={styles.modalInput} value={lastName} onChangeText={setLastName} />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Email</Text>
              <TextInput
                style={styles.modalInput}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />

              <View style={styles.fieldRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Password</Text>
                  <TextInput
                    style={styles.modalInput}
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.fieldLabel}>Confirm Password</Text>
                  <TextInput
                    style={styles.modalInput}
                    secureTextEntry
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                  />
                </View>
              </View>
              <Text style={styles.hintText}>
                At least 8 characters, with letters and numbers. A username will be generated automatically.
              </Text>

              <View style={styles.modalFooter}>
                <Pressable style={styles.btnCancel} onPress={() => setAddModalVisible(false)} disabled={creating}>
                  <Text style={styles.btnCancelText}>Cancel</Text>
                </Pressable>
                <Pressable style={styles.btnSubmit} onPress={submitAddStaff} disabled={creating}>
                  {creating ? <ActivityIndicator color={Brand.white} size="small" /> : <Text style={styles.btnSubmitText}>Create Account</Text>}
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </AdminShell>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statIconWrap}>
        <Ionicons name={icon} size={20} color={Brand.navy} />
      </View>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

function AccountRow({ account, avatarColor }: { account: AccountSummary; avatarColor: string }) {
  const roleStyle = ROLE_STYLES[account.type];
  return (
    <Pressable style={styles.accItem} onPress={() => router.push(`/admin/accounts/${account.id}?type=${account.type}` as never)}>
      <View style={[styles.accAvatar, { backgroundColor: avatarColor }]}>
        <Text style={styles.accAvatarText}>{account.initials}</Text>
      </View>
      <View style={styles.accInfo}>
        <Text style={styles.accName} numberOfLines={1}>
          {account.name}
        </Text>
        <Text style={styles.accEmail} numberOfLines={1}>
          {account.email}
        </Text>
      </View>
      <View style={[styles.roleBadge, { backgroundColor: roleStyle.bg }]}>
        <Text style={[styles.roleBadgeText, { color: roleStyle.fg }]}>{account.roleLabel}</Text>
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
    backgroundColor: Brand.tealLight,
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
    fontSize: 20,
    color: Brand.navy,
  },
  listHeadRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Brand.coral,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addBtnText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.white,
  },
  searchInput: {
    backgroundColor: Brand.tealLight,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
  },
  roleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  rolePill: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: Brand.tealLight,
    borderWidth: 1.5,
    borderColor: Brand.border,
  },
  rolePillActive: {
    backgroundColor: Brand.teal,
    borderColor: Brand.teal,
  },
  rolePillText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 11,
    color: Brand.muted,
  },
  rolePillTextActive: {
    color: Brand.white,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
    paddingVertical: 20,
  },
  accItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Brand.border,
    padding: 12,
  },
  accAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accAvatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
  accInfo: {
    flex: 1,
    minWidth: 0,
  },
  accName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13.5,
    color: Brand.navy,
  },
  accEmail: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 1,
  },
  roleBadge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 20,
  },
  roleBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9.5,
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
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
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
  hintText: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 8,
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
});
