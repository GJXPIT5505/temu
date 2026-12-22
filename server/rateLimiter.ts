// Sliding-window rate limiter + duplicate spam guard + periodic memory pruning
// ponytail: in-memory map — ceiling is single-node process; swap to Redis store when scaling horizontally.

interface Bucket {
  timestamps: number[];
  lastMessage?: string;
  lastMessageAt?: number;
  lastTouchedAt: number;
}

export class RateLimiter {
  private buckets = new Map<string, Bucket>();

  check(key: string, maxRequests: number, windowMs: number): { allowed: boolean; retryAfterMs?: number } {
    const now = Date.now();
    const bucket = this.buckets.get(key) ?? { timestamps: [], lastTouchedAt: now };
    bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
    bucket.lastTouchedAt = now;

    if (bucket.timestamps.length >= maxRequests) {
      const oldest = bucket.timestamps[0];
      return { allowed: false, retryAfterMs: Math.max(200, windowMs - (now - oldest)) };
    }

    bucket.timestamps.push(now);
    this.buckets.set(key, bucket);
    return { allowed: true };
  }

  checkChatSpam(userId: string, text: string): { allowed: boolean; reason?: string } {
    const trimmed = text.trim();
    if (!trimmed) return { allowed: false, reason: 'Pesan tidak boleh kosong.' };
    if (trimmed.length > 500) return { allowed: false, reason: 'Pesan maksimal 500 karakter.' };

    const rate = this.check(`chat:${userId}`, 6, 8000);
    if (!rate.allowed) {
      return { allowed: false, reason: 'Terlalu cepat mengirim pesan. Tunggu sebentar ya!' };
    }

    const bucket = this.buckets.get(`chat:${userId}`)!;
    const now = Date.now();
    if (bucket.lastMessage === trimmed.toLowerCase() && bucket.lastMessageAt && now - bucket.lastMessageAt < 4500) {
      return { allowed: false, reason: 'Hindari mengirim pesan yang sama berulang-ulang.' };
    }
    bucket.lastMessage = trimmed.toLowerCase();
    bucket.lastMessageAt = now;
    return { allowed: true };
  }

  prune(maxIdleMs = 5 * 60_000): number {
    const now = Date.now();
    let removed = 0;
    for (const [key, bucket] of this.buckets.entries()) {
      if (now - bucket.lastTouchedAt > maxIdleMs) {
        this.buckets.delete(key);
        removed++;
      }
    }
    return removed;
  }

  size(): number {
    return this.buckets.size;
  }
}
