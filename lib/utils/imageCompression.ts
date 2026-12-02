/**
 * Client-side Image Optimization Utility
 * Converts large JPEG/PNG/WebP images to lightweight WebP on the browser before uploading to Cloudflare R2.
 */

export interface ImageCompressionOptions {
  maxDimension?: number;
  quality?: number;
  minBytesToCompress?: number;
}

const COMPRESSIBLE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/**
 * Compresses and converts an image File to WebP format in the browser.
 * Safely returns the original file if running outside browser, for SVG/GIF, or if compression does not reduce size.
 */
export async function optimizeImageForUpload(
  file: File,
  options: ImageCompressionOptions = {}
): Promise<File> {
  if (typeof window === 'undefined') return file;
  if (!COMPRESSIBLE_TYPES.has(file.type)) return file;

  const {
    maxDimension = 1600,
    quality = 0.85,
    minBytesToCompress = 80 * 1024, // 80KB
  } = options;

  // Skip tiny already-WebP images
  if (file.type === 'image/webp' && file.size <= minBytesToCompress) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('Failed to decode image for optimization'));
      element.src = objectUrl;
    });

    const { naturalWidth: width, naturalHeight: height } = img;
    if (!width || !height) return file;

    const needsResize = width > maxDimension || height > maxDimension;
    if (!needsResize && file.size <= minBytesToCompress) {
      return file;
    }

    const scale = needsResize ? Math.min(maxDimension / width, maxDimension / height) : 1;
    const targetWidth = Math.max(1, Math.round(width * scale));
    const targetHeight = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;

    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

    const webpBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/webp', quality);
    });

    if (!webpBlob) return file;

    // Only keep converted WebP if it is smaller than original (or resized down)
    if (webpBlob.size >= file.size && !needsResize) {
      return file;
    }

    const baseName = file.name.replace(/\.[^/.]+$/, '') || 'image';
    return new File([webpBlob], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });
  } catch (err) {
    console.warn('[ImageCompression] Fallback to original file:', err);
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Optimizes an array of image Files concurrently before upload.
 */
export async function optimizeImagesForUpload(
  files: File[],
  options?: ImageCompressionOptions
): Promise<File[]> {
  return Promise.all(files.map((file) => optimizeImageForUpload(file, options)));
}
