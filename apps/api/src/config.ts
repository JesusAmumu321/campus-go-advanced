import { z } from 'zod';

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

export interface AppConfig {
  env: 'development' | 'test' | 'production';
  port: number;
  mongoUri: string;
  corsOrigins: string[];
  /** `null` when VAPID keys are not configured — push endpoints respond 503. */
  vapid: VapidConfig | null;
  rateLimit: {
    enabled: boolean;
    windowMs: number;
    max: number;
    reportMax: number;
    pushMax: number;
  };
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().default('mailto:campusgo-demo@example.com'),
  RATE_LIMIT_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  RATE_LIMIT_REPORT_MAX: z.coerce.number().int().positive().default(60),
  RATE_LIMIT_PUSH_MAX: z.coerce.number().int().positive().default(30),
});

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  const e = parsed.data;
  const publicKey = e.VAPID_PUBLIC_KEY;
  const privateKey = e.VAPID_PRIVATE_KEY;

  return {
    env: e.NODE_ENV,
    port: e.PORT,
    mongoUri: e.MONGO_URI,
    corsOrigins: e.CORS_ORIGINS.split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
    vapid:
      publicKey && privateKey
        ? {
            publicKey,
            privateKey,
            subject: e.VAPID_SUBJECT,
          }
        : null,
    rateLimit: {
      enabled: e.RATE_LIMIT_ENABLED,
      windowMs: e.RATE_LIMIT_WINDOW_MS,
      max: e.RATE_LIMIT_MAX,
      reportMax: e.RATE_LIMIT_REPORT_MAX,
      pushMax: e.RATE_LIMIT_PUSH_MAX,
    },
  };
}
