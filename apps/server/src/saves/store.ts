import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import type { PostPresence } from '@xglance/shared/api';

/** One saved token check of a post. `confirmedAt` is null until the attestation is confirmed on Solana. */
export interface SaveRow {
  postId: string;
  mint: string;
  salt: Uint8Array;
  /** The exact bytes the fingerprint was made from. */
  record: Uint8Array;
  /** The attestation account on Solana. */
  address: string;
  /** The last transaction sent to write the attestation, and the block height after which it can no longer land. */
  signature: string | null;
  lastValidBlockHeight: number | null;
  savedAt: number;
  confirmedAt: number | null;
}

interface SaveColumns {
  post_id: string;
  mint: string;
  salt: Uint8Array;
  record: Uint8Array;
  address: string;
  signature: string | null;
  last_valid_block_height: number | null;
  saved_at: number;
  confirmed_at: number | null;
}

const toRow = (c: SaveColumns): SaveRow => ({
  postId: c.post_id,
  mint: c.mint,
  salt: c.salt,
  record: c.record,
  address: c.address,
  signature: c.signature,
  lastValidBlockHeight: c.last_valid_block_height,
  savedAt: c.saved_at,
  confirmedAt: c.confirmed_at,
});

/** Whether X still shows a post, as last checked; one row per post, whichever tokens of it are saved. */
interface PresenceRow {
  presence: Exclude<PostPresence, 'unknown'>;
  checkedAt: number;
  missingSince: number | null;
}

/** Saved posts in a SQLite file, with whether X still shows each post. The public proofs publish each save's salt, so deleting a
row takes a save off the proofs but cannot unlink a salt someone already copied. */
export class SaveStore {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS post_presence (
        post_id TEXT PRIMARY KEY,
        presence TEXT NOT NULL,
        checked_at INTEGER NOT NULL,
        missing_since INTEGER
      ) STRICT`);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS saves (
        post_id TEXT NOT NULL,
        mint TEXT NOT NULL,
        salt BLOB NOT NULL,
        record BLOB NOT NULL,
        address TEXT NOT NULL UNIQUE,
        signature TEXT,
        last_valid_block_height INTEGER,
        saved_at INTEGER NOT NULL,
        confirmed_at INTEGER,
        PRIMARY KEY (post_id, mint)
      ) STRICT`);
  }

  get(postId: string, mint: string): SaveRow | null {
    const columns = this.db.prepare('SELECT * FROM saves WHERE post_id = ? AND mint = ?').get(postId, mint) as SaveColumns | undefined;
    return columns ? toRow(columns) : null;
  }

  insert(row: Omit<SaveRow, 'signature' | 'lastValidBlockHeight' | 'confirmedAt'>): void {
    this.db
      .prepare('INSERT INTO saves (post_id, mint, salt, record, address, saved_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(row.postId, row.mint, row.salt, row.record, row.address, row.savedAt);
  }

  /** Records a transaction before it is sent, so a restart can tell whether it landed. Null clears one that was refused. */
  setSent(postId: string, mint: string, sent: { signature: string; lastValidBlockHeight: number } | null): void {
    this.db.prepare('UPDATE saves SET signature = ?, last_valid_block_height = ? WHERE post_id = ? AND mint = ?').run(sent?.signature ?? null, sent?.lastValidBlockHeight ?? null, postId, mint);
  }

  /** Marks a save confirmed; `signature` replaces the stored transaction when another one wrote the attestation. */
  confirm(postId: string, mint: string, at: number, signature?: string): void {
    this.db.prepare('UPDATE saves SET confirmed_at = ?, signature = COALESCE(?, signature) WHERE post_id = ? AND mint = ?').run(at, signature ?? null, postId, mint);
  }

  /** Confirmed saves, newest first, each with its place in the order (SQLite's rowid); `before` continues after that place. */
  listConfirmed(before: number | null, limit: number): Array<SaveRow & { seq: number }> {
    const rows = this.db
      .prepare('SELECT rowid AS seq, * FROM saves WHERE confirmed_at IS NOT NULL AND rowid < ? ORDER BY rowid DESC LIMIT ?')
      .all(before ?? Number.MAX_SAFE_INTEGER, limit) as unknown as Array<SaveColumns & { seq: number }>;
    return rows.map((columns) => ({ ...toRow(columns), seq: columns.seq }));
  }

  /** Confirmed saves of one post, one per token it names, newest first. */
  listConfirmedForPost(postId: string): SaveRow[] {
    const rows = this.db.prepare('SELECT * FROM saves WHERE confirmed_at IS NOT NULL AND post_id = ? ORDER BY rowid DESC').all(postId) as unknown as SaveColumns[];
    return rows.map(toRow);
  }

  countConfirmed(): number {
    return (this.db.prepare('SELECT COUNT(*) AS n FROM saves WHERE confirmed_at IS NOT NULL').get() as { n: number }).n;
  }

  presence(postId: string): PresenceRow | null {
    const row = this.db.prepare('SELECT presence, checked_at, missing_since FROM post_presence WHERE post_id = ?').get(postId) as
      | { presence: PresenceRow['presence']; checked_at: number; missing_since: number | null }
      | undefined;
    return row ? { presence: row.presence, checkedAt: row.checked_at, missingSince: row.missing_since } : null;
  }

  setPresence(postId: string, row: PresenceRow): void {
    this.db
      .prepare('INSERT INTO post_presence (post_id, presence, checked_at, missing_since) VALUES (?, ?, ?, ?) ON CONFLICT (post_id) DO UPDATE SET presence = excluded.presence, checked_at = excluded.checked_at, missing_since = excluded.missing_since')
      .run(postId, row.presence, row.checkedAt, row.missingSince);
  }
}
