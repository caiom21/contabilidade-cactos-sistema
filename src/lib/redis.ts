/**
 * @since v4.1 — Redis Singleton Client
 * Manages standard Redis connections for fast lookups.
 * Safe fallback is implemented: if REDIS_URL is missing or offline, lookups proceed directly to Postgres.
 */

import Redis from "ioredis";

declare global {
  var _redis: Redis | undefined;
}

const redisClient: Redis | null = null;
let isRedisOffline = false;

export function getRedis(): Redis | null {
  if (isRedisOffline) {
    return null;
  }

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    if (!globalThis._redis) {
      console.warn("[Redis] REDIS_URL not configured. Operating in Postgres-only mode.");
      isRedisOffline = true;
    }
    return null;
  }

  if (!globalThis._redis) {
    try {
      console.info("[Redis] Initializing connection...");
      globalThis._redis = new Redis(redisUrl, {
        maxRetriesPerRequest: 1,
        connectTimeout: 2000, // 2s timeout
        retryStrategy(times) {
          if (times > 3) {
            console.warn("[Redis] Connection failed 3 times. Disabling Redis fallback to Postgres.");
            isRedisOffline = true;
            return null; // Stop retrying
          }
          return Math.min(times * 100, 2000);
        }
      });

      globalThis._redis.on("error", (err) => {
        console.error("[Redis] Connection error:", err.message);
        isRedisOffline = true;
      });

    } catch (error: any) {
      console.error("[Redis] Initialization failed:", error.message);
      isRedisOffline = true;
      return null;
    }
  }

  return globalThis._redis;
}
