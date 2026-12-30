import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';

export const UPLOAD_LINK_SECONDS = 5 * 60;
export const DOWNLOAD_LINK_SECONDS = 60;

export interface SignedUpload {
  url: string;
  /** The browser must send exactly these headers, because they are part of the signature. */
  headers: Record<string, string>;
  expiresAt: Date;
}

interface StorageConfig {
  client: S3Client;
  bucket: string;
}

function readConfig(env: NodeJS.ProcessEnv): StorageConfig {
  const { S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = env;
  const missing = Object.entries({ S3_ENDPOINT, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY })
    .filter(([, value]) => !value).map(([name]) => name);
  if (!S3_ENDPOINT || !S3_BUCKET || !S3_ACCESS_KEY_ID || !S3_SECRET_ACCESS_KEY) {
    throw new Error(`File storage is not set up. Add ${missing.join(', ')} to .env; see .env.example.`);
  }
  return {
    bucket: S3_BUCKET,
    client: new S3Client({
      endpoint: S3_ENDPOINT,
      region: S3_REGION || 'us-east-1',
      forcePathStyle: true,
      credentials: { accessKeyId: S3_ACCESS_KEY_ID, secretAccessKey: S3_SECRET_ACCESS_KEY },
      // Otherwise the SDK signs a checksum of an empty body into upload links.
      requestChecksumCalculation: 'WHEN_REQUIRED',
    }),
  };
}

/** Names may be in Bangla, so send the real name encoded and a plain one for old browsers. */
export function attachmentHeader(fileName: string): string {
  const clean = fileName.replace(/\p{Cc}/gu, '');
  const plain = clean.replace(/[^\x20-\x7e]|["\\%]/gu, '_');
  const encoded = encodeURIComponent(clean).replace(/['()*]/gu, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${plain}"; filename*=UTF-8''${encoded}`;
}

/** Private S3-compatible storage. Check access before asking for a link: whoever holds one can use it. */
@Injectable()
export class StorageService {
  private config?: StorageConfig;

  // Read on first use, so the rest of the app still runs without storage settings.
  private get storage(): StorageConfig {
    this.config ??= readConfig(process.env);
    return this.config;
  }

  /** Random on purpose. File and client names must not appear in storage. */
  newKey(organizationId: string): string {
    return `${organizationId}/${randomUUID()}`;
  }

  /**
   * Accepts a file of exactly this type and size. The link works again until it expires, so copy a
   * checked file to a new key before recording it. Otherwise it could still be swapped.
   */
  async signUpload(key: string, mime: string, size: number, now = new Date()): Promise<SignedUpload> {
    const { client, bucket } = this.storage;
    const url = await getSignedUrl(
      client,
      new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: mime, ContentLength: size }),
      { expiresIn: UPLOAD_LINK_SECONDS, signingDate: now, signableHeaders: new Set(['host', 'content-type', 'content-length']) },
    );
    // Browsers set Content-Length themselves and refuse to let a page set it.
    return { url, headers: { 'Content-Type': mime }, expiresAt: new Date(now.getTime() + UPLOAD_LINK_SECONDS * 1000) };
  }

  /** Always downloads, never opens in the page, so an uploaded file cannot run as part of the site. */
  async signDownload(key: string, fileName: string, now = new Date()): Promise<string> {
    const { client, bucket } = this.storage;
    return getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: key, ResponseContentDisposition: attachmentHeader(fileName) }),
      { expiresIn: DOWNLOAD_LINK_SECONDS, signingDate: now },
    );
  }

  /** The stored size, or null when nothing was uploaded. */
  async sizeOf(key: string): Promise<number | null> {
    const { client, bucket } = this.storage;
    try {
      const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return head.ContentLength ?? 0;
    } catch (error) {
      if (error instanceof Error && error.name === 'NotFound') return null;
      throw error;
    }
  }

  async copy(from: string, to: string): Promise<void> {
    const { client, bucket } = this.storage;
    await client.send(new CopyObjectCommand({ Bucket: bucket, CopySource: `${bucket}/${from}`, Key: to }));
  }

  /** The bytes from `start` up to, not including, `end`. */
  async read(key: string, start: number, end: number): Promise<Buffer> {
    const { client, bucket } = this.storage;
    const { Body } = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key, Range: `bytes=${start}-${end - 1}` }));
    return Buffer.from(await Body!.transformToByteArray());
  }

  /** Only for files that no document version points at. Versions are never removed. */
  async discard(key: string): Promise<void> {
    const { client, bucket } = this.storage;
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
  }
}
