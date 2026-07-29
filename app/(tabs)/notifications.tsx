import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ClientShell } from '@/components/client/client-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { useNotifications } from '@/contexts/notifications-context';
import { AppNotification, NotificationCategory } from '@/services/api';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '@/services/notifications';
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

export default function ClientNotificationsScreen() {
  const { refresh } = useNotifications();
  const [notifications, setNotifications] = useState<AppNotification[] | null>(null);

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
      router.push('/(tabs)/messages' as never);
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
    <ClientShell
      activeNav="notifications"
      title="Notifications"
      subtitle="Stay updated on messages and announcements."
      variant="compact">
      <View style={styles.topRow}>
        <Text style={styles.countLabel}>
          {(notifications ?? []).length} notification{(notifications ?? []).length !== 1 ? 's' : ''}
        </Text>
        <Pressable
          style={[styles.markAllButton, !hasUnread && styles.markAllButtonDisabled]}
          onPress={handleMarkAllRead}
          disabled={!hasUnread}>
          <Text style={[styles.markAllText, !hasUnread && styles.markAllTextDisabled]}>Mark all read</Text>
        </Pressable>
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
    </ClientShell>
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
});
