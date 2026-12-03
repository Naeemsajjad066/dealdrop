import { Redis } from 'ioredis';
import { getEnv } from '../env.js';

let redisInstance: Redis | null = null;

export function getRedis(): Redis {
  if (!redisInstance) {
    const env = getEnv();
    redisInstance = new Redis(env.REDIS_URL);
  }
  return redisInstance;
}

// For convenience, export a getter
export const redis = new Proxy({} as Redis, {
  get(target, prop) {
    return getRedis()[prop as keyof Redis];
  },
  set(target, prop, value) {
    getRedis()[prop as keyof Redis] = value;
    return true;
  },
});
