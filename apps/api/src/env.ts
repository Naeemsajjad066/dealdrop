import { z } from 'zod';

const envSchema = z.object({
  // Database
  DATABASE_URL: z.string().url(),
  
  // Redis
  REDIS_URL: z.string().url(),
  
  // Server
  API_PORT: z.string().default('3000').transform(Number),
  APP_ORIGIN: z.string().url().default('http://localhost:5173'),
  // Extra origin allowed for Swagger UI (served from the API itself).
  // Defaults to the API's own base URL. Set to empty string to disable.
  SWAGGER_ORIGIN: z.string().default('http://localhost:3000'),
  
  // Session
  SESSION_TTL_HOURS: z.string().default('8').transform(Number),
  
  // Payment
  PAYMENT_URL: z.string().url().default('http://localhost:4000'),
  PAYMENT_TIMEOUT_MS: z.string().default('5000').transform(Number),
  PAYMENT_GRACE_MS: z.string().default('60000').transform(Number),
  
  // Cloudinary — required in production, optional in local dev (falls back to disk)
  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),

  // Testing
  LOAD_TEST_MODE: z.string().default('false').transform(val => val === 'true'),

  // Real-time SSE — set to 'false' to disable the /events endpoint (falls back to polling)
  SSE_ENABLED: z.string().default('true').transform(val => val !== 'false'),

  // Node environment
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
});

export type Env = z.infer<typeof envSchema>;

let env: Env;

export function validateEnv(): Env {
  try {
    env = envSchema.parse(process.env);
    return env;
  } catch (error) {
    if (error instanceof z.ZodError) {
      const missing = error.issues.map(e => e.path.join('.')).join(', ');
      throw new Error(`Environment validation failed: ${missing}`);
    }
    throw error;
  }
}

export function getEnv(): Env {
  if (!env) {
    throw new Error('Environment not validated. Call validateEnv() first.');
  }
  return env;
}
