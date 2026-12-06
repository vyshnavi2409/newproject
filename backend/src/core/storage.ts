import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env';

export interface StoredObjectResult {
  objectKey: string;
  sha256: string;
  sizeBytes: number;
}

class StorageService {
  private s3: S3Client | null = null;

  constructor() {
    if (env.STORAGE_DRIVER === 's3' && env.S3_BUCKET) {
      this.s3 = new S3Client({
        region: env.S3_REGION,
        credentials:
          env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY
            ? {
                accessKeyId: env.AWS_ACCESS_KEY_ID,
                secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
              }
            : undefined,
      });
    }
  }

  async putBuffer(objectKey: string, buffer: Buffer, contentType: string): Promise<StoredObjectResult> {
    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');

    if (this.s3 && env.S3_BUCKET) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: env.S3_BUCKET,
          Key: objectKey,
          Body: buffer,
          ContentType: contentType,
          ServerSideEncryption: 'AES256',
        })
      );
      return { objectKey, sha256, sizeBytes: buffer.length };
    }

    const fullPath = path.resolve(env.STORAGE_DIR, objectKey);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, buffer);
    return { objectKey, sha256, sizeBytes: buffer.length };
  }

  async getBuffer(objectKey: string): Promise<Buffer> {
    if (this.s3 && env.S3_BUCKET) {
      const resp = await this.s3.send(
        new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: objectKey })
      );
      const chunks: Buffer[] = [];
      const stream = resp.Body as NodeJS.ReadableStream;
      for await (const chunk of stream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return Buffer.concat(chunks);
    }

    const fullPath = path.resolve(env.STORAGE_DIR, objectKey);
    return fs.readFileSync(fullPath);
  }

  async getSignedDownloadUrl(objectKey: string): Promise<string | null> {
    if (this.s3 && env.S3_BUCKET) {
      const cmd = new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: objectKey });
      return getSignedUrl(this.s3, cmd, { expiresIn: 300 });
    }
    return null;
  }
}

export const storage = new StorageService();
