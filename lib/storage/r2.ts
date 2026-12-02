import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';

/**
 * Cloudflare R2 Storage Configuration Helper
 * Cloudflare R2 is an S3-compatible, zero-egress object storage.
 */
export function getR2Config() {
  return {
    accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
    accessKeyId: process.env.CLOUDFLARE_ACCESS_KEY_ID,
    secretAccessKey: process.env.CLOUDFLARE_SECRET_ACCESS_KEY,
    bucketName: process.env.CLOUDFLARE_BUCKET_NAME || 'gutglow-products',
    publicUrl: process.env.NEXT_PUBLIC_CLOUDFLARE_PUBLIC_URL,
  };
}

let s3ClientInstance: S3Client | null = null;
let lastClientKey: string | null = null;

/**
 * Checks whether all required Cloudflare R2 credentials are provided
 */
export function isR2Configured(): boolean {
  const { accountId, accessKeyId, secretAccessKey } = getR2Config();
  return !!(
    accountId &&
    accountId !== 'your_cloudflare_account_id_here' &&
    !accountId.includes('your_') &&
    accessKeyId &&
    accessKeyId !== 'your_access_key_id_here' &&
    !accessKeyId.includes('your_') &&
    secretAccessKey &&
    secretAccessKey !== 'your_secret_access_key_here' &&
    !secretAccessKey.includes('your_')
  );
}

/**
 * Initializes and returns a singleton S3Client instance for Cloudflare R2
 */
export function getR2Client(): S3Client {
  const { accountId, accessKeyId, secretAccessKey } = getR2Config();

  if (!isR2Configured()) {
    throw new Error(
      'Cloudflare R2 is not fully configured. Please provide CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_ACCESS_KEY_ID, and CLOUDFLARE_SECRET_ACCESS_KEY in .env.local'
    );
  }

  const currentKey = `${accountId}:${accessKeyId}`;
  if (s3ClientInstance && lastClientKey === currentKey) {
    return s3ClientInstance;
  }

  s3ClientInstance = new S3Client({
    region: 'auto',
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: accessKeyId!,
      secretAccessKey: secretAccessKey!,
    },
  });
  lastClientKey = currentKey;

  return s3ClientInstance;
}

export const ALLOWED_R2_PREFIXES = [
  'products',
  'categories',
  'banners',
  'assets',
  'reviews',
  'claims',
] as const;

export type AllowedR2Prefix = (typeof ALLOWED_R2_PREFIXES)[number];

/**
 * Normalizes and enforces clean R2 bucket folder prefixes.
 * Supports subpaths under approved root prefixes (e.g. "claims/GG-2611-000001").
 */
export function normalizeR2Folder(folder?: string): string {
  const cleaned = (folder || 'products')
    .replace(/\\/g, '/')
    .replace(/\.\.+/g, '')
    .replace(/[^a-zA-Z0-9/_-]/g, '')
    .replace(/^\/+|\/+$/g, '');

  if (!cleaned) return 'products';

  const [root, ...rest] = cleaned.split('/');
  const safeRoot = (ALLOWED_R2_PREFIXES as readonly string[]).includes(root.toLowerCase())
    ? root.toLowerCase()
    : 'products';

  return rest.length > 0 ? `${safeRoot}/${rest.join('/')}` : safeRoot;
}

/**
 * Checks whether a URL points to our Cloudflare R2 CDN / bucket rather than local static assets
 */
export function isR2Url(fileKeyOrUrl: string): boolean {
  if (!fileKeyOrUrl || fileKeyOrUrl.startsWith('/')) return false;

  const { publicUrl, bucketName } = getR2Config();
  const normalizedPublicBase = (publicUrl || '').replace(/\/+$/, '');

  if (normalizedPublicBase && fileKeyOrUrl.startsWith(normalizedPublicBase)) {
    return true;
  }

  try {
    const parsed = new URL(fileKeyOrUrl);
    return (
      parsed.hostname.endsWith('.r2.dev') ||
      parsed.hostname.endsWith('.r2.cloudflarestorage.com') ||
      (bucketName ? parsed.hostname.includes(bucketName) : false)
    );
  } catch {
    return false;
  }
}

