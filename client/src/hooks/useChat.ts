import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { apiClient, ApiError } from '../api/client';
import { postSse, type SseEvent } from '../api/sse';
import type { AssistantPayload, ChatMessage, Message } from '../types';

interface ChatState {
  messages: ChatMessage[];
  loading: boolean;
  error: string | null;
}

type Action =
  | { type: 'loading' }
  | { type: 'replace'; messages: Message[] }
  | { type: 'optimistic'; user: ChatMessage; assistant: ChatMessage }
  | { type: 'created'; temporaryId: string; messageId: string; createdAt: number }
  | { type: 'delta'; messageId: string; delta: string }
  | { type: 'completed'; messageId: string; payload: AssistantPayload }
  | { type: 'cancelled'; messageId: string }
  | { type: 'failed'; messageId: string; error: string }
  | { type: 'retrying'; messageId: string }
  | { type: 'error'; error: string | null };

const initialState: ChatState = { messages: [], loading: false, error: null };

export function chatReducer(state: ChatState, action: Action): ChatState {
  switch (action.type) {
    case 'loading': return { ...state, loading: true, error: null };
    case 'replace': return { messages: action.messages, loading: false, error: null };
    case 'optimistic': return { ...state, error: null, messages: [...state.messages, action.user, action.assistant] };
    case 'created': return {
      ...state,
      messages: state.messages.map((message) => {
        if (message.id === action.temporaryId) {
          return { ...message, id: action.messageId, createdAt: action.createdAt, updatedAt: action.createdAt, status: 'streaming' };
        }
        if (message.role === 'user' && message.status === 'sending') return { ...message, status: 'completed' };
        return message;
      })
    };
    case 'delta': return {
      ...state,
      messages: state.messages.map((message) => message.id === action.messageId
        ? { ...message, content: message.content + action.delta, status: 'streaming', updatedAt: Date.now() }
        : message)
    };
    case 'completed': return {
      ...state,
      messages: state.messages.map((message) => message.id === action.messageId
        ? { ...message, payload: action.payload, status: 'completed', updatedAt: Date.now() }
        : message)
    };
    case 'cancelled': return {
      ...state,
      messages: state.messages.map((message) => message.id === action.messageId
        ? { ...message, status: 'cancelled', updatedAt: Date.now() }
        : message)
    };
    case 'failed': return {
      ...state,
      error: action.error,
      messages: state.messages.map((message) => message.id === action.messageId
        ? { ...message, status: 'failed', updatedAt: Date.now() }
        : message)
    };
    case 'retrying': return {
      ...state,
      error: null,
      messages: state.messages.map((message) => message.id === action.messageId
        ? { ...message, content: '', payload: null, status: 'retryable', updatedAt: Date.now() }
        : message)
    };
    case 'error': return { ...state, error: action.error };
  }
}

interface CreatedData { messageId: string; createdAt: number }
interface DeltaData { messageId: string; delta: string }
interface CompletedData { messageId: string; payload: AssistantPayload }
interface TerminalData { messageId: string; message?: string }

