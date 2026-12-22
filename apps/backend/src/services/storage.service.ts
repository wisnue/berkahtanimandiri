/**
 * Storage Service
 * Supports Supabase Storage (recommended for Vercel serverless) via REST API
 * using Node.js 20+ native fetch, with local disk fallback for development.
 */
import fs from 'fs/promises';
import path from 'path';
import { config } from '../config/env';

export interface StoredFileResult {
  filePath: string;
  fileUrl: string;
  provider: 'supabase' | 'local';
}

function getSupabaseConfig() {
  const url = config.supabase.url?.replace(/\/$/, '');
  const serviceKey = config.supabase.serviceRoleKey;
  const bucket = config.supabase.storageBucket;
  return { url, serviceKey, bucket, enabled: Boolean(url && serviceKey && bucket) };
}

function sanitizeStorageSegment(segment: string): string {
  return segment.replace(/[^a-zA-Z0-9._/-]/g, '_').replace(/\.\.+/g, '_').replace(/^\/+|\/+$/g, '');
}

export const storageService = {
  isSupabaseEnabled(): boolean {
    return getSupabaseConfig().enabled;
  },

  async uploadFile(
    buffer: Buffer,
    uploadType: string,
    originalName: string,
    contentType: string
  ): Promise<StoredFileResult> {
    const ext = path.extname(originalName);
    const baseName = path.basename(originalName, ext).replace(/[^a-zA-Z0-9]/g, '_');
    const uniqueName = `${baseName}-${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    const safeType = sanitizeStorageSegment(uploadType || 'dokumen') || 'dokumen';
    const relativePath = `${safeType}/${uniqueName}`;

    const sb = getSupabaseConfig();
    if (sb.enabled) {
      const uploadUrl = `${sb.url}/storage/v1/object/${encodeURIComponent(sb.bucket)}/${relativePath}`;
      const res = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${sb.serviceKey}`,
          apikey: sb.serviceKey,
          'Content-Type': contentType || 'application/octet-stream',
          'x-upsert': 'false',
        },
        body: new Uint8Array(buffer),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`Supabase Storage upload failed (${res.status}): ${errText}`);
      }

      const signedUrl = await this.getSignedUrl(relativePath).catch(
        () => `${sb.url}/storage/v1/object/authenticated/${encodeURIComponent(sb.bucket)}/${relativePath}`
      );

      return {
        filePath: relativePath,
        fileUrl: signedUrl,
        provider: 'supabase',
      };
    }

    // Local disk fallback for non-serverless development
    const targetDir = path.join(config.upload.uploadDir, safeType);
    await fs.mkdir(targetDir, { recursive: true });
    const fullPath = path.join(targetDir, uniqueName);
    await fs.writeFile(fullPath, buffer);

    return {
      filePath: relativePath,
      fileUrl: `/uploads/${relativePath}`,
      provider: 'local',
    };
  },

  async getSignedUrl(relativePath: string, expiresInSeconds: number = 3600): Promise<string> {
    const sb = getSupabaseConfig();
    if (!sb.enabled) {
      return `/uploads/${relativePath.replace(/\\/g, '/')}`;
    }

    const signUrl = `${sb.url}/storage/v1/object/sign/${encodeURIComponent(sb.bucket)}/${relativePath}`;
    const res = await fetch(signUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sb.serviceKey}`,
        apikey: sb.serviceKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ expiresIn: expiresInSeconds }),
    });

    if (!res.ok) {
      throw new Error(`Failed to sign storage URL (${res.status})`);
    }

    const json = (await res.json()) as { signedURL?: string };
    if (!json.signedURL) {
      throw new Error('Missing signedURL from Supabase Storage response');
    }

    return `${sb.url}/storage/v1${json.signedURL}`;
  },

  async deleteFile(relativePath: string): Promise<void> {
    const sb = getSupabaseConfig();
    if (sb.enabled) {
      const delUrl = `${sb.url}/storage/v1/object/${encodeURIComponent(sb.bucket)}/${relativePath}`;
      await fetch(delUrl, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${sb.serviceKey}`,
          apikey: sb.serviceKey,
        },
      });
      return;
    }

    const fullPath = path.join(config.upload.uploadDir, relativePath);
    await fs.unlink(fullPath).catch(() => {});
  },
};
