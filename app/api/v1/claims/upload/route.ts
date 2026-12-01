import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { CheckClaimEligibilitySchema } from '@/lib/validations/claimSchema';
import { claimService } from '@/lib/services/claimService';
import { isR2Configured, generateR2Key, uploadToR2 } from '@/lib/storage/r2';
import { adminStorage } from '@/lib/firebase/admin';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB per photo
const MAX_FILES_PER_UPLOAD = 5;
// Exclude SVG on customer-facing uploads to avoid untrusted active content
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

/**
 * POST /api/v1/claims/upload
 * Customer-facing damage claim evidence upload.
 * Protected by live order + phone + 48-hour delivery eligibility verification.
 */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const orderId = String(formData.get('orderId') || '').trim();
    const rawPhone = String(formData.get('customerPhone') || '').replace(/\D/g, '').slice(-10);

    // 1. Validate Order ID and Indian mobile number format
    const parsed = CheckClaimEligibilitySchema.safeParse({
      orderId,
      customerPhone: rawPhone,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || 'Valid Order ID and mobile number are required.',
        },
        { status: 400 }
      );
    }

    // 2. Verify order exists, belongs to this phone number, and is eligible for a claim
    const eligibility = await claimService.checkEligibility(parsed.data);
    if (!eligibility.eligible || !eligibility.order) {
      return NextResponse.json(
        {
          success: false,
          error: eligibility.message || 'This order is not eligible for photo evidence upload.',
        },
        { status: 403 }
      );
    }

    // 3. Collect and validate uploaded files
    const rawFiles = formData.getAll('files') as File[];
    const singleFile = formData.get('file') as File | null;
    const filesToUpload: File[] = rawFiles.length > 0 ? rawFiles : singleFile ? [singleFile] : [];

    if (filesToUpload.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Please select at least one evidence photo to upload.' },
        { status: 400 }
      );
    }

    if (filesToUpload.length > MAX_FILES_PER_UPLOAD) {
      return NextResponse.json(
        {
          success: false,
          error: `You can upload at most ${MAX_FILES_PER_UPLOAD} photos per request.`,
        },
        { status: 400 }
      );
    }

    const useR2 = isR2Configured();
    const folder = `claims/${eligibility.order.id}`;
    const uploadedResults: Array<{
      url: string;
      key: string;
      name: string;
      size: number;
      contentType: string;
    }> = [];

    for (const file of filesToUpload) {
      if (!ALLOWED_MIME_TYPES.has(file.type)) {
        return NextResponse.json(
          {
            success: false,
            error: `Unsupported file type "${file.type || 'unknown'}" for "${file.name}". Allowed: JPEG, PNG, WebP, AVIF.`,
          },
          { status: 400 }
        );
      }

      if (file.size > MAX_FILE_SIZE_BYTES) {
        return NextResponse.json(
          {
            success: false,
            error: `Photo "${file.name}" exceeds the 5MB limit.`,
          },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      if (useR2) {
        const key = generateR2Key(file.name, folder);
        const { url } = await uploadToR2(buffer, key, file.type);
        uploadedResults.push({
          url,
          key,
          name: file.name,
          size: file.size,
          contentType: file.type,
        });
      } else {
        const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
        const suffix = crypto.randomBytes(6).toString('hex');
        const destinationPath = `${folder}/${Date.now()}-${suffix}.${ext}`;
        const bucket = adminStorage.bucket();
        const fileRef = bucket.file(destinationPath);
        await fileRef.save(buffer, { metadata: { contentType: file.type } });
        let url = `https://storage.googleapis.com/${bucket.name}/${destinationPath}`;
        try {
          await fileRef.makePublic();
        } catch {
          // Uniform bucket-level access fallback
        }
        uploadedResults.push({
          url,
          key: destinationPath,
          name: file.name,
          size: file.size,
          contentType: file.type,
        });
      }
    }

    return NextResponse.json(
      {
        success: true,
        url: uploadedResults[0].url,
        data: {
          url: uploadedResults[0].url,
          files: uploadedResults,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('[API /api/v1/claims/upload] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error?.message || 'Failed to upload claim evidence photos.',
      },
      { status: 500 }
    );
  }
}
