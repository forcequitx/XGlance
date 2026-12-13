import type { PassGrant } from '@xglance/shared/api';
import { CappedMap, createChallenge, randomInt, verifySolution, type Challenge, type Solution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

import { PASS_LIFETIME_DAYS, PUZZLE_COST, PUZZLE_LIFETIME_S, PUZZLE_MAX_ATTEMPTS } from './config.ts';
import { DAY_S, nowSeconds } from './time.ts';

const PUZZLE_ALGORITHM = 'PBKDF2/SHA-256';
/** Solved puzzles remembered in memory, so each is accepted once. Forgetting one takes this many newer solved puzzles, each a
real solve, so a puzzle cannot be pushed out and used again within its PUZZLE_LIFETIME_S; a restart forgets them all. */
const SOLVED_PUZZLES_KEPT = 200_000;
/** The signature is exactly 43 base64url characters, an HMAC-SHA256's length, so `timingSafeEqual` always gets equal lengths. */
const PASS = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(\d{10})\.([A-Za-z0-9_-]{43})$/;

/** A key for one purpose, derived from the server secret, so passes and puzzles never share a key. */
const subkey = (secret: string, purpose: string) => createHmac('sha256', secret).update(purpose).digest('base64url');

/** A valid pass: the random ID the server chose for one install, which the per-user limits count against. */
export interface Pass {
  id: string;
}

/** Issues the puzzles an install solves to get a pass, and the signed passes it then sends with every request. */
export class Passes {
  private readonly passKey: string;
  private readonly puzzleKey: string;
  private readonly puzzleKeySignatureKey: string;
  private readonly solved = new CappedMap<string, boolean>({ maxSize: SOLVED_PUZZLES_KEPT });

  constructor(secret: string) {
    this.passKey = subkey(secret, 'pass');
    this.puzzleKey = subkey(secret, 'puzzle');
    this.puzzleKeySignatureKey = subkey(secret, 'puzzle-key');
  }

  /** A signed puzzle `difficulty` times harder than the base, valid for PUZZLE_LIFETIME_S. The attempts it needs start at 1, so
  a solver gains nothing from knowing the range. */
  puzzle(difficulty: number): Promise<Challenge> {
    return createChallenge({
      algorithm: PUZZLE_ALGORITHM,
      cost: PUZZLE_COST,
      counter: randomInt(PUZZLE_MAX_ATTEMPTS * difficulty),
      deriveKey,
      expiresAt: nowSeconds() + PUZZLE_LIFETIME_S,
      hmacSignatureSecret: this.puzzleKey,
      hmacKeySignatureSecret: this.puzzleKeySignatureKey,
    });
  }

  /** A new pass for a correctly solved puzzle this server signed, or null; each puzzle is accepted once, and a malformed one
  that makes the check throw is refused. */
  async redeem(body: unknown): Promise<PassGrant | null> {
    const { challenge, solution } = (body ?? {}) as { challenge?: Challenge; solution?: Solution };
    if (challenge?.parameters?.algorithm !== PUZZLE_ALGORITHM || typeof challenge.parameters.nonce !== 'string' || !solution) return null;
    const result = await verifySolution({ challenge, solution, deriveKey, hmacSignatureSecret: this.puzzleKey, hmacKeySignatureSecret: this.puzzleKeySignatureKey }).catch(() => null);
    if (!result?.verified || !this.solved.setIfAbsent(challenge.parameters.nonce, true)) return null;
    const id = randomUUID();
    const expiresAt = nowSeconds() + PASS_LIFETIME_DAYS * DAY_S;
    return { pass: `${id}.${expiresAt}.${this.sign(id, expiresAt)}`, expiresAt };
  }

  /** The pass in an `Authorization: Bearer` header, or null when it is missing, altered or expired. */
  verify(authorization: string | undefined): Pass | null {
    const match = PASS.exec(/^Bearer (\S+)$/i.exec(authorization ?? '')?.[1] ?? '');
    if (!match) return null;
    const [, id = '', expires = '', signature = ''] = match;
    const expiresAt = Number(expires);
    const expected = Buffer.from(this.sign(id, expiresAt));
    if (!timingSafeEqual(expected, Buffer.from(signature)) || expiresAt <= nowSeconds()) return null;
    return { id };
  }

  private sign(id: string, expiresAt: number): string {
    return createHmac('sha256', this.passKey).update(`${id}.${expiresAt}`).digest('base64url');
  }
}
