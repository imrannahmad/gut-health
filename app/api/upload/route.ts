import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { isR2Configured, generateR2Key, uploadToR2, deleteFromR2 } from '@/lib/storage/r2';
import { verifyAdminSession, hasPermission, ADMIN_COOKIE_NAME } from '@/lib/auth/rbac';

// 5MB maximum file size limit per image
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/gif',
  'image/avif',
]);

async function requireAdminMediaPermission() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const admin = await verifyAdminSession(sessionCookie);

  if (!admin) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, error: 'Unauthorized: Active admin session required.' },
        { status: 401 }
      ),
    };
  }

  if (!hasPermission(admin.role, 'products:write')) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { success: false, error: 'Forbidden: Missing media upload permissions.' },
        { status: 403 }
      ),
    };
  }

  return { ok: true as const, admin };
}

/**
 * POST /api/upload
 * Admin-only endpoint to upload one or multiple image files to Cloudflare R2 Object Storage
 */
export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdminMediaPermission();
    if (!auth.ok) return auth.response;

    // 1. Verify R2 configuration
    if (!isR2Configured()) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Cloudflare R2 is not configured. Please set CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_ACCESS_KEY_ID, and CLOUDFLARE_SECRET_ACCESS_KEY in .env.local',
        },
        { status: 503 }
      );
    }

    // 2. Parse multipart form data
    const formData = await request.formData();
    const rawFolder = (formData.get('folder') as string) || 'products';
    const folder = rawFolder.replace(/[^a-zA-Z0-9/_-]/g, '').replace(/\.\.+/g, '') || 'products';

    const rawFiles = formData.getAll('files') as File[];
    const singleFile = formData.get('file') as File | null;
    const filesToUpload: File[] = rawFiles.length > 0 ? rawFiles : singleFile ? [singleFile] : [];

    if (filesToUpload.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No files provided. Form field "file" or "files" is required.' },
        { status: 400 }
      );
    }

    const uploadedResults: Array<{
      url: string;
      key: string;
      name: string;
      size: number;
      contentType: string;
    }> = [];

    for (const file of filesToUpload) {
      // 3. Validate MIME type
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return NextResponse.json(
          {
            success: false,
            error: `Unsupported file type "${file.type || 'unknown'}" for file "${file.name}". Allowed types: JPEG, PNG, WebP, SVG, GIF, AVIF.`,
          },
          { status: 400 }
        );
      }

      // 4. Validate file size
      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          {
            success: false,
            error: `File "${file.name}" exceeds 5MB limit (${(file.size / (1024 * 1024)).toFixed(2)}MB).`,
          },
          { status: 400 }
        );
      }

      // 5. Convert file to Buffer
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // 6. Generate structured R2 key
      const key = generateR2Key(file.name, folder);

      // 7. Upload to Cloudflare R2
      const { url } = await uploadToR2(buffer, key, file.type);

      uploadedResults.push({
        url,
        key,
        name: file.name,
        size: file.size,
        contentType: file.type,
      });
    }

    const primaryUpload = uploadedResults[0];

    return NextResponse.json(
      {
        success: true,
        url: primaryUpload.url,
        key: primaryUpload.key,
        files: uploadedResults,
        data: {
          url: primaryUpload.url,
          key: primaryUpload.key,
          files: uploadedResults,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[API /api/upload] Error uploading to R2:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to upload media to Cloudflare R2',
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/upload
 * Admin-only endpoint to delete a file from Cloudflare R2
 */
export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdminMediaPermission();
    if (!auth.ok) return auth.response;

    if (!isR2Configured()) {
      return NextResponse.json(
        { success: false, error: 'Cloudflare R2 is not configured.' },
        { status: 503 }
      );
    }

    const { searchParams } = new URL(request.url);
    let key = searchParams.get('key');

    if (!key) {
      const body = await request.json().catch(() => ({}));
      key = body?.key || body?.url;
    }

    if (!key || typeof key !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Missing "key" or "url" parameter to delete.' },
        { status: 400 }
      );
    }

    await deleteFromR2(key);

    return NextResponse.json({
      success: true,
      message: 'File deleted from Cloudflare R2 successfully.',
    });
  } catch (error: any) {
    console.error('[API /api/upload] Error deleting from R2:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to delete media from Cloudflare R2',
      },
      { status: 500 }
    );
  }
}
