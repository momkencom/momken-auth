import { createHash } from 'node:crypto';
import type { ThrottlerStorage } from '@nestjs/throttler';
import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service.js';

@Injectable()
export class DatabaseThrottlerStorage implements ThrottlerStorage {
  constructor(private readonly database: DatabaseService) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<{
    totalHits: number;
    timeToExpire: number;
    isBlocked: boolean;
    timeToBlockExpire: number;
  }> {
    const now = Date.now();
    const bucketKey = createHash('sha256')
      .update(`${throttlerName}:${key}`)
      .digest('hex');
    const result = await this.database.query<{
      total_hits: number;
      expires_at: number;
      blocked_until: number;
    }>(
      `INSERT INTO rate_limit_buckets (bucket_key, total_hits, expires_at, blocked_until)
       VALUES (?, 1, ?, 0)
       ON CONFLICT(bucket_key) DO UPDATE SET
         total_hits = CASE WHEN rate_limit_buckets.expires_at <= ? THEN 1 ELSE rate_limit_buckets.total_hits + 1 END,
         expires_at = CASE WHEN rate_limit_buckets.expires_at <= ? THEN ? ELSE rate_limit_buckets.expires_at END,
         blocked_until = CASE
           WHEN rate_limit_buckets.blocked_until > ? THEN rate_limit_buckets.blocked_until
           WHEN (CASE WHEN rate_limit_buckets.expires_at <= ? THEN 1 ELSE rate_limit_buckets.total_hits + 1 END) > ? THEN ?
           ELSE 0
         END
       RETURNING total_hits, expires_at, blocked_until`,
      [
        bucketKey,
        now + ttl,
        now,
        now,
        now + ttl,
        now,
        now,
        limit,
        now + blockDuration,
      ],
    );
    const row = result.rows[0];
    if (!row)
      throw new Error('Rate limit storage did not return its updated bucket');
    return {
      totalHits: Number(row.total_hits),
      timeToExpire: Math.max(0, Number(row.expires_at) - now),
      isBlocked: Number(row.blocked_until) > now,
      timeToBlockExpire: Math.max(0, Number(row.blocked_until) - now),
    };
  }
}
