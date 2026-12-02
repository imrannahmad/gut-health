import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifyAdminSession, hasPermission, ADMIN_COOKIE_NAME } from '@/lib/auth/rbac';
import { isR2Configured, normalizeR2Folder, uploadToR2, generateR2Key } from '@/lib/storage/r2';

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

    if (!isR2Configured()) {
      return NextResponse.json(
        {
          success: false,
          error: 'Cloudflare R2 is not configured. Media uploads exclusively use Cloudflare R2.',
        },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const folder = normalizeR2Folder((formData.get('folder') as string) || 'products');

    const rawFiles = formData.getAll('files') as File[];
    const singleFile = formData.get('file') as File | null;
    const filesToUpload: File[] = rawFiles.length > 0 ? rawFiles : singleFile ? [singleFile] : [];

    if (filesToUpload.length === 0) {
      return NextResponse.json({ success: false, error: 'No files provided for upload' }, { status: 400 });
    }

    const uploadedResults: Array<{
      url: string;
      path: string;
      name: string;
      size: number;
      contentType: string;
      storageProvider: 'cloudflare_r2';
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
    }

    const firstUpload = uploadedResults[0];

    return NextResponse.json({
      success: true,
      data: {
        url: firstUpload.url,
        path: firstUpload.path,
        files: uploadedResults,
        storageProvider: 'cloudflare_r2',
      },
      url: firstUpload.url,
      path: firstUpload.path,
      files: uploadedResults,
    });
  } catch (error: any) {
    console.error('[API /api/v1/admin/media/upload] Error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to upload media files to Cloudflare R2' },
      { status: 500 }
    );
  }
}
