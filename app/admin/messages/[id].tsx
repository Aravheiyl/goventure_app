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

import { gradientFor } from '@/components/admin/gradients';
import { Brand, BrandFonts } from '@/constants/brand';
import { ChatMessage, Conversation } from '@/services/api';
import { getConversationMessages, sendMessage, setConversationClosed } from '@/services/messages';
import { initialsFor, timeAgo } from '@/utils/format';

export default function AdminConversationScreen() {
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

  const toggleClosed = async () => {
    if (!conversation) return;
    const closing = conversation.status === 'open';
    try {
      const updated = await setConversationClosed(conversationId, closing);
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

  const [from, to] = gradientFor(conversation.id);

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <SafeAreaView edges={['top']} style={styles.header}>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={20} color={Brand.navy} />
        </Pressable>
        <LinearGradient colors={[from, to]} style={styles.headerAvatar}>
          <Text style={styles.headerAvatarText}>{initialsFor(conversation.clientName ?? '?')}</Text>
        </LinearGradient>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.headerName} numberOfLines={1}>
            {conversation.clientName}
          </Text>
          <Text style={styles.headerDest} numberOfLines={1}>
            {conversation.destination} · {conversation.bookingReference}
          </Text>
        </View>
        <Pressable style={styles.closeButton} onPress={toggleClosed}>
          <Text style={styles.closeButtonText}>{conversation.status === 'open' ? 'Archive' : 'Reopen'}</Text>
        </Pressable>
      </SafeAreaView>

      {conversation.status === 'closed' && (
        <View style={styles.closedBanner}>
          <Ionicons name="archive-outline" size={13} color={Brand.muted} />
          <Text style={styles.closedBannerText}>This conversation is archived. Sending a message reopens it.</Text>
        </View>
      )}

      {messages.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No messages yet. Say hello!</Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.messagesList}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const mine = item.senderRole === 'admin';
            return (
              <View style={[styles.msgRow, mine && styles.msgRowMine]}>
                <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
                  <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{item.text}</Text>
                </View>
                <Text style={styles.msgTime}>{timeAgo(item.createdAt)}</Text>
              </View>
            );
          }}
        />
      )}

      <SafeAreaView edges={['bottom']} style={styles.inputBar}>
        <TextInput
          style={styles.input}
          placeholder="Type a message…"
          placeholderTextColor={Brand.muted}
          value={draft}
          onChangeText={setDraft}
          onSubmitEditing={handleSend}
        />
        <Pressable style={styles.sendButton} onPress={handleSend} disabled={sending}>
          {sending ? <ActivityIndicator color={Brand.white} size="small" /> : <Ionicons name="send" size={16} color={Brand.white} />}
        </Pressable>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f8fffe',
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Brand.white,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1.5,
    borderBottomColor: Brand.border,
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
  headerAvatarText: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 13,
    color: Brand.white,
  },
  headerName: {
    fontFamily: BrandFonts.bodyBold,
    fontSize: 14,
    color: Brand.navy,
  },
  headerDest: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
  },
  closeButton: {
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  closeButtonText: {
    fontFamily: BrandFonts.bodySemiBold,
    fontSize: 11,
    color: Brand.navy,
  },
  closedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    backgroundColor: '#f0f2f5',
  },
  closedBannerText: {
    fontFamily: BrandFonts.body,
    fontSize: 11,
    color: Brand.muted,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontFamily: BrandFonts.body,
    fontSize: 12.5,
    color: Brand.muted,
  },
  messagesList: {
    padding: 16,
    gap: 10,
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
  bubble: {
    maxWidth: '72%',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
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
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Brand.white,
    borderTopWidth: 1.5,
    borderTopColor: Brand.border,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: Brand.border,
    borderRadius: 25,
    paddingHorizontal: 16,
    paddingVertical: 10,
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
});