export function useChat(conversationId: string | null) {
  const [state, dispatch] = useReducer(chatReducer, initialState);
  const controllerRef = useRef<AbortController | null>(null);
  const activeMessageIdRef = useRef<string | null>(null);
  const serverMessageIdRef = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (!conversationId) {
      dispatch({ type: 'replace', messages: [] });
      return;
    }
    dispatch({ type: 'loading' });
    try {
      const result = await apiClient.listMessages(conversationId);
      dispatch({ type: 'replace', messages: result.messages });
    } catch (cause) {
      dispatch({ type: 'error', error: cause instanceof Error ? cause.message : '读取历史消息失败' });
    }
  }, [conversationId]);

  useEffect(() => {
    controllerRef.current?.abort();
    activeMessageIdRef.current = null;
    serverMessageIdRef.current = null;
    void refresh();
    return () => controllerRef.current?.abort();
  }, [refresh]);

  const runStream = useCallback(async (url: string, body: unknown, temporaryId: string) => {
    const controller = new AbortController();
    controllerRef.current = controller;
    activeMessageIdRef.current = temporaryId;
    serverMessageIdRef.current = null;

    const handleEvent = (streamEvent: SseEvent) => {
      if (streamEvent.event === 'message.created') {
        const data = streamEvent.data as CreatedData;
        activeMessageIdRef.current = data.messageId;
        serverMessageIdRef.current = data.messageId;
        dispatch({ type: 'created', temporaryId, messageId: data.messageId, createdAt: data.createdAt });
      } else if (streamEvent.event === 'message.delta') {
        const data = streamEvent.data as DeltaData;
        dispatch({ type: 'delta', messageId: data.messageId, delta: data.delta });
      } else if (streamEvent.event === 'message.completed') {
        const data = streamEvent.data as CompletedData;
        dispatch({ type: 'completed', messageId: data.messageId, payload: data.payload });
        activeMessageIdRef.current = null;
      } else if (streamEvent.event === 'message.cancelled') {
        const data = streamEvent.data as TerminalData;
        dispatch({ type: 'cancelled', messageId: data.messageId });
        activeMessageIdRef.current = null;
      } else if (streamEvent.event === 'message.error') {
        const data = streamEvent.data as TerminalData;
        dispatch({ type: 'failed', messageId: data.messageId, error: data.message ?? '生成失败，请重试' });
        activeMessageIdRef.current = null;
      }
    };

    try {
      await postSse({ url, body, signal: controller.signal, onEvent: handleEvent });
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === 'AbortError')) {
        const id = activeMessageIdRef.current ?? temporaryId;
        const requestHint = cause instanceof ApiError && cause.requestId ? `（请求 ${cause.requestId}）` : '';
        dispatch({ type: 'failed', messageId: id, error: `${cause instanceof Error ? cause.message : '网络连接失败'}${requestHint}` });
      }
    } finally {
      controllerRef.current = null;
    }
  }, []);

  const send = useCallback(async (content: string) => {
    if (!conversationId || controllerRef.current) return;
    const now = Date.now();
    const temporaryAssistantId = `local-assistant-${now}`;
    dispatch({
      type: 'optimistic',
      user: {
        id: `local-user-${now}`, conversationId, role: 'user', content, status: 'sending', payload: null,
        agentId: 'work-assistant', errorCode: null, createdAt: now, updatedAt: now
      },
      assistant: {
        id: temporaryAssistantId, conversationId, role: 'assistant', content: '', status: 'sending', payload: null,
        agentId: 'work-assistant', errorCode: null, createdAt: now + 1, updatedAt: now + 1
      }
    });
    await runStream(`/api/conversations/${conversationId}/messages`, { content, agentId: 'work-assistant' }, temporaryAssistantId);
  }, [conversationId, runStream]);

  const cancel = useCallback(async () => {
    const messageId = activeMessageIdRef.current;
    const serverMessageId = serverMessageIdRef.current;
    controllerRef.current?.abort();
    if (!messageId) return;
    dispatch({ type: 'cancelled', messageId });
    activeMessageIdRef.current = null;
    if (!conversationId || !serverMessageId) return;
    try {
      await apiClient.cancelMessage(conversationId, serverMessageId);
    } catch (cause) {
      dispatch({ type: 'error', error: cause instanceof Error ? cause.message : '取消失败，请稍后重试' });
      await refresh();
    }
  }, [conversationId, refresh]);

  const retry = useCallback(async (messageId: string) => {
    if (!conversationId || controllerRef.current) return;
    dispatch({ type: 'retrying', messageId });
    activeMessageIdRef.current = messageId;
    await runStream(
      `/api/conversations/${conversationId}/messages/${messageId}/retry`,
      {},
      messageId
    );
  }, [conversationId, runStream]);

  const busy = useMemo(
    () => state.messages.some((message) => message.role === 'assistant' && ['sending', 'streaming', 'retryable'].includes(message.status)),
    [state.messages]
  );

  return {
    ...state,
    busy,
    send,
    cancel,
    retry,
    refresh,
    clearError: () => dispatch({ type: 'error', error: null }),
    reportError: (error: string) => dispatch({ type: 'error', error })
  };
}
