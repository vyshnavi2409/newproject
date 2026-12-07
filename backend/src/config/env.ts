import path from 'path';
import fs from 'fs';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEV_JWT_FALLBACK = 'dev-dataintel-secret-key-change-in-production';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(8000),
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres@127.0.0.1:5433/postgres'),
  JWT_SECRET: z.string().min(16).default(DEV_JWT_FALLBACK),
  JWT_EXPIRES_IN: z.string().default('8h'),
  COOKIE_NAME: z.string().default('dataintel_token'),
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  REDIS_URL: z.string().optional(),
  STORAGE_DRIVER: z.enum(['local', 's3']).default('local'),
  STORAGE_DIR: z
    .string()
    .default(path.resolve(__dirname, '../../../storage')),
  S3_BUCKET: z.string().optional(),
  S3_REGION: z.string().default('ap-south-1'),
  AWS_ACCESS_KEY_ID: z.string().optional(),
  AWS_SECRET_ACCESS_KEY: z.string().optional(),
  OPENAI_API_KEY: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  GOOGLE_REDIRECT_URI: z.string().optional(),
});

export const env = envSchema.parse(process.env);

if (env.NODE_ENV === 'production') {
  if (env.JWT_SECRET === DEV_JWT_FALLBACK || env.JWT_SECRET.length < 32) {
    throw new Error('FATAL: Production requires a strong JWT_SECRET (>= 32 characters).');
  }
  if (env.STORAGE_DRIVER === 's3' && !env.S3_BUCKET) {
    throw new Error('FATAL: S3_BUCKET is required when STORAGE_DRIVER=s3.');
  }
}

if (env.STORAGE_DRIVER === 'local') {
  fs.mkdirSync(path.join(env.STORAGE_DIR, 'uploads'), { recursive: true });
  fs.mkdirSync(path.join(env.STORAGE_DIR, 'exports'), { recursive: true });
}
