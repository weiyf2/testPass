import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import type { Message, MessageRole, MessageStatus } from '../types';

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
    payload: row.payload ? JSON.parse(row.payload) as unknown : null,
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
}
