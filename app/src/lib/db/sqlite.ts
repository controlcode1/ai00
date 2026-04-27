import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

// ── DB file stored locally at: /app/data/conversations.db ─────────────────
const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "conversations.db");

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// Singleton connection
let _db: Database.Database | null = null;

function getDb(): Database.Database {
  if (_db) return _db;
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");  // Better concurrent performance
  _db.pragma("foreign_keys = ON");
  initSchema(_db);
  return _db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS conversations (
      id          TEXT PRIMARY KEY,
      title       TEXT NOT NULL,
      task        TEXT NOT NULL DEFAULT 'general',
      message     TEXT NOT NULL,
      result      TEXT NOT NULL,
      raw_text    TEXT,
      created_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
      updated_at  TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_conversations_created
      ON conversations(created_at DESC);
  `);
}

// ── Types ──────────────────────────────────────────────────────────────────
export interface ConversationRow {
  id: string;
  title: string;
  task: string;
  message: string;
  result: string;       // JSON string
  raw_text: string | null;
  created_at: string;
  updated_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  task: string;
  message: string;
  result: Record<string, unknown>;
  rawText: string | null;
  createdAt: string;
  updatedAt: string;
}

function rowToConversation(row: ConversationRow): Conversation {
  return {
    id: row.id,
    title: row.title,
    task: row.task,
    message: row.message,
    result: JSON.parse(row.result),
    rawText: row.raw_text,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ── CRUD operations ────────────────────────────────────────────────────────

/** Save a new conversation */
export function saveConversation(data: {
  id: string;
  title: string;
  task: string;
  message: string;
  result: Record<string, unknown>;
  rawText?: string;
}): Conversation {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT INTO conversations (id, title, task, message, result, raw_text)
    VALUES (@id, @title, @task, @message, @result, @raw_text)
  `);
  stmt.run({
    id: data.id,
    title: data.title,
    task: data.task,
    message: data.message,
    result: JSON.stringify(data.result),
    raw_text: data.rawText ?? null,
  });
  return getConversationById(data.id)!;
}

/** Get all conversations, newest first */
export function getAllConversations(limit = 50): Conversation[] {
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM conversations ORDER BY created_at DESC LIMIT ?`)
    .all(limit) as ConversationRow[];
  return rows.map(rowToConversation);
}

/** Get a single conversation by ID */
export function getConversationById(id: string): Conversation | null {
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM conversations WHERE id = ?`)
    .get(id) as ConversationRow | undefined;
  return row ? rowToConversation(row) : null;
}

/** Delete a conversation */
export function deleteConversation(id: string): boolean {
  const db = getDb();
  const info = db.prepare(`DELETE FROM conversations WHERE id = ?`).run(id);
  return info.changes > 0;
}

/** Search conversations by message text */
export function searchConversations(query: string): Conversation[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT * FROM conversations
      WHERE message LIKE ? OR title LIKE ?
      ORDER BY created_at DESC
      LIMIT 20
    `)
    .all(`%${query}%`, `%${query}%`) as ConversationRow[];
  return rows.map(rowToConversation);
}

/** Get stats */
export function getStats() {
  const db = getDb();
  const total = (db.prepare(`SELECT COUNT(*) as n FROM conversations`).get() as { n: number }).n;
  const byTask = db
    .prepare(`SELECT task, COUNT(*) as n FROM conversations GROUP BY task`)
    .all() as { task: string; n: number }[];
  return { total, byTask };
}
