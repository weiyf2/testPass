import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '../api/client';
import type { Conversation } from '../types';

export function useConversations() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiClient.listConversations();
      setConversations(result.conversations);
      setSelectedId((current) => current && result.conversations.some((item) => item.id === current)
        ? current : result.conversations[0]?.id ?? null);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '加载会话失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const createConversation = useCallback(async () => {
    const result = await apiClient.createConversation();
    setConversations((current) => [result.conversation, ...current]);
    setSelectedId(result.conversation.id);
    return result.conversation;
  }, []);

  return { conversations, selectedId, setSelectedId, loading, error, refresh, createConversation };
}
