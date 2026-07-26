import {
  apiArchiveConversation,
  apiGetMessages,
  apiGetOrCreateConversation,
  apiListConversations,
  apiSendMessage,
  ChatMessage,
  Conversation,
  ConversationStatus,
} from '@/services/api';
import { getStoredToken } from '@/services/auth';

/** Gets (or starts) the conversation for a specific booking. Client-only. */
export async function getOrCreateConversation(bookingReference: string, destination: string): Promise<Conversation> {
  const token = await getStoredToken();
  const { conversation } = await apiGetOrCreateConversation(token, bookingReference, destination);
  return conversation;
}

export async function listConversations(status?: ConversationStatus): Promise<Conversation[]> {
  const token = await getStoredToken();
  const { conversations } = await apiListConversations(token, status);
  return conversations;
}

export async function getConversationMessages(
  conversationId: number,
): Promise<{ conversation: Conversation; messages: ChatMessage[] }> {
  const token = await getStoredToken();
  return apiGetMessages(token, conversationId);
}

export async function sendMessage(conversationId: number, text: string): Promise<ChatMessage> {
  const token = await getStoredToken();
  const { message } = await apiSendMessage(token, conversationId, text);
  return message;
}

export async function setConversationClosed(conversationId: number, closed: boolean): Promise<Conversation> {
  const token = await getStoredToken();
  const { conversation } = await apiArchiveConversation(token, conversationId, closed);
  return conversation;
}