/**
 * Sanitizes a filename and constructs a structured R2 object key
 * e.g. products/1732884210-front-bottle-a1b2.webp
 */
export function generateR2Key(originalName: string, folder: string = 'products'): string {
  // Normalize folder path against approved R2 prefixes
  const cleanFolder = normalizeR2Folder(folder);

  // Extract base name and extension
  const lastDotIndex = originalName.lastIndexOf('.');
  const rawBaseName = lastDotIndex !== -1 ? originalName.slice(0, lastDotIndex) : originalName;
  const rawExt = lastDotIndex !== -1 ? originalName.slice(lastDotIndex + 1) : 'webp';

  // Sanitize base name (alphanumeric and hyphens only)
  const cleanBaseName = rawBaseName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 50) || 'media';

  const cleanExt = rawExt.toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
  const timestamp = Date.now();
  const randomSuffix = Math.random().toString(36).substring(2, 6);

  return `${cleanFolder}/${timestamp}-${cleanBaseName}-${randomSuffix}.${cleanExt}`;
}

/**
 * Converts a storage key into a public CDN URL
 */
export function getR2PublicUrl(key: string): string {
  const cleanKey = key.replace(/^\/+/, '');
  const { bucketName, publicUrl } = getR2Config();
  const baseUrl = (publicUrl || '').replace(/\/+$/, '');

  if (baseUrl && !baseUrl.includes('your_public_r2_dev_url_here')) {
    return `${baseUrl}/${cleanKey}`;
  }

  // Fallback to direct bucket r2.dev domain format
  return `https://${bucketName}.r2.dev/${cleanKey}`;
}

/**
 * Extracts the storage key from a public URL or relative path
 */
export function extractR2KeyFromUrl(fileKeyOrUrl: string): string {
  if (!fileKeyOrUrl) return '';

  // If it's already a relative key without http(s)
  if (!fileKeyOrUrl.startsWith('http://') && !fileKeyOrUrl.startsWith('https://')) {
    return fileKeyOrUrl.replace(/^\/+/, '');
  }

  try {
    const parsed = new URL(fileKeyOrUrl);
    return parsed.pathname.replace(/^\/+/, '');
  } catch {
    return fileKeyOrUrl.replace(/^https?:\/\/[^/]+\//, '');
  }
}

/**
 * Uploads a buffer to Cloudflare R2 Object Storage
 */
export async function uploadToR2(
  buffer: Buffer | Uint8Array,
  key: string,
  contentType: string,
  options?: {
    cacheControl?: string;
  }
): Promise<{ url: string; key: string }> {
  const client = getR2Client();
  const { bucketName } = getR2Config();

  const command = new PutObjectCommand({
    Bucket: bucketName,
    Key: key,
    Body: buffer,
    ContentType: contentType,
    CacheControl: options?.cacheControl || 'public, max-age=31536000, immutable',
  });

  await client.send(command);

  const url = getR2PublicUrl(key);
  return { url, key };
}

/**
 * Deletes an object from Cloudflare R2 Object Storage
 */
export async function deleteFromR2(fileKeyOrUrl: string): Promise<void> {
  const key = extractR2KeyFromUrl(fileKeyOrUrl);
  if (!key) return;

  const client = getR2Client();
  const { bucketName } = getR2Config();

  const command = new DeleteObjectCommand({
    Bucket: bucketName,
    Key: key,
  });

  await client.send(command);
}

/**
 * Best-effort parallel cleanup for removed or orphaned R2 CDN URLs.
 * Ignores local static paths (/images/...) and safely handles unconfigured environments.
 */
export async function deleteR2UrlsBestEffort(urls: string[]): Promise<void> {
  if (!isR2Configured() || !Array.isArray(urls) || urls.length === 0) return;

  const uniqueR2Urls = Array.from(new Set(urls.filter((u) => typeof u === 'string' && isR2Url(u))));
  if (uniqueR2Urls.length === 0) return;

  const results = await Promise.allSettled(uniqueR2Urls.map((url) => deleteFromR2(url)));
  for (const res of results) {
    if (res.status === 'rejected') {
      console.warn('[R2 Cleanup] Non-fatal error deleting orphaned R2 object:', res.reason);
    }
  }
}
