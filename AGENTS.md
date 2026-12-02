<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## GutGlow Media Storage & Cost-Optimization Rules (Cloudflare R2)

1. **Strict Storage Separation (Zero Firebase Storage for Media)**
   - **Firebase Firestore** stores structured application data (products, variants, orders, users, carts, coupons, settings) and public CDN URLs only.
   - **Cloudflare R2 (`CLOUDFLARE_BUCKET_NAME`)** exclusively stores all binary/media assets (`products/`, `categories/`, `banners/`, `assets/`, `reviews/`, `claims/`).
   - **Do NOT use Firebase Storage** for any existing or future media feature (categories, banners, blogs, reviews, rich-text assets). Always use `lib/storage/r2.ts` (`lib/r2.ts`).

2. **Cost & Bandwidth Optimization**
   - **Client-Side WebP Compression:** Compress/resize raster images (`image/jpeg`, `image/png`, `image/webp`) via `optimizeImagesForUpload` (`lib/utils/imageCompression.ts`) before uploading.
   - **Immutable CDN Caching:** All R2 uploads must preserve unique keys (`generateR2Key`) and `CacheControl: 'public, max-age=31536000, immutable'` to minimize Class B reads and keep bandwidth at $0 egress.
   - **Zero Orphan Files & Cascade Delete:**
     - Uncommitted uploads removed or discarded in admin forms must immediately call `DELETE /api/upload?url=...`.
     - Saving product/entity updates must diff old vs new R2 image URLs and remove dropped R2 objects via `deleteR2UrlsBestEffort`.
     - Permanently deleting a product/entity must cascade-delete all linked R2 objects (`deleteR2UrlsBestEffort`).

3. **Security & Env-Driven Portability**
   - Admin media routes (`/api/upload`, `/api/v1/admin/media/upload`) require `verifyAdminSession` + `hasPermission(..., 'products:write')` on both `POST` and `DELETE`.
   - Customer claim uploads (`/api/v1/claims/upload`) require live order + phone + 48-hour delivery eligibility verification via `claimService.checkEligibility`, allow raster images only (no SVG, max 5 files / 5MB each), and expose no delete endpoint.
   - Keep CDN URLs env-driven via `NEXT_PUBLIC_CLOUDFLARE_PUBLIC_URL` so switching between `r2.dev` (`gutglow-development`) and production custom domain (`cdn.gutglow.com` / `gutglow-production`) requires zero code changes.
