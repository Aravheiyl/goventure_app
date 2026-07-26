import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { Brand, BrandFonts } from '@/constants/brand';

export default function AdminSettingsScreen() {
  const [newBookings, setNewBookings] = useState(true);
  const [paymentUpdates, setPaymentUpdates] = useState(true);
  const [clientMessages, setClientMessages] = useState(true);
  const [documentSubmissions, setDocumentSubmissions] = useState(false);
  const [compactList, setCompactList] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [twoFactor, setTwoFactor] = useState(false);

  return (
    <AdminShell
      activeNav="settings"
      title="Settings"
      subtitle="Manage notifications, preferences and account security."
      variant="compact">
      <Text style={styles.sectionTitle}>Notifications</Text>
      <View style={styles.card}>
        <ToggleRow
          icon="calendar-outline"
          label="New Bookings"
          sub="Get notified when a client makes a new booking"
          value={newBookings}
          onValueChange={setNewBookings}
        />
        <ToggleRow
          icon="card-outline"
          label="Payment Updates"
          sub="Alerts for received or pending payments"
          value={paymentUpdates}
          onValueChange={setPaymentUpdates}
        />
        <ToggleRow
          icon="mail-outline"
          label="Client Messages"
          sub="Notify when a client sends a new message"
          value={clientMessages}
          onValueChange={setClientMessages}
        />
        <ToggleRow
          icon="document-text-outline"
          label="Document Submissions"
          sub="Notify when a client uploads a document"
          value={documentSubmissions}
          onValueChange={setDocumentSubmissions}
          last
        />
      </View>

      <Text style={styles.sectionTitle}>Preferences</Text>
      <View style={styles.card}>
        <ToggleRow
          icon="list-outline"
          label="Compact List View"
          sub="Show more items per screen with smaller cards"
          value={compactList}
          onValueChange={setCompactList}
        />
        <ToggleRow
          icon="refresh-outline"
          label="Auto-refresh Dashboard"
          sub="Keep stats and charts up to date automatically"
          value={autoRefresh}
          onValueChange={setAutoRefresh}
          last
        />
      </View>

      <Text style={styles.sectionTitle}>Security</Text>
      <View style={styles.card}>
        <ToggleRow
          icon="shield-checkmark-outline"
          label="Two-Factor Authentication"
          sub="Require a one-time code when signing in"
          value={twoFactor}
          onValueChange={setTwoFactor}
        />
        <LinkRow
          icon="lock-closed-outline"
          label="Change Password"
          onPress={() => router.push('/admin/profile' as never)}
        />
        <LinkRow
          icon="person-circle-outline"
          label="Edit Profile"
          onPress={() => router.push('/admin/profile' as never)}
          last
        />
      </View>

      <Text style={styles.sectionTitle}>About</Text>
      <View style={styles.card}>
        <InfoRow label="App Version" value="1.0.0" />
        <LinkRow
          icon="document-text-outline"
          label="Terms of Service"
          onPress={() => Alert.alert('Terms of Service', 'This will open the GoVenture terms of service.')}
        />
        <LinkRow
          icon="shield-outline"
          label="Privacy Policy"
          onPress={() => Alert.alert('Privacy Policy', 'This will open the GoVenture privacy policy.')}
          last
        />
      </View>
    </AdminShell>
  );
}

function ToggleRow({
  icon,
  label,
  sub,
  value,
  onValueChange,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  sub: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
  last?: boolean;
}) {
  return (
    <View style={[styles.row, last && styles.rowLast]}>
      <View style={styles.rowIconWrap}>
        <Ionicons name={icon} size={16} color={Brand.navy} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowSub} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: Brand.border, true: Brand.teal }}
        thumbColor={Brand.white}
      />
    </View>
  );
}

function LinkRow({
  icon,
  label,
  onPress,
  last,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable style={[styles.row, last && styles.rowLast]} onPress={onPress}>
      <View style={styles.rowIconWrap}>
        <Ionicons name={icon} size={16} color={Brand.navy} />
      </View>
      <Text style={[styles.rowLabel, { flex: 1 }]}>{label}</Text>
      <Ionicons name="chevron-forward" size={16} color={Brand.muted} />
    </Pressable>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { flex: 1 }]}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 15,
    color: Brand.navy,
  },
  card: {
    backgroundColor: Brand.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Brand.border,
    paddingHorizontal: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f2f5',
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
  },
  rowSub: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
    marginTop: 1,
  },
  rowValue: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.muted,
  },
});
