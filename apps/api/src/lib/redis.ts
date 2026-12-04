import { Redis } from 'ioredis';
import { getEnv } from '../env.js';

let redisInstance: Redis | null = null;

export function getRedis(): Redis {
  if (!redisInstance) {
    redisInstance = new Redis(getEnv().REDIS_URL);
  }
  return redisInstance;
}

export const redis = new Proxy({} as Redis, {
  get(_target, prop) {
    const instance = getRedis();
    const value = instance[prop as keyof Redis];
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
