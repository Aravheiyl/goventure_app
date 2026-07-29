import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { AdminShell } from '@/components/admin/admin-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNotifications } from '@/contexts/notifications-context';
import { AppNotification, NotificationCategory } from '@/services/api';
import {
  createNotification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/services/notifications';
import { timeAgo } from '@/utils/format';

// Mirrors the website's notifCategoryIconSvg() (helpers/notifications.php) —
// same category-to-icon mapping, just Ionicons instead of inline SVG paths.
const CATEGORY_ICONS: Record<NotificationCategory, keyof typeof Ionicons.glyphMap> = {
  booking: 'briefcase-outline',
  payment: 'card-outline',
  document: 'document-text-outline',
  message: 'chatbubble-outline',
  security: 'shield-checkmark-outline',
  reminder: 'alarm-outline',
  system: 'megaphone-outline',
};

const CATEGORY_COLORS: Record<NotificationCategory, string> = {
  booking: Brand.navy,
  payment: Brand.teal2,
  document: Brand.navy,
  message: Brand.navy,
  security: Brand.coral,
  reminder: Brand.gold,
  system: Brand.gold,
};

export default function AdminNotificationsScreen() {
  const { refresh } = useNotifications();
  const [notifications, setNotifications] = useState<AppNotification[] | null>(null);
  const [composeVisible, setComposeVisible] = useState(false);

  const load = useCallback(() => {
    listNotifications()
      .then(({ notifications: list }) => setNotifications(list))
      .catch(() => setNotifications([]));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const handlePress = async (item: AppNotification) => {
    if (!item.read) {
      setNotifications((prev) => prev?.map((n) => (n.id === item.id ? { ...n, read: true } : n)) ?? prev);
      markNotificationRead(item.id)
        .then(refresh)
        .catch(() => {});
    }
    if (item.category === 'message') {
      router.push('/admin/messages' as never);
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev?.map((n) => ({ ...n, read: true })) ?? prev);
    try {
      await markAllNotificationsRead();
      await refresh();
    } catch {
      // The list already looks read locally; a background refresh will reconcile if needed.
    }
  };

  const hasUnread = (notifications ?? []).some((n) => !n.read);

  return (
    <AdminShell
      activeNav="notifications"
      title="Notifications"
      subtitle="Broadcast announcements and stay on top of client activity."
      variant="compact">
      <View style={styles.topRow}>
        <Text style={styles.countLabel}>
          {(notifications ?? []).length} notification{(notifications ?? []).length !== 1 ? 's' : ''}
        </Text>
        <View style={styles.topRowActions}>
          <Pressable style={styles.composeButton} onPress={() => setComposeVisible(true)}>
            <Ionicons name="megaphone-outline" size={13} color={Brand.white} />
            <Text style={styles.composeButtonText}>New</Text>
          </Pressable>
          <Pressable
            style={[styles.markAllButton, !hasUnread && styles.markAllButtonDisabled]}
            onPress={handleMarkAllRead}
            disabled={!hasUnread}>
            <Text style={[styles.markAllText, !hasUnread && styles.markAllTextDisabled]}>Mark all read</Text>
          </Pressable>
        </View>
      </View>

      {notifications === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
      ) : notifications.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="notifications-outline" size={26} color={Brand.muted} />
          <Text style={styles.emptyText}>No notifications yet.</Text>
        </View>
      ) : (
        notifications.map((item) => (
          <Pressable
            key={item.id}
            style={[styles.item, !item.read && styles.itemUnread]}
            onPress={() => handlePress(item)}>
            <View style={[styles.iconChip, { backgroundColor: CATEGORY_COLORS[item.category] }]}>
              <Ionicons name={CATEGORY_ICONS[item.category]} size={16} color={Brand.white} />
            </View>
            <View style={styles.itemBody}>
              <Text style={[styles.itemTitle, !item.read && styles.itemTitleUnread]} numberOfLines={2}>
                {item.title}
              </Text>
              {!!item.body && (
                <Text style={styles.itemPreview} numberOfLines={2}>
                  {item.body}
                </Text>
              )}
              <Text style={styles.itemTime}>{timeAgo(item.createdAt)}</Text>
            </View>
            {!item.read && <View style={styles.unreadDot} />}
          </Pressable>
        ))
      )}

      <ComposeModal visible={composeVisible} onClose={() => setComposeVisible(false)} onSent={load} />
    </AdminShell>
  );
}

function ComposeModal({
  visible,
  onClose,
  onSent,
}: {
  visible: boolean;
  onClose: () => void;
  onSent: () => void;
}) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [targetEmail, setTargetEmail] = useState('');
  const [sending, setSending] = useState(false);

  const reset = () => {
    setTitle('');
    setBody('');
    setTargetEmail('');
  };

  const handleSend = async () => {
    if (!title.trim()) {
      Alert.alert('Missing title', 'Please enter a title for the announcement.');
      return;
    }
    setSending(true);
    try {
      await createNotification(title.trim(), body.trim() || undefined, targetEmail.trim() || undefined);
      reset();
      onClose();
      onSent();
      Alert.alert(
        'Sent',
        targetEmail.trim() ? `Announcement sent to ${targetEmail.trim()}.` : 'Announcement sent to all clients.',
      );
    } catch (e) {
      Alert.alert('Could not send', e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose}>
        <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Announcement</Text>
            <Pressable onPress={onClose} hitSlop={6}>
              <Ionicons name="close" size={18} color={Brand.muted} />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>Title</Text>
          <TextInput style={styles.modalInput} value={title} onChangeText={setTitle} placeholder="e.g. System maintenance" placeholderTextColor={Brand.muted} />

          <Text style={styles.fieldLabel}>Message (optional)</Text>
          <TextInput
            style={[styles.modalInput, styles.modalInputMultiline]}
            value={body}
            onChangeText={setBody}
            placeholder="Details for the client…"
            placeholderTextColor={Brand.muted}
            multiline
          />

          <Text style={styles.fieldLabel}>Target Client Email (optional)</Text>
          <TextInput
            style={styles.modalInput}
            value={targetEmail}
            onChangeText={setTargetEmail}
            placeholder="Leave blank to send to all clients"
            placeholderTextColor={Brand.muted}
            keyboardType="email-address"
            autoCapitalize="none"
          />

          <View style={styles.modalFooter}>
            <Pressable style={styles.btnCancel} onPress={onClose} disabled={sending}>
              <Text style={styles.btnCancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.btnSubmit} onPress={handleSend} disabled={sending}>
              {sending ? <ActivityIndicator color={Brand.white} size="small" /> : <Text style={styles.btnSubmitText}>Send</Text>}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: -8,
  },
  countLabel: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
  },
  topRowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  composeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    backgroundColor: Brand.navy,
  },
  composeButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.white,
  },
  markAllButton: {
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  markAllButtonDisabled: {
    opacity: 0.4,
  },
  markAllText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11.5,
    color: Brand.teal2,
  },
  markAllTextDisabled: {
    color: Brand.muted,
  },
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
    textAlign: 'center',
    marginTop: 4,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 12,
  },
  itemUnread: {
    borderColor: Brand.teal,
    backgroundColor: Brand.tealLight,
  },
  iconChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
  },
  itemTitle: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 13,
    color: Brand.navy,
  },
  itemTitleUnread: {
    fontFamily: BrandFonts.bodyBold,
  },
  itemPreview: {
    fontFamily: BrandFonts.body,
    fontSize: 11.5,
    color: Brand.muted,
    marginTop: 2,
  },
  itemTime: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
    marginTop: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Brand.coral,
    marginTop: 4,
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
  modalInputMultiline: {
    minHeight: 70,
    textAlignVertical: 'top',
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
