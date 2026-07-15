import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import type { AssistantPayload, Message, MessageRole, MessageStatus } from '../types';

interface MessageRow {
  id: string;
  conversation_id: string;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  payload: string | null;
  agent_id: string | null;
  error_code: string | null;
  created_at: number;
  updated_at: number;
}

function mapMessage(row: MessageRow): Message {
  return {
    id: row.id,
    conversationId: row.conversation_id,
    role: row.role,
    content: row.content,
    status: row.status,
    payload: row.payload ? JSON.parse(row.payload) as AssistantPayload : null,
    agentId: row.agent_id,
    errorCode: row.error_code,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export class MessageRepository {
  constructor(private readonly db: Database.Database) {}

  listByConversation(conversationId: string): Message[] {
    const rows = this.db.prepare(
      'SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC, rowid ASC'
    ).all(conversationId) as MessageRow[];
    return rows.map(mapMessage);
  }

  createUserMessage(conversationId: string, content: string, agentId: string): Message {
    const now = Date.now();
    const id = `m_${randomUUID()}`;
    this.db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, status, agent_id, created_at, updated_at)
      VALUES (?, ?, 'user', ?, 'completed', ?, ?, ?)
    `).run(id, conversationId, content, agentId, now, now);
    return {
      id, conversationId, role: 'user', content, status: 'completed', payload: null,
      agentId, errorCode: null, createdAt: now, updatedAt: now
    };
  }

  createAssistantMessage(conversationId: string, agentId: string): Message {
    const now = Date.now();
    const id = `m_${randomUUID()}`;
    this.db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, status, agent_id, created_at, updated_at)
      VALUES (?, ?, 'assistant', '', 'pending', ?, ?, ?)
    `).run(id, conversationId, agentId, now, now);
    return {
      id, conversationId, role: 'assistant', content: '', status: 'pending', payload: null,
      agentId, errorCode: null, createdAt: now, updatedAt: now
    };
  }

  createExchange(conversationId: string, content: string, agentId: string): { user: Message; assistant: Message } {
    return this.db.transaction(() => ({
      user: this.createUserMessage(conversationId, content, agentId),
      assistant: this.createAssistantMessage(conversationId, agentId)
    }))();
  }

  findById(id: string): Message | null {
    const row = this.db.prepare('SELECT * FROM messages WHERE id = ?').get(id) as MessageRow | undefined;
    return row ? mapMessage(row) : null;
  }

  findPreviousUserMessage(assistant: Message): Message | null {
    const row = this.db.prepare(`
      SELECT * FROM messages
      WHERE conversation_id = ? AND role = 'user'
        AND (created_at < ? OR (created_at = ? AND rowid < (SELECT rowid FROM messages WHERE id = ?)))
      ORDER BY created_at DESC, rowid DESC
      LIMIT 1
    `).get(assistant.conversationId, assistant.createdAt, assistant.createdAt, assistant.id) as MessageRow | undefined;
    return row ? mapMessage(row) : null;
  }

  markStreaming(id: string, reset = false): Message | null {
    const now = Date.now();
    if (reset) {
      this.db.prepare(`
        UPDATE messages
        SET content = '', status = 'streaming', payload = NULL, error_code = NULL, updated_at = ?
        WHERE id = ? AND role = 'assistant'
      `).run(now, id);
    } else {
      this.db.prepare(`
        UPDATE messages SET status = 'streaming', updated_at = ?
        WHERE id = ? AND role = 'assistant' AND status = 'pending'
      `).run(now, id);
    }
    return this.findById(id);
  }

  appendContent(id: string, delta: string): boolean {
    const result = this.db.prepare(`
      UPDATE messages SET content = content || ?, updated_at = ?
      WHERE id = ? AND status = 'streaming'
    `).run(delta, Date.now(), id);
    return result.changes === 1;
  }

  complete(id: string, payload: AssistantPayload): boolean {
    const result = this.db.prepare(`
      UPDATE messages SET status = 'completed', payload = ?, error_code = NULL, updated_at = ?
      WHERE id = ? AND status = 'streaming'
    `).run(JSON.stringify(payload), Date.now(), id);
    return result.changes === 1;
  }

  cancel(id: string): boolean {
    const result = this.db.prepare(`
      UPDATE messages SET status = 'cancelled', payload = NULL, error_code = NULL, updated_at = ?
      WHERE id = ? AND role = 'assistant' AND status IN ('pending', 'streaming')
    `).run(Date.now(), id);
    return result.changes === 1;
  }

  fail(id: string, errorCode: string): boolean {
    const result = this.db.prepare(`
      UPDATE messages SET status = 'failed', payload = NULL, error_code = ?, updated_at = ?
      WHERE id = ? AND role = 'assistant' AND status IN ('pending', 'streaming')
    `).run(errorCode, Date.now(), id);
    return result.changes === 1;
  }
}
