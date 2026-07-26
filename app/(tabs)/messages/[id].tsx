import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Brand, BrandFonts } from '@/constants/brand';
import { ChatMessage, Conversation } from '@/services/api';
import { getConversationMessages, sendMessage, setConversationClosed } from '@/services/messages';
import { clockTime, dateLabelFor } from '@/utils/format';

type ListItem = { kind: 'date'; key: string; label: string } | { kind: 'message'; key: string; message: ChatMessage };

function buildListItems(messages: ChatMessage[]): ListItem[] {
  const items: ListItem[] = [];
  let lastDateKey = '';
  for (const message of messages) {
    const dateKey = message.createdAt.slice(0, 10);
    if (dateKey !== lastDateKey) {
      items.push({ kind: 'date', key: `date-${dateKey}`, label: dateLabelFor(message.createdAt) });
      lastDateKey = dateKey;
    }
    items.push({ kind: 'message', key: `msg-${message.id}`, message });
  }
  return items;
}

export default function ClientConversationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversationId = Number(id);

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    getConversationMessages(conversationId)
      .then(({ conversation: conv, messages: msgs }) => {
        setConversation(conv);
        setMessages(msgs);
      })
      .catch(() => Alert.alert('Could not load conversation', 'Please go back and try again.'))
      .finally(() => setLoading(false));
  }, [conversationId]);

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setDraft('');
    try {
      const message = await sendMessage(conversationId, text);
      setMessages((prev) => [...prev, message]);
      setConversation((prev) => (prev ? { ...prev, status: 'open' } : prev));
      requestAnimationFrame(() => listRef.current?.scrollToEnd({ animated: true }));
    } catch (e) {
      Alert.alert('Could not send', e instanceof Error ? e.message : 'Please try again.');
      setDraft(text);
    } finally {
      setSending(false);
    }
  };

  const toggleArchived = async () => {
    if (!conversation) return;
    const archiving = conversation.status === 'open';
    try {
      const updated = await setConversationClosed(conversationId, archiving);
      setConversation(updated);
    } catch (e) {
      Alert.alert('Could not update conversation', e instanceof Error ? e.message : 'Please try again.');
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.centerFill}>
        <ActivityIndicator color={Brand.teal} />
      </SafeAreaView>
    );
  }

  if (!conversation) {
    return (
      <SafeAreaView style={styles.centerFill}>
        <Text style={styles.notFoundText}>Conversation not found.</Text>
      </SafeAreaView>
    );
  }

  const isArchived = conversation.status === 'closed';
  const listItems = buildListItems(messages);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView edges={['top']} style={styles.headerShadow}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()} hitSlop={6}>
            <Ionicons name="arrow-back" size={20} color={Brand.navy} />
          </Pressable>

          <LinearGradient colors={[Brand.teal, Brand.navy]} style={styles.headerAvatar}>
            <Ionicons name="airplane" size={17} color={Brand.white} />
          </LinearGradient>

          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.headerName} numberOfLines={1}>
              GoVenture Team
            </Text>
            <View style={styles.headerTripRow}>
              <Ionicons name="location-outline" size={11} color={Brand.muted} />
              <Text style={styles.headerTripText} numberOfLines={1}>
                {conversation.destination} · {conversation.bookingReference}
              </Text>
            </View>
          </View>

          <Pressable style={[styles.archiveButton, isArchived && styles.archiveButtonActive]} onPress={toggleArchived}>
            <Ionicons
              name={isArchived ? 'refresh-outline' : 'archive-outline'}
              size={13}
              color={isArchived ? Brand.white : Brand.navy}
            />
            <Text style={[styles.archiveButtonText, isArchived && styles.archiveButtonTextActive]}>
              {isArchived ? 'Reopen' : 'Archive'}
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>

      {isArchived && (
        <View style={styles.archivedBanner}>
          <Ionicons name="archive-outline" size={13} color={Brand.gold2} />
          <Text style={styles.archivedBannerText}>This conversation is archived. Sending a message reopens it.</Text>
        </View>
      )}

      {messages.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIconWrap}>
            <Ionicons name="chatbubbles-outline" size={26} color={Brand.teal2} />
          </View>
          <Text style={styles.emptyTitle}>Say hello!</Text>
          <Text style={styles.emptyText}>
            Ask the GoVenture team anything about your {conversation.destination} trip.
          </Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={listItems}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            if (item.kind === 'date') {
              return (
                <View style={styles.dateSeparatorRow}>
                  <View style={styles.dateSeparatorPill}>
                    <Text style={styles.dateSeparatorText}>{item.label}</Text>
                  </View>
                </View>
              );
            }
            const mine = item.message.senderRole === 'client';
            return (
              <View style={[styles.msgRow, mine && styles.msgRowMine]}>
                {!mine && (
                  <View style={styles.msgAvatar}>
                    <Ionicons name="airplane" size={11} color={Brand.white} />
                  </View>
                )}
                <View style={styles.msgBubbleCol}>
                  <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                    <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{item.message.text}</Text>
                  </View>
                  <Text style={[styles.msgTime, mine && styles.msgTimeMine]}>{clockTime(item.message.createdAt)}</Text>
                </View>
              </View>
            );
          }}
        />
      )}

      <SafeAreaView edges={['bottom']} style={styles.inputBarShadow}>
        <View style={styles.inputBar}>
          <TextInput
            style={styles.input}
            placeholder="Type a message…"
            placeholderTextColor={Brand.muted}
            value={draft}
            onChangeText={setDraft}
            onSubmitEditing={handleSend}
            multiline
          />
          <Pressable
            style={[styles.sendButton, !draft.trim() && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={sending || !draft.trim()}>
            {sending ? (
              <ActivityIndicator color={Brand.white} size="small" />
            ) : (
              <Ionicons name="send" size={16} color={Brand.white} />
            )}
          </Pressable>
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Brand.bg,
  },
  centerFill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notFoundText: {
    fontFamily: BrandFonts.body,
    color: Brand.muted,
  },
  headerShadow: {
    backgroundColor: Brand.white,
    shadowColor: Brand.navy,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerAvatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 14.5,
    color: Brand.navy,
  },
  headerTripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 1,
  },
  headerTripText: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
    flexShrink: 1,
  },
  archiveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  archiveButtonActive: {
    backgroundColor: Brand.teal,
    borderColor: Brand.teal,
  },
  archiveButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.navy,
  },
  archiveButtonTextActive: {
    color: Brand.white,
  },
  archivedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    backgroundColor: Brand.goldLight,
  },
  archivedBannerText: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.gold2,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 6,
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Brand.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontFamily: BrandFonts.heading,
    fontSize: 16,
    color: Brand.navy,
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
    textAlign: 'center',
    lineHeight: 18,
  },
  messagesList: {
    padding: 16,
    gap: 10,
  },
  dateSeparatorRow: {
    alignItems: 'center',
    marginVertical: 6,
  },
  dateSeparatorPill: {
    backgroundColor: 'rgba(13,59,102,0.07)',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  dateSeparatorText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 10.5,
    color: Brand.muted,
  },
  msgRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    marginBottom: 2,
  },
  msgRowMine: {
    flexDirection: 'row-reverse',
  },
  msgAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Brand.navy,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  msgBubbleCol: {
    maxWidth: '76%',
    gap: 3,
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    shadowColor: Brand.navy,
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  bubbleTheirs: {
    backgroundColor: Brand.white,
    borderBottomLeftRadius: 4,
  },
  bubbleMine: {
    backgroundColor: Brand.teal,
    borderBottomRightRadius: 4,
  },
  bubbleText: {
    fontFamily: BrandFonts.body,
    fontSize: 13,
    lineHeight: 19,
    color: Brand.navy,
  },
  bubbleTextMine: {
    color: Brand.white,
  },
  msgTime: {
    fontFamily: BrandFonts.body,
    fontSize: 9.5,
    color: Brand.muted,
    marginLeft: 4,
  },
  msgTimeMine: {
    textAlign: 'right',
    marginLeft: 0,
    marginRight: 4,
  },
  inputBarShadow: {
    backgroundColor: Brand.white,
    shadowColor: Brand.navy,
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -3 },
    elevation: 6,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    maxHeight: 100,
    fontFamily: BrandFonts.body,
    fontSize: 13,
    color: Brand.navy,
    backgroundColor: '#fafbfc',
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Brand.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: '#e3c9c9',
  },
});
