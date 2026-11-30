# Cloudflare public delivery
Status: staged migration. Do not switch production DNS until the checklist is complete.

## Design
- Next.js on Vercel is the owner backend, authentication, and database writer.
- Cloudflare Pages contains only the public launcher and its static assets. No database credentials, admin routes or embedded copy of personal content are needed at build time.
- R2 contains the current sanitized SiteContent snapshot at data/portfolio.json, public media at media/<UUID>, and share-preview.png.
- The publication state is tracked by V22. Database statement triggers mark mutations transactionally. Admin writes invoke publication; the existing authenticated maintenance cron retries pending changes. Admin > Public delivery exposes status and manual retry.
- Stable keys avoid storing a historical copy of unpublished content. Revoked objects are deleted and affected CDN URLs purged. Cached copies on a visitor's device or outside Cloudflare cannot be retroactively removed.
- Pages Worker reads the current snapshot for HTML metadata, sitemap, robots and llms/ln.txt. Static asset requests skip the Worker. HTML consumes the Cloudflare Workers free quota (not unlimited). Visitors fetch the same R2 snapshot, not Vercel/Neon. The no-JS fallback contains only published text.
- Private media and generated resumes remain in Neon; no private bytes are uploaded to the public bucket. This avoids an unnecessary private-bucket migration for small current storage.
- Public analytics telemetry is disabled in the isolated frontend. Enable Cloudflare Web Analytics separately; Vercel admin's historic analytics will not include those visits.
- Messaging posts only to the explicitly configured backend origin. Owner cookies and TOTP remain same-origin on Vercel.

## Provisioning and cutover
1. Activate R2 Standard (metered beyond included usage; free allowance is not a hard spending cap). Set usage alerts. Create a dedicated public bucket, no existing files. Disable r2.dev public URL; connect assets.bchbenjamin.in. Configure CORS GET/HEAD from the canonical frontend and the chosen preview origin. Cache only public media/data, respect 30s TTL, do not serve stale on error. No private data in this bucket.
2. Create a bucket-scoped Object Read & Write S3 credential and a zone-scoped Cache Purge token. Set these only in Vercel server-side environment variables:
   PUBLIC_SNAPSHOT_ENABLED=1, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_BUCKET, R2_PUBLIC_ORIGIN=https://assets.bchbenjamin.in, CF_ZONE_ID, CF_CACHE_PURGE_TOKEN. Apply V22 using npm run db:migrate before enabling. Keep CRON_SECRET configured.
3. Add api.bchbenjamin.in to the existing Vercel project only after confirming it is not already assigned elsewhere. Add its exact callback https://api.bchbenjamin.in/login/oauth2/code/google to the existing Google OAuth client; likewise LinkedIn callback if configured. Keep existing Google callback until rollback is no longer needed. Set FRONTEND_URL=https://api.bchbenjamin.in and PUBLIC_FRONTEND_ORIGIN=https://www.bchbenjamin.in. Verify real sign-in and TOTP on the new backend origin. Update contact verification and logout return behavior as required.
4. Build with npm ci && npm run build:cloudflare. Output cloudflare-dist. Build variables CF_ASSET_ORIGIN and CF_ADMIN_ORIGIN are public origin URLs, never secrets. Deploy to a Cloudflare Pages project with its preview URL first. Confirm actual R2 CORS, HTML Worker, photo/PDF/video bytes, project deep links, browser Back, desktop/mobile layout and private media revocation. Test stale/pending publication behavior; do not cut over if revocation cannot be confirmed.
5. Verify unauthenticated admin denial, login, uploads, contact, expiry, SEO tags and no Vercel calls during ordinary browsing. Use the admin publication status, confirm the public revision matches. The worker is intentionally not a reverse proxy for owner endpoints.
6. Point www to Pages only after all checks pass; redirect apex to canonical www. Preserve the Vercel deployment and old DNS target for rollback. Configure Cloudflare Web Analytics and alerts. No automatic DNS change in this branch.

## Local development / CI
npm run build:cloudflare creates an isolated temporary Next.js static-export workspace and checks no server routes are included. scripts/check-cloudflare.mjs audits the artifact. The main application is unchanged when the publisher is disabled. The current R2 publisher is an integration candidate, not a production-verified service. Failed updates report pending status; if R2 or purge is unavailable, previously published bytes can remain accessible until successfully revoked. Do not promise instant privacy revocation.
