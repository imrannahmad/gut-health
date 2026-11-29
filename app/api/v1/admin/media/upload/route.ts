import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import crypto from 'crypto';
import { adminStorage } from '@/lib/firebase/admin';
import { verifyAdminSession, hasPermission, ADMIN_COOKIE_NAME } from '@/lib/auth/rbac';
import { isR2Configured, uploadToR2, generateR2Key } from '@/lib/storage/r2';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml'];

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
    const admin = await verifyAdminSession(sessionCookie);

    if (!admin || !hasPermission(admin.role, 'products:write')) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 403 });
    }

    const formData = await request.formData();
    const folder = (formData.get('folder') as string) || 'products';

    const rawFiles = formData.getAll('files') as File[];
    const singleFile = formData.get('file') as File | null;
    const filesToUpload: File[] = rawFiles.length > 0 ? rawFiles : singleFile ? [singleFile] : [];

    if (filesToUpload.length === 0) {
      return NextResponse.json({ success: false, error: 'No files provided for upload' }, { status: 400 });
    }

    const useR2 = isR2Configured();
    const uploadedResults: Array<{
      url: string;
      path: string;
      name: string;
      size: number;
      contentType: string;
      storageProvider: 'cloudflare_r2' | 'firebase_storage';
    }> = [];

    for (const file of filesToUpload) {
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          { success: false, error: `File "${file.name}" exceeds maximum allowed limit of 5MB` },
          { status: 400 }
        );
      }

      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        return NextResponse.json(
          {
            success: false,
            error: `Invalid file type "${file.type}" for "${file.name}". Only JPEG, PNG, WebP, SVG, and AVIF are permitted.`,
          },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (useR2) {
        // Preferred: Cloudflare R2 (Zero Egress CDN Storage)
        const key = generateR2Key(file.name, folder);
        const { url } = await uploadToR2(buffer, key, file.type);

        uploadedResults.push({
          url,
          path: key,
          name: file.name,
          size: file.size,
          contentType: file.type,
          storageProvider: 'cloudflare_r2',
        });
      } else {
        // Fallback: Firebase Storage
        const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
        const randomSuffix = crypto.randomBytes(6).toString('hex');
        const timestamp = Date.now();
        const sanitizedBase = file.name
          .split('.')[0]
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '-');
        const destinationPath = `${folder}/${sanitizedBase}_${timestamp}_${randomSuffix}.${ext}`;

        const bucket = adminStorage.bucket();
        const fileRef = bucket.file(destinationPath);

        await fileRef.save(buffer, {
          metadata: {
            contentType: file.type,
            metadata: {
              uploadedBy: admin.email || admin.uid,
              originalName: file.name,
            },
          },
        });

        let publicUrl = `https://storage.googleapis.com/${bucket.name}/${destinationPath}`;
        try {
          await fileRef.makePublic();
        } catch (err) {
          console.info('[Media Upload] Notice on makePublic:', err);
        }

        uploadedResults.push({
          url: publicUrl,
          path: destinationPath,
          name: file.name,
          size: file.size,
          contentType: file.type,
          storageProvider: 'firebase_storage',
        });
      }
    }

    const firstUpload = uploadedResults[0];

    return NextResponse.json({
      success: true,
      data: {
        url: firstUpload.url,
        path: firstUpload.path,
        files: uploadedResults,
        storageProvider: useR2 ? 'cloudflare_r2' : 'firebase_storage',
      },
      url: firstUpload.url,
      path: firstUpload.path,
      files: uploadedResults,
    });
  } catch (error: any) {
    console.error('[API /api/v1/admin/media/upload] Error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to upload media files' },
      { status: 500 }
    );
  }
}
