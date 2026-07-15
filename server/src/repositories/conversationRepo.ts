import { randomUUID } from 'node:crypto';
import type Database from 'better-sqlite3';
import type { Conversation } from '../types';

interface ConversationRow {
  id: string;
  title: string;
  agent_id: string;
  created_at: number;
  updated_at: number;
}

function mapConversation(row: ConversationRow): Conversation {
  return {
    id: row.id,
    title: row.title,
    agentId: row.agent_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

export class ConversationRepository {
  constructor(private readonly db: Database.Database) {}

  create(input: { title?: string; agentId?: string }): Conversation {
    const now = Date.now();
    const id = `c_${randomUUID()}`;
    const title = input.title?.trim() || '新会话';
    const agentId = input.agentId?.trim() || 'work-assistant';
    this.db.prepare(
      'INSERT INTO conversations (id, title, agent_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, title, agentId, now, now);
    return { id, title, agentId, createdAt: now, updatedAt: now };
  }

  findById(id: string): Conversation | null {
    const row = this.db.prepare('SELECT * FROM conversations WHERE id = ?').get(id) as ConversationRow | undefined;
    return row ? mapConversation(row) : null;
  }

  list(): Conversation[] {
    const rows = this.db.prepare('SELECT * FROM conversations ORDER BY updated_at DESC').all() as ConversationRow[];
    return rows.map(mapConversation);
  }

  touch(id: string, userContent?: string): void {
    const conversation = this.findById(id);
    if (!conversation) return;
    const title = conversation.title === '新会话' && userContent
      ? userContent.trim().slice(0, 20) || '新会话'
      : conversation.title;
    this.db.prepare('UPDATE conversations SET title = ?, updated_at = ? WHERE id = ?')
      .run(title, Date.now(), id);
  }
}
