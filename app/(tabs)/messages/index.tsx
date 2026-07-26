import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { gradientFor } from '@/components/admin/gradients';
import { ClientShell } from '@/components/client/client-shell';
import { Brand, BrandFonts } from '@/constants/brand';
import { Conversation, ConversationStatus } from '@/services/api';
import { listConversations } from '@/services/messages';
import { timeAgo } from '@/utils/format';

const TABS: { key: ConversationStatus; label: string }[] = [
  { key: 'open', label: 'Open' },
  { key: 'closed', label: 'Archived' },
];

export default function ClientMessagesInboxScreen() {
  const [tab, setTab] = useState<ConversationStatus>('open');
  const [conversations, setConversations] = useState<Conversation[] | null>(null);

  const load = useCallback((status: ConversationStatus) => {
    setConversations(null);
    listConversations(status)
      .then(setConversations)
      .catch(() => setConversations([]));
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(tab);
    }, [load, tab]),
  );

  return (
    <ClientShell
      activeNav="messages"
      title="Messages"
      subtitle="Chat with our team about each of your bookings."
      variant="compact">
      <View style={styles.tabRow}>
        {TABS.map((t) => (
          <Pressable key={t.key} style={styles.tabItem} onPress={() => setTab(t.key)}>
            <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
            {tab === t.key && <View style={styles.tabUnderline} />}
          </Pressable>
        ))}
      </View>

      {conversations === null ? (
        <ActivityIndicator color={Brand.teal} style={{ marginTop: 24 }} />
      ) : conversations.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="chatbubbles-outline" size={26} color={Brand.muted} />
          <Text style={styles.emptyText}>
            {tab === 'open'
              ? 'No open conversations yet. Message us from one of your bookings.'
              : 'No archived conversations.'}
          </Text>
          {tab === 'open' && (
            <Pressable style={styles.browseButton} onPress={() => router.push('/(tabs)/bookings' as never)}>
              <Text style={styles.browseButtonText}>Go to My Bookings</Text>
            </Pressable>
          )}
        </View>
      ) : (
        conversations.map((conv) => {
          const unread = (conv.unreadCount ?? 0) > 0;
          return (
            <Pressable
              key={conv.id}
              style={styles.convItem}
              onPress={() => router.push(`/(tabs)/messages/${conv.id}` as never)}>
              <LinearGradient colors={gradientFor(conv.id)} style={styles.convAvatar}>
                <Ionicons name="airplane" size={18} color="rgba(255,255,255,0.9)" />
              </LinearGradient>
              <View style={styles.convInfo}>
                <Text style={styles.convDest} numberOfLines={1}>
                  {conv.destination}
                </Text>
                <Text style={styles.convRef} numberOfLines={1}>
                  {conv.bookingReference}
                </Text>
                <Text style={[styles.convPreview, unread && styles.convPreviewUnread]} numberOfLines={1}>
                  {conv.lastMessage ?? 'No messages yet'}
                </Text>
              </View>
              <View style={styles.convMeta}>
                {!!conv.lastMessageAt && <Text style={styles.convTime}>{timeAgo(conv.lastMessageAt)}</Text>}
                {unread ? (
                  <View style={styles.unreadBadge}>
                    <Text style={styles.unreadBadgeText}>{conv.unreadCount}</Text>
                  </View>
                ) : (
                  conv.status === 'closed' && (
                    <View style={styles.closedBadge}>
                      <Text style={styles.closedBadgeText}>Archived</Text>
                    </View>
                  )
                )}
              </View>
            </Pressable>
          );
        })
      )}
    </ClientShell>
  );
}

const styles = StyleSheet.create({
  tabRow: {
    flexDirection: 'row',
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
  browseButton: {
    marginTop: 10,
    backgroundColor: Brand.coral,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  browseButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 12.5,
    color: Brand.white,
  },
  convItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Brand.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Brand.border,
    padding: 12,
  },
  convAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  convInfo: {
    flex: 1,
    minWidth: 0,
  },
  convDest: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.navy,
  },
  convRef: {
    fontFamily: BrandFonts.body,
    fontSize: 10.5,
    color: Brand.muted,
  },
  convPreview: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    marginTop: 1,
  },
  convPreviewUnread: {
    color: Brand.navy,
    fontFamily: BrandFonts.bodySemiBold,
  },
  convMeta: {
    alignItems: 'flex-end',
    gap: 5,
  },
  convTime: {
    fontFamily: BrandFonts.body,
    fontSize: 10,
    color: Brand.muted,
  },
  closedBadge: {
    backgroundColor: '#f0f2f5',
    borderRadius: 20,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  closedBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 9,
    color: Brand.muted,
  },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Brand.coral,
  },
  unreadBadgeText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 10.5,
    color: Brand.white,
  },
});
